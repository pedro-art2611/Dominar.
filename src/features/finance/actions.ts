"use server";

import { revalidatePath } from "next/cache";
import { InputError, reader } from "../acquisition/input";
import { financeInput } from "./input";
import { privateFinance } from "./server";

export async function saveFinance(form: FormData) {
  const repository = await privateFinance();
  try {
    await repository.execute(
      reader(form).id("requestId", true)!,
      financeInput(form),
    );
  } catch (error) {
    if (error instanceof InputError) return { error: error.message };
    const cause = error instanceof Error ? error.cause : undefined;
    if (
      typeof cause === "object" &&
      cause &&
      "constraint" in cause &&
      (cause.constraint === "finance_vehicle_event_uq" ||
        cause.constraint === "finance_equipment_acquisition_uq")
    )
      return {
        error:
          "Já existe um lançamento para essa compra ou venda. Use a correção no lançamento original.",
      };
    return {
      error: "Não foi possível registrar. Confira os valores e os vínculos.",
    };
  }
  revalidatePath("/(garagem)/(privado)", "layout");
  return { message: "Operação registrada." };
}
