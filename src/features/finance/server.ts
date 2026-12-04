import "server-only";
import { requireSession } from "../../lib/auth/server";
import { getDatabase } from "../../lib/db/connection";
import { financeRepository } from "./repository";

export async function privateFinance() {
  const { userId } = await requireSession();
  return financeRepository(getDatabase(), userId);
}
