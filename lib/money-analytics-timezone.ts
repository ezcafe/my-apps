/** Some browsers report the IANA legacy alias, which our PostgreSQL does not accept. */
export function moneyAnalyticsSqlTimezone(zone: string | null | undefined): string {
  return zone === "Asia/Saigon" ? "Asia/Ho_Chi_Minh" : (zone ?? "UTC");
}
