CREATE TABLE "maintenance_plan" (
	"id" uuid PRIMARY KEY NOT NULL,
	"owner_id" text NOT NULL,
	"vehicle_id" uuid NOT NULL,
	"component_id" uuid,
	"title" varchar(100) NOT NULL,
	"category" varchar(20) NOT NULL,
	"description" varchar(500),
	"due_on" date,
	"due_km" integer,
	"interval_km" integer,
	"interval_months" integer,
	"estimated_cents" integer,
	"notes" varchar(1000),
	"cancelled" boolean DEFAULT false NOT NULL,
	"revision" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "maintenance_plan_scope_uq" UNIQUE("owner_id","vehicle_id","id"),
	CONSTRAINT "maintenance_plan_bounds_ck" CHECK (coalesce("maintenance_plan"."due_km", 0) between 0 and 9999999 and coalesce("maintenance_plan"."interval_km", 1) between 1 and 9999999 and coalesce("maintenance_plan"."interval_months", 1) between 1 and 120 and coalesce("maintenance_plan"."estimated_cents", 0) between 0 and 100000000),
	CONSTRAINT "maintenance_plan_due_ck" CHECK ("maintenance_plan"."due_on" is not null or "maintenance_plan"."due_km" is not null)
);
--> statement-breakpoint
CREATE TABLE "maintenance_service" (
	"id" uuid PRIMARY KEY NOT NULL,
	"owner_id" text NOT NULL,
	"vehicle_id" uuid NOT NULL,
	"plan_id" uuid,
	"category" varchar(20) NOT NULL,
	"title" varchar(100) NOT NULL,
	"description" varchar(500),
	"day" date NOT NULL,
	"shop" varchar(120),
	"paid_cents" integer,
	"notes" varchar(1000),
	"revision" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "maintenance_service_scope_uq" UNIQUE("owner_id","vehicle_id","id"),
	CONSTRAINT "maintenance_service_amount_ck" CHECK ("maintenance_service"."paid_cents" between 0 and 100000000)
);
--> statement-breakpoint
CREATE TABLE "maintenance_service_component" (
	"owner_id" text NOT NULL,
	"vehicle_id" uuid NOT NULL,
	"service_id" uuid NOT NULL,
	"component_id" uuid NOT NULL,
	CONSTRAINT "maintenance_service_component_uq" UNIQUE("service_id","component_id")
);
--> statement-breakpoint
CREATE TABLE "vehicle_component" (
	"id" uuid PRIMARY KEY NOT NULL,
	"owner_id" text NOT NULL,
	"vehicle_id" uuid NOT NULL,
	"previous_id" uuid,
	"title" varchar(100) NOT NULL,
	"category" varchar(20) NOT NULL,
	"position" varchar(80),
	"brand" varchar(100),
	"model" varchar(100),
	"specs" varchar(500),
	"installed_on" date,
	"installed_km" integer,
	"interval_km" integer,
	"interval_months" integer,
	"condition" varchar(120),
	"notes" varchar(1000),
	"retired_on" date,
	"revision" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "vehicle_component_scope_uq" UNIQUE("owner_id","vehicle_id","id"),
	CONSTRAINT "vehicle_component_previous_uq" UNIQUE("previous_id"),
	CONSTRAINT "vehicle_component_range_ck" CHECK ("vehicle_component"."installed_km" between 0 and 9999999 and coalesce("vehicle_component"."interval_km", 1) between 1 and 9999999 and coalesce("vehicle_component"."interval_months", 1) between 1 and 120),
	CONSTRAINT "vehicle_component_dates_ck" CHECK ("vehicle_component"."retired_on" >= "vehicle_component"."installed_on")
);
--> statement-breakpoint
ALTER TABLE "finance_entry" ADD COLUMN "maintenance_id" uuid;--> statement-breakpoint
ALTER TABLE "vehicle_usage" ADD COLUMN "maintenance_id" uuid;--> statement-breakpoint
ALTER TABLE "maintenance_plan" ADD CONSTRAINT "maintenance_plan_vehicle_fk" FOREIGN KEY ("owner_id","vehicle_id") REFERENCES "public"."vehicle"("owner_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "maintenance_plan" ADD CONSTRAINT "maintenance_plan_component_fk" FOREIGN KEY ("owner_id","vehicle_id","component_id") REFERENCES "public"."vehicle_component"("owner_id","vehicle_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "maintenance_service" ADD CONSTRAINT "maintenance_service_vehicle_fk" FOREIGN KEY ("owner_id","vehicle_id") REFERENCES "public"."vehicle"("owner_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "maintenance_service" ADD CONSTRAINT "maintenance_service_plan_fk" FOREIGN KEY ("owner_id","vehicle_id","plan_id") REFERENCES "public"."maintenance_plan"("owner_id","vehicle_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "maintenance_service_component" ADD CONSTRAINT "maintenance_link_service_fk" FOREIGN KEY ("owner_id","vehicle_id","service_id") REFERENCES "public"."maintenance_service"("owner_id","vehicle_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "maintenance_service_component" ADD CONSTRAINT "maintenance_link_component_fk" FOREIGN KEY ("owner_id","vehicle_id","component_id") REFERENCES "public"."vehicle_component"("owner_id","vehicle_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vehicle_component" ADD CONSTRAINT "vehicle_component_vehicle_fk" FOREIGN KEY ("owner_id","vehicle_id") REFERENCES "public"."vehicle"("owner_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vehicle_component" ADD CONSTRAINT "vehicle_component_previous_fk" FOREIGN KEY ("owner_id","vehicle_id","previous_id") REFERENCES "public"."vehicle_component"("owner_id","vehicle_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "maintenance_service_day_idx" ON "maintenance_service" USING btree ("owner_id","vehicle_id","day");--> statement-breakpoint
ALTER TABLE "finance_entry" ADD CONSTRAINT "finance_entry_maintenance_fk" FOREIGN KEY ("owner_id","vehicle_id","maintenance_id") REFERENCES "public"."maintenance_service"("owner_id","vehicle_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vehicle_usage" ADD CONSTRAINT "vehicle_usage_maintenance_fk" FOREIGN KEY ("owner_id","vehicle_id","maintenance_id") REFERENCES "public"."maintenance_service"("owner_id","vehicle_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "finance_entry" ADD CONSTRAINT "finance_entry_maintenance_uq" UNIQUE("maintenance_id");--> statement-breakpoint
ALTER TABLE "vehicle_usage" ADD CONSTRAINT "vehicle_usage_maintenance_uq" UNIQUE("maintenance_id");--> statement-breakpoint
ALTER TABLE "finance_entry" ADD CONSTRAINT "finance_entry_maintenance_ck" CHECK ("finance_entry"."maintenance_id" is null or ("finance_entry"."vehicle_id" is not null and "finance_entry"."id" = "finance_entry"."maintenance_id" and "finance_entry"."kind" = 'expense' and "finance_entry"."category" is not distinct from 'maintenance' and "finance_entry"."usage_id" is null and "finance_entry"."plan_id" is null and "finance_entry"."item_id" is null));--> statement-breakpoint
ALTER TABLE "vehicle_usage" ADD CONSTRAINT "vehicle_usage_maintenance_ck" CHECK ("vehicle_usage"."maintenance_id" is null or ("vehicle_usage"."id" = "vehicle_usage"."maintenance_id" and "vehicle_usage"."kind" = 'manual'));