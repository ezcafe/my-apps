import { MoneyServiceError } from "./money-service-error";

const maxMinor = BigInt(Number.MAX_SAFE_INTEGER);
const decimalInteger = /^(?:0|-?[1-9][0-9]*)(?![\s\S])/;

export function checkedMinor(value: unknown, source: "input" | "stored" = "input"): number {
  let exact: bigint | undefined;
  if (typeof value === "bigint") exact = value;
  if (typeof value === "number" && Number.isSafeInteger(value)) exact = BigInt(value);
  if (typeof value === "string" && value.length <= 17 && decimalInteger.test(value)) exact = BigInt(value);
  if (exact !== undefined && exact >= -maxMinor && exact <= maxMinor) return Number(exact);
  throw source === "stored"
    ? new MoneyServiceError("CONFLICT", "UNSAFE_STORED_MINOR")
    : new MoneyServiceError("BAD_REQUEST", "INVALID_MINOR");
}
