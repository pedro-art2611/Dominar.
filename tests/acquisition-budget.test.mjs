import assert from "node:assert/strict";
import test from "node:test";
import {
  parseCents,
  summarizeBudget,
} from "../src/features/acquisition/model.ts";

const item = (category, quantity, unitCents, rest = {}) => ({
  category,
  quantity,
  unitCents,
  status: "planned",
  equipmentId: null,
  ...rest,
});

test("lê valores em centavos sem aproximar, preservando zero e ausência", () => {
  assert.equal(parseCents("1.234,59"), 123459);
  assert.equal(parseCents("1000000,00"), 100000000);
  assert.equal(parseCents("0,00"), 0);
  assert.equal(parseCents(""), null);
  for (const raw of ["1e3", "1.12", "-1,00", "1,234", "1000000,01"])
    assert.equal(parseCents(raw), undefined);
});

test("troca a oferta de referência sem duplicar aquisição, separando itens e reserva", () => {
  const items = [
    item("acquisition", 1, 1500000),
    item("transport", 3, 1033),
    item("reserve", 2, 12000),
  ];
  const first = summarizeBudget(
    items,
    { priceCents: 1700000, negotiatedCents: 1600000, additionalCents: 9000 },
    900000,
    200000,
  );
  const second = summarizeBudget(
    items,
    { priceCents: 1400000, negotiatedCents: null, additionalCents: 0 },
    900000,
    200000,
  );
  assert.deepEqual(first, {
    vehicleCents: 1600000,
    itemsCents: 3099,
    expensesCents: 1612099,
    reserveCents: 24000,
    capitalCents: 1636099,
    resourcesCents: 1100000,
    missingCents: 536099,
    unknownItems: 0,
  });
  assert.equal(second.capitalCents, 1427099);
  assert.equal(
    summarizeBudget(items, undefined, null, null).vehicleCents,
    1500000,
  );
});

test("inclui somente equipamento ainda planejado e mantém preço ausente distinto de zero", () => {
  const items = [
    item("protection", 2, 30000, {
      equipmentId: "a",
      equipmentStatus: "planned",
    }),
    item("protection", 1, 25000, {
      equipmentId: "b",
      equipmentStatus: "owned",
    }),
    item("other", 1, 999, { status: "excluded" }),
  ];
  assert.equal(
    summarizeBudget(items, undefined, null, null).expensesCents,
    60000,
  );
  assert.equal(
    summarizeBudget(items, undefined, null, null).capitalCents,
    null,
  );
  assert.equal(
    summarizeBudget(
      [],
      { priceCents: 0, negotiatedCents: null, additionalCents: 0 },
      0,
      null,
    ).missingCents,
    0,
  );
});
