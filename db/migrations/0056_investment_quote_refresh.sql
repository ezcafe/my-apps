ALTER TABLE investment_instrument
  ADD COLUMN quote_refresh_after timestamptz,
  ADD COLUMN quote_history_through text;
--> statement-breakpoint
CREATE INDEX investment_instrument_quote_refresh_idx
  ON investment_instrument (quote_refresh_after NULLS FIRST, id)
  WHERE archived = 0;
--> statement-breakpoint
CREATE TABLE investment_fx_quote (
  from_currency text NOT NULL,
  to_currency text NOT NULL,
  rate double precision NOT NULL CHECK (rate > 0 AND rate < 'Infinity'::double precision),
  as_of timestamptz NOT NULL,
  PRIMARY KEY (from_currency, to_currency)
);
--> statement-breakpoint
REVOKE INSERT, UPDATE, DELETE ON investment_fx_quote FROM money_app;
GRANT SELECT ON investment_fx_quote TO money_app;
GRANT SELECT, INSERT, UPDATE ON investment_fx_quote TO money_cron;
GRANT SELECT (id, default_currency) ON workspace TO money_cron;
GRANT UPDATE (quote_refresh_after, quote_history_through) ON investment_instrument TO money_cron;
