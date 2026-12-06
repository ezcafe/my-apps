-- Configure login passwords via deployment secrets after provisioning roles.
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'money_maintenance') THEN
    CREATE ROLE money_maintenance LOGIN NOINHERIT NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE;
  END IF;
  EXECUTE format('GRANT CONNECT ON DATABASE %I TO money_maintenance', current_database());
END
$$;
--> statement-breakpoint
GRANT money_cron TO money_maintenance WITH INHERIT FALSE, SET TRUE;
REVOKE money_cron FROM money_app;
--> statement-breakpoint
DO $$
BEGIN
  IF pg_has_role('money_app', 'money_cron', 'MEMBER') THEN
    RAISE EXCEPTION 'Remove inherited money_cron membership from money_app before this migration';
  END IF;
END
$$;
--> statement-breakpoint
REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM money_cron;
REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public FROM money_cron;
REVOKE ALL PRIVILEGES ON ALL FUNCTIONS IN SCHEMA public FROM money_cron;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL PRIVILEGES ON TABLES FROM money_cron;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL PRIVILEGES ON SEQUENCES FROM money_cron;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL PRIVILEGES ON FUNCTIONS FROM money_cron;
--> statement-breakpoint
GRANT SELECT ON money_recurrent_template, baby_telegram_link, workspace_member,
  loan, loan_schedule_installment, loan_installment_status, loan_push_subscription,
  investment_instrument TO money_cron;
GRANT SELECT, INSERT, UPDATE ON investment_quote, investment_quote_daily TO money_cron;
GRANT SELECT, DELETE ON security_rate_limit, money_import_preview, baby_import_preview,
  loans_import_preview, baby_quick_care_request TO money_cron;
GRANT SELECT, INSERT, UPDATE, DELETE ON apple_wallet_channel_state, apple_wallet_subscriber,
  apple_wallet_device, apple_wallet_registration, apple_wallet_issue_token TO money_cron;
