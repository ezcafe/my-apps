import { NextResponse } from "next/server";
import { cronAuthResponse, verifyCronRequest } from "@/lib/cron-auth";
import { isDbUnreachable } from "@/lib/db-errors";
import { runLoanReminderTick } from "@/lib/loans-services/reminders";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const denied = cronAuthResponse(verifyCronRequest(request));
  if (denied) return denied;

  try {
    return NextResponse.json(await runLoanReminderTick());
  } catch (e: unknown) {
    if (isDbUnreachable(e)) {
      return NextResponse.json(
        { error: "Database unavailable", code: "db_unavailable" },
        { status: 503 },
      );
    }
    throw e;
  }
}
