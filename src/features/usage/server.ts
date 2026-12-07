import "server-only";
import { requireSession } from "../../lib/auth/server";
import { getDatabase } from "../../lib/db/connection";
import { usageRepository } from "./repository";

export async function privateUsage() {
  const { userId } = await requireSession();
  return usageRepository(getDatabase(), userId);
}
