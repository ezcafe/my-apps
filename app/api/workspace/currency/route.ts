import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { badRequest, moneyServiceErrorResponse, unauthorized } from "@/lib/api-http";
import { patchWorkspaceCurrency } from "@/lib/money-services/workspace-money";
import { enforceRateLimit } from "@/lib/rate-limit";
import { assertSameOriginStrict, readJsonBounded } from "@/lib/request-guards";

export async function PATCH(req: Request) {
  const session = await auth();
  const userSub = session?.user?.id;
  if (!userSub) return unauthorized();
  const allowed = await enforceRateLimit({
    name: "workspace:currency",
    request: req,
    userKey: userSub,
    points: Number(process.env.WORKSPACE_CURRENCY_RPM ?? 30),
    durationSeconds: 60,
  });
  if (!allowed) return new Response("Too many requests", { status: 429 });
  if (!assertSameOriginStrict(req)) return badRequest("Cross-origin request blocked");

  let body: unknown;
  try {
    body = await readJsonBounded(req, Number(process.env.JSON_MAX_BYTES ?? 262144));
  } catch {
    return badRequest("Invalid JSON");
  }

  try {
    return NextResponse.json({ data: await patchWorkspaceCurrency(userSub, body) });
  } catch (error) {
    return moneyServiceErrorResponse(error);
  }
}
