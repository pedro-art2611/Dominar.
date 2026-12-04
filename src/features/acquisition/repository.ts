import { and, asc, desc, eq } from "drizzle-orm";
import {
  acquisitionItem,
  acquisitionOffer,
  acquisitionPlan,
  acquisitionStep,
  equipment,
  financeEntry,
  vehicle,
} from "../../lib/db/schema.ts";
import type { connectDatabase } from "../../lib/db/connection.ts";
import { isVehicleId, vehicleTitle } from "../garage/model.ts";
import {
  InputError,
  type parseBudgetItem,
  type parseEquipment,
  type parseOffer,
  type parsePlan,
} from "./input.ts";
import { isBudgeted, summarizeBudget } from "./model.ts";

type Database = ReturnType<typeof connectDatabase>["db"];
type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

const inaccessible = () =>
  new InputError("O registro não está disponível nesta conta.");

export function acquisitionRepository(db: Database, ownerId: string) {
  const planMatch = (id: string) =>
    and(eq(acquisitionPlan.id, id), eq(acquisitionPlan.ownerId, ownerId));
  const offerScope = (planId: string) =>
    and(
      eq(acquisitionOffer.planId, planId),
      eq(acquisitionOffer.ownerId, ownerId),
    );
  const itemScope = (planId: string) =>
    and(
      eq(acquisitionItem.planId, planId),
      eq(acquisitionItem.ownerId, ownerId),
    );
  const stepScope = (planId: string) =>
    and(
      eq(acquisitionStep.planId, planId),
      eq(acquisitionStep.ownerId, ownerId),
    );
  const equipmentMatch = (id: string) =>
    and(eq(equipment.id, id), eq(equipment.ownerId, ownerId));

  async function ownedVehicle(connection: Database | Transaction, id: string) {
    if (!isVehicleId(id)) throw inaccessible();
    const [row] = await connection
      .select({ status: vehicle.status })
      .from(vehicle)
      .where(and(eq(vehicle.id, id), eq(vehicle.ownerId, ownerId)));
    if (!row) throw inaccessible();
    return row;
  }

  function openPlan<T>(
    id: string,
    mutation: (
      tx: Transaction,
      plan: typeof acquisitionPlan.$inferSelect,
    ) => Promise<T>,
  ) {
    if (!isVehicleId(id)) throw inaccessible();
    return db.transaction(async (tx) => {
      const [plan] = await tx
        .select()
        .from(acquisitionPlan)
        .where(planMatch(id))
        .for("update");
      if (!plan) throw inaccessible();
      if (plan.status !== "open")
        throw new InputError("Este planejamento está no histórico.");
      return mutation(tx, plan);
    });
  }

  async function readBudget(connection: Database | Transaction, id: string) {
    const [offers, lines] = await Promise.all([
      connection
        .select()
        .from(acquisitionOffer)
        .where(offerScope(id))
        .orderBy(asc(acquisitionOffer.createdAt)),
      connection
        .select({
          item: acquisitionItem,
          equipmentStatus: equipment.status,
          purchaseId: financeEntry.id,
        })
        .from(acquisitionItem)
        .leftJoin(
          equipment,
          and(
            eq(equipment.id, acquisitionItem.equipmentId),
            eq(equipment.ownerId, ownerId),
          ),
        )
        .leftJoin(
          financeEntry,
          and(
            eq(financeEntry.ownerId, ownerId),
            eq(financeEntry.planId, id),
            eq(financeEntry.equipmentId, acquisitionItem.equipmentId),
          ),
        )
        .where(itemScope(id))
        .orderBy(asc(acquisitionItem.createdAt)),
    ]);
    const items = lines.map(({ item, equipmentStatus, purchaseId }) => ({
      ...item,
      equipmentStatus: purchaseId ? ("planned" as const) : equipmentStatus,
    }));
    return { offers, items, selected: offers.find((offer) => offer.reference) };
  }

  return {
    async vehicles() {
      const rows = await db
        .select({
          id: vehicle.id,
          nickname: vehicle.nickname,
          make: vehicle.make,
          model: vehicle.model,
          status: vehicle.status,
        })
        .from(vehicle)
        .where(eq(vehicle.ownerId, ownerId))
        .orderBy(asc(vehicle.createdAt));
      return rows.map((row) => ({
        id: row.id,
        label: vehicleTitle(row),
        status: row.status,
      }));
    },

    listPlans() {
      return db
        .select()
        .from(acquisitionPlan)
        .where(eq(acquisitionPlan.ownerId, ownerId))
        .orderBy(desc(acquisitionPlan.createdAt));
    },

    listEquipment() {
      return db
        .select()
        .from(equipment)
        .where(eq(equipment.ownerId, ownerId))
        .orderBy(desc(equipment.createdAt));
    },

    async detail(id: string) {
      if (!isVehicleId(id)) return undefined;
      const [plan] = await db
        .select()
        .from(acquisitionPlan)
        .where(planMatch(id));
      if (!plan) return undefined;
      const [budget, steps] = await Promise.all([
        readBudget(db, id),
        db
          .select()
          .from(acquisitionStep)
          .where(stepScope(id))
          .orderBy(asc(acquisitionStep.createdAt), asc(acquisitionStep.id)),
      ]);
      return {
        plan,
        steps,
        ...budget,
        summary:
          plan.closedBudget ??
          summarizeBudget(
            budget.items,
            budget.selected,
            plan.availableCents,
            plan.saleCents,
          ),
      };
    },

    async savePlan(id: string | null, input: ReturnType<typeof parsePlan>) {
      async function validate(tx: Transaction, previous?: string) {
        const desired = await ownedVehicle(tx, input.vehicleId);
        if (desired.status !== "planned" && previous !== input.vehicleId) {
          throw new InputError(
            "Escolha um veículo planejado para a aquisição.",
          );
        }
        if (input.saleVehicleId && input.saleVehicleId !== input.vehicleId) {
          const sale = await ownedVehicle(tx, input.saleVehicleId);
          if (sale.status === "planned")
            throw new InputError(
              "A venda prevista precisa de um veículo já adquirido.",
            );
        }
      }
      if (id)
        return openPlan(id, async (tx, plan) => {
          await validate(tx, plan.vehicleId);
          if (input.vehicleId !== plan.vehicleId) {
            const [realized] = await tx
              .select({ id: financeEntry.id })
              .from(financeEntry)
              .where(
                and(
                  eq(financeEntry.ownerId, ownerId),
                  eq(financeEntry.planId, plan.id),
                ),
              )
              .limit(1);
            if (realized)
              throw new InputError(
                "O veículo já possui lançamentos vinculados a este planejamento.",
              );
          }
          await tx.update(acquisitionPlan).set(input).where(planMatch(id));
          return id;
        });
      return db.transaction(async (tx) => {
        await validate(tx);
        const [row] = await tx
          .insert(acquisitionPlan)
          .values({ ...input, ownerId })
          .returning({ id: acquisitionPlan.id });
        return row.id;
      });
    },

    saveOffer(
      planId: string,
      id: string | null,
      input: ReturnType<typeof parseOffer>,
    ) {
      return openPlan(planId, async (tx) => {
        if (!id) {
          await tx
            .insert(acquisitionOffer)
            .values({ ...input, ownerId, planId });
          return;
        }
        if (!isVehicleId(id)) throw inaccessible();
        const rows = await tx
          .update(acquisitionOffer)
          .set({
            ...input,
            ...(input.status === "discarded" ? { reference: false } : {}),
          })
          .where(and(offerScope(planId), eq(acquisitionOffer.id, id)))
          .returning({ id: acquisitionOffer.id });
        if (!rows.length) throw inaccessible();
      });
    },

    selectOffer(planId: string, id: string) {
      return openPlan(planId, async (tx) => {
        if (!isVehicleId(id)) throw inaccessible();
        const [row] = await tx
          .select({ status: acquisitionOffer.status })
          .from(acquisitionOffer)
          .where(and(offerScope(planId), eq(acquisitionOffer.id, id)));
        if (!row || row.status === "discarded") throw inaccessible();
        await tx
          .update(acquisitionOffer)
          .set({ reference: false })
          .where(and(offerScope(planId), eq(acquisitionOffer.reference, true)));
        await tx
          .update(acquisitionOffer)
          .set({ reference: true })
          .where(and(offerScope(planId), eq(acquisitionOffer.id, id)));
      });
    },

    saveItem(
      planId: string,
      id: string | null,
      input: ReturnType<typeof parseBudgetItem>,
    ) {
      return openPlan(planId, async (tx) => {
        if (!id) {
          await tx
            .insert(acquisitionItem)
            .values({ ...input, ownerId, planId });
          return;
        }
        if (!isVehicleId(id)) throw inaccessible();
        const rows = await tx
          .update(acquisitionItem)
          .set(input)
          .where(and(itemScope(planId), eq(acquisitionItem.id, id)))
          .returning({ id: acquisitionItem.id });
        if (!rows.length) throw inaccessible();
      });
    },

    attachEquipment(planId: string, id: string) {
      return openPlan(planId, async (tx) => {
        if (!isVehicleId(id)) throw inaccessible();
        const [row] = await tx
          .select()
          .from(equipment)
          .where(equipmentMatch(id))
          .for("update");
        if (!row || row.status !== "planned")
          throw new InputError(
            "Escolha um equipamento planejado da sua conta.",
          );
        const rows = await tx
          .insert(acquisitionItem)
          .values({
            ownerId,
            planId,
            equipmentId: id,
            description: row.name,
            category:
              row.category === "accessories" ||
              row.category === "tools" ||
              row.category === "other"
                ? "accessories"
                : "protection",
            quantity: row.quantity,
            unitCents: row.estimatedCents,
            priority: "normal",
            status: "planned",
          })
          .onConflictDoNothing({
            target: [acquisitionItem.planId, acquisitionItem.equipmentId],
          })
          .returning({ id: acquisitionItem.id });
        if (!rows.length)
          throw new InputError(
            "Este equipamento já está vinculado ao planejamento.",
          );
      });
    },

    saveStep(planId: string, id: string | null, title: string) {
      return openPlan(planId, async (tx) => {
        if (!id) {
          await tx.insert(acquisitionStep).values({ ownerId, planId, title });
          return;
        }
        if (!isVehicleId(id)) throw inaccessible();
        const rows = await tx
          .update(acquisitionStep)
          .set({ title })
          .where(and(stepScope(planId), eq(acquisitionStep.id, id)))
          .returning({ id: acquisitionStep.id });
        if (!rows.length) throw inaccessible();
      });
    },

    setStep(planId: string, id: string, done: boolean | null) {
      return openPlan(planId, async (tx) => {
        if (!isVehicleId(id)) throw inaccessible();
        const where = and(stepScope(planId), eq(acquisitionStep.id, id));
        const rows =
          done === null
            ? await tx
                .delete(acquisitionStep)
                .where(where)
                .returning({ id: acquisitionStep.id })
            : await tx
                .update(acquisitionStep)
                .set({ done })
                .where(where)
                .returning({ id: acquisitionStep.id });
        if (!rows.length) throw inaccessible();
      });
    },

    closePlan(id: string, status: "acquired" | "cancelled") {
      return openPlan(id, async (tx, plan) => {
        const { items, selected } = await readBudget(tx, id);

        if (status === "acquired") {
          const scopedVehicle = and(
            eq(vehicle.id, plan.vehicleId),
            eq(vehicle.ownerId, ownerId),
          );
          const [current] = await tx
            .select({ status: vehicle.status })
            .from(vehicle)
            .where(scopedVehicle)
            .for("update");
          if (!current || current.status === "sold")
            throw new InputError(
              "Um veículo vendido não pode ser adquirido novamente neste plano.",
            );
          if (current.status === "planned") {
            await tx
              .update(vehicle)
              .set({ status: "active", updatedAt: new Date() })
              .where(scopedVehicle);
          }
        }

        await tx
          .update(acquisitionPlan)
          .set({
            status,
            closedAt: new Date(),
            closedBudget: {
              ...summarizeBudget(
                items,
                selected,
                plan.availableCents,
                plan.saleCents,
              ),
              includedItemIds: items
                .filter((item) => isBudgeted(item, Boolean(selected)))
                .map((item) => item.id),
            },
          })
          .where(planMatch(id));
      });
    },

    saveEquipment(id: string | null, input: ReturnType<typeof parseEquipment>) {
      return db.transaction(async (tx) => {
        if (input.vehicleId) await ownedVehicle(tx, input.vehicleId);
        if (!id) {
          await tx.insert(equipment).values({ ...input, ownerId });
          return;
        }
        if (!isVehicleId(id)) throw inaccessible();
        const [previous] = await tx
          .select()
          .from(equipment)
          .where(equipmentMatch(id))
          .for("update");
        if (!previous) throw inaccessible();
        if (
          (previous.status !== "planned" && input.status === "planned") ||
          ((previous.status === "sold" || previous.status === "discarded") &&
            input.status !== previous.status)
        ) {
          throw new InputError(
            "Mantenha a situação do equipamento no histórico.",
          );
        }
        if (
          previous.quantity !== input.quantity ||
          previous.acquiredOn !== input.acquiredOn ||
          previous.acquiredCents !== input.acquiredCents ||
          previous.vehicleId !== input.vehicleId
        ) {
          const [purchase] = await tx
            .select({ id: financeEntry.id })
            .from(financeEntry)
            .where(
              and(
                eq(financeEntry.ownerId, ownerId),
                eq(financeEntry.equipmentId, id),
              ),
            );
          if (purchase)
            throw new InputError(
              "A compra está no financeiro. Corrija valor e data pelo lançamento vinculado.",
            );
        }
        await tx.update(equipment).set(input).where(equipmentMatch(id));
      });
    },
  };
}
