import "server-only";
import { requireSession } from "../../lib/auth/server";
import { getDatabase } from "../../lib/db/connection";
import { maintenanceRepository } from "./repository";

export async function privateMaintenance() {
  const { userId } = await requireSession();
  return maintenanceRepository(getDatabase(), userId);
}
