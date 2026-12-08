CREATE TABLE "compliance_payment" (
	"id" uuid PRIMARY KEY NOT NULL,
	"owner_id" text NOT NULL,
	"vehicle_id" uuid NOT NULL,
	"revision" integer DEFAULT 0 NOT NULL,
	"policy_id" uuid,
	"obligation_id" uuid,
	"number" integer NOT NULL,
	"due_on" date,
	"expected_cents" integer,
	"paid_on" date,
	"paid_cents" integer,
	"notes" varchar(1000),
	CONSTRAINT "compliance_payment_scope_uq" UNIQUE("owner_id","vehicle_id","id"),
	CONSTRAINT "compliance_policy_payment_number_uq" UNIQUE("policy_id","number"),
	CONSTRAINT "compliance_obligation_payment_number_uq" UNIQUE("obligation_id","number"),
	CONSTRAINT "compliance_payment_source_ck" CHECK (("compliance_payment"."policy_id" is null) <> ("compliance_payment"."obligation_id" is null)),
	CONSTRAINT "compliance_payment_fields_ck" CHECK (coalesce("compliance_payment"."expected_cents",0) between 0 and 100000000 and coalesce("compliance_payment"."paid_cents",0) between 0 and 100000000 and "compliance_payment"."number" between 1 and 120 and ("compliance_payment"."paid_on" is not null or "compliance_payment"."paid_cents" is null) and ("compliance_payment"."policy_id" is null or ("compliance_payment"."due_on" is not null and "compliance_payment"."expected_cents" is not null)))
);
--> statement-breakpoint
CREATE TABLE "document_obligation" (
	"id" uuid PRIMARY KEY NOT NULL,
	"owner_id" text NOT NULL,
	"vehicle_id" uuid NOT NULL,
	"revision" integer DEFAULT 0 NOT NULL,
	"kind" varchar(20) NOT NULL,
	"title" varchar(100) NOT NULL,
	"year" integer,
	"due_on" date,
	"expected_cents" integer,
	"completed_on" date,
	"notes" varchar(1000),
	CONSTRAINT "document_obligation_scope_uq" UNIQUE("owner_id","vehicle_id","id"),
	CONSTRAINT "document_obligation_fields_ck" CHECK (coalesce("document_obligation"."expected_cents",0) between 0 and 100000000 and "document_obligation"."year" between 1900 and 2200 or ("document_obligation"."year" is null and coalesce("document_obligation"."expected_cents",0) between 0 and 100000000))
);
--> statement-breakpoint
CREATE TABLE "insurance_claim" (
	"id" uuid PRIMARY KEY NOT NULL,
	"owner_id" text NOT NULL,
	"vehicle_id" uuid NOT NULL,
	"revision" integer DEFAULT 0 NOT NULL,
	"policy_id" uuid,
	"service_id" uuid,
	"expense_id" uuid,
	"day" date NOT NULL,
	"kind" varchar(20) NOT NULL,
	"description" varchar(500) NOT NULL,
	"protocol" varchar(100),
	"state" varchar(20) NOT NULL,
	"notes" varchar(1000),
	CONSTRAINT "insurance_claim_scope_uq" UNIQUE("owner_id","vehicle_id","id")
);
--> statement-breakpoint
CREATE TABLE "insurance_coverage" (
	"id" uuid PRIMARY KEY NOT NULL,
	"owner_id" text NOT NULL,
	"vehicle_id" uuid NOT NULL,
	"revision" integer DEFAULT 0 NOT NULL,
	"policy_id" uuid NOT NULL,
	"title" varchar(100) NOT NULL,
	"limit_cents" integer,
	"fipe" integer,
	"deductible_cents" integer,
	"notes" varchar(1000),
	CONSTRAINT "insurance_coverage_fields_ck" CHECK (coalesce("insurance_coverage"."limit_cents",0) between 0 and 100000000 and coalesce("insurance_coverage"."deductible_cents",0) between 0 and 100000000 and coalesce("insurance_coverage"."fipe",0) between 0 and 1000)
);
--> statement-breakpoint
CREATE TABLE "insurance_policy" (
	"id" uuid PRIMARY KEY NOT NULL,
	"owner_id" text NOT NULL,
	"vehicle_id" uuid NOT NULL,
	"revision" integer DEFAULT 0 NOT NULL,
	"insurer" varchar(100) NOT NULL,
	"reference" varchar(100),
	"broker" varchar(100),
	"contact" varchar(160),
	"starts_on" date NOT NULL,
	"ends_on" date NOT NULL,
	"premium_cents" integer,
	"method" varchar(20) NOT NULL,
	"ended_on" date,
	"ending" varchar(20),
	"tow_km" integer,
	"assistance" varchar(100),
	"notes" varchar(1000),
	CONSTRAINT "insurance_policy_scope_uq" UNIQUE("owner_id","vehicle_id","id"),
	CONSTRAINT "insurance_policy_dates_ck" CHECK ("insurance_policy"."starts_on" <= "insurance_policy"."ends_on" and ("insurance_policy"."ended_on" is null or "insurance_policy"."ended_on" between "insurance_policy"."starts_on" and "insurance_policy"."ends_on") and ("insurance_policy"."ended_on" is null) = ("insurance_policy"."ending" is null)),
	CONSTRAINT "insurance_policy_fields_ck" CHECK (coalesce("insurance_policy"."premium_cents",0) between 0 and 100000000 and "insurance_policy"."method" in ('single','installments') and ("insurance_policy"."ending" is null or "insurance_policy"."ending" in ('cancelled','ended')) and coalesce("insurance_policy"."tow_km",0) between 0 and 99999)
);
--> statement-breakpoint
ALTER TABLE "finance_entry" ADD COLUMN "compliance_payment_id" uuid;--> statement-breakpoint
ALTER TABLE "compliance_payment" ADD CONSTRAINT "compliance_payment_policy_fk" FOREIGN KEY ("owner_id","vehicle_id","policy_id") REFERENCES "public"."insurance_policy"("owner_id","vehicle_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "compliance_payment" ADD CONSTRAINT "compliance_payment_obligation_fk" FOREIGN KEY ("owner_id","vehicle_id","obligation_id") REFERENCES "public"."document_obligation"("owner_id","vehicle_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_obligation" ADD CONSTRAINT "document_obligation_vehicle_fk" FOREIGN KEY ("owner_id","vehicle_id") REFERENCES "public"."vehicle"("owner_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "insurance_claim" ADD CONSTRAINT "insurance_claim_vehicle_fk" FOREIGN KEY ("owner_id","vehicle_id") REFERENCES "public"."vehicle"("owner_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "insurance_claim" ADD CONSTRAINT "insurance_claim_policy_fk" FOREIGN KEY ("owner_id","vehicle_id","policy_id") REFERENCES "public"."insurance_policy"("owner_id","vehicle_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "insurance_claim" ADD CONSTRAINT "insurance_claim_service_fk" FOREIGN KEY ("owner_id","vehicle_id","service_id") REFERENCES "public"."maintenance_service"("owner_id","vehicle_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "finance_entry" ADD CONSTRAINT "finance_entry_vehicle_scope_uq" UNIQUE("owner_id","vehicle_id","id");--> statement-breakpoint
ALTER TABLE "insurance_claim" ADD CONSTRAINT "insurance_claim_expense_fk" FOREIGN KEY ("owner_id","vehicle_id","expense_id") REFERENCES "public"."finance_entry"("owner_id","vehicle_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "insurance_coverage" ADD CONSTRAINT "insurance_coverage_policy_fk" FOREIGN KEY ("owner_id","vehicle_id","policy_id") REFERENCES "public"."insurance_policy"("owner_id","vehicle_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "insurance_policy" ADD CONSTRAINT "insurance_policy_vehicle_fk" FOREIGN KEY ("owner_id","vehicle_id") REFERENCES "public"."vehicle"("owner_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "finance_entry" ADD CONSTRAINT "finance_entry_compliance_payment_fk" FOREIGN KEY ("owner_id","vehicle_id","compliance_payment_id") REFERENCES "public"."compliance_payment"("owner_id","vehicle_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "finance_entry" ADD CONSTRAINT "finance_entry_compliance_payment_uq" UNIQUE("compliance_payment_id");--> statement-breakpoint
ALTER TABLE "finance_entry" ADD CONSTRAINT "finance_entry_compliance_payment_ck" CHECK ("finance_entry"."compliance_payment_id" is null or ("finance_entry"."id" = "finance_entry"."compliance_payment_id" and "finance_entry"."vehicle_id" is not null and "finance_entry"."kind" = 'expense' and coalesce("finance_entry"."category" in ('insurance','documentation'),false) and "finance_entry"."usage_id" is null and "finance_entry"."maintenance_id" is null and "finance_entry"."plan_id" is null and "finance_entry"."item_id" is null));