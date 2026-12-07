"use server";
import { revalidatePath } from "next/cache";
import { InputError } from "../acquisition/input";
import { parseUsage } from "./input";
import { privateUsage } from "./server";

export async function saveUsage(form: FormData) {
  const repo = await privateUsage();
  try {
    await repo.save(parseUsage(form));
  } catch (error) {
    return {
      error:
        error instanceof InputError
          ? error.message
          : "Não foi possível salvar o registro. Tente novamente.",
    };
  }
  revalidatePath("/(garagem)/(privado)", "layout");
  return { message: "Registro salvo." };
}
