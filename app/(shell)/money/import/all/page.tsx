import { FeatureImportAllWizard } from "@/components/feature-import-all-wizard";
import { MONEY_CONTENT_PAGE } from "@/lib/money-content-layout";

export default function MoneyImportAllPage() {
  return (
    <div className={MONEY_CONTENT_PAGE}>
      <FeatureImportAllWizard
        variant="money"
        className="max-w-none"
        title="Import all Money data"
        description="Upload a ZIP of Money CSV files (from Export all). Preview, then confirm. Kinds run in dependency order."
        previewPath="/api/money/import/all/preview"
        commitPath="/api/money/import/all/commit"
        exportAllHref="/api/money/export/all"
      />
    </div>
  );
}
