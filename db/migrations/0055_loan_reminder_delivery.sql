CREATE TABLE "loan_reminder_delivery" (
  "schedule_installment_id" uuid NOT NULL REFERENCES "loan_schedule_installment" ("id") ON DELETE CASCADE,
  "subscription_id" uuid NOT NULL REFERENCES "loan_push_subscription" ("id") ON DELETE CASCADE,
  "notification_day" date NOT NULL,
  "status" text NOT NULL DEFAULT 'pending',
  "attempts" integer NOT NULL DEFAULT 0,
  "next_attempt_at" timestamptz NOT NULL DEFAULT now(),
  "lease_token" uuid,
  "lease_until" timestamptz,
  PRIMARY KEY ("notification_day", "schedule_installment_id", "subscription_id"),
  CONSTRAINT "loan_reminder_delivery_status_ck" CHECK ("status" IN ('pending', 'sent', 'terminal')),
  CONSTRAINT "loan_reminder_delivery_attempts_ck" CHECK ("attempts" BETWEEN 0 AND 4),
  CONSTRAINT "loan_reminder_delivery_lease_ck" CHECK (("lease_token" IS NULL) = ("lease_until" IS NULL))
);--> statement-breakpoint
CREATE INDEX "loan_reminder_delivery_claim_idx"
  ON "loan_reminder_delivery" ("notification_day", "next_attempt_at", "schedule_installment_id", "subscription_id")
  WHERE "status" = 'pending';--> statement-breakpoint
CREATE INDEX "loan_reminder_delivery_installment_idx"
  ON "loan_reminder_delivery" ("schedule_installment_id");--> statement-breakpoint
CREATE INDEX "loan_reminder_delivery_subscription_idx"
  ON "loan_reminder_delivery" ("subscription_id");--> statement-breakpoint
REVOKE ALL ON "loan_reminder_delivery" FROM money_app;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON "loan_reminder_delivery" TO money_cron;--> statement-breakpoint
GRANT SELECT ON "workspace", "workspace_member_app" TO money_cron;
