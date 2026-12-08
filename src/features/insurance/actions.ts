"use server";
import { revalidatePath } from "next/cache";
import { InputError } from "../acquisition/input";
import { insuranceInput } from "./input";
import { privateInsurance } from "./server";
export async function saveInsurance(form: FormData) {
  const repo = await privateInsurance();
  try {
    await repo.save(insuranceInput(form));
  } catch (error) {
    return {
      error:
        error instanceof InputError
          ? error.message
          : "Não foi possível salvar o registro. Confira os vínculos e tente novamente.",
    };
  }
  revalidatePath("/(garagem)/(privado)", "layout");
  return { message: "Registro salvo." };
}
