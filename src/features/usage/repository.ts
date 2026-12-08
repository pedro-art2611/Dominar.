import { and, asc, eq } from "drizzle-orm";
import type { connectDatabase } from "../../lib/db/connection.ts";
import {
  financeEntry,
  financeOperation,
  vehicle,
  vehicleUsage,
} from "../../lib/db/schema.ts";
import { InputError } from "../acquisition/input.ts";
import {
  financeOperationTransaction,
  preventDuplicateExpense,
  preventRemovingClaimExpense,
} from "../finance/repository.ts";
import type { parseUsage } from "./input.ts";
import { validReading } from "./model.ts";

type Database = ReturnType<typeof connectDatabase>["db"];
export type StoredUsage = typeof vehicleUsage.$inferSelect;
type Mutation = ReturnType<typeof parseUsage>;

export function usageRepository(db: Database, ownerId: string) {
  const owned = eq(vehicleUsage.ownerId, ownerId);
  const byVehicle = (id: string) => and(owned, eq(vehicleUsage.vehicleId, id));
  return {
    list(id: string) {
      return db
        .select()
        .from(vehicleUsage)
        .where(byVehicle(id))
        .orderBy(
          asc(vehicleUsage.day),
          asc(vehicleUsage.time),
          asc(vehicleUsage.id),
        );
    },
    save({ requestId, ...command }: Mutation) {
      return financeOperationTransaction(
        db,
        ownerId,
        requestId,
        { scope: "usage", ...command },
        async (tx) => {
          const { values, id, vehicleId, revision, reason } = command;
          const [selected] = await tx
            .select()
            .from(vehicle)
            .where(and(eq(vehicle.ownerId, ownerId), eq(vehicle.id, vehicleId)))
            .for("update");
          if (!selected || selected.status === "planned")
            throw new InputError("Veículo indisponível para registro.");
          const history = await tx
            .select()
            .from(vehicleUsage)
            .where(byVehicle(vehicleId));
          const previous = history.find((row) => row.id === id);
          if (previous?.maintenanceId)
            throw new InputError(
              "Corrija esta leitura pelo serviço de manutenção.",
            );
          if (
            id &&
            (!previous ||
              previous.kind !== values.kind ||
              previous.revision !== revision)
          )
            throw new InputError(
              "Registro indisponível ou alterado. Atualize a página.",
            );
          if (
            selected.status === "sold" &&
            (!previous || (selected.soldOn && values.day > selected.soldOn))
          )
            throw new InputError(
              "Veículo vendido. Apenas correções de histórico são permitidas.",
            );
          if (
            !previous &&
            ((values.kind === "fuel" &&
              selected.powertrain !== "combustion" &&
              selected.powertrain !== "hybrid") ||
              (values.kind === "charge" &&
                selected.powertrain !== "electric" &&
                selected.powertrain !== "hybrid"))
          )
            throw new InputError(
              "A motorização do veículo não permite este registro.",
            );
          if (
            !validReading(
              values,
              history.filter((row) => row.id !== id),
              { km: selected.initialOdometerKm, day: selected.acquiredOn },
            )
          )
            throw new InputError(
              "A quilometragem não respeita a sequência das leituras anteriores e posteriores.",
            );
          const usageId = id ?? requestId;
          const key = and(byVehicle(vehicleId), eq(vehicleUsage.id, usageId));
          if (previous)
            await tx
              .update(vehicleUsage)
              .set({ ...values, revision: previous.revision + 1 })
              .where(key);
          else
            await tx
              .insert(vehicleUsage)
              .values({ ...values, id: usageId, ownerId, vehicleId });
          const linked = and(
            eq(financeEntry.ownerId, ownerId),
            eq(financeEntry.vehicleId, vehicleId),
            eq(financeEntry.usageId, usageId),
          );
          const [entry] = await tx.select().from(financeEntry).where(linked);
          if (previous) {
            await tx
              .update(financeOperation)
              .set({
                previous: { usage: previous, finance: entry ?? null, reason },
              })
              .where(
                and(
                  eq(financeOperation.ownerId, ownerId),
                  eq(financeOperation.id, requestId),
                ),
              );
          }
          if (
            values.costKind === "actual" &&
            values.cents !== null &&
            values.cents > 0
          ) {
            const paid = {
              cents: values.cents,
              occurredOn: values.day,
              description:
                values.kind === "fuel" ? "Abastecimento" : "Recarga elétrica",
              notes: values.notes,
            };
            if (
              !entry ||
              entry.cents !== paid.cents ||
              entry.occurredOn !== paid.occurredOn
            )
              await preventDuplicateExpense(
                tx,
                ownerId,
                vehicleId,
                paid.occurredOn,
                paid.cents,
                true,
              );
            if (entry)
              await tx
                .update(financeEntry)
                .set({ ...paid, revision: entry.revision + 1 })
                .where(linked);
            else
              await tx.insert(financeEntry).values({
                ...paid,
                id: usageId,
                usageId,
                ownerId,
                vehicleId,
                operationId: requestId,
                kind: "expense",
                category: "fuel",
              });
          } else if (entry) {
            await preventRemovingClaimExpense(tx, entry);
            await tx.delete(financeEntry).where(linked);
          }
        },
      );
    },
  };
}
