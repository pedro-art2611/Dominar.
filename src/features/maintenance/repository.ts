import { and, desc, eq, sql } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";
import type { connectDatabase } from "../../lib/db/connection.ts";
import {
  financeEntry,
  financeOperation,
  maintenancePlan,
  maintenanceService,
  maintenanceServiceComponent,
  vehicle,
  vehicleComponent,
  vehicleUsage,
} from "../../lib/db/schema.ts";
import { InputError } from "../acquisition/input.ts";
import {
  financeOperationTransaction,
  preventDuplicateExpense,
  preventRemovingClaimExpense,
} from "../finance/repository.ts";
import { validReading } from "../usage/model.ts";
import type { maintenanceInput } from "./input.ts";

type Database = ReturnType<typeof connectDatabase>["db"];
const unavailable = () =>
  new InputError("Registro indisponível ou alterado. Atualize a página.");

type Installation = Pick<
  typeof vehicleComponent.$inferSelect,
  "installedOn" | "installedKm" | "retiredOn"
>;

function checkComponentHistory(
  part: Installation,
  endKm: number | null,
  day: string,
  km: number | null,
) {
  if (
    (part.installedOn && day < part.installedOn) ||
    (part.retiredOn && day > part.retiredOn) ||
    (km !== null && part.installedKm !== null && km < part.installedKm) ||
    (km !== null && endKm !== null && km > endKm)
  )
    throw new InputError("A operação conflita com o histórico do componente.");
}

export function maintenanceRepository(db: Database, ownerId: string) {
  function scope(
    t: { ownerId: PgColumn; vehicleId: PgColumn },
    vehicleId: string,
  ) {
    return and(eq(t.ownerId, ownerId), eq(t.vehicleId, vehicleId));
  }
  return {
    async list(vehicleId: string) {
      const [plans, services, components, links] = await Promise.all([
        db
          .select()
          .from(maintenancePlan)
          .where(scope(maintenancePlan, vehicleId))
          .orderBy(
            maintenancePlan.dueOn,
            maintenancePlan.dueKm,
            maintenancePlan.id,
          ),
        db
          .select({ record: maintenanceService, km: vehicleUsage.km })
          .from(maintenanceService)
          .leftJoin(
            vehicleUsage,
            and(
              eq(vehicleUsage.maintenanceId, maintenanceService.id),
              eq(vehicleUsage.ownerId, maintenanceService.ownerId),
              eq(vehicleUsage.vehicleId, maintenanceService.vehicleId),
            ),
          )
          .where(scope(maintenanceService, vehicleId))
          .orderBy(
            desc(maintenanceService.day),
            sql`${vehicleUsage.km} desc nulls last`,
            maintenanceService.id,
          ),
        db
          .select()
          .from(vehicleComponent)
          .where(scope(vehicleComponent, vehicleId))
          .orderBy(vehicleComponent.title, vehicleComponent.id),
        db
          .select()
          .from(maintenanceServiceComponent)
          .where(scope(maintenanceServiceComponent, vehicleId)),
      ]);
      return {
        plans,
        services: services.map(({ record, km }) => ({
          ...record,
          km,
          componentIds: links
            .filter((row) => row.serviceId === record.id)
            .map((row) => row.componentId),
        })),
        components,
      };
    },
    save({ requestId, ...cmd }: ReturnType<typeof maintenanceInput>) {
      const { vehicleId, id } = cmd;
      return financeOperationTransaction(
        db,
        ownerId,
        requestId,
        { scope: "maintenance", ...cmd },
        async (tx) => {
          const [car] = await tx
            .select()
            .from(vehicle)
            .where(and(eq(vehicle.ownerId, ownerId), eq(vehicle.id, vehicleId)))
            .for("update");
          if (!car || car.status === "planned") throw unavailable();
          const recordId = id ?? requestId;
          const common = { id: recordId, ownerId, vehicleId };
          const audit = async (value: object) => {
            await tx
              .update(financeOperation)
              .set({ previous: { ...value, reason: cmd.reason } })
              .where(
                and(
                  eq(financeOperation.ownerId, ownerId),
                  eq(financeOperation.id, requestId),
                ),
              );
          };
          const componentRows = () =>
            tx
              .select()
              .from(vehicleComponent)
              .where(scope(vehicleComponent, vehicleId));
          const checkRevision = (row: { revision: number } | undefined) => {
            if (id && (!row || row.revision !== cmd.revision))
              throw unavailable();
          };
          if (cmd.action === "plan" || cmd.action === "cancel") {
            const key = and(
              scope(maintenancePlan, vehicleId),
              eq(maintenancePlan.id, recordId),
            );
            const [old] = await tx.select().from(maintenancePlan).where(key);
            checkRevision(old);
            if (cmd.action === "cancel") {
              if (!old || old.cancelled) throw unavailable();
              await tx
                .update(maintenancePlan)
                .set({ cancelled: true, revision: old.revision + 1 })
                .where(key);
              await audit({ plan: old });
            } else {
              if (car.status === "sold" || old?.cancelled) throw unavailable();
              if (
                cmd.values.componentId &&
                !(await componentRows()).some(
                  (row) => row.id === cmd.values.componentId,
                )
              )
                throw unavailable();
              if (old) {
                if (
                  cmd.values.intervalKm === null &&
                  cmd.values.intervalMonths === null
                ) {
                  const linked = await tx
                    .select({ id: maintenanceService.id })
                    .from(maintenanceService)
                    .where(
                      and(
                        scope(maintenanceService, vehicleId),
                        eq(maintenanceService.planId, old.id),
                      ),
                    )
                    .limit(2);
                  if (linked.length > 1)
                    throw new InputError(
                      "Um plano com mais de um serviço precisa permanecer recorrente.",
                    );
                }
                await tx
                  .update(maintenancePlan)
                  .set({ ...cmd.values, revision: old.revision + 1 })
                  .where(key);
                await audit({ plan: old });
              } else
                await tx
                  .insert(maintenancePlan)
                  .values({ ...common, ...cmd.values });
            }
            return;
          }
          if (cmd.action === "component" || cmd.action === "replace") {
            const rows = await componentRows();
            const old = rows.find((row) => row.id === id);
            checkRevision(old);
            const values = cmd.values;
            if (
              (!old && car.status === "sold") ||
              (car.soldOn &&
                values.installedOn &&
                values.installedOn > car.soldOn)
            )
              throw unavailable();
            const previous = rows.find((row) => row.id === old?.previousId);
            const key = and(
              scope(vehicleComponent, vehicleId),
              eq(vehicleComponent.id, recordId),
            );
            const checkLinked = async (
              partId: string,
              period: Installation,
              endKm: number | null,
            ) => {
              const links = await tx
                .select({ day: maintenanceService.day, km: vehicleUsage.km })
                .from(maintenanceServiceComponent)
                .innerJoin(
                  maintenanceService,
                  eq(
                    maintenanceService.id,
                    maintenanceServiceComponent.serviceId,
                  ),
                )
                .leftJoin(
                  vehicleUsage,
                  eq(vehicleUsage.maintenanceId, maintenanceService.id),
                )
                .where(
                  and(
                    scope(maintenanceServiceComponent, vehicleId),
                    eq(maintenanceServiceComponent.componentId, partId),
                  ),
                );
              for (const { day, km } of links)
                checkComponentHistory(period, endKm, day, km);
            };
            if (cmd.action === "replace") {
              if (
                !old ||
                old.retiredOn ||
                car.status === "sold" ||
                !values.installedOn ||
                (old.installedOn && values.installedOn < old.installedOn) ||
                (old.installedKm !== null &&
                  values.installedKm !== null &&
                  values.installedKm < old.installedKm)
              )
                throw new InputError(
                  "Confira se a substituição é posterior à instalação do componente.",
                );
              await checkLinked(
                old.id,
                { ...old, retiredOn: values.installedOn },
                values.installedKm,
              );
              await tx
                .update(vehicleComponent)
                .set({
                  retiredOn: values.installedOn,
                  revision: old.revision + 1,
                })
                .where(key);
              await tx.insert(vehicleComponent).values({
                ...common,
                ...values,
                id: requestId,
                previousId: old.id,
              });
              await audit({ component: old });
            } else if (old) {
              const next = rows.find((row) => row.previousId === old.id);
              if (
                (old.retiredOn &&
                  values.installedOn &&
                  values.installedOn > old.retiredOn) ||
                (previous?.retiredOn &&
                  values.installedOn !== previous.retiredOn) ||
                (next?.installedKm != null &&
                  values.installedKm !== null &&
                  values.installedKm > next.installedKm) ||
                (previous?.installedKm != null &&
                  values.installedKm !== null &&
                  values.installedKm < previous.installedKm)
              )
                throw new InputError(
                  "A instalação conflita com o histórico de substituições.",
                );
              await checkLinked(
                old.id,
                { ...old, ...values },
                next?.installedKm ?? null,
              );
              if (previous && old.installedKm !== values.installedKm)
                await checkLinked(previous.id, previous, values.installedKm);
              await tx
                .update(vehicleComponent)
                .set({ ...values, revision: old.revision + 1 })
                .where(key);
              await audit({ component: old });
            } else
              await tx
                .insert(vehicleComponent)
                .values({ ...common, ...values });
            return;
          }
          if (cmd.action !== "service") return;
          const { values, km, componentIds } = cmd;
          const key = and(
            scope(maintenanceService, vehicleId),
            eq(maintenanceService.id, recordId),
          );
          const [old] = await tx.select().from(maintenanceService).where(key);
          checkRevision(old);
          if (car.soldOn && values.day > car.soldOn)
            throw new InputError("O serviço é posterior à venda do veículo.");
          if (values.planId) {
            const [plan] = await tx
              .select()
              .from(maintenancePlan)
              .where(
                and(
                  scope(maintenancePlan, vehicleId),
                  eq(maintenancePlan.id, values.planId),
                ),
              );
            if (!plan || (plan.cancelled && old?.planId !== plan.id))
              throw unavailable();
            if (plan.intervalKm === null && plan.intervalMonths === null) {
              const linked = await tx
                .select({ id: maintenanceService.id })
                .from(maintenanceService)
                .where(
                  and(
                    scope(maintenanceService, vehicleId),
                    eq(maintenanceService.planId, plan.id),
                  ),
                );
              if (linked.some((row) => row.id !== id))
                throw new InputError("Esta manutenção já foi realizada.");
            }
          }
          const components = await componentRows();
          for (const partId of componentIds) {
            const part = components.find((row) => row.id === partId);
            if (!part) throw unavailable();
            const next = components.find((row) => row.previousId === part.id);
            checkComponentHistory(
              part,
              next?.installedKm ?? null,
              values.day,
              km,
            );
          }
          const readingKey = and(
            scope(vehicleUsage, vehicleId),
            eq(vehicleUsage.maintenanceId, recordId),
          );
          const history = await tx
            .select()
            .from(vehicleUsage)
            .where(scope(vehicleUsage, vehicleId));
          const oldReading = history.find(
            (row) => row.maintenanceId === recordId,
          );
          if (
            km !== null &&
            !validReading(
              {
                kind: "manual",
                day: values.day,
                time: null,
                km,
                quantity: null,
                full: null,
                cents: null,
                costKind: null,
              },
              history.filter((row) => row !== oldReading),
              { km: car.initialOdometerKm, day: car.acquiredOn },
            )
          )
            throw new InputError(
              "A quilometragem não respeita a sequência do odômetro.",
            );
          const chargeKey = and(
            eq(financeEntry.ownerId, ownerId),
            eq(financeEntry.vehicleId, vehicleId),
            eq(financeEntry.maintenanceId, recordId),
          );
          const [oldExpense] = await tx
            .select()
            .from(financeEntry)
            .where(chargeKey);
          const linkKey = and(
            scope(maintenanceServiceComponent, vehicleId),
            eq(maintenanceServiceComponent.serviceId, recordId),
          );
          if (old) {
            const oldLinks = await tx
              .select()
              .from(maintenanceServiceComponent)
              .where(linkKey);
            await audit({
              service: old,
              reading: oldReading ?? null,
              finance: oldExpense ?? null,
              components: oldLinks.map((row) => row.componentId),
            });
            await tx
              .update(maintenanceService)
              .set({ ...values, revision: old.revision + 1 })
              .where(key);
            await tx.delete(maintenanceServiceComponent).where(linkKey);
          } else
            await tx
              .insert(maintenanceService)
              .values({ ...common, ...values });
          if (componentIds.length)
            await tx.insert(maintenanceServiceComponent).values(
              componentIds.map((componentId) => ({
                ownerId,
                vehicleId,
                componentId,
                serviceId: recordId,
              })),
            );
          if (km !== null) {
            const reading = { day: values.day, km, notes: values.notes };
            if (oldReading)
              await tx
                .update(vehicleUsage)
                .set({ ...reading, revision: oldReading.revision + 1 })
                .where(readingKey);
            else
              await tx.insert(vehicleUsage).values({
                ...common,
                ...reading,
                maintenanceId: recordId,
                kind: "manual",
              });
          } else if (oldReading)
            await tx.delete(vehicleUsage).where(readingKey);
          if (values.paidCents !== null && values.paidCents > 0) {
            const expense = {
              cents: values.paidCents,
              description: values.title,
              occurredOn: values.day,
              notes: values.notes,
            };
            if (
              !oldExpense ||
              oldExpense.cents !== expense.cents ||
              oldExpense.occurredOn !== expense.occurredOn
            )
              await preventDuplicateExpense(
                tx,
                ownerId,
                vehicleId,
                expense.occurredOn,
                expense.cents,
                true,
                "maintenance",
              );
            if (oldExpense)
              await tx
                .update(financeEntry)
                .set({ ...expense, revision: oldExpense.revision + 1 })
                .where(chargeKey);
            else
              await tx.insert(financeEntry).values({
                ...common,
                ...expense,
                maintenanceId: recordId,
                operationId: requestId,
                category: "maintenance",
                kind: "expense",
              });
          } else if (oldExpense) {
            await preventRemovingClaimExpense(tx, oldExpense);
            await tx.delete(financeEntry).where(chargeKey);
          }
        },
      );
    },
  };
}
