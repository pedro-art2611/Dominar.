CREATE TYPE "public"."usage_cost_kind" AS ENUM('actual', 'estimate');--> statement-breakpoint
CREATE TYPE "public"."usage_fuel" AS ENUM('gasoline', 'ethanol', 'diesel', 'other');--> statement-breakpoint
CREATE TYPE "public"."usage_kind" AS ENUM('manual', 'fuel', 'charge');--> statement-breakpoint
CREATE TABLE "vehicle_usage" (
	"id" uuid PRIMARY KEY NOT NULL,
	"owner_id" text NOT NULL,
	"vehicle_id" uuid NOT NULL,
	"kind" "usage_kind" NOT NULL,
	"day" date NOT NULL,
	"time" varchar(5),
	"km" integer,
	"quantity" integer,
	"cents" integer,
	"cost_kind" "usage_cost_kind",
	"fuel" "usage_fuel",
	"full" boolean,
	"station" varchar(120),
	"notes" varchar(1000),
	"revision" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "vehicle_usage_owner_vehicle_id_uq" UNIQUE("owner_id","vehicle_id","id"),
	CONSTRAINT "vehicle_usage_limits_ck" CHECK ("vehicle_usage"."km" between 0 and 9999999 and coalesce("vehicle_usage"."quantity",1) between 1 and 999999999),
	CONSTRAINT "vehicle_usage_value_ck" CHECK ("vehicle_usage"."cents" between 0 and 100000000),
	CONSTRAINT "vehicle_usage_time_ck" CHECK ("vehicle_usage"."time" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
	CONSTRAINT "vehicle_usage_cost_ck" CHECK (("vehicle_usage"."cents" is null) = ("vehicle_usage"."cost_kind" is null)),
	CONSTRAINT "vehicle_usage_shape_ck" CHECK (case "vehicle_usage"."kind"
    when 'fuel' then "vehicle_usage"."quantity" is not null and "vehicle_usage"."cents" is not null and "vehicle_usage"."cost_kind" = 'actual' and "vehicle_usage"."fuel" is not null and "vehicle_usage"."full" is not null
    when 'manual' then "vehicle_usage"."km" is not null and "vehicle_usage"."quantity" is null and "vehicle_usage"."cents" is null and "vehicle_usage"."fuel" is null and "vehicle_usage"."full" is null and "vehicle_usage"."station" is null
    else "vehicle_usage"."fuel" is null and "vehicle_usage"."full" is null and "vehicle_usage"."station" is null end)
);
--> statement-breakpoint
ALTER TABLE "finance_entry" ADD COLUMN "usage_id" uuid;--> statement-breakpoint
ALTER TABLE "vehicle_usage" ADD CONSTRAINT "vehicle_usage_vehicle_fk" FOREIGN KEY ("owner_id","vehicle_id") REFERENCES "public"."vehicle"("owner_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "vehicle_usage_timeline_idx" ON "vehicle_usage" USING btree ("owner_id","vehicle_id","day");--> statement-breakpoint
ALTER TABLE "finance_entry" ADD CONSTRAINT "finance_entry_usage_fk" FOREIGN KEY ("owner_id","vehicle_id","usage_id") REFERENCES "public"."vehicle_usage"("owner_id","vehicle_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "finance_entry" ADD CONSTRAINT "finance_entry_usage_uq" UNIQUE("usage_id");--> statement-breakpoint
ALTER TABLE "finance_entry" ADD CONSTRAINT "finance_entry_usage_ck" CHECK ("finance_entry"."usage_id" is null or ("finance_entry"."vehicle_id" is not null and "finance_entry"."kind" = 'expense' and "finance_entry"."category" is not distinct from 'fuel' and "finance_entry"."plan_id" is null and "finance_entry"."item_id" is null));