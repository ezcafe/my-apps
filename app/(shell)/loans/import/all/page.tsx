import { SHELL_FULL_SPAN } from "@/lib/shell-layout";
import { FeatureImportAllWizard } from "@/components/feature-import-all-wizard";

export default function LoansImportAllPage() {
  return (
    <FeatureImportAllWizard
      variant="finance"
      className={SHELL_FULL_SPAN}
      title="Import all Loans data"
      description="Upload the ZIP from Export all. Review the rows before importing loans and their installment schedules."
      previewPath="/api/loans/import/all/preview"
      commitPath="/api/loans/import/all/commit"
      exportAllHref="/api/loans/export/all"
    />
  );
}
