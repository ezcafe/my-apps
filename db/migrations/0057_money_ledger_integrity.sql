ALTER TABLE money_account
  ADD COLUMN opening_balance_minor bigint,
  ADD CONSTRAINT money_account_workspace_id_uq UNIQUE (workspace_id, id);
--> statement-breakpoint
ALTER TABLE money_transaction
  ADD COLUMN transfer_direction text,
  ADD COLUMN balance_applied boolean,
  ADD CONSTRAINT money_tx_transfer_direction_ck CHECK (
    transfer_direction IS NULL OR (kind = 'transfer' AND transfer_pair_id IS NOT NULL AND transfer_direction IN ('out', 'in'))
  ),
  ADD CONSTRAINT money_tx_balance_applied_ck CHECK (balance_applied IS DISTINCT FROM false);
--> statement-breakpoint
CREATE UNIQUE INDEX money_tx_transfer_direction_uq
  ON money_transaction (workspace_id, transfer_pair_id, transfer_direction)
  WHERE transfer_direction IS NOT NULL;
--> statement-breakpoint
CREATE FUNCTION money_validate_ledger_shape() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF (NEW.kind, NEW.transfer_pair_id, NEW.transfer_direction) IS NOT DISTINCT FROM
       (OLD.kind, OLD.transfer_pair_id, OLD.transfer_direction) THEN
      RETURN NEW;
    END IF;
    IF (OLD.kind = 'transfer') <> (NEW.kind = 'transfer') OR
       (OLD.transfer_direction IS NOT NULL AND NEW.transfer_direction IS NULL) THEN
      RAISE EXCEPTION 'Cannot change the ledger entry shape' USING ERRCODE = '23514';
    END IF;
  END IF;
  IF NEW.kind = 'transfer' THEN
    IF NEW.transfer_pair_id IS NULL OR NEW.transfer_direction IS NULL OR NEW.transfer_direction NOT IN ('out', 'in') THEN
      RAISE EXCEPTION 'A transfer requires a pair and a direction' USING ERRCODE = '23514';
    END IF;
  ELSIF NEW.transfer_pair_id IS NOT NULL OR NEW.transfer_direction IS NOT NULL THEN
    RAISE EXCEPTION 'Only a transfer can have a pair or a direction' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER money_tx_validate_ledger_shape
  BEFORE INSERT OR UPDATE OF kind, transfer_pair_id, transfer_direction ON money_transaction
  FOR EACH ROW EXECUTE FUNCTION money_validate_ledger_shape();
--> statement-breakpoint
CREATE TABLE money_balance_adjustment (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspace (id) ON DELETE CASCADE,
  account_id uuid NOT NULL,
  before_minor bigint NOT NULL,
  delta_minor bigint NOT NULL,
  after_minor bigint NOT NULL,
  created_by_sub text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  source text NOT NULL,
  CONSTRAINT money_balance_adjustment_account_fk FOREIGN KEY (workspace_id, account_id)
    REFERENCES money_account (workspace_id, id) ON DELETE RESTRICT,
  CONSTRAINT money_balance_adjustment_source_ck CHECK (source IN ('manual', 'import')),
  CONSTRAINT money_balance_adjustment_amounts_ck CHECK (
    before_minor BETWEEN -9007199254740991 AND 9007199254740991 AND
    delta_minor BETWEEN -9007199254740991 AND 9007199254740991 AND
    after_minor BETWEEN -9007199254740991 AND 9007199254740991 AND
    delta_minor <> 0 AND after_minor::numeric = before_minor::numeric + delta_minor::numeric
  )
);
--> statement-breakpoint
CREATE INDEX money_balance_adjustment_account_idx ON money_balance_adjustment (workspace_id, account_id, created_at);
--> statement-breakpoint
CREATE TABLE money_create_request (
  workspace_id uuid NOT NULL REFERENCES workspace (id) ON DELETE CASCADE,
  user_sub text NOT NULL,
  client_request_id text NOT NULL,
  request_hash text NOT NULL,
  transaction_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, user_sub, client_request_id),
  CONSTRAINT money_create_request_key_ck CHECK (client_request_id = btrim(client_request_id) AND length(client_request_id) BETWEEN 1 AND 128),
  CONSTRAINT money_create_request_hash_ck CHECK (request_hash ~ '^[a-f0-9]{64}$')
);
--> statement-breakpoint
CREATE TABLE investment_statement_source (
  workspace_id uuid NOT NULL REFERENCES workspace (id) ON DELETE CASCADE,
  platform text NOT NULL,
  source_hash text NOT NULL,
  row_type text NOT NULL,
  external_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, platform, source_hash, row_type, external_id),
  CONSTRAINT investment_statement_source_platform_ck CHECK (platform = 'ctrader'),
  CONSTRAINT investment_statement_source_hash_ck CHECK (source_hash ~ '^[a-f0-9]{64}$'),
  CONSTRAINT investment_statement_source_type_ck CHECK (row_type IN ('trade', 'position', 'cash')),
  CONSTRAINT investment_statement_source_external_id_ck CHECK (external_id = btrim(external_id) AND length(external_id) BETWEEN 1 AND 256)
);
--> statement-breakpoint
ALTER TABLE money_balance_adjustment ENABLE ROW LEVEL SECURITY;
ALTER TABLE money_balance_adjustment FORCE ROW LEVEL SECURITY;
CREATE POLICY money_balance_adjustment_workspace_rls ON money_balance_adjustment
  USING (workspace_id = app_current_workspace_id()) WITH CHECK (workspace_id = app_current_workspace_id());
--> statement-breakpoint
ALTER TABLE money_create_request ENABLE ROW LEVEL SECURITY;
ALTER TABLE money_create_request FORCE ROW LEVEL SECURITY;
CREATE POLICY money_create_request_workspace_rls ON money_create_request
  USING (workspace_id = app_current_workspace_id()) WITH CHECK (workspace_id = app_current_workspace_id());
--> statement-breakpoint
ALTER TABLE investment_statement_source ENABLE ROW LEVEL SECURITY;
ALTER TABLE investment_statement_source FORCE ROW LEVEL SECURITY;
CREATE POLICY investment_statement_source_workspace_rls ON investment_statement_source
  USING (workspace_id = app_current_workspace_id()) WITH CHECK (workspace_id = app_current_workspace_id());
--> statement-breakpoint
REVOKE ALL ON money_balance_adjustment, money_create_request, investment_statement_source
  FROM PUBLIC, money_app, money_maintenance, money_cron;
GRANT SELECT, INSERT, DELETE ON money_balance_adjustment, money_create_request, investment_statement_source TO money_app;
