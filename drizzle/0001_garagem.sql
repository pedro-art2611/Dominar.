CREATE TYPE "public"."vehicle_powertrain" AS ENUM('combustion', 'electric', 'hybrid', 'other');--> statement-breakpoint
CREATE TYPE "public"."vehicle_type" AS ENUM('motorcycle', 'car', 'light_truck', 'other');--> statement-breakpoint
CREATE TYPE "public"."ownership_status" AS ENUM('planned', 'active', 'sold');--> statement-breakpoint
CREATE TABLE "garage_selection" (
	"owner_id" text PRIMARY KEY NOT NULL,
	"vehicle_id" uuid NOT NULL
);
--> statement-breakpoint
CREATE TABLE "vehicle" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" text NOT NULL,
	"nickname" varchar(80),
	"make" varchar(80),
	"model" varchar(80),
	"trim" varchar(100),
	"manufacture_year" integer,
	"model_year" integer,
	"type" "vehicle_type",
	"powertrain" "vehicle_powertrain",
	"status" "ownership_status" NOT NULL,
	"initial_odometer_km" integer,
	"acquired_on" date,
	"sold_on" date,
	"notes" varchar(1000),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "vehicle_owner_id_unique" UNIQUE("owner_id","id"),
	CONSTRAINT "vehicle_identification_check" CHECK (coalesce(nullif(btrim("vehicle"."model"), ''), nullif(btrim("vehicle"."nickname"), '')) is not null),
	CONSTRAINT "vehicle_years_check" CHECK (("vehicle"."manufacture_year" between 1886 and 2100 or "vehicle"."manufacture_year" is null) and ("vehicle"."model_year" between 1886 and 2100 or "vehicle"."model_year" is null)),
	CONSTRAINT "vehicle_odometer_check" CHECK ("vehicle"."initial_odometer_km" between 0 and 9999999),
	CONSTRAINT "vehicle_acquisition_status_check" CHECK ("vehicle"."status" <> 'planned' or "vehicle"."acquired_on" is null),
	CONSTRAINT "vehicle_sale_status_check" CHECK ("vehicle"."status" = 'sold' or "vehicle"."sold_on" is null),
	CONSTRAINT "vehicle_ownership_dates_check" CHECK ("vehicle"."acquired_on" <= "vehicle"."sold_on")
);
--> statement-breakpoint
ALTER TABLE "garage_selection" ADD CONSTRAINT "garage_selection_owner_vehicle_fk" FOREIGN KEY ("owner_id","vehicle_id") REFERENCES "public"."vehicle"("owner_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vehicle" ADD CONSTRAINT "vehicle_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "vehicle_owner_status_idx" ON "vehicle" USING btree ("owner_id","status");