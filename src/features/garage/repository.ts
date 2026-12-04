import { and, asc, eq } from "drizzle-orm";
import { garageSelection, vehicle } from "../../lib/db/schema.ts";
import type { connectDatabase } from "../../lib/db/connection.ts";
import {
  isVehicleDate,
  isVehicleId,
  nextOwnershipStatus,
  type OwnershipStatus,
} from "./model.ts";
import type { VehicleFields } from "./validation.ts";

type Database = ReturnType<typeof connectDatabase>["db"];
export type Vehicle = typeof vehicle.$inferSelect;

export function garageRepository(db: Database, ownerId: string) {
  const owned = eq(vehicle.ownerId, ownerId);
  const byId = (id: string) => and(owned, eq(vehicle.id, id));

  return {
    list(status?: OwnershipStatus) {
      return db
        .select()
        .from(vehicle)
        .where(and(owned, status ? eq(vehicle.status, status) : undefined))
        .orderBy(asc(vehicle.createdAt), asc(vehicle.id));
    },

    async find(id: string) {
      if (!isVehicleId(id)) return undefined;
      return (await db.select().from(vehicle).where(byId(id)).limit(1))[0];
    },

    async selection() {
      const [rows, [selection]] = await Promise.all([
        db
          .select()
          .from(vehicle)
          .where(and(owned, eq(vehicle.status, "active")))
          .orderBy(asc(vehicle.createdAt), asc(vehicle.id)),
        db
          .select({ id: garageSelection.vehicleId })
          .from(garageSelection)
          .where(eq(garageSelection.ownerId, ownerId)),
      ]);
      return {
        active: rows,
        selected: rows.find(({ id }) => id === selection?.id) ?? rows[0],
      };
    },

    async create(fields: VehicleFields, status: OwnershipStatus) {
      const [row] = await db
        .insert(vehicle)
        .values({ ...fields, status, ownerId })
        .returning({ id: vehicle.id });
      return row.id;
    },

    async update(id: string, status: OwnershipStatus, fields: VehicleFields) {
      if (!isVehicleId(id)) return false;
      const rows = await db
        .update(vehicle)
        .set({ ...fields, updatedAt: new Date() })
        .where(and(byId(id), eq(vehicle.status, status)))
        .returning({ id: vehicle.id });
      return rows.length > 0;
    },

    async select(id: string) {
      if (!isVehicleId(id)) return false;
      return db.transaction(async (tx) => {
        const [row] = await tx
          .select({ id: vehicle.id })
          .from(vehicle)
          .where(and(byId(id), eq(vehicle.status, "active")))
          .for("update");
        if (!row) return false;

        await tx
          .insert(garageSelection)
          .values({ ownerId, vehicleId: id })
          .onConflictDoUpdate({
            target: garageSelection.ownerId,
            set: { vehicleId: id },
          });
        return true;
      });
    },

    async changeStatus(id: string, to: OwnershipStatus, date: string | null) {
      if (!isVehicleId(id)) return "missing" as const;
      if (date && !isVehicleDate(date)) return "invalid-date" as const;

      return db.transaction(async (tx) => {
        const [row] = await tx
          .select()
          .from(vehicle)
          .where(byId(id))
          .for("update");
        if (!row) return "missing" as const;
        if (nextOwnershipStatus(row.status) !== to)
          return "transition" as const;
        if (to === "sold" && date && row.acquiredOn && date < row.acquiredOn)
          return "invalid-date" as const;

        const dateChange =
          to === "active" ? { acquiredOn: date } : { soldOn: date };
        await tx
          .update(vehicle)
          .set({ ...dateChange, status: to, updatedAt: new Date() })
          .where(byId(id));
        if (to === "sold") {
          await tx
            .delete(garageSelection)
            .where(
              and(
                eq(garageSelection.ownerId, ownerId),
                eq(garageSelection.vehicleId, id),
              ),
            );
        }
        return "updated" as const;
      });
    },
  };
}
