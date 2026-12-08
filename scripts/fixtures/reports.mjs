import { randomUUID } from "node:crypto";
import { financeToday } from "../../src/features/finance/model.ts";
import { financeInput } from "../../src/features/finance/input.ts";
import { financeRepository } from "../../src/features/finance/repository.ts";
import { insuranceInput } from "../../src/features/insurance/input.ts";
import { insuranceRepository } from "../../src/features/insurance/repository.ts";
import { maintenanceInput } from "../../src/features/maintenance/input.ts";
import { maintenanceRepository } from "../../src/features/maintenance/repository.ts";
import { parseUsage } from "../../src/features/usage/input.ts";
import { usageRepository } from "../../src/features/usage/repository.ts";

export const day = (offset, today = financeToday()) =>
  new Date(Date.parse(today) + offset * 86400000).toISOString().slice(0, 10);
const form = (values) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(values))
    if (value != null) data.set(key, String(value));
  return data;
};

export async function seedReports({ db, pool }, url, owner, outsider) {
  const address = new URL(url);
  if (
    address.hostname !== "127.0.0.1" ||
    !/^\/dominar_(reports_test|s11_backup|s11_preview)_[a-z0-9]+$/.test(
      address.pathname,
    )
  )
    throw new Error("Use exclusivamente um banco descartável de relatórios.");
  const vehicle = async (user, make, model, powertrain, status) => {
    const {
      rows: [row],
    } = await pool.query(
      "insert into vehicle(owner_id,make,model,trim,type,powertrain,status,acquired_on) values($1,$2,$3,$4,'motorcycle',$5,$6,$7) returning id",
      [
        user,
        make,
        model,
        model === "NS400Z" ? "Pewter Grey" : null,
        powertrain,
        status,
        status === "planned" ? null : day(-400),
      ],
    );
    return row.id;
  };
  const car = await vehicle(owner, "Bajaj", "NS400Z", "combustion", "active");
  const sold = await vehicle(
    owner,
    "Honda",
    "Moto vendida",
    "combustion",
    "active",
  );
  const electric = await vehicle(
    owner,
    "Elétrica",
    "Urbana",
    "electric",
    "active",
  );
  const planned = await vehicle(
    owner,
    "Planejada",
    "Teste",
    "combustion",
    "planned",
  );
  const foreign = await vehicle(
    outsider,
    "Outra conta",
    "Cadastro privado",
    "combustion",
    "active",
  );
  await pool.query("insert into garage_selection values($1,$2)", [owner, car]);
  const {
    rows: [plan],
  } = await pool.query(
    "insert into acquisition_plan(owner_id,vehicle_id,title) values($1,$2,'Planejamento sintético') returning id",
    [owner, planned],
  );
  await pool.query(
    "insert into acquisition_offer(owner_id,plan_id,title,price_cents,status) values($1,$2,'Oferta sintética',450000,'available')",
    [owner, plan.id],
  );
  const {
    rows: [equipment],
  } = await pool.query(
    "insert into equipment(owner_id,vehicle_id,name,category,status,quantity) values($1,$2,'Capacete de QA','helmet','planned',1) returning id",
    [owner, car],
  );
  const finance = financeRepository(db, owner);
  const movement = (values) =>
    finance.execute(
      randomUUID(),
      financeInput(form({ description: "Registro sintético", ...values })),
    );
  await movement({
    action: "vehicle_purchase",
    vehicleId: car,
    cents: "16000",
    occurredOn: day(-94),
  });
  await movement({
    action: "expense",
    vehicleId: sold,
    category: "parking",
    cents: "20",
    occurredOn: day(-39),
  });
  await movement({
    action: "vehicle_sale",
    vehicleId: sold,
    cents: "5000",
    occurredOn: day(-38),
  });
  await movement({
    action: "expense",
    category: "transport",
    cents: "5",
    occurredOn: day(-26),
  });
  await movement({
    action: "expense",
    vehicleId: car,
    category: "accessories",
    cents: "36",
    occurredOn: day(-27),
    description: '=Texto sintético com "aspas"',
  });
  await movement({
    action: "equipment_purchase",
    equipmentId: equipment.id,
    cents: "75",
    occurredOn: day(-13),
  });
  await movement({
    action: "loan",
    title: "Empréstimo QA",
    vehicleId: car,
    contractedCents: "3000",
    contractedOn: day(-89),
    receivedCents: "3000",
    receivedOn: day(-89),
  });
  await movement({ action: "reserve", title: "Reserva QA", vehicleId: car });
  const {
    loans: [loan],
    reserves: [reserve],
  } = await finance.configuration();
  await movement({
    action: "loan_payment",
    loanId: loan.id,
    principal: "200",
    interest: "10",
    occurredOn: day(-7),
  });
  await movement({
    action: "reserve_deposit",
    reserveId: reserve.id,
    cents: "120",
    occurredOn: day(-6),
  });
  await financeRepository(db, outsider).execute(
    randomUUID(),
    financeInput(
      form({
        action: "expense",
        vehicleId: foreign,
        category: "other",
        description: "Segredo sintético do outro proprietário",
        cents: "999",
        occurredOn: day(-5),
      }),
    ),
  );

  const usage = usageRepository(db, owner);
  const recordUsage = (vehicleId, values) =>
    usage.save(
      parseUsage(form({ requestId: randomUUID(), vehicleId, ...values })),
    );
  for (const [offset, distance, liters, cents] of [
    [-74, 1000, 10, 65],
    [-64, 1228, 10, 68],
    [-43, 1400, 8, 56],
    [-34, 1641, 10, 70],
    [-19, 1897, 10, 74],
    [-4, 2160, 10, 73],
  ]) {
    await recordUsage(car, {
      kind: "fuel",
      day: day(offset),
      km: distance,
      quantity: liters,
      cents,
      fuel: "gasoline",
      full: "full",
    });
  }
  await recordUsage(electric, { kind: "charge", day: day(-20), km: 0 });
  await recordUsage(electric, {
    kind: "charge",
    day: day(-8),
    km: 90,
    quantity: "8,5",
    cents: "15",
    costKind: "estimate",
  });

  const maintenance = maintenanceRepository(db, owner);
  const maintain = async (values) => {
    const requestId = randomUUID();
    await maintenance.save(
      maintenanceInput(form({ requestId, vehicleId: car, ...values })),
    );
    return requestId;
  };
  const component = await maintain({
    action: "component",
    title: "Óleo do motor",
    category: "engine",
    installedOn: day(-75),
    installedKm: "950",
  });
  await maintain({
    action: "replace",
    id: component,
    revision: 0,
    reason: "Troca programada",
    title: "Óleo do motor",
    category: "engine",
    installedOn: day(-24),
    installedKm: "1750",
  });
  const service = await maintain({
    action: "service",
    title: "Revisão periódica",
    category: "revision",
    day: day(-15),
    km: "1950",
    paidCents: "200",
  });
  await maintain({
    action: "plan",
    title: "Próxima revisão",
    category: "revision",
    dueOn: day(35),
  });
  const insurance = insuranceRepository(db, owner);
  const insure = async (values) => {
    const requestId = randomUUID();
    await insurance.save(
      insuranceInput(form({ requestId, vehicleId: car, ...values })),
    );
    return requestId;
  };
  const policy = await insure({
    action: "policy",
    insurer: "Seguradora sintética",
    method: "installments",
    startsOn: day(-85),
    endsOn: day(280),
    premiumCents: "1980",
  });
  await insure({
    action: "coverage",
    policyId: policy,
    title: "Colisão",
    deductibleCents: "300",
  });
  await insure({
    action: "payment",
    policyId: policy,
    number: 1,
    dueOn: day(-22),
    paidOn: day(-22),
    expectedCents: "300",
    paidCents: "300",
  });
  await insure({
    action: "payment",
    policyId: policy,
    number: 2,
    dueOn: day(18),
    expectedCents: "300",
  });
  const obligation = await insure({
    action: "obligation",
    kind: "ipva",
    title: "IPVA sintético",
    year: financeToday().slice(0, 4),
    dueOn: day(-9),
    expectedCents: "100",
  });
  await insure({
    action: "payment",
    obligationId: obligation,
    number: 1,
    paidOn: day(-10),
    paidCents: "100",
  });
  await insure({
    action: "claim",
    kind: "collision",
    state: "registered",
    description: "Colisão sintética",
    day: day(-15),
    policyId: policy,
    expenseId: service,
    serviceId: service,
  });
  return { car, sold, electric, foreign, planned };
}
