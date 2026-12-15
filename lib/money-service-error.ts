const errorMessages = {
  INVALID_INPUT: "Invalid input",
  INVALID_MINOR: "Amount is outside the supported range",
  MISSING_SOURCE: "Supply the statement broker and source account",
  MISSING_SLOT: "Supply the scheduled slot",
  UNAUTHORIZED: "Unauthorized",
  FORBIDDEN: "Forbidden",
  NOT_FOUND: "Not found",
  STALE_BALANCE: "Balance changed. Reload the account and try again.",
  CURRENCY_LOCKED: "Currency cannot change after Money activity has been recorded.",
  REQUEST_CHANGED: "This request ID was used for different transaction details.",
  REQUEST_DELETED: "The transaction for this request ID was deleted.",
  SLOT_CHANGED: "The scheduled slot has changed.",
  MISSING_DIRECTION: "Transfer direction is unclear. Review this transaction before making changes.",
  INVALID_PAIR: "The transfer pair needs review before it can be changed.",
  UNKNOWN_OPENING_BALANCE: "The opening balance is missing. Review the account history before importing this backup.",
  UNKNOWN_INVESTMENT_EFFECT: "The balance effect of this investment transaction needs review.",
  MIXED_CURRENCY: "The ledger contains conflicting currencies that need review.",
  UNSAFE_STORED_MINOR: "A stored amount is outside the supported range and needs review.",
  LOCK_TIMEOUT: "The ledger is busy. Try again.",
} as const;

export type MoneyServiceReason = keyof typeof errorMessages;
export type MoneyServiceCode = "BAD_REQUEST" | "UNAUTHORIZED" | "FORBIDDEN" | "NOT_FOUND" | "CONFLICT" | "LOCK_TIMEOUT";

export class MoneyServiceError extends Error {
  constructor(
    readonly code: MoneyServiceCode,
    readonly reason: MoneyServiceReason,
    readonly retryable = false,
  ) {
    super(errorMessages[reason]);
    this.name = "MoneyServiceError";
  }
}
