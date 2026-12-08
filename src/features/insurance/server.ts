import "server-only";
import { requireSession } from "../../lib/auth/server";
import { getDatabase } from "../../lib/db/connection";
import { insuranceRepository } from "./repository";
export async function privateInsurance() {
  const { userId } = await requireSession();
  return insuranceRepository(getDatabase(), userId);
}
