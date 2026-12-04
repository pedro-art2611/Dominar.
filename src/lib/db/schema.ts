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
