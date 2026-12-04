import { sql } from "drizzle-orm";
import {
  ownershipStatuses,
  powertrains,
  vehicleTypes,
} from "../../features/garage/model.ts";
import {
  boolean,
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
