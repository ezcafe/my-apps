import { getCurrencyFractionDigits } from "@/lib/format-money";

const scales = { k: 1000, m: 1000000, b: 1000000000 } as const;

export function parseMoneyEntryAmount(value: string, currency: string): number | null {
  const input = value.trim().toLowerCase();
  const short = /^(\d+(?:[.,]\d+)?)\s*([kmb])$/.exec(input);
  const isVnd = currency.toUpperCase() === "VND";
  const plain = isVnd ? /^(?:\d+|\d{1,3}(?:\.\d{3})+)$/ : /^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d*)?$/;
  if (!short && !plain.test(input)) return null;
  const major = short
    ? Number(short[1].replace(",", ".")) * scales[short[2] as keyof typeof scales]
    : Number(input.replace(isVnd ? /\./g : /,/g, ""));
  const minor = Math.round(major * 10 ** getCurrencyFractionDigits(currency));
  return Number.isSafeInteger(minor) ? minor : null;
}

export function formatMoneyEntryAmount(value: string, currency: string): string {
  const isVnd = currency.toUpperCase() === "VND";
  const plain = value.trim();
  const normalized = isVnd && /^\d{1,3}(?:\.\d{3})*\.\d{4,}$/.test(plain)
    ? plain.replace(/\./g, "")
    : !isVnd && /^[0-9,]+(?:\.\d*)?$/.test(plain)
      ? plain.replace(/,/g, "")
      : value;
  const minor = parseMoneyEntryAmount(normalized, currency);
  if (minor === null) return value;
  const digits = getCurrencyFractionDigits(currency);
  if (digits && /\.$/.test(value)) return value;
  const fraction = digits && !/[kmb]$/i.test(value.trim()) ? (value.split(".")[1]?.length ?? 0) : 0;
  return new Intl.NumberFormat(digits ? "en-US" : "vi-VN", {
    minimumFractionDigits: Math.min(digits, fraction),
    maximumFractionDigits: digits,
  }).format(minor / 10 ** digits);
}
