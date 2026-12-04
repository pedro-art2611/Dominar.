import "server-only";
import { requireSession } from "../../lib/auth/server";
import { getDatabase } from "../../lib/db/connection";
import { acquisitionRepository } from "./repository";

export async function privateAcquisition() {
  const { userId } = await requireSession();
  return acquisitionRepository(getDatabase(), userId);
}
