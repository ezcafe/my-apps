import { GraphQLError } from "graphql";
import { MoneyServiceError } from "@/lib/money-service-error";

function gqlErr(message: string, code: string): never {
  throw new GraphQLError(message, { extensions: { code } });
}

const ALLOWLISTED: Record<string, { message: string; code: string }> = {
  UNAUTHORIZED: { message: "Unauthorized", code: "UNAUTHORIZED" },
  FORBIDDEN: { message: "Forbidden", code: "FORBIDDEN" },
  NOT_FOUND: { message: "Not found", code: "NOT_FOUND" },
  DB_UNAVAILABLE: {
    message: "Service temporarily unavailable",
    code: "DB_UNAVAILABLE",
  },
  /** Pre-commit gate only (workspace resolve failed) — never mid-mutation. */
  SERVICE_UNAVAILABLE: {
    message: "Service temporarily unavailable",
    code: "SERVICE_UNAVAILABLE",
  },
  CONFLICT: { message: "Conflict", code: "CONFLICT" },
};

/**
 * Maps known service errors to GraphQL errors. Unknown errors are logged and
 * returned as a generic BAD_REQUEST to avoid leaking internals.
 */
export function mapServiceError(e: unknown, requestId?: string): never {
  if (e instanceof MoneyServiceError) {
    throw new GraphQLError(e.message, { extensions: { code: e.code, reason: e.reason, retryable: e.retryable } });
  }
  const msg = e instanceof Error ? e.message : String(e);
  if (msg.startsWith("CONFLICT")) {
    const cleaned = msg.replace(/^CONFLICT:\s*/i, "") || "Conflict";
    gqlErr(cleaned, "CONFLICT");
  }
  const known = ALLOWLISTED[msg];
  if (known) gqlErr(known.message, known.code);

  // Validation / domain messages from services are usually safe and prefixed.
  if (
    msg.startsWith("Validation failed") ||
    msg.startsWith("Invalid ") ||
    msg.startsWith("BAD_REQUEST") ||
    msg.includes("exceeds") ||
    msg.includes("required") ||
    msg.includes("must be")
  ) {
    const cleaned = msg.replace(/^BAD_REQUEST:\s*/i, "");
    gqlErr(cleaned || "Bad request", "BAD_REQUEST");
  }

  console.error(
    `[graphql] unhandled service error${requestId ? ` requestId=${requestId}` : ""}:`,
    e,
  );
  gqlErr("Request failed", "BAD_REQUEST");
}
