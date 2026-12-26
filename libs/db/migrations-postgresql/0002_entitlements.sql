CREATE TABLE "entitlement" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"annexe" text NOT NULL,
	"contract_end_date" text NOT NULL,
	"anniversary_date" text NOT NULL,
	"daily_allowance_cents" integer
);
--> statement-breakpoint
ALTER TABLE "entitlement" ADD CONSTRAINT "entitlement_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "entitlement_user_contract_end_unique" ON "entitlement" USING btree ("user_id","contract_end_date");