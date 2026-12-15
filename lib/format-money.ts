import { checkedMinor } from "./money-minor";

const VND_SYMBOL = "\u20AB"; // ₫

/** Symbol for amount input leading add-on (not full formatted money). */
export function getCurrencySymbol(currency: string): string {
  const code = currency.toUpperCase();
  if (code === "VND") return VND_SYMBOL;
  try {
    const parts = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: code,
      currencyDisplay: "narrowSymbol",
    }).formatToParts(0);
    const sym = parts.find((p) => p.type === "currency");
    if (sym?.value && sym.value.length <= 3) return sym.value;
  } catch {
    /* fall through */
  }
  return "$";
}

/** Leading/trailing addons for “$1 = [rate] ₫” FX inputs. */
export function fxRateInputAddons(
  fromCurrency: string,
  toCurrency: string,
): { leading: string; trailing: string } {
  return {
    leading: `${getCurrencySymbol(fromCurrency)}1 =`,
    trailing: getCurrencySymbol(toCurrency),
  };
}

export function getCurrencyFractionDigits(currency: string): number {
  return currency.toUpperCase() === "VND" ? 0 : 2;
}

export function formatMinor(minor: number, currency = "USD") {
  const code = currency.toUpperCase();
  const fractionDigits = getCurrencyFractionDigits(code);
  const exact = minorToMajorInput(minor, code);
  const [integer, fraction] = exact.split(".");
  const whole = integer === "-0" ? -0 : BigInt(integer);
  try {
    const formatter = new Intl.NumberFormat(code === "VND" ? "vi-VN" : "en-US", {
      ...(code !== "VND" ? { style: "currency", currency: code } : {}),
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    });
    const formatted = formatter.formatToParts(whole)
      .map((part) => part.type === "fraction" ? fraction : part.value)
      .join("");
    return code === "VND" ? `${formatted}${VND_SYMBOL}` : formatted;
  } catch {
    return code === "VND" ? `${exact}${VND_SYMBOL}` : `${code} ${exact}`;
  }
}

/** Shared k/M/B/T ladder for compact currency and percent display. */
function compactScale(abs: number): {
  divisor: number;
  suffix: string;
  maxDigits: number;
} {
  let divisor = 1;
  let suffix = "";
  if (abs >= 1e12) {
    divisor = 1e12;
    suffix = "T";
  } else if (abs >= 1e9) {
    divisor = 1e9;
    suffix = "B";
  } else if (abs >= 1e6) {
    divisor = 1e6;
    suffix = "M";
  } else if (abs >= 1e3) {
    divisor = 1e3;
    suffix = "k";
  }
  const scaled = abs / divisor;
  const maxDigits = scaled >= 100 ? 0 : scaled >= 10 ? 1 : 2;
  return { divisor, suffix, maxDigits };
}

/** Formats minor units into compact currency strings (e.g. $1.5m, 150m₫, $12.5k). */
export function formatCompactMinor(minor: number, currency = "USD"): string {
  const code = currency.toUpperCase();
  const fractionDigits = getCurrencyFractionDigits(currency);
  const scale = 10 ** fractionDigits;
  const major = checkedMinor(minor, "stored") / scale;
  const abs = Math.abs(major);

  if (abs < 1000) {
    return formatMinor(minor, currency);
  }

  const { divisor, suffix, maxDigits } = compactScale(abs);
  const unit = suffix.toLowerCase();
  const numStr = new Intl.NumberFormat(code === "VND" ? "vi-VN" : "en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDigits,
  }).format(abs / divisor);

  const sign = major < 0 ? "-" : "";

  if (code === "VND") {
    return `${sign}${numStr}${unit} ${VND_SYMBOL}`;
  }

  const symbol = getCurrencySymbol(currency);
  return `${sign}${symbol}${numStr}${unit}`;
}

/** Formats a percentage number into a compact string (e.g. 50.5%, 1.5k%, 150M%). */
export function formatCompactPercent(percent: number): string {
  const abs = Math.abs(percent);

  if (abs < 1000) {
    return `${percent.toFixed(1)}%`;
  }

  const { divisor, suffix, maxDigits } = compactScale(abs);
  const numStr = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDigits,
  }).format(abs / divisor);

  const sign = percent < 0 ? "-" : "";
  return `${sign}${numStr}${suffix}%`;
}

/** Read-only P&L preview: keep sub-unit fractions that integer minor units would round away. */
export function formatPnlMajorInput(major: number, currency = "USD"): string {
  if (!Number.isFinite(major)) return "";
  const digits = getCurrencyFractionDigits(currency);
  const abs = Math.abs(major);
  if (abs === 0) return digits === 0 ? "0" : abs.toFixed(digits);
  const maxFrac = abs < 1 / 10 ** Math.max(digits, 0) ? 8 : Math.max(digits, 2);
  return abs.toLocaleString("en-US", {
    useGrouping: false,
    minimumFractionDigits: digits,
    maximumFractionDigits: Math.max(maxFrac, digits),
  });
}

export function parseMajorToMinor(value: string, currency = "USD"): number | null {
  const input = value.trim().replace(/,/g, "");
  const decimal = /^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d+))?$/.exec(input);
  if (!decimal) return null;
  const [, sign, integer = "", fraction, fractionOnly = "", exponent = "0"] = decimal;
  const digits = `${integer}${fraction ?? fractionOnly}`;
  const significant = digits.replace(/^0+/, "");
  if (!significant) return 0;
  const point = integer.length + Number(exponent) + getCurrencyFractionDigits(currency)
    - (digits.length - significant.length);
  if (point > 16) return null;
  if (point < 0) return 0;
  const whole = BigInt(significant.slice(0, point).padEnd(point, "0") || "0");
  const firstDropped = significant[point] ?? "0";
  const roundUp = firstDropped > "5" || (firstDropped === "5" && (sign !== "-" || /[1-9]/.test(significant.slice(point + 1))));
  const magnitude = whole + BigInt(Number(roundUp));
  if (magnitude > BigInt(Number.MAX_SAFE_INTEGER)) return null;
  return (sign === "-" ? -1 : 1) * Number(magnitude);
}

export function minorToMajorInput(minor: number, currency = "USD"): string {
  const digits = getCurrencyFractionDigits(currency);
  const exact = BigInt(checkedMinor(minor, "stored"));
  if (digits === 0) return exact.toString();
  const scale = BigInt(10 ** digits);
  const negative = exact < BigInt(0);
  const magnitude = negative ? -exact : exact;
  return `${negative ? "-" : ""}${magnitude / scale}.${String(magnitude % scale).padStart(digits, "0")}`;
}
