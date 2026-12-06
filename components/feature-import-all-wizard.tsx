"use client";

import { useState } from "react";
import { useNotify } from "@/components/notification-provider";
import { Button } from "@/components/ui/button";
import { MONEY_FILE_INPUT, MONEY_RECORD_HEADER, MONEY_RECORD_LIST, MONEY_RECORD_ROW, MONEY_RECORD_SURFACE } from "@/lib/money-record-styles";
import { cn } from "@/lib/cn";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { toUserFacingMessage } from "@/lib/user-facing-error";

type PreviewResponse = {
  previewId: string;
  warnings?: string[];
  presentKinds?: string[];
  counts?: Record<string, number>;
};

type CommitResponse = {
  committedKinds?: string[];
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
  variant?: "money";
}) {
  const notify = useNotify();
  const money = variant === "money";
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<PreviewResponse | null>(null);
  const [busy, setBusy] = useState(false);

  async function runPreview() {
    if (!file) {
      notify.error("Choose a ZIP file first");
      return;
    }
    setBusy(true);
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
      notify.success("Preview ready", "Review kinds then confirm import.");
    } catch (err: unknown) {
      notify.error("Preview failed", toUserFacingMessage(err, "Something went wrong"));
    } finally {
      setBusy(false);
    }
  }

  async function runCommit() {
    if (!preview?.previewId) return;
    setBusy(true);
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
      if (body.failedKind) {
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
      setFile(null);
    } catch (err: unknown) {
      notify.error("Commit failed", toUserFacingMessage(err, "Something went wrong"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={cn(MONEY_RECORD_SURFACE, "mx-auto w-full max-w-3xl fx-fade-in", className)}>
      <div className={MONEY_RECORD_LIST}>
        <div className={money ? MONEY_RECORD_HEADER : "px-4 py-3.5"}>
          <h1 className={money ? "text-sm font-semibold text-foreground" : "font-display text-xl font-semibold tracking-tight text-foreground"}>
            {title}
          </h1>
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

        <div className={money ? MONEY_RECORD_ROW : "px-4 py-4"}>
          <Field label="ZIP file">
            <Input
              type="file"
              accept=".zip,application/zip"
              className={cn(MONEY_FILE_INPUT, !money && "rounded-[var(--radius-sm)] px-3 py-2 text-sm")}
              onChange={(e) => {
                setFile(e.target.files?.[0] ?? null);
                setPreview(null);
              }}
            />
          </Field>
        </div>

        {preview ? (
          <div className="space-y-3 px-4 py-4 text-sm">
            <p className="font-medium text-foreground">Kinds in ZIP</p>
            <div className="flex flex-wrap gap-1.5">
              {(preview.presentKinds ?? []).map((k) => (
                <span
                  key={k}
                  className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-border bg-background px-2.5 py-1 text-sm font-medium text-foreground"
                >
                  <span>{k}</span>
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

        <div className="flex flex-wrap items-center justify-end gap-2 px-4 py-3">
          <Button
            type="button"
            variant="secondary"
            disabled={busy || !file}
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
