CREATE TYPE "public"."acquisition_budget_category" AS ENUM('acquisition', 'documentation', 'inspection', 'transport', 'protection', 'accessories', 'customization', 'reserve', 'other');--> statement-breakpoint
CREATE TYPE "public"."acquisition_budget_status" AS ENUM('planned', 'confirmed', 'excluded');--> statement-breakpoint
CREATE TYPE "public"."equipment_category" AS ENUM('helmet', 'jacket', 'pants', 'gloves', 'boots', 'protection', 'accessories', 'tools', 'other');--> statement-breakpoint
CREATE TYPE "public"."equipment_status" AS ENUM('planned', 'owned', 'sold', 'discarded');--> statement-breakpoint
CREATE TYPE "public"."acquisition_priority" AS ENUM('high', 'normal', 'low');--> statement-breakpoint
CREATE TYPE "public"."acquisition_offer_condition" AS ENUM('new', 'used');--> statement-breakpoint
CREATE TYPE "public"."acquisition_offer_status" AS ENUM('available', 'negotiating', 'discarded');--> statement-breakpoint
CREATE TYPE "public"."acquisition_plan_status" AS ENUM('open', 'acquired', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."acquisition_seller_type" AS ENUM('store', 'private');--> statement-breakpoint
CREATE TABLE "acquisition_item" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" text NOT NULL,
	"plan_id" uuid NOT NULL,
	"equipment_id" uuid,
	"description" varchar(120) NOT NULL,
	"category" "acquisition_budget_category" NOT NULL,
	"priority" "acquisition_priority" NOT NULL,
	"status" "acquisition_budget_status" NOT NULL,
	"quantity" integer NOT NULL,
	"unit_cents" integer,
	"notes" varchar(1000),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "acquisition_item_plan_equipment_uq" UNIQUE("plan_id","equipment_id"),
	CONSTRAINT "acquisition_item_quantity_money_check" CHECK ("acquisition_item"."quantity" between 1 and 1000 and "acquisition_item"."unit_cents" between 0 and 100000000),
	CONSTRAINT "acquisition_item_equipment_category_check" CHECK ("acquisition_item"."equipment_id" is null or "acquisition_item"."category" in ('protection','accessories'))
);
--> statement-breakpoint
CREATE TABLE "acquisition_offer" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" text NOT NULL,
	"plan_id" uuid NOT NULL,
	"title" varchar(100) NOT NULL,
	"price_cents" integer NOT NULL,
	"negotiated_cents" integer,
	"additional_cents" integer DEFAULT 0 NOT NULL,
	"year" integer,
	"mileage" integer,
	"trim" varchar(100),
	"condition" "acquisition_offer_condition",
	"seller" "acquisition_seller_type",
	"location" varchar(120),
	"url" varchar(500),
	"notes" varchar(1000),
	"status" "acquisition_offer_status" NOT NULL,
	"reference" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "acquisition_offer_reference_check" CHECK (not "acquisition_offer"."reference" or "acquisition_offer"."status" <> 'discarded'),
	CONSTRAINT "acquisition_offer_money_check" CHECK ("acquisition_offer"."price_cents" between 0 and 100000000 and "acquisition_offer"."additional_cents" between 0 and 100000000 and ("acquisition_offer"."negotiated_cents" is null or "acquisition_offer"."negotiated_cents" between 0 and 100000000)),
	CONSTRAINT "acquisition_offer_mileage_year_check" CHECK (("acquisition_offer"."mileage" is null or "acquisition_offer"."mileage" between 0 and 9999999) and ("acquisition_offer"."year" is null or "acquisition_offer"."year" between 1886 and 2100))
);
--> statement-breakpoint
CREATE TABLE "acquisition_plan" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" text NOT NULL,
	"vehicle_id" uuid NOT NULL,
	"title" varchar(100) NOT NULL,
	"status" "acquisition_plan_status" DEFAULT 'open' NOT NULL,
	"available_cents" integer,
	"sale_vehicle_id" uuid,
	"sale_cents" integer,
	"notes" varchar(1000),
	"closed_budget" jsonb,
	"closed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "acquisition_plan_owner_id_uq" UNIQUE("owner_id","id"),
	CONSTRAINT "acquisition_plan_money_check" CHECK (("acquisition_plan"."available_cents" is null or "acquisition_plan"."available_cents" between 0 and 100000000) and ("acquisition_plan"."sale_cents" is null or ("acquisition_plan"."sale_vehicle_id" is not null and "acquisition_plan"."sale_cents" between 0 and 100000000))),
	CONSTRAINT "acquisition_plan_distinct_vehicle_check" CHECK ("acquisition_plan"."vehicle_id" <> "acquisition_plan"."sale_vehicle_id"),
	CONSTRAINT "acquisition_plan_closure_check" CHECK (("acquisition_plan"."status" = 'open' and "acquisition_plan"."closed_at" is null and "acquisition_plan"."closed_budget" is null) or ("acquisition_plan"."status" <> 'open' and "acquisition_plan"."closed_at" is not null and "acquisition_plan"."closed_budget" is not null))
);
--> statement-breakpoint
CREATE TABLE "acquisition_step" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" text NOT NULL,
	"plan_id" uuid NOT NULL,
	"title" varchar(120) NOT NULL,
	"done" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "equipment" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" text NOT NULL,
	"vehicle_id" uuid,
	"name" varchar(100) NOT NULL,
	"make" varchar(80),
	"model" varchar(80),
	"category" "equipment_category" NOT NULL,
	"status" "equipment_status" NOT NULL,
	"quantity" integer NOT NULL,
	"estimated_cents" integer,
	"acquired_cents" integer,
	"acquired_on" date,
	"notes" varchar(1000),
	"url" varchar(500),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "equipment_owner_id_uq" UNIQUE("owner_id","id"),
	CONSTRAINT "equipment_quantity_money_check" CHECK ("equipment"."quantity" between 1 and 1000 and ("equipment"."estimated_cents" is null or "equipment"."estimated_cents" between 0 and 100000000) and ("equipment"."acquired_cents" is null or "equipment"."acquired_cents" between 0 and 100000000)),
	CONSTRAINT "equipment_planned_check" CHECK ("equipment"."status" <> 'planned' or ("equipment"."acquired_on" is null and "equipment"."acquired_cents" is null))
);
--> statement-breakpoint
ALTER TABLE "acquisition_item" ADD CONSTRAINT "acquisition_item_plan_fk" FOREIGN KEY ("owner_id","plan_id") REFERENCES "public"."acquisition_plan"("owner_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "acquisition_item" ADD CONSTRAINT "acquisition_item_equipment_fk" FOREIGN KEY ("owner_id","equipment_id") REFERENCES "public"."equipment"("owner_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "acquisition_offer" ADD CONSTRAINT "acquisition_offer_plan_fk" FOREIGN KEY ("owner_id","plan_id") REFERENCES "public"."acquisition_plan"("owner_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "acquisition_plan" ADD CONSTRAINT "acquisition_plan_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "acquisition_plan" ADD CONSTRAINT "acquisition_plan_vehicle_fk" FOREIGN KEY ("owner_id","vehicle_id") REFERENCES "public"."vehicle"("owner_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "acquisition_plan" ADD CONSTRAINT "acquisition_plan_sale_vehicle_fk" FOREIGN KEY ("owner_id","sale_vehicle_id") REFERENCES "public"."vehicle"("owner_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "acquisition_step" ADD CONSTRAINT "acquisition_step_plan_fk" FOREIGN KEY ("owner_id","plan_id") REFERENCES "public"."acquisition_plan"("owner_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "equipment" ADD CONSTRAINT "equipment_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "equipment" ADD CONSTRAINT "equipment_vehicle_fk" FOREIGN KEY ("owner_id","vehicle_id") REFERENCES "public"."vehicle"("owner_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "acquisition_item_plan_idx" ON "acquisition_item" USING btree ("owner_id","plan_id");--> statement-breakpoint
CREATE INDEX "acquisition_offer_plan_idx" ON "acquisition_offer" USING btree ("owner_id","plan_id");--> statement-breakpoint
CREATE UNIQUE INDEX "acquisition_offer_reference_idx" ON "acquisition_offer" USING btree ("owner_id","plan_id") WHERE "acquisition_offer"."reference";--> statement-breakpoint
CREATE UNIQUE INDEX "acquisition_plan_one_open_vehicle_idx" ON "acquisition_plan" USING btree ("owner_id","vehicle_id") WHERE "acquisition_plan"."status" = 'open';--> statement-breakpoint
CREATE INDEX "acquisition_step_plan_idx" ON "acquisition_step" USING btree ("owner_id","plan_id");--> statement-breakpoint
CREATE INDEX "equipment_owner_status_idx" ON "equipment" USING btree ("owner_id","status");