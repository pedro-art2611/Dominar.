"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { privateGarage } from "./server";
import { parseVehicle } from "./validation";

type FormState = { error?: string; fields?: Record<string, string> };

function refreshGarage() {
  revalidatePath("/(garagem)/(privado)", "layout");
}

export async function saveVehicle(
  id: string | null,
  _state: FormState,
  form: FormData,
): Promise<FormState> {
  const garage = await privateGarage();
  const current = id === null ? undefined : await garage.find(id);
  if (id !== null && !current) notFound();

  const parsed = parseVehicle(form, current?.status);
  if (!parsed.ok)
    return { error: "Revise os campos indicados.", fields: parsed.errors };

  let savedId: string;
  try {
    if (current) {
      const saved = await garage.update(
        current.id,
        current.status,
        parsed.fields,
      );
      if (!saved)
        return {
          error:
            "Confira o histórico de odômetro e os vínculos financeiros. Datas de compra ou venda vinculadas são corrigidas no financeiro.",
        };
      savedId = current.id;
    } else {
      savedId = await garage.create(parsed.fields, parsed.status);
    }
  } catch {
    return { error: "Não foi possível salvar o veículo. Tente novamente." };
  }

  refreshGarage();
  redirect(
    `/garagem/${savedId}?resultado=${current ? "editado" : "cadastrado"}`,
  );
}

export async function changeVehicleStatus(
  id: string,
  _state: FormState,
  form: FormData,
): Promise<FormState> {
  const garage = await privateGarage();
  const target = form.get("target");
  const date = form.get("date");
  if (
    (target !== "active" && target !== "sold") ||
    (date !== null && typeof date !== "string")
  ) {
    return { error: "Informe uma mudança de status válida." };
  }

  let result;
  try {
    result = await garage.changeStatus(id, target, date?.trim() || null);
  } catch {
    return { error: "Não foi possível atualizar o status. Tente novamente." };
  }
  if (result === "missing") notFound();
  if (result === "invalid-date")
    return {
      error:
        "Confira a data. A venda deve ocorrer na aquisição ou depois dela e respeitar o histórico de utilização.",
    };
  if (result === "transition")
    return { error: "Essa mudança já ocorreu ou não é permitida." };

  refreshGarage();
  redirect(`/garagem/${id}?resultado=status`);
}

export async function selectGarageVehicle(
  _state: FormState,
  form: FormData,
): Promise<FormState> {
  const garage = await privateGarage();
  const id = form.get("vehicleId");

  try {
    if (typeof id !== "string" || !(await garage.select(id)))
      return { error: "Veículo ativo indisponível." };
  } catch {
    return { error: "Não foi possível selecionar o veículo. Tente novamente." };
  }

  refreshGarage();
  redirect("/visao-geral");
}
