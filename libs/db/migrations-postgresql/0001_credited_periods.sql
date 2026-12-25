CREATE TABLE "credited_period" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"kind" text NOT NULL,
	"start_date" text NOT NULL,
	"end_date" text NOT NULL,
	"hours" double precision
);
--> statement-breakpoint
ALTER TABLE "credited_period" ADD CONSTRAINT "credited_period_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "credited_period_user_id_index" ON "credited_period" USING btree ("user_id");