import assert from "node:assert/strict";
import test from "node:test";
import {
  isVehicleDate,
  isVehicleId,
  nextOwnershipStatus,
} from "../src/features/garage/model.ts";
import { parseVehicle } from "../src/features/garage/validation.ts";

function form(fields) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

test("aceita dados desconhecidos e preserva odômetro zero sem capturar proprietário", () => {
  const result = parseVehicle(
    form({
      nickname: "Projeto",
      status: "planned",
      initialOdometerKm: "0",
      ownerId: "ignorado",
    }),
  );
  assert.equal(result.ok, true);
  assert.equal(result.fields.make, null);
  assert.equal(result.fields.initialOdometerKm, 0);
  assert.equal(Object.hasOwn(result.fields, "ownerId"), false);
});

test("rejeita datas inválidas, inversões e aquisição ou venda incompatível com status", () => {
  assert.equal(isVehicleDate("2026-02-29"), false);
  assert.equal(isVehicleDate("2024-02-29"), true);
  assert.equal(isVehicleId("nao-e-um-uuid"), false);
  for (const input of [
    { status: "planned", acquiredOn: "2026-01-01" },
    { status: "active", soldOn: "2026-01-01" },
    { status: "sold", acquiredOn: "2026-03-01", soldOn: "2026-02-28" },
    { status: "active", initialOdometerKm: "-1" },
    { status: "active", modelYear: "2e3" },
  ])
    assert.equal(
      parseVehicle(form({ model: "Sintético", ...input })).ok,
      false,
    );
});

test("preserva a sequência de propriedade e usa o status do servidor na edição", () => {
  assert.equal(nextOwnershipStatus("planned"), "active");
  assert.equal(nextOwnershipStatus("active"), "sold");
  assert.equal(nextOwnershipStatus("sold"), null);
  assert.equal(
    parseVehicle(form({ model: "Sintético", status: "planned" }), "sold")
      .status,
    "sold",
  );
});
