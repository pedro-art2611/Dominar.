import { validReading } from "../usage/model.ts";
import { createHash } from "node:crypto";
import { and, desc, eq, gte, isNotNull, isNull, lte } from "drizzle-orm";
import type { connectDatabase } from "../../lib/db/connection.ts";
import {
  acquisitionItem,
  acquisitionPlan,
  equipment,
  financeEntry,
  financeLoan,
  financeOperation,
  financeReserve,
  garageSelection,
  insuranceClaim,
  vehicleUsage,
  user,
  vehicle,
} from "../../lib/db/schema.ts";
import { InputError } from "../acquisition/input.ts";
import { MAX_CENTS } from "../acquisition/model.ts";
import type { FinanceCommand } from "./input.ts";
import {
  financeToday,
  staysFunded,
  summarizeFinance,
  type FinanceKind,
} from "./model.ts";
import { isVehicleId } from "../garage/model.ts";
import {
  claimOutsideOwnership,
  saleHistoryConflict,
} from "../garage/repository.ts";

type Database = ReturnType<typeof connectDatabase>["db"];
type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];
type LinkedExpenseCategory =
  "fuel" | "maintenance" | "insurance" | "documentation";

function isLinkedExpenseCategory(
  value: string | null | undefined,
): value is LinkedExpenseCategory {
  return (
    value === "fuel" ||
    value === "maintenance" ||
    value === "insurance" ||
    value === "documentation"
  );
}

export async function preventDuplicateExpense(
  tx: Transaction,
  ownerId: string,
  vehicleId: string,
  day: string,
  cents: number,
  fromOrigin: boolean,
  category: LinkedExpenseCategory = "fuel",
) {
  const source =
    category === "fuel"
      ? financeEntry.usageId
      : category === "maintenance"
        ? financeEntry.maintenanceId
        : financeEntry.compliancePaymentId;
  const [match] = await tx
    .select({ id: financeEntry.id })
    .from(financeEntry)
    .where(
      and(
        eq(financeEntry.ownerId, ownerId),
        eq(financeEntry.vehicleId, vehicleId),
        eq(financeEntry.kind, "expense"),
        eq(financeEntry.category, category),
        eq(financeEntry.occurredOn, day),
        eq(financeEntry.cents, cents),
        fromOrigin ? isNull(source) : isNotNull(source),
      ),
    )
    .limit(1);
  if (match)
    throw new InputError(
      category === "maintenance"
        ? "Possível duplicidade: confira a despesa de manutenção já lançada para este veículo, data e valor."
        : category === "fuel"
          ? "Possível duplicidade: confira o gasto de combustível ou energia já lançado para este veículo, data e valor."
          : "Possível duplicidade: confira o pagamento de seguro ou documentação para este veículo, data e valor.",
    );
}

export async function preventRemovingClaimExpense(
  tx: Transaction,
  expense: { ownerId: string; id: string },
) {
  const [claim] = await tx
    .select({ id: insuranceClaim.id })
    .from(insuranceClaim)
    .where(
      and(
        eq(insuranceClaim.ownerId, expense.ownerId),
        eq(insuranceClaim.expenseId, expense.id),
      ),
    )
    .limit(1);
  if (claim)
    throw new InputError(
      "Remova o vínculo no sinistro antes de estornar esta despesa.",
    );
}

export type FinanceEntry = typeof financeEntry.$inferSelect;
type NewEntry = Omit<
  typeof financeEntry.$inferInsert,
  "ownerId" | "operationId"
>;
type EntryFields = Pick<
  FinanceEntry,
  "cents" | "occurredOn" | "description" | "notes"
>;
export type FinanceFilters = {
  from?: string;
  to?: string;
  vehicleId?: string;
  kind?: FinanceKind;
};
const unavailable = () =>
  new InputError("Registro indisponível para esta operação.");
const entryFields = ({
  cents,
  occurredOn,
  description,
  notes,
}: EntryFields) => ({ cents, occurredOn, description, notes });

export function financeRepository(db: Database, ownerId: string) {
  const entries = eq(financeEntry.ownerId, ownerId);
  const loans = eq(financeLoan.ownerId, ownerId);
  const reserves = eq(financeReserve.ownerId, ownerId);
  const vehicleKey = (id: string) =>
    and(eq(vehicle.ownerId, ownerId), eq(vehicle.id, id));
  const equipmentKey = (id: string) =>
    and(eq(equipment.ownerId, ownerId), eq(equipment.id, id));
  const entryKey = (id: string) => and(entries, eq(financeEntry.id, id));

  async function getVehicle(tx: Transaction, id: string) {
    const [row] = await tx
      .select()
      .from(vehicle)
      .where(vehicleKey(id))
      .for("update");
    if (!row) throw unavailable();
    return row;
  }

  async function getPlan(tx: Transaction, id: string) {
    const [row] = await tx
      .select()
      .from(acquisitionPlan)
      .where(
        and(eq(acquisitionPlan.ownerId, ownerId), eq(acquisitionPlan.id, id)),
      )
      .for("update");
    if (!row || row.status === "cancelled") throw unavailable();
    return row;
  }

  async function getEquipment(tx: Transaction, id: string) {
    const [row] = await tx
      .select()
      .from(equipment)
      .where(equipmentKey(id))
      .for("update");
    if (!row) throw unavailable();
    return row;
  }

  const journal = (filters: FinanceFilters = {}) =>
    db
      .select()
      .from(financeEntry)
      .where(
        and(
          entries,
          filters.vehicleId
            ? eq(financeEntry.vehicleId, filters.vehicleId)
            : undefined,
          filters.from ? gte(financeEntry.occurredOn, filters.from) : undefined,
          filters.to ? lte(financeEntry.occurredOn, filters.to) : undefined,
          filters.kind ? eq(financeEntry.kind, filters.kind) : undefined,
        ),
      )
      .orderBy(
        desc(financeEntry.occurredOn),
        desc(financeEntry.createdAt),
        desc(financeEntry.id),
      );

  async function validateLoan(tx: Transaction, id: string) {
    const [loan] = await tx
      .select()
      .from(financeLoan)
      .where(and(loans, eq(financeLoan.id, id)));
    if (!loan) throw unavailable();
    const history = await tx
      .select()
      .from(financeEntry)
      .where(and(entries, eq(financeEntry.loanId, id)));
    const { totals } = summarizeFinance(history);
    if (history.some((entry) => entry.occurredOn < loan.contractedOn))
      throw new InputError(
        "A movimentação precisa ocorrer a partir da data do contrato.",
      );
    if (totals.loan_receipt > loan.contractedCents)
      throw new InputError("O valor recebido supera o principal contratado.");
    if (!staysFunded(history, "loan_receipt", "loan_principal"))
      throw new InputError(
        "A amortização supera o principal disponível na data informada.",
      );
    if (
      history.some(
        (row) =>
          row.kind === "loan_interest" &&
          !history.some(
            (receipt) =>
              receipt.kind === "loan_receipt" &&
              receipt.occurredOn <= row.occurredOn,
          ),
      )
    )
      throw new InputError(
        "Registre o recebimento do empréstimo antes do pagamento de juros.",
      );
  }

  async function validateReserve(tx: Transaction, id: string) {
    const history = await tx
      .select()
      .from(financeEntry)
      .where(and(entries, eq(financeEntry.reserveId, id)));
    if (!staysFunded(history, "reserve_deposit", "reserve_withdrawal"))
      throw new InputError(
        "A retirada supera o saldo da reserva na data informada.",
      );
  }

  async function syncVehicle(
    tx: Transaction,
    id: string,
    kind: "vehicle_purchase" | "vehicle_sale",
    occurredOn: string,
  ) {
    const row = await getVehicle(tx, id);
    if (kind === "vehicle_sale") {
      const conflict = await saleHistoryConflict(tx, ownerId, id, occurredOn);
      if (conflict) throw new InputError(conflict);
    }
    if (kind === "vehicle_purchase") {
      if (
        await claimOutsideOwnership(tx, ownerId, id, occurredOn, "acquisition")
      )
        throw new InputError("A compra conflita com o histórico de sinistros.");
      const usage = await tx
        .select()
        .from(vehicleUsage)
        .where(
          and(
            eq(vehicleUsage.ownerId, ownerId),
            eq(vehicleUsage.vehicleId, id),
          ),
        );
      if (
        usage.some(
          (entry) =>
            !validReading(entry, [], {
              km: row.initialOdometerKm,
              day: occurredOn,
            }),
        )
      )
        throw new InputError(
          "A data da movimentação conflita com o histórico de utilização.",
        );
      if (row.soldOn && occurredOn > row.soldOn)
        throw new InputError("A compra precisa anteceder a venda.");
      await tx
        .update(vehicle)
        .set({
          acquiredOn: occurredOn,
          status: row.status === "planned" ? "active" : row.status,
          updatedAt: new Date(),
        })
        .where(vehicleKey(id));
    } else {
      if (
        row.status === "planned" ||
        (row.acquiredOn && occurredOn < row.acquiredOn)
      )
        throw new InputError(
          "Registre a venda de um veículo adquirido, a partir da data de aquisição.",
        );
      await tx
        .update(vehicle)
        .set({ soldOn: occurredOn, status: "sold", updatedAt: new Date() })
        .where(vehicleKey(id));
      await tx
        .delete(garageSelection)
        .where(
          and(
            eq(garageSelection.ownerId, ownerId),
            eq(garageSelection.vehicleId, id),
          ),
        );
    }
  }

  async function syncEquipment(
    tx: Transaction,
    row: typeof equipment.$inferSelect,
    fields: EntryFields,
  ) {
    await tx
      .update(equipment)
      .set({
        acquiredOn: fields.occurredOn,
        acquiredCents:
          fields.cents % row.quantity === 0
            ? fields.cents / row.quantity
            : null,
        status: row.status === "planned" ? "owned" : row.status,
      })
      .where(equipmentKey(row.id));
  }

  async function apply(
    tx: Transaction,
    operationId: string,
    command: FinanceCommand,
  ) {
    const insert = async (entry: NewEntry) => {
      if (
        entry.kind === "expense" &&
        isLinkedExpenseCategory(entry.category) &&
        entry.vehicleId
      )
        await preventDuplicateExpense(
          tx,
          ownerId,
          entry.vehicleId,
          entry.occurredOn,
          entry.cents,
          false,
          entry.category,
        );
      await tx.insert(financeEntry).values({ ...entry, ownerId, operationId });
    };
    switch (command.action) {
      case "expense": {
        let vehicleId = command.vehicleId;
        if (command.planId) {
          const plan = await getPlan(tx, command.planId);
          if (vehicleId && vehicleId !== plan.vehicleId) throw unavailable();
          vehicleId = plan.vehicleId;
          if (command.itemId) {
            const [item] = await tx
              .select()
              .from(acquisitionItem)
              .where(
                and(
                  eq(acquisitionItem.ownerId, ownerId),
                  eq(acquisitionItem.planId, plan.id),
                  eq(acquisitionItem.id, command.itemId),
                ),
              );
            if (
              !item ||
              item.equipmentId ||
              item.status === "excluded" ||
              ["acquisition", "reserve"].includes(item.category)
            )
              throw new InputError(
                "Escolha um item operacional do planejamento.",
              );
          }
        } else if (command.itemId) throw unavailable();
        if (vehicleId) await getVehicle(tx, vehicleId);
        await insert({
          ...entryFields(command),
          kind: "expense",
          category: command.category,
          vehicleId,
          planId: command.planId,
          itemId: command.itemId,
        });
        break;
      }
      case "vehicle_purchase":
      case "vehicle_sale": {
        const { action, vehicleId } = command;
        const planId = action === "vehicle_purchase" ? command.planId : null;
        if (planId && (await getPlan(tx, planId)).vehicleId !== vehicleId)
          throw unavailable();
        await syncVehicle(tx, vehicleId, action, command.occurredOn);
        await insert({
          ...entryFields(command),
          kind: action,
          vehicleId,
          planId,
        });
        break;
      }
      case "equipment_purchase": {
        const plan = command.planId
          ? await getPlan(tx, command.planId)
          : undefined;
        const row = await getEquipment(tx, command.equipmentId);
        let itemId: string | null = null;
        if (plan) {
          const [item] = await tx
            .select()
            .from(acquisitionItem)
            .where(
              and(
                eq(acquisitionItem.ownerId, ownerId),
                eq(acquisitionItem.planId, plan.id),
                eq(acquisitionItem.equipmentId, row.id),
              ),
            );
          if (
            !item ||
            item.status === "excluded" ||
            (row.vehicleId && row.vehicleId !== plan.vehicleId)
          )
            throw unavailable();
          itemId = item.id;
        }
        await syncEquipment(tx, row, command);
        await insert({
          ...entryFields(command),
          kind: command.action,
          equipmentId: row.id,
          vehicleId: row.vehicleId,
          category:
            row.category === "accessories" ? "accessories" : "equipment",
          planId: plan?.id,
          itemId,
        });
        break;
      }
      case "loan": {
        const {
          vehicleId,
          title,
          creditor,
          contractedCents,
          contractedOn,
          monthlyCents,
          notes,
          receivedCents,
          receivedOn,
        } = command;
        if (vehicleId) await getVehicle(tx, vehicleId);
        if (receivedOn && (!receivedCents || receivedOn > financeToday()))
          throw new InputError(
            "Confira o valor recebido e a data de recebimento.",
          );
        const [loan] = await tx
          .insert(financeLoan)
          .values({
            ownerId,
            vehicleId,
            title,
            creditor,
            contractedCents,
            contractedOn,
            monthlyCents,
            notes,
          })
          .returning();
        if (receivedCents) {
          await insert({
            kind: "loan_receipt",
            description: "Recebimento inicial",
            cents: receivedCents,
            occurredOn: receivedOn ?? contractedOn,
            loanId: loan.id,
            vehicleId,
          });
          await validateLoan(tx, loan.id);
        }
        break;
      }
      case "loan_receipt":
      case "loan_payment": {
        const [loan] = await tx
          .select()
          .from(financeLoan)
          .where(and(loans, eq(financeLoan.id, command.loanId)));
        if (!loan) throw unavailable();
        const { occurredOn, description, notes } = command;
        const base = {
          occurredOn,
          description,
          notes,
          loanId: loan.id,
          vehicleId: loan.vehicleId,
        };
        if (command.action === "loan_receipt")
          await insert({ ...base, kind: "loan_receipt", cents: command.cents });
        else {
          if (command.principal)
            await insert({
              ...base,
              kind: "loan_principal",
              cents: command.principal,
            });
          if (command.interest)
            await insert({
              ...base,
              kind: "loan_interest",
              cents: command.interest,
            });
        }
        await validateLoan(tx, loan.id);
        break;
      }
      case "reserve": {
        const { vehicleId, title, goalCents, monthlyCents, notes } = command;
        if (vehicleId) await getVehicle(tx, vehicleId);
        await tx.insert(financeReserve).values({
          ownerId,
          vehicleId,
          title,
          goalCents,
          monthlyCents,
          notes,
        });
        break;
      }
      case "reserve_deposit":
      case "reserve_withdrawal": {
        const [reserve] = await tx
          .select()
          .from(financeReserve)
          .where(and(reserves, eq(financeReserve.id, command.reserveId)));
        if (!reserve) throw unavailable();
        await insert({
          ...entryFields(command),
          kind: command.action,
          reserveId: reserve.id,
          vehicleId: reserve.vehicleId,
        });
        if (command.action === "reserve_withdrawal" && command.paidCents) {
          if (command.paidCents > command.cents)
            throw new InputError(
              "A despesa vinculada supera o valor retirado.",
            );
          await insert({
            kind: "expense",
            cents: command.paidCents,
            occurredOn: command.occurredOn,
            description: command.paidDescription!,
            category: command.paidCategory,
            vehicleId: reserve.vehicleId,
          });
        }
        await validateReserve(tx, reserve.id);
        break;
      }
      case "correct": {
        const [old] = await tx
          .select()
          .from(financeEntry)
          .where(entryKey(command.id));
        if (!old) throw unavailable();
        if (old.compliancePaymentId)
          throw new InputError("Corrija o pagamento em Seguro e documentação.");
        if (old.maintenanceId)
          throw new InputError(
            "Corrija esta despesa pelo serviço de manutenção.",
          );
        if (old.usageId)
          throw new InputError(
            "Corrija este gasto pelo registro de utilização vinculado.",
          );
        if (old.revision !== command.revision)
          throw new InputError(
            "O lançamento já mudou. Atualize a página antes de corrigi-lo.",
          );
        const fields = entryFields(command);
        if (
          old.kind === "expense" &&
          isLinkedExpenseCategory(old.category) &&
          old.vehicleId &&
          (old.occurredOn !== fields.occurredOn || old.cents !== fields.cents)
        )
          await preventDuplicateExpense(
            tx,
            ownerId,
            old.vehicleId,
            fields.occurredOn,
            fields.cents,
            false,
            old.category,
          );
        if (old.kind === "vehicle_purchase" || old.kind === "vehicle_sale")
          await syncVehicle(tx, old.vehicleId!, old.kind, fields.occurredOn);
        if (old.equipmentId)
          await syncEquipment(
            tx,
            await getEquipment(tx, old.equipmentId),
            fields,
          );
        let movedPartner: FinanceEntry | undefined;
        if (old.kind === "reserve_withdrawal" || old.kind === "expense") {
          const [related] = await tx
            .select()
            .from(financeEntry)
            .where(
              and(
                entries,
                eq(financeEntry.operationId, old.operationId),
                eq(
                  financeEntry.kind,
                  old.kind === "expense" ? "reserve_withdrawal" : "expense",
                ),
              ),
            );
          if (related) {
            if (
              old.kind === "expense"
                ? fields.cents > related.cents
                : fields.cents < related.cents
            )
              throw new InputError(
                "A despesa vinculada precisa caber no valor retirado.",
              );
            if (fields.occurredOn !== related.occurredOn) {
              if (
                related.kind === "expense" &&
                isLinkedExpenseCategory(related.category) &&
                related.vehicleId
              )
                await preventDuplicateExpense(
                  tx,
                  ownerId,
                  related.vehicleId,
                  fields.occurredOn,
                  related.cents,
                  false,
                  related.category,
                );
              await tx
                .update(financeEntry)
                .set({
                  occurredOn: fields.occurredOn,
                  revision: related.revision + 1,
                })
                .where(entryKey(related.id));
              movedPartner = related;
            }
          }
        }
        await tx
          .update(financeEntry)
          .set({ ...fields, revision: old.revision + 1 })
          .where(entryKey(old.id));
        if (old.loanId) await validateLoan(tx, old.loanId);
        const reserveId = old.reserveId ?? movedPartner?.reserveId;
        if (reserveId) await validateReserve(tx, reserveId);
        await tx
          .update(financeOperation)
          .set({
            previous: { ...old, reason: command.reason, linked: movedPartner },
          })
          .where(
            and(
              eq(financeOperation.ownerId, ownerId),
              eq(financeOperation.id, operationId),
            ),
          );
        break;
      }
    }
  }

  return {
    journal,
    async byId(id: string) {
      if (!isVehicleId(id)) return undefined;
      return (await db.select().from(financeEntry).where(entryKey(id)))[0];
    },
    async configuration() {
      const [vehicles, plans, inventory, loanRows, reserveRows, budgetItems] =
        await Promise.all([
          db
            .select()
            .from(vehicle)
            .where(eq(vehicle.ownerId, ownerId))
            .orderBy(vehicle.createdAt),
          db
            .select()
            .from(acquisitionPlan)
            .where(eq(acquisitionPlan.ownerId, ownerId))
            .orderBy(acquisitionPlan.createdAt),
          db
            .select()
            .from(equipment)
            .where(eq(equipment.ownerId, ownerId))
            .orderBy(equipment.createdAt),
          db.select().from(financeLoan).where(loans).orderBy(financeLoan.title),
          db
            .select()
            .from(financeReserve)
            .where(reserves)
            .orderBy(financeReserve.title),
          db
            .select()
            .from(acquisitionItem)
            .where(eq(acquisitionItem.ownerId, ownerId))
            .orderBy(acquisitionItem.createdAt),
        ]);
      return {
        vehicles,
        plans,
        inventory,
        loans: loanRows,
        reserves: reserveRows,
        budgetItems,
      };
    },
    planEntries(planId: string) {
      return db
        .select()
        .from(financeEntry)
        .where(and(entries, eq(financeEntry.planId, planId)));
    },
    async execute(operationId: string, command: FinanceCommand) {
      if (!isVehicleId(operationId))
        throw new InputError("Atualize a página antes de enviar a operação.");
      if (
        typeof command.occurredOn === "string" &&
        (command.occurredOn > financeToday() ||
          ("cents" in command &&
            (!Number.isSafeInteger(command.cents) ||
              command.cents < 1 ||
              command.cents > MAX_CENTS)))
      )
        throw new InputError("Confira o valor e a data da movimentação.");
      return financeOperationTransaction(
        db,
        ownerId,
        operationId,
        command,
        (tx) => apply(tx, operationId, command),
      );
    },
  };
}
export function financeOperationTransaction(
  db: Database,
  ownerId: string,
  operationId: string,
  command: unknown,
  mutation: (tx: Transaction) => Promise<void>,
) {
  if (!isVehicleId(operationId))
    throw new InputError("Atualize a página antes de enviar a operação.");
  const fingerprint = createHash("sha256")
    .update(JSON.stringify(command))
    .digest("hex");
  return db.transaction(async (tx) => {
    // Serializa validações de saldo da conta sem bloquear as referências de suas chaves estrangeiras.
    const [owner] = await tx
      .select({ id: user.id })
      .from(user)
      .where(eq(user.id, ownerId))
      .for("no key update");
    if (!owner) throw unavailable();
    const key = and(
      eq(financeOperation.ownerId, ownerId),
      eq(financeOperation.id, operationId),
    );
    const [previous] = await tx.select().from(financeOperation).where(key);
    if (previous) {
      if (previous.fingerprint !== fingerprint)
        throw new InputError(
          "Este envio já foi processado. Atualize a página para registrar outra operação.",
        );
      return "replayed" as const;
    }
    await tx
      .insert(financeOperation)
      .values({ ownerId, id: operationId, fingerprint });
    await mutation(tx);
    return "created" as const;
  });
}
