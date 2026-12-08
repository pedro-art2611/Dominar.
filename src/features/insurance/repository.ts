import { and, desc, eq } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";
import type { connectDatabase } from "../../lib/db/connection.ts";
import {
  compliancePayment,
  documentObligation,
  financeEntry,
  financeOperation,
  insuranceClaim,
  insuranceCoverage,
  insurancePolicy,
  maintenanceService,
  vehicle,
} from "../../lib/db/schema.ts";
import { InputError } from "../acquisition/input.ts";
import {
  financeOperationTransaction,
  preventDuplicateExpense,
  preventRemovingClaimExpense,
} from "../finance/repository.ts";
import type { insuranceInput } from "./input.ts";

type Database = ReturnType<typeof connectDatabase>["db"];
const unavailable = () =>
  new InputError("Registro indisponível ou alterado. Atualize a página.");
const withinPolicy = (
  day: string,
  policy: { startsOn: string; endsOn: string; endedOn: string | null },
) => day >= policy.startsOn && day <= (policy.endedOn ?? policy.endsOn);

export function insuranceRepository(db: Database, ownerId: string) {
  const scope = (
    table: { ownerId: PgColumn; vehicleId: PgColumn },
    vehicleId: string,
  ) => and(eq(table.ownerId, ownerId), eq(table.vehicleId, vehicleId));
  const key = (
    table: { ownerId: PgColumn; vehicleId: PgColumn; id: PgColumn },
    vehicleId: string,
    id: string,
  ) => and(scope(table, vehicleId), eq(table.id, id));
  return {
    async list(vehicleId: string, includeReferences = false) {
      const [
        policies,
        coverages,
        obligations,
        payments,
        claims,
        services,
        expenses,
      ] = await Promise.all([
        db
          .select()
          .from(insurancePolicy)
          .where(scope(insurancePolicy, vehicleId))
          .orderBy(desc(insurancePolicy.startsOn), insurancePolicy.id),
        db
          .select()
          .from(insuranceCoverage)
          .where(scope(insuranceCoverage, vehicleId))
          .orderBy(insuranceCoverage.title),
        db
          .select()
          .from(documentObligation)
          .where(scope(documentObligation, vehicleId))
          .orderBy(
            desc(documentObligation.year),
            documentObligation.dueOn,
            documentObligation.id,
          ),
        db
          .select()
          .from(compliancePayment)
          .where(scope(compliancePayment, vehicleId))
          .orderBy(compliancePayment.number),
        db
          .select()
          .from(insuranceClaim)
          .where(scope(insuranceClaim, vehicleId))
          .orderBy(desc(insuranceClaim.day)),
        includeReferences
          ? db
              .select({
                id: maintenanceService.id,
                title: maintenanceService.title,
                day: maintenanceService.day,
              })
              .from(maintenanceService)
              .where(scope(maintenanceService, vehicleId))
              .orderBy(desc(maintenanceService.day))
          : [],
        includeReferences
          ? db
              .select({
                id: financeEntry.id,
                title: financeEntry.description,
                day: financeEntry.occurredOn,
              })
              .from(financeEntry)
              .where(
                and(
                  scope(financeEntry, vehicleId),
                  eq(financeEntry.kind, "expense"),
                ),
              )
              .orderBy(desc(financeEntry.occurredOn))
          : [],
      ]);
      return {
        policies,
        coverages,
        obligations,
        payments,
        claims,
        services,
        expenses,
      };
    },
    save({ requestId, ...cmd }: ReturnType<typeof insuranceInput>) {
      const { vehicleId, id } = cmd;
      const recordId = id ?? requestId;
      const base = { id: recordId, ownerId, vehicleId };
      return financeOperationTransaction(
        db,
        ownerId,
        requestId,
        { scope: "insurance", ...cmd },
        async (tx) => {
          const [car] = await tx
            .select()
            .from(vehicle)
            .where(and(eq(vehicle.ownerId, ownerId), eq(vehicle.id, vehicleId)))
            .for("update");
          if (!car || car.status === "planned") throw unavailable();
          const audit = async (previous: object) =>
            tx
              .update(financeOperation)
              .set({ previous: { ...previous, reason: cmd.reason } })
              .where(
                and(
                  eq(financeOperation.ownerId, ownerId),
                  eq(financeOperation.id, requestId),
                ),
              );
          const check = (old: { revision: number } | undefined) => {
            if (id && (!old || old.revision !== cmd.revision))
              throw unavailable();
          };
          const findPolicy = async (policyId: string) =>
            (
              await tx
                .select()
                .from(insurancePolicy)
                .where(key(insurancePolicy, vehicleId, policyId))
            )[0];
          if (cmd.action === "policy") {
            const where = key(insurancePolicy, vehicleId, recordId);
            const [old] = await tx.select().from(insurancePolicy).where(where);
            check(old);
            if (
              car.soldOn &&
              cmd.values.startsOn !== old?.startsOn &&
              cmd.values.startsOn > car.soldOn
            )
              throw new InputError(
                "A vigência começa após a venda do veículo.",
              );
            if (old) {
              const claims = await tx
                .select({ day: insuranceClaim.day })
                .from(insuranceClaim)
                .where(
                  and(
                    scope(insuranceClaim, vehicleId),
                    eq(insuranceClaim.policyId, old.id),
                  ),
                );
              if (claims.some(({ day }) => !withinPolicy(day, cmd.values)))
                throw new InputError(
                  "A alteração deixaria sinistros vinculados fora da vigência informada.",
                );
              if (cmd.values.method === "single") {
                const rows = await tx
                  .select({ number: compliancePayment.number })
                  .from(compliancePayment)
                  .where(
                    and(
                      scope(compliancePayment, vehicleId),
                      eq(compliancePayment.policyId, old.id),
                    ),
                  )
                  .limit(2);
                if (rows.length > 1 || (rows[0] && rows[0].number !== 1))
                  throw new InputError(
                    "A apólice já tem parcelas cadastradas.",
                  );
              }
              await tx
                .update(insurancePolicy)
                .set({ ...cmd.values, revision: old.revision + 1 })
                .where(where);
              await audit({ policy: old });
            } else
              await tx
                .insert(insurancePolicy)
                .values({ ...base, ...cmd.values });
            return;
          }
          if (cmd.action === "obligation") {
            const where = key(documentObligation, vehicleId, recordId);
            const [old] = await tx
              .select()
              .from(documentObligation)
              .where(where);
            check(old);
            if (old) {
              await tx
                .update(documentObligation)
                .set({ ...cmd.values, revision: old.revision + 1 })
                .where(where);
              await audit({ obligation: old });
            } else
              await tx
                .insert(documentObligation)
                .values({ ...base, ...cmd.values });
            return;
          }
          if (cmd.action === "coverage") {
            const where = key(insuranceCoverage, vehicleId, recordId);
            const [old] = await tx
              .select()
              .from(insuranceCoverage)
              .where(where);
            check(old);
            if (
              !(await findPolicy(cmd.values.policyId)) ||
              (old && old.policyId !== cmd.values.policyId)
            )
              throw unavailable();
            if (old) {
              await tx
                .update(insuranceCoverage)
                .set({ ...cmd.values, revision: old.revision + 1 })
                .where(where);
              await audit({ coverage: old });
            } else
              await tx
                .insert(insuranceCoverage)
                .values({ ...base, ...cmd.values });
            return;
          }
          if (cmd.action === "claim") {
            const where = key(insuranceClaim, vehicleId, recordId);
            const [old] = await tx.select().from(insuranceClaim).where(where);
            check(old);
            const { policyId, serviceId, expenseId, day } = cmd.values;
            if (car.acquiredOn && day < car.acquiredOn)
              throw new InputError(
                "A ocorrência é anterior à aquisição do veículo.",
              );
            if (car.soldOn && day > car.soldOn)
              throw new InputError(
                "A ocorrência é posterior à venda do veículo.",
              );
            if (policyId) {
              const policy = await findPolicy(policyId);
              if (!policy) throw unavailable();
              if (!withinPolicy(day, policy))
                throw new InputError(
                  "A ocorrência não está no período informado da apólice.",
                );
            }
            if (
              serviceId &&
              !(
                await tx
                  .select({ id: maintenanceService.id })
                  .from(maintenanceService)
                  .where(key(maintenanceService, vehicleId, serviceId))
              ).length
            )
              throw unavailable();
            if (
              expenseId &&
              !(
                await tx
                  .select({ id: financeEntry.id })
                  .from(financeEntry)
                  .where(
                    and(
                      key(financeEntry, vehicleId, expenseId),
                      eq(financeEntry.kind, "expense"),
                    ),
                  )
              ).length
            )
              throw unavailable();
            if (old) {
              await tx
                .update(insuranceClaim)
                .set({ ...cmd.values, revision: old.revision + 1 })
                .where(where);
              await audit({ claim: old });
            } else
              await tx
                .insert(insuranceClaim)
                .values({ ...base, ...cmd.values });
            return;
          }
          if (cmd.action !== "payment") return;
          const values = cmd.values;
          const where = key(compliancePayment, vehicleId, recordId);
          const [old] = await tx.select().from(compliancePayment).where(where);
          check(old);
          if (
            old &&
            (old.policyId !== values.policyId ||
              old.obligationId !== values.obligationId)
          )
            throw unavailable();
          const policy = values.policyId
            ? await findPolicy(values.policyId)
            : undefined;
          const obligation = values.obligationId
            ? (
                await tx
                  .select()
                  .from(documentObligation)
                  .where(
                    key(documentObligation, vehicleId, values.obligationId),
                  )
              )[0]
            : undefined;
          if (!policy && !obligation) throw unavailable();
          if (policy?.method === "single" && values.number !== 1)
            throw new InputError(
              "Apólices à vista usam um único pagamento de número 1.",
            );
          const [sameNumber] = await tx
            .select({ id: compliancePayment.id })
            .from(compliancePayment)
            .where(
              and(
                scope(compliancePayment, vehicleId),
                policy
                  ? eq(compliancePayment.policyId, policy.id)
                  : eq(compliancePayment.obligationId, obligation!.id),
                eq(compliancePayment.number, values.number),
              ),
            );
          if (sameNumber && sameNumber.id !== recordId)
            throw new InputError("Já existe um pagamento com esse número.");
          const chargeKey = and(
            scope(financeEntry, vehicleId),
            eq(financeEntry.compliancePaymentId, recordId),
          );
          const [expense] = await tx
            .select()
            .from(financeEntry)
            .where(chargeKey);
          if (old) {
            await tx
              .update(compliancePayment)
              .set({ ...values, revision: old.revision + 1 })
              .where(where);
            await audit({ payment: old, finance: expense ?? null });
          } else
            await tx.insert(compliancePayment).values({ ...base, ...values });
          if (
            values.paidOn &&
            values.paidCents !== null &&
            values.paidCents > 0
          ) {
            const category = policy ? "insurance" : "documentation";
            const charge = {
              cents: values.paidCents,
              occurredOn: values.paidOn,
              description:
                (policy ? "Seguro · " + policy.insurer : obligation!.title) +
                " · " +
                values.number,
              notes: values.notes,
            };
            if (
              !expense ||
              expense.cents !== charge.cents ||
              expense.occurredOn !== charge.occurredOn
            )
              await preventDuplicateExpense(
                tx,
                ownerId,
                vehicleId,
                charge.occurredOn,
                charge.cents,
                true,
                category,
              );
            if (expense)
              await tx
                .update(financeEntry)
                .set({ ...charge, revision: expense.revision + 1 })
                .where(chargeKey);
            else
              await tx.insert(financeEntry).values({
                ...base,
                ...charge,
                kind: "expense",
                category,
                operationId: requestId,
                compliancePaymentId: recordId,
              });
          } else if (expense) {
            await preventRemovingClaimExpense(tx, expense);
            await tx.delete(financeEntry).where(chargeKey);
          }
        },
      );
    },
  };
}
