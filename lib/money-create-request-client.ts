type PendingCreate = { id: string; bodyKey: string };

export function moneyCreateInput(
  pending: { current: PendingCreate | null },
  body: Record<string, unknown>,
  workspaceId: string | null,
) {
  const bodyKey = JSON.stringify([workspaceId, body]);
  if (pending.current?.bodyKey !== bodyKey) {
    pending.current = { id: crypto.randomUUID(), bodyKey };
  }
  return { ...body, clientRequestId: pending.current.id };
}
