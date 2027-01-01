CREATE TABLE "onboarding" (
	"user_id" text PRIMARY KEY NOT NULL,
	"step" text NOT NULL,
	"situation" text,
	"trade" text
);
--> statement-breakpoint
ALTER TABLE "onboarding" ADD CONSTRAINT "onboarding_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;