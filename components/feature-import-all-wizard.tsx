"use client";

import { FINANCE_FORM_LAYOUT, FINANCE_FORM_SECTION } from "@/components/finance-page-layout";
import { useId, useState } from "react";
import { useNotify } from "@/components/notification-provider";
import { Button } from "@/components/ui/button";
import { MONEY_FILE_INPUT, MONEY_RECORD_HEADER, MONEY_RECORD_LIST, MONEY_RECORD_ROW, MONEY_RECORD_SURFACE } from "@/lib/money-record-styles";
import { cn } from "@/lib/cn";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { Alert } from "@/components/ui/alert";
import { moneyImportSectionTitle, type MoneyImportKind } from "@/lib/money-import-kinds";
import { toUserFacingMessage } from "@/lib/user-facing-error";

type PreviewResponse = {
  previewId: string;
  warnings?: string[];
  presentKinds?: string[];
  counts?: Record<string, number>;
};

type CommitResponse = {
  committedKinds?: string[];
  importedCounts?: Record<string, number>;
  failedKind?: string | null;
  error?: string | null;
};

export function FeatureImportAllWizard({
  title,
  description,
  previewPath,
  commitPath,
  exportAllHref,
  className,
  variant,
}: {
  title: string;
  description: string;
  previewPath: string;
  commitPath: string;
  exportAllHref: string;
  className?: string;
  variant?: "money" | "finance";
}) {
  const notify = useNotify();
  const money = variant === "money";
  const finance = variant === "finance";
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<PreviewResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [result, setResult] = useState<(CommitResponse & { pendingKinds: string[] }) | null>(null);
  const resultTitleId = useId();
  const kindLabel = (kind: string) => money
    ? moneyImportSectionTitle[kind as MoneyImportKind] ?? "Other data"
    : kind;


  async function runPreview() {
    if (!file) {
      notify.error("Choose a ZIP file first");
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const form = new FormData();
      form.set("file", file);
      const res = await fetch(previewPath, { method: "POST", body: form });
      const body = (await res.json().catch(() => ({}))) as PreviewResponse & {
        error?: string;
      };
      if (!res.ok) {
        throw new Error(body.error ?? "Preview failed");
      }
      setPreview(body);
      setResult(null);
      if (!money) notify.success("Preview ready", "Review kinds then confirm import.");
    } catch (err: unknown) {
      const error = toUserFacingMessage(err, "Something went wrong");
      if (money) setMessage(error);
      else notify.error("Preview failed", error);
    } finally {
      setBusy(false);
    }
  }

  async function runCommit() {
    if (!preview?.previewId) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch(commitPath, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ previewId: preview.previewId }),
      });
      const body = (await res.json().catch(() => ({}))) as CommitResponse & {
        error?: string;
      };
      if (!res.ok && !body.committedKinds?.length) {
        throw new Error(body.error ?? "Commit failed");
      }
      if (money) {
        setResult({
          ...body,
          pendingKinds: (preview.presentKinds ?? []).filter((kind) =>
            !body.committedKinds?.includes(kind) && kind !== body.failedKind),
        });
      } else if (body.failedKind) {
        notify.error(
          `Stopped at ${body.failedKind}`,
          body.error ??
            `Committed: ${(body.committedKinds ?? []).join(", ") || "none"}`,
        );
      } else {
        notify.success(
          "Import all complete",
          `Kinds: ${(body.committedKinds ?? []).join(", ") || "none"}`,
        );
      }
      setPreview(null);
      if (!money) setFile(null);
    } catch (err: unknown) {
      const error = toUserFacingMessage(err, "Something went wrong");
      if (money) {
        setPreview(null);
        setMessage(error);
      } else {
        notify.error("Commit failed", error);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={cn(finance ? FINANCE_FORM_LAYOUT : MONEY_RECORD_SURFACE, !finance && "mx-auto w-full max-w-3xl", "fx-fade-in", className)}>
      <div className={finance ? "space-y-4" : MONEY_RECORD_LIST}>
        <div className={finance ? "space-y-2" : money ? MONEY_RECORD_HEADER : "px-4 py-3.5"}>
          {!finance ? (
            <h1 className={money ? "text-sm font-semibold text-foreground" : "font-display text-xl font-semibold tracking-tight text-foreground"}>
              {title}
            </h1>
          ) : null}
          <p className="mt-1 text-sm text-muted">{description}</p>
          <p className="mt-2 text-sm text-muted">
            Need a template?{" "}
            <a
              href={exportAllHref}
              className="font-medium text-accent underline-offset-2 hover:underline"
            >
              Download Export all ZIP
            </a>
          </p>
        </div>

        <div className={finance ? FINANCE_FORM_SECTION : money ? MONEY_RECORD_ROW : "px-4 py-4"}>
          <Field label="ZIP file">
            <Input
              type="file"
              accept=".zip,application/zip"
              disabled={busy}
              className={cn(MONEY_FILE_INPUT, !money && !finance && "rounded-[var(--radius-sm)] px-3 py-2 text-sm")}
              onChange={(e) => {
                setFile(e.target.files?.[0] ?? null);
                setPreview(null);
                setResult(null);
                setMessage(null);
              }}
            />
          </Field>
        </div>

        {preview ? (
          <div className="space-y-3 px-4 py-4 text-sm">
            <p className="font-medium text-foreground">{money ? "Review import" : "Kinds in ZIP"}</p>
            <div className="flex flex-wrap gap-1.5">
              {(preview.presentKinds ?? []).map((k) => (
                <span
                  key={k}
                  className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-border bg-background px-2.5 py-1 text-sm font-medium text-foreground"
                >
                  <span>{kindLabel(k)}</span>
                  {preview.counts?.[k] != null ? (
                    <span className="text-muted">({preview.counts[k]} rows)</span>
                  ) : null}
                </span>
              ))}
            </div>
            {(preview.warnings ?? []).length > 0 ? (
              <ul className="list-inside list-disc space-y-1 text-sm text-signal-warn">
                {preview.warnings!.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}

        {money && message ? (
          <div className="px-4 py-3">
            <Alert variant="error" title="Import could not continue" description={message} />
          </div>
        ) : null}

        {money && result ? (
          <section aria-labelledby={resultTitleId} className="grid gap-2 px-4 py-4 text-sm">
            <h2 id={resultTitleId} className="font-semibold text-foreground" role="status">
              {result.failedKind
                ? result.committedKinds?.length ? "Import partially completed" : "Import stopped"
                : "Import complete"}
            </h2>
            {result.committedKinds?.map((kind) => (
              <p key={kind} className="text-muted">
                {kindLabel(kind)} imported{result.importedCounts?.[kind] != null ? ` · ${result.importedCounts[kind]} rows` : ""}
              </p>
            ))}
            {result.failedKind ? (
              <Alert variant="error" title={`${kindLabel(result.failedKind)} failed`} description={result.error ?? undefined} />
            ) : null}
            {result.failedKind ? <p className="text-muted">Choose a ZIP with the remaining data to start a new preview.</p> : null}
            {result.pendingKinds.length > 0 ? (
              <p className="text-muted">Pending · {result.pendingKinds.map(kindLabel).join(", ")}</p>
            ) : null}
          </section>
        ) : null}

        <div className={cn("flex flex-wrap items-center gap-2", finance ? "justify-start" : "justify-end px-4 py-3")}>
          <Button
            type="button"
            variant="secondary"
            disabled={busy || !file || Boolean(money && result)}
            onClick={() => void runPreview()}
          >
            Preview
          </Button>
          <Button
            type="button"
            variant="primary"
            disabled={busy || !preview?.previewId}
            onClick={() => void runCommit()}
          >
            Confirm import
          </Button>
        </div>
      </div>
    </section>
  );
}
