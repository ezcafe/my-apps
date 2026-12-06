CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_stat_statements;

-- Runtime login, maintenance login and scoped maintenance permissions.
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'money_app') THEN
    CREATE ROLE money_app LOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE;
  END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'money_cron') THEN
    CREATE ROLE money_cron NOLOGIN NOSUPERUSER BYPASSRLS NOCREATEDB NOCREATEROLE;
  END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'money_maintenance') THEN
    CREATE ROLE money_maintenance LOGIN NOINHERIT NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE;
  END IF;
END
$$;

DO $$
BEGIN
  EXECUTE format('GRANT CONNECT ON DATABASE %I TO money_app', current_database());
  EXECUTE format('GRANT CONNECT ON DATABASE %I TO money_maintenance', current_database());
END
$$;
GRANT USAGE ON SCHEMA public TO money_app;
GRANT USAGE ON SCHEMA public TO money_cron;
GRANT money_cron TO money_maintenance WITH INHERIT FALSE, SET TRUE;
