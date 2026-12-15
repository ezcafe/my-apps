import { sql, type SQLWrapper } from "drizzle-orm";

// A sum can hide out-of-range rows when positive and negative amounts cancel.
export function sumStoredMinors(value: SQLWrapper) {
  return sql<string>`CASE
    WHEN min(${value}) < -9007199254740991 OR max(${value}) > 9007199254740991 THEN 'unsafe'
    ELSE coalesce(sum(${value}), 0)::text
  END`;
}
