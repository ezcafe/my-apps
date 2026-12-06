-- Older transactions have editable dates and no durable scheduled slot.
ALTER TABLE money_transaction ADD COLUMN recurrence_scheduled_at timestamptz;
--> statement-breakpoint
CREATE UNIQUE INDEX money_tx_recurrence_slot_uq
  ON money_transaction (workspace_id, recurrence_source_id, recurrence_scheduled_at)
  WHERE recurrence_source_id IS NOT NULL AND recurrence_scheduled_at IS NOT NULL;
