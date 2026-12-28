export type StreamFilterMode = "all" | "needs_review" | "recurring";

export type StreamRowInput = {
  id: string;
  kind: string;
  amountMinor: number;
  occurredAt: string;
  categoryId?: string | null;
  accountId?: string | null;
  accountName?: string | null;
  merchantName?: string | null;
  notes?: string | null;
  recurrenceId?: string | null;
};

export type StreamDateGroup<T extends StreamRowInput = StreamRowInput> = {
  dateKey: string;
  label: string;
  netMinor: number;
  items: T[];
};

const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

function utcTodayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  if (!y || !m || !d) return dateKey;
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

function formatDateLabel(
  dateKey: string,
  todayKey: string,
  yesterdayKey: string,
): string {
  if (dateKey === todayKey) return "Today";
  if (dateKey === yesterdayKey) return "Yesterday";
  const parts = dateKey.split("-").map(Number);
  const m = parts[1];
  const d = parts[2];
  if (!m || !d) return dateKey;
  const mon = MONTH_NAMES[m - 1] ?? "";
  return `${mon} ${d}`;
}

export function rowNetEffectMinor(row: Pick<StreamRowInput, "kind" | "amountMinor">): number {
  if (row.kind === "income") return row.amountMinor;
  if (row.kind === "expense") return -row.amountMinor;
  return 0;
}

export function filterStreamMode<T extends StreamRowInput>(
  rows: readonly T[],
  mode: StreamFilterMode,
  searchQuery = "",
): T[] {
  const q = searchQuery.trim().toLowerCase();
  return rows.filter((row) => {
    if (mode === "needs_review") {
      const missingAccount = !row.accountId;
      const missingCategory = row.kind !== "transfer" && !row.categoryId;
      if (!missingAccount && !missingCategory) return false;
    } else if (mode === "recurring") {
      if (!row.recurrenceId) return false;
    }
    if (q) {
      const hay = [row.merchantName, row.notes, row.accountName, row.kind]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function formatStreamTime(occurredAt: string): string {
  const timestamp = Date.parse(occurredAt);
  if (!Number.isFinite(timestamp)) return "";
  const dt = new Date(timestamp);
  const hh = String(dt.getUTCHours()).padStart(2, "0");
  const mm = String(dt.getUTCMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

export function groupTransactionsByDate<T extends StreamRowInput>(
  rows: readonly T[],
  todayKey: string = utcTodayKey(),
): StreamDateGroup<T>[] {
  const yesterdayKey = shiftDateKey(todayKey, -1);
  const byDate = new Map<string, { netMinor: number; items: T[] }>();

  const ordered = rows.map((row) => ({ row, timestamp: Date.parse(row.occurredAt) }))
    .sort((a, b) => (b.timestamp - a.timestamp) || b.row.id.localeCompare(a.row.id));
  for (const { row, timestamp } of ordered) {
    const dateKey = Number.isFinite(timestamp) ? new Date(timestamp).toISOString().slice(0, 10) : todayKey;
    const bucket = byDate.get(dateKey) ?? { netMinor: 0, items: [] };
    bucket.netMinor += rowNetEffectMinor(row);
    bucket.items.push(row);
    byDate.set(dateKey, bucket);
  }

  return Array.from(byDate.entries())
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([dateKey, bucket]) => ({
      dateKey,
      label: formatDateLabel(dateKey, todayKey, yesterdayKey),
      netMinor: bucket.netMinor,
      items: bucket.items,
    }));
}
