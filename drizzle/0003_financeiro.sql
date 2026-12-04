CREATE TYPE "public"."finance_category" AS ENUM('fuel', 'maintenance', 'insurance', 'documentation', 'equipment', 'accessories', 'customization', 'transport', 'parking', 'other');--> statement-breakpoint
CREATE TYPE "public"."finance_nature" AS ENUM('expense', 'vehicle_purchase', 'vehicle_sale', 'equipment_purchase', 'loan_receipt', 'loan_principal', 'loan_interest', 'reserve_deposit', 'reserve_withdrawal');--> statement-breakpoint
CREATE TABLE "finance_entry" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" text NOT NULL,
	"operation_id" uuid NOT NULL,
	"vehicle_id" uuid,
	"plan_id" uuid,
	"item_id" uuid,
	"equipment_id" uuid,
	"loan_id" uuid,
	"reserve_id" uuid,
	"kind" "finance_nature" NOT NULL,
	"category" "finance_category",
	"description" varchar(120) NOT NULL,
	"cents" integer NOT NULL,
	"occurred_on" date NOT NULL,
	"notes" varchar(1000),
	"revision" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "finance_equipment_acquisition_uq" UNIQUE("owner_id","equipment_id"),
	CONSTRAINT "finance_operation_nature_uq" UNIQUE("owner_id","operation_id","kind"),
	CONSTRAINT "finance_entry_amount_ck" CHECK ("finance_entry"."cents" between 1 and 100000000),
	CONSTRAINT "finance_entry_loan_ck" CHECK (("finance_entry"."loan_id" is not null) = ("finance_entry"."kind" in ('loan_receipt', 'loan_principal', 'loan_interest'))),
	CONSTRAINT "finance_entry_reserve_ck" CHECK (("finance_entry"."reserve_id" is not null) = ("finance_entry"."kind" in ('reserve_deposit', 'reserve_withdrawal'))),
	CONSTRAINT "finance_entry_equipment_ck" CHECK (("finance_entry"."equipment_id" is not null) = ("finance_entry"."kind" = 'equipment_purchase')),
	CONSTRAINT "finance_entry_category_ck" CHECK (("finance_entry"."category" is not null) = ("finance_entry"."kind" in ('expense', 'equipment_purchase'))),
	CONSTRAINT "finance_entry_vehicle_ck" CHECK ("finance_entry"."kind" not in ('vehicle_purchase', 'vehicle_sale') or "finance_entry"."vehicle_id" is not null),
	CONSTRAINT "finance_entry_plan_ck" CHECK ("finance_entry"."plan_id" is null or "finance_entry"."kind" in ('vehicle_purchase', 'equipment_purchase', 'expense')),
	CONSTRAINT "finance_entry_item_ck" CHECK ("finance_entry"."item_id" is null or ("finance_entry"."plan_id" is not null and "finance_entry"."kind" in ('expense', 'equipment_purchase')))
);
--> statement-breakpoint
CREATE TABLE "finance_loan" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" text NOT NULL,
	"vehicle_id" uuid,
	"title" varchar(120) NOT NULL,
	"creditor" varchar(120),
	"contracted_cents" integer NOT NULL,
	"contracted_on" date NOT NULL,
	"monthly_cents" integer,
	"notes" varchar(1000),
	CONSTRAINT "finance_loan_owner_unique" UNIQUE("owner_id","id"),
	CONSTRAINT "finance_loan_amount_ck" CHECK ("finance_loan"."contracted_cents" between 1 and 100000000 and "finance_loan"."monthly_cents" between 0 and 100000000)
);
--> statement-breakpoint
CREATE TABLE "finance_operation" (
	"owner_id" text NOT NULL,
	"id" uuid NOT NULL,
	"fingerprint" varchar(64) NOT NULL,
	"previous" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "finance_operation_owner_unique" UNIQUE("owner_id","id")
);
--> statement-breakpoint
CREATE TABLE "finance_reserve" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" text NOT NULL,
	"vehicle_id" uuid,
	"title" varchar(120) NOT NULL,
	"goal_cents" integer,
	"monthly_cents" integer,
	"notes" varchar(1000),
	CONSTRAINT "finance_reserve_owner_unique" UNIQUE("owner_id","id"),
	CONSTRAINT "finance_reserve_amount_ck" CHECK ("finance_reserve"."goal_cents" between 1 and 100000000),
	CONSTRAINT "finance_reserve_monthly_ck" CHECK ("finance_reserve"."monthly_cents" between 0 and 100000000)
);
--> statement-breakpoint
ALTER TABLE "finance_entry" ADD CONSTRAINT "finance_entry_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "finance_entry" ADD CONSTRAINT "finance_entry_operation_fk" FOREIGN KEY ("owner_id","operation_id") REFERENCES "public"."finance_operation"("owner_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "finance_entry" ADD CONSTRAINT "finance_entry_vehicle_fk" FOREIGN KEY ("owner_id","vehicle_id") REFERENCES "public"."vehicle"("owner_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "finance_entry" ADD CONSTRAINT "finance_entry_plan_fk" FOREIGN KEY ("owner_id","plan_id") REFERENCES "public"."acquisition_plan"("owner_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "acquisition_item" ADD CONSTRAINT "acquisition_item_plan_id_uq" UNIQUE("plan_id","id");
ALTER TABLE "finance_entry" ADD CONSTRAINT "finance_entry_item_fk" FOREIGN KEY ("plan_id","item_id") REFERENCES "public"."acquisition_item"("plan_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "finance_entry" ADD CONSTRAINT "finance_entry_equipment_fk" FOREIGN KEY ("owner_id","equipment_id") REFERENCES "public"."equipment"("owner_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "finance_entry" ADD CONSTRAINT "finance_entry_loan_fk" FOREIGN KEY ("owner_id","loan_id") REFERENCES "public"."finance_loan"("owner_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "finance_entry" ADD CONSTRAINT "finance_entry_reserve_fk" FOREIGN KEY ("owner_id","reserve_id") REFERENCES "public"."finance_reserve"("owner_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "finance_loan" ADD CONSTRAINT "finance_loan_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "finance_loan" ADD CONSTRAINT "finance_loan_vehicle_fk" FOREIGN KEY ("owner_id","vehicle_id") REFERENCES "public"."vehicle"("owner_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "finance_operation" ADD CONSTRAINT "finance_operation_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "finance_reserve" ADD CONSTRAINT "finance_reserve_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "finance_reserve" ADD CONSTRAINT "finance_reserve_vehicle_fk" FOREIGN KEY ("owner_id","vehicle_id") REFERENCES "public"."vehicle"("owner_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "finance_vehicle_event_uq" ON "finance_entry" USING btree ("owner_id","vehicle_id","kind") WHERE "finance_entry"."kind" in ('vehicle_purchase', 'vehicle_sale');--> statement-breakpoint
CREATE INDEX "finance_entry_date_idx" ON "finance_entry" USING btree ("owner_id","occurred_on");--> statement-breakpoint
CREATE INDEX "finance_entry_vehicle_idx" ON "finance_entry" USING btree ("owner_id","vehicle_id","occurred_on");--> statement-breakpoint
CREATE INDEX "finance_entry_plan_idx" ON "finance_entry" USING btree ("owner_id","plan_id");--> statement-breakpoint
CREATE INDEX "finance_entry_loan_idx" ON "finance_entry" USING btree ("owner_id","loan_id");--> statement-breakpoint
CREATE INDEX "finance_entry_reserve_idx" ON "finance_entry" USING btree ("owner_id","reserve_id");--> statement-breakpoint
