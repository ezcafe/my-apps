import { NextResponse } from "next/server";
import { badRequest, requireMoneyContext, withMoneyWorkspaceRls } from "@/lib/api-money";
import { validateColumnMapTargets } from "@/lib/money-import-column-map";
import { MAX_IMPORT_BYTES, parseMoneyImportCsv } from "@/lib/money-import-csv";
import { stashImportPreview } from "@/lib/money-import-preview-store";
import { moneyImportTypeSchema } from "@/lib/money-import-types";
import { enforceRateLimit } from "@/lib/rate-limit";
import { assertSameOriginStrict, IMPORT_FORM_OVERHEAD_BYTES, readFormDataBounded } from "@/lib/request-guards";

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

  const ctx = await requireMoneyContext(req, { requireWrite: true });
  if ("error" in ctx) return ctx.error;
  const allowed = await enforceRateLimit({
    name: "money:import:preview",
    request: req,
    userKey: ctx.userSub,
    points: Number(process.env.MONEY_IMPORT_PREVIEW_RPM ?? 20),
    durationSeconds: 60,
  });
  if (!allowed) return new Response("Too many requests", { status: 429 });

  const contentType = req.headers.get("content-type") ?? "";
  if (!contentType.includes("multipart/form-data")) {
    return badRequest("Expected multipart form data");
  }

  let form: FormData;
  try {
    form = await readFormDataBounded(req, MAX_IMPORT_BYTES + IMPORT_FORM_OVERHEAD_BYTES);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Payload too large")) {
      return badRequest(error.message);
    }
    return badRequest("Invalid form data");
  }

  const typeRaw = form.get("type");
  const file = form.get("file");
  const columnMapRaw = form.get("columnMap");

  if (typeof typeRaw !== "string" || !(file instanceof File)) {
    return badRequest("Missing type or file");
  }

  const typeParsed = moneyImportTypeSchema.safeParse(typeRaw);
  if (!typeParsed.success) {
    return badRequest("Invalid import type");
  }

  let columnMap: Record<string, string> | undefined;
  if (typeof columnMapRaw === "string" && columnMapRaw.trim() !== "") {
    try {
      const parsed: unknown = JSON.parse(columnMapRaw);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return badRequest("columnMap must be a JSON object");
      }
      columnMap = Object.fromEntries(
        Object.entries(parsed as Record<string, unknown>).map(([k, v]) => [
          k,
          v == null ? "" : String(v),
        ]),
      );
      const err = validateColumnMapTargets(columnMap, typeParsed.data);
      if (err) return badRequest(err);
    } catch {
      return badRequest("Invalid columnMap JSON");
    }
  }

  if (file.size > MAX_IMPORT_BYTES) {
    return badRequest(`File too large (max ${MAX_IMPORT_BYTES} bytes)`);
  }

  let buf: ArrayBuffer;
  try {
    buf = await file.arrayBuffer();
  } catch {
    return badRequest("Could not read file");
  }

  const text = new TextDecoder("utf-8").decode(buf);
  const result = parseMoneyImportCsv(text, typeRaw, columnMap);
  if (!result.ok) {
    return badRequest(result.error);
  }

  const previewId = await withMoneyWorkspaceRls(ctx, () =>
    stashImportPreview(ctx, result.preview.rows),
  );

  return NextResponse.json(
    { data: { ...result.preview, previewId } },
    { headers: { "Cache-Control": "no-store" } },
  );
}
