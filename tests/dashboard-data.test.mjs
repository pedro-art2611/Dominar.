import assert from "node:assert/strict";
import test from "node:test";
import {
  formatMoney,
  summarizeSpending,
} from "../src/features/dashboard/dashboard-data.ts";
import { getDemoDashboard } from "../src/features/dashboard/demonstration-data.ts";

test("as duas amostras mantêm totais, categorias e percentuais coerentes", () => {
  const previous = getDemoDashboard("30");
  const broader = getDemoDashboard("90");

  for (const [sample, expected] of [
    [previous, 58040],
    [broader, 126540],
  ]) {
    const { totalCents, categories } = summarizeSpending(sample.spending);
    assert.equal(totalCents, expected);
    assert.equal(
      categories.reduce((sum, { cents }) => sum + cents, 0),
      totalCents,
    );
    assert.equal(
      Math.round(
        categories.reduce((sum, { percent }) => sum + percent, 0) * 10,
      ),
      1000,
    );
    assert.equal(categories.at(-1).to, 100);
    assert.equal(categories.at(-1).percent, 0);
  }

  assert.ok(broader.distanceKm > previous.distanceKm);
  assert.equal(formatMoney(58040).replace(/\s/g, " "), "R$ 580,40");
});

test("zero é exibível e não produz divisão por zero", () => {
  const { totalCents, categories } = summarizeSpending({
    fuel: 0,
    maintenance: 0,
    equipment: 0,
    other: 0,
  });
  assert.equal(totalCents, 0);
  assert.equal(formatMoney(totalCents).replace(/\s/g, " "), "R$ 0,00");
  assert.ok(
    categories.every(
      ({ percent, from, to }) => percent === 0 && from === 0 && to === 0,
    ),
  );
});
