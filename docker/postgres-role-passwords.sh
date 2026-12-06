#!/bin/sh

# Values are read from the container environment, not command-line arguments.
psql --no-psqlrc --no-password --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  --set ON_ERROR_STOP=1 <<'SQL'
\getenv app_password MONEY_APP_DB_PASSWORD
\getenv maintenance_password MONEY_MAINTENANCE_DB_PASSWORD
BEGIN;
ALTER ROLE money_app PASSWORD :'app_password';
ALTER ROLE money_maintenance PASSWORD :'maintenance_password';
COMMIT;
SQL
