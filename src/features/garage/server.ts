import "server-only";
import { cache } from "react";
import { requireSession } from "../../lib/auth/server";
import { getDatabase } from "../../lib/db/connection";
import { garageRepository } from "./repository";

export async function privateGarage() {
  const { userId } = await requireSession();
  return garageRepository(getDatabase(), userId);
}

export const readGarageSelection = cache(async () => {
  return (await privateGarage()).selection();
});
