"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isVehicleId } from "../garage/model";
import {
  InputError,
  parseBudgetItem,
  parseEquipment,
  parseOffer,
  parsePlan,
  parseStep,
} from "./input";
import { privateAcquisition } from "./server";

type Operation =
  | { kind: "plan" | "equipment"; id: string | null }
  | { kind: "offer" | "item" | "step"; plan: string; id: string | null }
  | {
      kind: "reference" | "attach" | "toggle" | "remove";
      plan: string;
      id: string;
    }
  | { kind: "close"; plan: string; status: "acquired" | "cancelled" };

export async function saveAcquisition(
  operation: Operation,
  form: FormData,
): Promise<{ error?: string; message?: string }> {
  const repository = await privateAcquisition();
  let nextPlan: string | undefined;
  try {
    switch (operation.kind) {
      case "plan": {
        const id = await repository.savePlan(operation.id, parsePlan(form));
        if (!operation.id) nextPlan = id;
        break;
      }
      case "equipment":
        await repository.saveEquipment(operation.id, parseEquipment(form));
        break;
      case "offer":
        await repository.saveOffer(
          operation.plan,
          operation.id,
          parseOffer(form),
        );
        break;
      case "item":
        await repository.saveItem(
          operation.plan,
          operation.id,
          parseBudgetItem(form),
        );
        break;
      case "reference":
        await repository.selectOffer(operation.plan, operation.id);
        break;
      case "attach": {
        const id = form.get("equipmentId");
        if (!isVehicleId(id)) throw new InputError("Escolha um equipamento.");
        await repository.attachEquipment(operation.plan, id);
        break;
      }
      case "step":
        await repository.saveStep(
          operation.plan,
          operation.id,
          parseStep(form),
        );
        break;
      case "toggle": {
        const target = form.get("done");
        if (target !== "true" && target !== "false")
          throw new InputError("Confira o estado da etapa.");
        await repository.setStep(
          operation.plan,
          operation.id,
          target === "true",
        );
        break;
      }
      case "remove":
        await repository.setStep(operation.plan, operation.id, null);
        break;
      case "close":
        if (operation.status !== "acquired" && operation.status !== "cancelled")
          throw new InputError("Escolha um encerramento válido.");
        await repository.closePlan(operation.plan, operation.status);
        break;
      default:
        throw new InputError("Operação indisponível.");
    }
  } catch (error) {
    if (error instanceof InputError) return { error: error.message };
    const cause = error instanceof Error ? error.cause : undefined;
    if (
      typeof cause === "object" &&
      cause &&
      "constraint" in cause &&
      cause.constraint === "acquisition_plan_one_open_vehicle_idx"
    ) {
      return {
        error: "Já existe um planejamento em andamento para este veículo.",
      };
    }
    return {
      error: "Não foi possível salvar. Confira os vínculos e tente novamente.",
    };
  }

  revalidatePath("/(garagem)/(privado)", "layout");
  if (nextPlan) redirect(`/planejamento/${nextPlan}`);
  return { message: "Alteração salva." };
}
