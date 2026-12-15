import { NextResponse } from "next/server";
import {
  badRequest,
  rateLimited,
  requireInvestmentContext,
  withInvestmentWorkspaceRls,
} from "@/lib/api-investment";
import { previewInvestmentStatement } from "@/lib/investment-services/import-statement";
import { enforceRateLimit } from "@/lib/rate-limit";
import { readJsonBounded, assertSameOriginStrict } from "@/lib/request-guards";
import { statementPlatformSchema } from "@/lib/validators/investment";
import { MoneyServiceError } from "@/lib/money-service-error";
import { moneyServiceErrorResponse } from "@/lib/api-http";

export const dynamic = "force-dynamic";

async function requireSameOrigin(req: Request): Promise<NextResponse | null> {
  const authHeader = req.headers.get("authorization");
  if (authHeader?.toLowerCase().startsWith("bearer ")) return null;
  if (!assertSameOriginStrict(req)) {
    return badRequest("Cross-origin request blocked");
  }
  return null;
}

export async function POST(req: Request) {
  const csrf = await requireSameOrigin(req);
  if (csrf) return csrf;

  const ctx = await requireInvestmentContext(req, { requireWrite: true });
  if ("error" in ctx) return ctx.error;

  const allowed = await enforceRateLimit({
    name: "investment:import:preview",
    request: req,
    userKey: ctx.userSub,
    points: Number(process.env.INVESTMENT_IMPORT_RPM ?? 30),
    durationSeconds: 60,
  });
  if (!allowed) return rateLimited();

  let body: unknown;
  try {
    body = await readJsonBounded(req);
  } catch {
    return badRequest("Invalid JSON");
  }

  if (!body || typeof body !== "object") {
    return badRequest("Invalid request body");
  }

  const { content, platform } = body as {
    content?: string;
    platform?: unknown;
  };

  if (!content || typeof content !== "string" || !content.trim()) {
    return badRequest("Statement content is required");
  }

  const selected = statementPlatformSchema.optional().safeParse(platform);
  if (!selected.success) return badRequest("Unsupported statement platform");
  try {
    const preview = await withInvestmentWorkspaceRls(ctx, () =>
      previewInvestmentStatement(ctx.workspaceId, content, selected.data),
    );
    return NextResponse.json({ data: preview });
  } catch (err: unknown) {
    if (err instanceof MoneyServiceError) return moneyServiceErrorResponse(err);
    return badRequest("Failed to parse statement");
  }
}
