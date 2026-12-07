"use server";
import { revalidatePath } from "next/cache";
import { InputError } from "../acquisition/input";
import { maintenanceInput } from "./input";
import { privateMaintenance } from "./server";

export async function saveMaintenance(form: FormData) {
  const repo = await privateMaintenance();
  try {
    await repo.save(maintenanceInput(form));
  } catch (error) {
    return {
      error:
        error instanceof InputError
          ? error.message
          : "Não foi possível salvar. Tente novamente.",
    };
  }
  revalidatePath("/(garagem)/(privado)", "layout");
  return { message: "Registro salvo." };
}
