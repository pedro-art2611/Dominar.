import { costKinds, usageKinds } from "../../features/usage/model.ts";
import {
  MAX_CENTS,
  MAX_QUANTITY,
  planStatuses,
  offerStatuses,
  conditions,
  sellerTypes,
  priorities,
  budgetStatuses,
  budgetCategories,
  equipmentCategories,
  equipmentStatuses,
  type BudgetSummary,
} from "../../features/acquisition/model.ts";
import { sql } from "drizzle-orm";
import {
  financeCategories,
  financeKinds,
} from "../../features/finance/model.ts";
import {
  ownershipStatuses,
  powertrains,
  vehicleTypes,
} from "../../features/garage/model.ts";
import {
  boolean,
  jsonb,
  uniqueIndex,
  check,
  date,
  foreignKey,
  integer,
  pgEnum,
  uuid,
  varchar,
  index,
  pgTable,
  text,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";

const dateTime = (name: string) => timestamp(name, { withTimezone: true });

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: dateTime("created_at").notNull().defaultNow(),
  updatedAt: dateTime("updated_at").notNull().defaultNow(),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    token: text("token").notNull().unique(),
    expiresAt: dateTime("expires_at").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt: dateTime("created_at").notNull().defaultNow(),
    updatedAt: dateTime("updated_at").notNull().defaultNow(),
  },
  (table) => [index("session_user_id_idx").on(table.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: dateTime("access_token_expires_at"),
    refreshTokenExpiresAt: dateTime("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: dateTime("created_at").notNull().defaultNow(),
    updatedAt: dateTime("updated_at").notNull().defaultNow(),
  },
  (table) => [
    index("account_user_id_idx").on(table.userId),
    unique("account_provider_account_id_unique").on(
      table.providerId,
      table.accountId,
    ),
  ],
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: dateTime("expires_at").notNull(),
    createdAt: dateTime("created_at").notNull().defaultNow(),
    updatedAt: dateTime("updated_at").notNull().defaultNow(),
  },
  (table) => [index("verification_identifier_idx").on(table.identifier)],
);

export const ownershipStatus = pgEnum("ownership_status", ownershipStatuses);
export const garageVehicleType = pgEnum("vehicle_type", vehicleTypes);
export const garagePowertrain = pgEnum("vehicle_powertrain", powertrains);

export const vehicle = pgTable(
  "vehicle",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: text("owner_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    nickname: varchar("nickname", { length: 80 }),
    make: varchar("make", { length: 80 }),
    model: varchar("model", { length: 80 }),
    trim: varchar("trim", { length: 100 }),
    manufactureYear: integer("manufacture_year"),
    modelYear: integer("model_year"),
    type: garageVehicleType("type"),
    powertrain: garagePowertrain("powertrain"),
    status: ownershipStatus("status").notNull(),
    initialOdometerKm: integer("initial_odometer_km"),
    acquiredOn: date("acquired_on"),
    soldOn: date("sold_on"),
    notes: varchar("notes", { length: 1000 }),
    createdAt: dateTime("created_at").notNull().defaultNow(),
    updatedAt: dateTime("updated_at").notNull().defaultNow(),
  },
  (table) => [
    unique("vehicle_owner_id_unique").on(table.ownerId, table.id),
    index("vehicle_owner_status_idx").on(table.ownerId, table.status),
    check(
      "vehicle_identification_check",
      sql`coalesce(nullif(btrim(${table.model}), ''), nullif(btrim(${table.nickname}), '')) is not null`,
    ),
    check(
      "vehicle_years_check",
      sql`(${table.manufactureYear} between 1886 and 2100 or ${table.manufactureYear} is null) and (${table.modelYear} between 1886 and 2100 or ${table.modelYear} is null)`,
    ),
    check(
      "vehicle_odometer_check",
      sql`${table.initialOdometerKm} between 0 and 9999999`,
    ),
    check(
      "vehicle_acquisition_status_check",
      sql`${table.status} <> 'planned' or ${table.acquiredOn} is null`,
    ),
    check(
      "vehicle_sale_status_check",
      sql`${table.status} = 'sold' or ${table.soldOn} is null`,
    ),
    check(
      "vehicle_ownership_dates_check",
      sql`${table.acquiredOn} <= ${table.soldOn}`,
    ),
  ],
);

export const garageSelection = pgTable(
  "garage_selection",
  {
    ownerId: text("owner_id").primaryKey(),
    vehicleId: uuid("vehicle_id").notNull(),
  },
  (table) => [
    foreignKey({
      name: "garage_selection_owner_vehicle_fk",
      columns: [table.ownerId, table.vehicleId],
      foreignColumns: [vehicle.ownerId, vehicle.id],
    }).onDelete("cascade"),
  ],
);

export const planState = pgEnum("acquisition_plan_status", planStatuses);
export const offerState = pgEnum("acquisition_offer_status", offerStatuses);
export const offerCondition = pgEnum("acquisition_offer_condition", conditions);
export const sellerType = pgEnum("acquisition_seller_type", sellerTypes);
export const itemPriority = pgEnum("acquisition_priority", priorities);
export const budgetState = pgEnum("acquisition_budget_status", budgetStatuses);
export const budgetCategory = pgEnum(
  "acquisition_budget_category",
  budgetCategories,
);
export const equipmentCategory = pgEnum(
  "equipment_category",
  equipmentCategories,
);
export const equipmentState = pgEnum("equipment_status", equipmentStatuses);

export const acquisitionPlan = pgTable(
  "acquisition_plan",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: text("owner_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    vehicleId: uuid("vehicle_id").notNull(),
    title: varchar("title", { length: 100 }).notNull(),
    status: planState("status").notNull().default("open"),
    availableCents: integer("available_cents"),
    saleVehicleId: uuid("sale_vehicle_id"),
    saleCents: integer("sale_cents"),
    notes: varchar("notes", { length: 1000 }),
    closedBudget: jsonb("closed_budget").$type<
      BudgetSummary & { includedItemIds: string[] }
    >(),
    closedAt: dateTime("closed_at"),
    createdAt: dateTime("created_at").notNull().defaultNow(),
  },
  (t) => [
    unique("acquisition_plan_owner_id_uq").on(t.ownerId, t.id),
    uniqueIndex("acquisition_plan_one_open_vehicle_idx")
      .on(t.ownerId, t.vehicleId)
      .where(sql`${t.status} = 'open'`),
    foreignKey({
      name: "acquisition_plan_vehicle_fk",
      columns: [t.ownerId, t.vehicleId],
      foreignColumns: [vehicle.ownerId, vehicle.id],
    }),
    foreignKey({
      name: "acquisition_plan_sale_vehicle_fk",
      columns: [t.ownerId, t.saleVehicleId],
      foreignColumns: [vehicle.ownerId, vehicle.id],
    }),
    check(
      "acquisition_plan_money_check",
      sql`(${t.availableCents} is null or ${t.availableCents} between 0 and ${sql.raw(String(MAX_CENTS))}) and (${t.saleCents} is null or (${t.saleVehicleId} is not null and ${t.saleCents} between 0 and ${sql.raw(String(MAX_CENTS))}))`,
    ),
    check(
      "acquisition_plan_distinct_vehicle_check",
      sql`${t.vehicleId} <> ${t.saleVehicleId}`,
    ),
    check(
      "acquisition_plan_closure_check",
      sql`(${t.status} = 'open' and ${t.closedAt} is null and ${t.closedBudget} is null) or (${t.status} <> 'open' and ${t.closedAt} is not null and ${t.closedBudget} is not null)`,
    ),
  ],
);

export const acquisitionOffer = pgTable(
  "acquisition_offer",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: text("owner_id").notNull(),
    planId: uuid("plan_id").notNull(),
    title: varchar("title", { length: 100 }).notNull(),
    priceCents: integer("price_cents").notNull(),
    negotiatedCents: integer("negotiated_cents"),
    additionalCents: integer("additional_cents").notNull().default(0),
    year: integer("year"),
    mileage: integer("mileage"),
    trim: varchar("trim", { length: 100 }),
    condition: offerCondition("condition"),
    seller: sellerType("seller"),
    location: varchar("location", { length: 120 }),
    url: varchar("url", { length: 500 }),
    notes: varchar("notes", { length: 1000 }),
    status: offerState("status").notNull(),
    reference: boolean("reference").notNull().default(false),
    createdAt: dateTime("created_at").notNull().defaultNow(),
  },
  (t) => [
    foreignKey({
      name: "acquisition_offer_plan_fk",
      columns: [t.ownerId, t.planId],
      foreignColumns: [acquisitionPlan.ownerId, acquisitionPlan.id],
    }).onDelete("cascade"),
    index("acquisition_offer_plan_idx").on(t.ownerId, t.planId),
    uniqueIndex("acquisition_offer_reference_idx")
      .on(t.ownerId, t.planId)
      .where(sql`${t.reference}`),
    check(
      "acquisition_offer_reference_check",
      sql`not ${t.reference} or ${t.status} <> 'discarded'`,
    ),
    check(
      "acquisition_offer_money_check",
      sql`${t.priceCents} between 0 and ${sql.raw(String(MAX_CENTS))} and ${t.additionalCents} between 0 and ${sql.raw(String(MAX_CENTS))} and (${t.negotiatedCents} is null or ${t.negotiatedCents} between 0 and ${sql.raw(String(MAX_CENTS))})`,
    ),
    check(
      "acquisition_offer_mileage_year_check",
      sql`(${t.mileage} is null or ${t.mileage} between 0 and 9999999) and (${t.year} is null or ${t.year} between 1886 and 2100)`,
    ),
  ],
);

export const equipment = pgTable(
  "equipment",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: text("owner_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    vehicleId: uuid("vehicle_id"),
    name: varchar("name", { length: 100 }).notNull(),
    make: varchar("make", { length: 80 }),
    model: varchar("model", { length: 80 }),
    category: equipmentCategory("category").notNull(),
    status: equipmentState("status").notNull(),
    quantity: integer("quantity").notNull(),
    estimatedCents: integer("estimated_cents"),
    acquiredCents: integer("acquired_cents"),
    acquiredOn: date("acquired_on"),
    notes: varchar("notes", { length: 1000 }),
    url: varchar("url", { length: 500 }),
    createdAt: dateTime("created_at").notNull().defaultNow(),
  },
  (t) => [
    unique("equipment_owner_id_uq").on(t.ownerId, t.id),
    index("equipment_owner_status_idx").on(t.ownerId, t.status),
    foreignKey({
      name: "equipment_vehicle_fk",
      columns: [t.ownerId, t.vehicleId],
      foreignColumns: [vehicle.ownerId, vehicle.id],
    }),
    check(
      "equipment_quantity_money_check",
      sql`${t.quantity} between 1 and ${sql.raw(String(MAX_QUANTITY))} and (${t.estimatedCents} is null or ${t.estimatedCents} between 0 and ${sql.raw(String(MAX_CENTS))}) and (${t.acquiredCents} is null or ${t.acquiredCents} between 0 and ${sql.raw(String(MAX_CENTS))})`,
    ),
    check(
      "equipment_planned_check",
      sql`${t.status} <> 'planned' or (${t.acquiredOn} is null and ${t.acquiredCents} is null)`,
    ),
  ],
);

export const acquisitionItem = pgTable(
  "acquisition_item",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: text("owner_id").notNull(),
    planId: uuid("plan_id").notNull(),
    equipmentId: uuid("equipment_id"),
    description: varchar("description", { length: 120 }).notNull(),
    category: budgetCategory("category").notNull(),
    priority: itemPriority("priority").notNull(),
    status: budgetState("status").notNull(),
    quantity: integer("quantity").notNull(),
    unitCents: integer("unit_cents"),
    notes: varchar("notes", { length: 1000 }),
    createdAt: dateTime("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("acquisition_item_plan_idx").on(t.ownerId, t.planId),
    unique("acquisition_item_plan_id_uq").on(t.planId, t.id),
    unique("acquisition_item_plan_equipment_uq").on(t.planId, t.equipmentId),
    foreignKey({
      name: "acquisition_item_plan_fk",
      columns: [t.ownerId, t.planId],
      foreignColumns: [acquisitionPlan.ownerId, acquisitionPlan.id],
    }).onDelete("cascade"),
    foreignKey({
      name: "acquisition_item_equipment_fk",
      columns: [t.ownerId, t.equipmentId],
      foreignColumns: [equipment.ownerId, equipment.id],
    }),
    check(
      "acquisition_item_quantity_money_check",
      sql`${t.quantity} between 1 and ${sql.raw(String(MAX_QUANTITY))} and ${t.unitCents} between 0 and ${sql.raw(String(MAX_CENTS))}`,
    ),
    check(
      "acquisition_item_equipment_category_check",
      sql`${t.equipmentId} is null or ${t.category} in ('protection','accessories')`,
    ),
  ],
);

export const acquisitionStep = pgTable(
  "acquisition_step",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: text("owner_id").notNull(),
    planId: uuid("plan_id").notNull(),
    title: varchar("title", { length: 120 }).notNull(),
    done: boolean("done").notNull().default(false),
    createdAt: dateTime("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("acquisition_step_plan_idx").on(t.ownerId, t.planId),
    foreignKey({
      name: "acquisition_step_plan_fk",
      columns: [t.ownerId, t.planId],
      foreignColumns: [acquisitionPlan.ownerId, acquisitionPlan.id],
    }).onDelete("cascade"),
  ],
);

export const financeNature = pgEnum("finance_nature", financeKinds);
export const financeCategory = pgEnum("finance_category", financeCategories);
const financeLimit = sql.raw(String(MAX_CENTS));

export const financeLoan = pgTable(
  "finance_loan",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: text("owner_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    vehicleId: uuid("vehicle_id"),
    title: varchar("title", { length: 120 }).notNull(),
    creditor: varchar("creditor", { length: 120 }),
    contractedCents: integer("contracted_cents").notNull(),
    contractedOn: date("contracted_on").notNull(),
    monthlyCents: integer("monthly_cents"),
    notes: varchar("notes", { length: 1000 }),
  },
  (t) => [
    unique("finance_loan_owner_unique").on(t.ownerId, t.id),
    foreignKey({
      name: "finance_loan_vehicle_fk",
      columns: [t.ownerId, t.vehicleId],
      foreignColumns: [vehicle.ownerId, vehicle.id],
    }),
    check(
      "finance_loan_amount_ck",
      sql`${t.contractedCents} between 1 and ${financeLimit} and ${t.monthlyCents} between 0 and ${financeLimit}`,
    ),
  ],
);

export const financeReserve = pgTable(
  "finance_reserve",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: text("owner_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    vehicleId: uuid("vehicle_id"),
    title: varchar("title", { length: 120 }).notNull(),
    goalCents: integer("goal_cents"),
    monthlyCents: integer("monthly_cents"),
    notes: varchar("notes", { length: 1000 }),
  },
  (t) => [
    unique("finance_reserve_owner_unique").on(t.ownerId, t.id),
    foreignKey({
      name: "finance_reserve_vehicle_fk",
      columns: [t.ownerId, t.vehicleId],
      foreignColumns: [vehicle.ownerId, vehicle.id],
    }),
    check(
      "finance_reserve_amount_ck",
      sql`${t.goalCents} between 1 and ${financeLimit}`,
    ),
    check(
      "finance_reserve_monthly_ck",
      sql`${t.monthlyCents} between 0 and ${financeLimit}`,
    ),
  ],
);

export const financeOperation = pgTable(
  "finance_operation",
  {
    ownerId: text("owner_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    id: uuid("id").notNull(),
    fingerprint: varchar("fingerprint", { length: 64 }).notNull(),
    previous: jsonb("previous"),
    createdAt: dateTime("created_at").notNull().defaultNow(),
  },
  (t) => [unique("finance_operation_owner_unique").on(t.ownerId, t.id)],
);

export const usageKind = pgEnum("usage_kind", usageKinds);
export const usageCostKind = pgEnum("usage_cost_kind", costKinds);
export const usageFuel = pgEnum("usage_fuel", [
  "gasoline",
  "ethanol",
  "diesel",
  "other",
]);

export const vehicleComponent = pgTable(
  "vehicle_component",
  {
    id: uuid("id").primaryKey(),
    ownerId: text("owner_id").notNull(),
    vehicleId: uuid("vehicle_id").notNull(),
    previousId: uuid("previous_id"),
    title: varchar("title", { length: 100 }).notNull(),
    category: varchar("category", { length: 20 }).notNull(),
    position: varchar("position", { length: 80 }),
    brand: varchar("brand", { length: 100 }),
    model: varchar("model", { length: 100 }),
    specs: varchar("specs", { length: 500 }),
    installedOn: date("installed_on"),
    installedKm: integer("installed_km"),
    intervalKm: integer("interval_km"),
    intervalMonths: integer("interval_months"),
    condition: varchar("condition", { length: 120 }),
    notes: varchar("notes", { length: 1000 }),
    retiredOn: date("retired_on"),
    revision: integer("revision").notNull().default(0),
  },
  (t) => [
    unique("vehicle_component_scope_uq").on(t.ownerId, t.vehicleId, t.id),
    unique("vehicle_component_previous_uq").on(t.previousId),
    foreignKey({
      name: "vehicle_component_vehicle_fk",
      columns: [t.ownerId, t.vehicleId],
      foreignColumns: [vehicle.ownerId, vehicle.id],
    }).onDelete("cascade"),
    foreignKey({
      name: "vehicle_component_previous_fk",
      columns: [t.ownerId, t.vehicleId, t.previousId],
      foreignColumns: [t.ownerId, t.vehicleId, t.id],
    }),
    check(
      "vehicle_component_range_ck",
      sql`${t.installedKm} between 0 and 9999999 and coalesce(${t.intervalKm}, 1) between 1 and 9999999 and coalesce(${t.intervalMonths}, 1) between 1 and 120`,
    ),
    check(
      "vehicle_component_dates_ck",
      sql`${t.retiredOn} >= ${t.installedOn}`,
    ),
  ],
);

export const maintenancePlan = pgTable(
  "maintenance_plan",
  {
    id: uuid("id").primaryKey(),
    ownerId: text("owner_id").notNull(),
    vehicleId: uuid("vehicle_id").notNull(),
    componentId: uuid("component_id"),
    title: varchar("title", { length: 100 }).notNull(),
    category: varchar("category", { length: 20 }).notNull(),
    description: varchar("description", { length: 500 }),
    dueOn: date("due_on"),
    dueKm: integer("due_km"),
    intervalKm: integer("interval_km"),
    intervalMonths: integer("interval_months"),
    estimatedCents: integer("estimated_cents"),
    notes: varchar("notes", { length: 1000 }),
    cancelled: boolean("cancelled").notNull().default(false),
    revision: integer("revision").notNull().default(0),
  },
  (t) => [
    unique("maintenance_plan_scope_uq").on(t.ownerId, t.vehicleId, t.id),
    foreignKey({
      name: "maintenance_plan_vehicle_fk",
      columns: [t.ownerId, t.vehicleId],
      foreignColumns: [vehicle.ownerId, vehicle.id],
    }).onDelete("cascade"),
    foreignKey({
      name: "maintenance_plan_component_fk",
      columns: [t.ownerId, t.vehicleId, t.componentId],
      foreignColumns: [
        vehicleComponent.ownerId,
        vehicleComponent.vehicleId,
        vehicleComponent.id,
      ],
    }),
    check(
      "maintenance_plan_bounds_ck",
      sql`coalesce(${t.dueKm}, 0) between 0 and 9999999 and coalesce(${t.intervalKm}, 1) between 1 and 9999999 and coalesce(${t.intervalMonths}, 1) between 1 and 120 and coalesce(${t.estimatedCents}, 0) between 0 and ${financeLimit}`,
    ),
    check(
      "maintenance_plan_due_ck",
      sql`${t.dueOn} is not null or ${t.dueKm} is not null`,
    ),
  ],
);

export const maintenanceService = pgTable(
  "maintenance_service",
  {
    id: uuid("id").primaryKey(),
    ownerId: text("owner_id").notNull(),
    vehicleId: uuid("vehicle_id").notNull(),
    planId: uuid("plan_id"),
    category: varchar("category", { length: 20 }).notNull(),
    title: varchar("title", { length: 100 }).notNull(),
    description: varchar("description", { length: 500 }),
    day: date("day").notNull(),
    shop: varchar("shop", { length: 120 }),
    paidCents: integer("paid_cents"),
    notes: varchar("notes", { length: 1000 }),
    revision: integer("revision").notNull().default(0),
  },
  (t) => [
    unique("maintenance_service_scope_uq").on(t.ownerId, t.vehicleId, t.id),
    index("maintenance_service_day_idx").on(t.ownerId, t.vehicleId, t.day),
    foreignKey({
      name: "maintenance_service_vehicle_fk",
      columns: [t.ownerId, t.vehicleId],
      foreignColumns: [vehicle.ownerId, vehicle.id],
    }).onDelete("cascade"),
    foreignKey({
      name: "maintenance_service_plan_fk",
      columns: [t.ownerId, t.vehicleId, t.planId],
      foreignColumns: [
        maintenancePlan.ownerId,
        maintenancePlan.vehicleId,
        maintenancePlan.id,
      ],
    }),
    check(
      "maintenance_service_amount_ck",
      sql`${t.paidCents} between 0 and ${financeLimit}`,
    ),
  ],
);

export const maintenanceServiceComponent = pgTable(
  "maintenance_service_component",
  {
    ownerId: text("owner_id").notNull(),
    vehicleId: uuid("vehicle_id").notNull(),
    serviceId: uuid("service_id").notNull(),
    componentId: uuid("component_id").notNull(),
  },
  (t) => [
    unique("maintenance_service_component_uq").on(t.serviceId, t.componentId),
    foreignKey({
      name: "maintenance_link_service_fk",
      columns: [t.ownerId, t.vehicleId, t.serviceId],
      foreignColumns: [
        maintenanceService.ownerId,
        maintenanceService.vehicleId,
        maintenanceService.id,
      ],
    }).onDelete("cascade"),
    foreignKey({
      name: "maintenance_link_component_fk",
      columns: [t.ownerId, t.vehicleId, t.componentId],
      foreignColumns: [
        vehicleComponent.ownerId,
        vehicleComponent.vehicleId,
        vehicleComponent.id,
      ],
    }).onDelete("cascade"),
  ],
);

export const vehicleUsage = pgTable(
  "vehicle_usage",
  {
    id: uuid("id").primaryKey(),
    ownerId: text("owner_id").notNull(),
    vehicleId: uuid("vehicle_id").notNull(),
    maintenanceId: uuid("maintenance_id"),
    kind: usageKind("kind").notNull(),
    day: date("day").notNull(),
    time: varchar("time", { length: 5 }),
    km: integer("km"),
    quantity: integer("quantity"),
    cents: integer("cents"),
    costKind: usageCostKind("cost_kind"),
    fuel: usageFuel("fuel"),
    full: boolean("full"),
    station: varchar("station", { length: 120 }),
    notes: varchar("notes", { length: 1000 }),
    revision: integer("revision").notNull().default(0),
  },
  (t) => [
    unique("vehicle_usage_owner_vehicle_id_uq").on(
      t.ownerId,
      t.vehicleId,
      t.id,
    ),
    unique("vehicle_usage_maintenance_uq").on(t.maintenanceId),
    foreignKey({
      name: "vehicle_usage_maintenance_fk",
      columns: [t.ownerId, t.vehicleId, t.maintenanceId],
      foreignColumns: [
        maintenanceService.ownerId,
        maintenanceService.vehicleId,
        maintenanceService.id,
      ],
    }).onDelete("cascade"),
    check(
      "vehicle_usage_maintenance_ck",
      sql`${t.maintenanceId} is null or (${t.id} = ${t.maintenanceId} and ${t.kind} = 'manual')`,
    ),
    index("vehicle_usage_timeline_idx").on(t.ownerId, t.vehicleId, t.day),
    foreignKey({
      name: "vehicle_usage_vehicle_fk",
      columns: [t.ownerId, t.vehicleId],
      foreignColumns: [vehicle.ownerId, vehicle.id],
    }).onDelete("cascade"),
    check(
      "vehicle_usage_limits_ck",
      sql`${t.km} between 0 and 9999999 and coalesce(${t.quantity},1) between 1 and 999999999`,
    ),
    check(
      "vehicle_usage_value_ck",
      sql`${t.cents} between 0 and ${financeLimit}`,
    ),
    check(
      "vehicle_usage_time_ck",
      sql`${t.time} ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'`,
    ),
    check(
      "vehicle_usage_cost_ck",
      sql`(${t.cents} is null) = (${t.costKind} is null)`,
    ),
    check(
      "vehicle_usage_shape_ck",
      sql`case ${t.kind}
    when 'fuel' then ${t.quantity} is not null and ${t.cents} is not null and ${t.costKind} = 'actual' and ${t.fuel} is not null and ${t.full} is not null
    when 'manual' then ${t.km} is not null and ${t.quantity} is null and ${t.cents} is null and ${t.fuel} is null and ${t.full} is null and ${t.station} is null
    else ${t.fuel} is null and ${t.full} is null and ${t.station} is null end`,
    ),
  ],
);

export const insurancePolicy = pgTable(
  "insurance_policy",
  {
    id: uuid("id").primaryKey(),
    ownerId: text("owner_id").notNull(),
    vehicleId: uuid("vehicle_id").notNull(),
    revision: integer("revision").notNull().default(0),
    insurer: varchar("insurer", { length: 100 }).notNull(),
    reference: varchar("reference", { length: 100 }),
    broker: varchar("broker", { length: 100 }),
    contact: varchar("contact", { length: 160 }),
    startsOn: date("starts_on").notNull(),
    endsOn: date("ends_on").notNull(),
    premiumCents: integer("premium_cents"),
    method: varchar("method", { length: 20 }).notNull(),
    endedOn: date("ended_on"),
    ending: varchar("ending", { length: 20 }),
    towKm: integer("tow_km"),
    assistance: varchar("assistance", { length: 100 }),
    notes: varchar("notes", { length: 1000 }),
  },
  (t) => [
    unique("insurance_policy_scope_uq").on(t.ownerId, t.vehicleId, t.id),
    foreignKey({
      name: "insurance_policy_vehicle_fk",
      columns: [t.ownerId, t.vehicleId],
      foreignColumns: [vehicle.ownerId, vehicle.id],
    }).onDelete("cascade"),
    check(
      "insurance_policy_dates_ck",
      sql`${t.startsOn} <= ${t.endsOn} and (${t.endedOn} is null or ${t.endedOn} between ${t.startsOn} and ${t.endsOn}) and (${t.endedOn} is null) = (${t.ending} is null)`,
    ),
    check(
      "insurance_policy_fields_ck",
      sql`coalesce(${t.premiumCents},0) between 0 and ${financeLimit} and ${t.method} in ('single','installments') and (${t.ending} is null or ${t.ending} in ('cancelled','ended')) and coalesce(${t.towKm},0) between 0 and 99999`,
    ),
  ],
);

export const insuranceCoverage = pgTable(
  "insurance_coverage",
  {
    id: uuid("id").primaryKey(),
    ownerId: text("owner_id").notNull(),
    vehicleId: uuid("vehicle_id").notNull(),
    revision: integer("revision").notNull().default(0),
    policyId: uuid("policy_id").notNull(),
    title: varchar("title", { length: 100 }).notNull(),
    limitCents: integer("limit_cents"),
    fipe: integer("fipe"),
    deductibleCents: integer("deductible_cents"),
    notes: varchar("notes", { length: 1000 }),
  },
  (t) => [
    foreignKey({
      name: "insurance_coverage_policy_fk",
      columns: [t.ownerId, t.vehicleId, t.policyId],
      foreignColumns: [
        insurancePolicy.ownerId,
        insurancePolicy.vehicleId,
        insurancePolicy.id,
      ],
    }).onDelete("cascade"),
    check(
      "insurance_coverage_fields_ck",
      sql`coalesce(${t.limitCents},0) between 0 and ${financeLimit} and coalesce(${t.deductibleCents},0) between 0 and ${financeLimit} and coalesce(${t.fipe},0) between 0 and 1000`,
    ),
  ],
);

export const documentObligation = pgTable(
  "document_obligation",
  {
    id: uuid("id").primaryKey(),
    ownerId: text("owner_id").notNull(),
    vehicleId: uuid("vehicle_id").notNull(),
    revision: integer("revision").notNull().default(0),
    kind: varchar("kind", { length: 20 }).notNull(),
    title: varchar("title", { length: 100 }).notNull(),
    year: integer("year"),
    dueOn: date("due_on"),
    expectedCents: integer("expected_cents"),
    completedOn: date("completed_on"),
    notes: varchar("notes", { length: 1000 }),
  },
  (t) => [
    unique("document_obligation_scope_uq").on(t.ownerId, t.vehicleId, t.id),
    foreignKey({
      name: "document_obligation_vehicle_fk",
      columns: [t.ownerId, t.vehicleId],
      foreignColumns: [vehicle.ownerId, vehicle.id],
    }).onDelete("cascade"),
    check(
      "document_obligation_fields_ck",
      sql`coalesce(${t.expectedCents},0) between 0 and ${financeLimit} and ${t.year} between 1900 and 2200 or (${t.year} is null and coalesce(${t.expectedCents},0) between 0 and ${financeLimit})`,
    ),
  ],
);

export const compliancePayment = pgTable(
  "compliance_payment",
  {
    id: uuid("id").primaryKey(),
    ownerId: text("owner_id").notNull(),
    vehicleId: uuid("vehicle_id").notNull(),
    revision: integer("revision").notNull().default(0),
    policyId: uuid("policy_id"),
    obligationId: uuid("obligation_id"),
    number: integer("number").notNull(),
    dueOn: date("due_on"),
    expectedCents: integer("expected_cents"),
    paidOn: date("paid_on"),
    paidCents: integer("paid_cents"),
    notes: varchar("notes", { length: 1000 }),
  },
  (t) => [
    unique("compliance_payment_scope_uq").on(t.ownerId, t.vehicleId, t.id),
    unique("compliance_policy_payment_number_uq").on(t.policyId, t.number),
    unique("compliance_obligation_payment_number_uq").on(
      t.obligationId,
      t.number,
    ),
    foreignKey({
      name: "compliance_payment_policy_fk",
      columns: [t.ownerId, t.vehicleId, t.policyId],
      foreignColumns: [
        insurancePolicy.ownerId,
        insurancePolicy.vehicleId,
        insurancePolicy.id,
      ],
    }).onDelete("cascade"),
    foreignKey({
      name: "compliance_payment_obligation_fk",
      columns: [t.ownerId, t.vehicleId, t.obligationId],
      foreignColumns: [
        documentObligation.ownerId,
        documentObligation.vehicleId,
        documentObligation.id,
      ],
    }).onDelete("cascade"),
    check(
      "compliance_payment_source_ck",
      sql`(${t.policyId} is null) <> (${t.obligationId} is null)`,
    ),
    check(
      "compliance_payment_fields_ck",
      sql`coalesce(${t.expectedCents},0) between 0 and ${financeLimit} and coalesce(${t.paidCents},0) between 0 and ${financeLimit} and ${t.number} between 1 and 120 and (${t.paidOn} is not null or ${t.paidCents} is null) and (${t.policyId} is null or (${t.dueOn} is not null and ${t.expectedCents} is not null))`,
    ),
  ],
);

export const financeEntry = pgTable(
  "finance_entry",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: text("owner_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    operationId: uuid("operation_id").notNull(),
    vehicleId: uuid("vehicle_id"),
    usageId: uuid("usage_id"),
    compliancePaymentId: uuid("compliance_payment_id"),
    maintenanceId: uuid("maintenance_id"),
    planId: uuid("plan_id"),
    itemId: uuid("item_id"),
    equipmentId: uuid("equipment_id"),
    loanId: uuid("loan_id"),
    reserveId: uuid("reserve_id"),
    kind: financeNature("kind").notNull(),
    category: financeCategory("category"),
    description: varchar("description", { length: 120 }).notNull(),
    cents: integer("cents").notNull(),
    occurredOn: date("occurred_on").notNull(),
    notes: varchar("notes", { length: 1000 }),
    revision: integer("revision").notNull().default(0),
    createdAt: dateTime("created_at").notNull().defaultNow(),
  },
  (t) => [
    foreignKey({
      name: "finance_entry_operation_fk",
      columns: [t.ownerId, t.operationId],
      foreignColumns: [financeOperation.ownerId, financeOperation.id],
    }),
    foreignKey({
      name: "finance_entry_vehicle_fk",
      columns: [t.ownerId, t.vehicleId],
      foreignColumns: [vehicle.ownerId, vehicle.id],
    }),
    foreignKey({
      name: "finance_entry_plan_fk",
      columns: [t.ownerId, t.planId],
      foreignColumns: [acquisitionPlan.ownerId, acquisitionPlan.id],
    }),
    foreignKey({
      name: "finance_entry_item_fk",
      columns: [t.planId, t.itemId],
      foreignColumns: [acquisitionItem.planId, acquisitionItem.id],
    }),
    foreignKey({
      name: "finance_entry_equipment_fk",
      columns: [t.ownerId, t.equipmentId],
      foreignColumns: [equipment.ownerId, equipment.id],
    }),
    foreignKey({
      name: "finance_entry_loan_fk",
      columns: [t.ownerId, t.loanId],
      foreignColumns: [financeLoan.ownerId, financeLoan.id],
    }),
    foreignKey({
      name: "finance_entry_reserve_fk",
      columns: [t.ownerId, t.reserveId],
      foreignColumns: [financeReserve.ownerId, financeReserve.id],
    }),
    unique("finance_entry_maintenance_uq").on(t.maintenanceId),
    foreignKey({
      name: "finance_entry_maintenance_fk",
      columns: [t.ownerId, t.vehicleId, t.maintenanceId],
      foreignColumns: [
        maintenanceService.ownerId,
        maintenanceService.vehicleId,
        maintenanceService.id,
      ],
    }),
    check(
      "finance_entry_maintenance_ck",
      sql`${t.maintenanceId} is null or (${t.vehicleId} is not null and ${t.id} = ${t.maintenanceId} and ${t.kind} = 'expense' and ${t.category} is not distinct from 'maintenance' and ${t.usageId} is null and ${t.planId} is null and ${t.itemId} is null)`,
    ),
    unique("finance_entry_vehicle_scope_uq").on(t.ownerId, t.vehicleId, t.id),
    unique("finance_entry_compliance_payment_uq").on(t.compliancePaymentId),
    foreignKey({
      name: "finance_entry_compliance_payment_fk",
      columns: [t.ownerId, t.vehicleId, t.compliancePaymentId],
      foreignColumns: [
        compliancePayment.ownerId,
        compliancePayment.vehicleId,
        compliancePayment.id,
      ],
    }),
    check(
      "finance_entry_compliance_payment_ck",
      sql`${t.compliancePaymentId} is null or (${t.id} = ${t.compliancePaymentId} and ${t.vehicleId} is not null and ${t.kind} = 'expense' and coalesce(${t.category} in ('insurance','documentation'),false) and ${t.usageId} is null and ${t.maintenanceId} is null and ${t.planId} is null and ${t.itemId} is null)`,
    ),
    unique("finance_entry_usage_uq").on(t.usageId),
    foreignKey({
      name: "finance_entry_usage_fk",
      columns: [t.ownerId, t.vehicleId, t.usageId],
      foreignColumns: [
        vehicleUsage.ownerId,
        vehicleUsage.vehicleId,
        vehicleUsage.id,
      ],
    }),
    check(
      "finance_entry_usage_ck",
      sql`${t.usageId} is null or (${t.vehicleId} is not null and ${t.kind} = 'expense' and ${t.category} is not distinct from 'fuel' and ${t.planId} is null and ${t.itemId} is null)`,
    ),
    uniqueIndex("finance_vehicle_event_uq")
      .on(t.ownerId, t.vehicleId, t.kind)
      .where(sql`${t.kind} in ('vehicle_purchase', 'vehicle_sale')`),
    unique("finance_equipment_acquisition_uq").on(t.ownerId, t.equipmentId),
    unique("finance_operation_nature_uq").on(t.ownerId, t.operationId, t.kind),
    index("finance_entry_date_idx").on(t.ownerId, t.occurredOn),
    index("finance_entry_vehicle_idx").on(t.ownerId, t.vehicleId, t.occurredOn),
    index("finance_entry_plan_idx").on(t.ownerId, t.planId),
    index("finance_entry_loan_idx").on(t.ownerId, t.loanId),
    index("finance_entry_reserve_idx").on(t.ownerId, t.reserveId),
    check(
      "finance_entry_amount_ck",
      sql`${t.cents} between 1 and ${financeLimit}`,
    ),
    check(
      "finance_entry_loan_ck",
      sql`(${t.loanId} is not null) = (${t.kind} in ('loan_receipt', 'loan_principal', 'loan_interest'))`,
    ),
    check(
      "finance_entry_reserve_ck",
      sql`(${t.reserveId} is not null) = (${t.kind} in ('reserve_deposit', 'reserve_withdrawal'))`,
    ),
    check(
      "finance_entry_equipment_ck",
      sql`(${t.equipmentId} is not null) = (${t.kind} = 'equipment_purchase')`,
    ),
    check(
      "finance_entry_category_ck",
      sql`(${t.category} is not null) = (${t.kind} in ('expense', 'equipment_purchase'))`,
    ),
    check(
      "finance_entry_vehicle_ck",
      sql`${t.kind} not in ('vehicle_purchase', 'vehicle_sale') or ${t.vehicleId} is not null`,
    ),
    check(
      "finance_entry_plan_ck",
      sql`${t.planId} is null or ${t.kind} in ('vehicle_purchase', 'equipment_purchase', 'expense')`,
    ),
    check(
      "finance_entry_item_ck",
      sql`${t.itemId} is null or (${t.planId} is not null and ${t.kind} in ('expense', 'equipment_purchase'))`,
    ),
  ],
);

export const insuranceClaim = pgTable(
  "insurance_claim",
  {
    id: uuid("id").primaryKey(),
    ownerId: text("owner_id").notNull(),
    vehicleId: uuid("vehicle_id").notNull(),
    revision: integer("revision").notNull().default(0),
    policyId: uuid("policy_id"),
    serviceId: uuid("service_id"),
    expenseId: uuid("expense_id"),
    day: date("day").notNull(),
    kind: varchar("kind", { length: 20 }).notNull(),
    description: varchar("description", { length: 500 }).notNull(),
    protocol: varchar("protocol", { length: 100 }),
    state: varchar("state", { length: 20 }).notNull(),
    notes: varchar("notes", { length: 1000 }),
  },
  (t) => [
    unique("insurance_claim_scope_uq").on(t.ownerId, t.vehicleId, t.id),
    foreignKey({
      name: "insurance_claim_vehicle_fk",
      columns: [t.ownerId, t.vehicleId],
      foreignColumns: [vehicle.ownerId, vehicle.id],
    }).onDelete("cascade"),
    foreignKey({
      name: "insurance_claim_policy_fk",
      columns: [t.ownerId, t.vehicleId, t.policyId],
      foreignColumns: [
        insurancePolicy.ownerId,
        insurancePolicy.vehicleId,
        insurancePolicy.id,
      ],
    }),
    foreignKey({
      name: "insurance_claim_service_fk",
      columns: [t.ownerId, t.vehicleId, t.serviceId],
      foreignColumns: [
        maintenanceService.ownerId,
        maintenanceService.vehicleId,
        maintenanceService.id,
      ],
    }),
    foreignKey({
      name: "insurance_claim_expense_fk",
      columns: [t.ownerId, t.vehicleId, t.expenseId],
      foreignColumns: [
        financeEntry.ownerId,
        financeEntry.vehicleId,
        financeEntry.id,
      ],
    }),
  ],
);
