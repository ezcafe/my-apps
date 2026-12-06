import { MONEY_RECORD_HEADER, MONEY_RECORD_LIST, MONEY_RECORD_ROW, MONEY_RECORD_SURFACE } from "@/lib/money-record-styles";
import { Skeleton } from "@/components/ui/skeleton";
import { MONEY_CONTENT_PAGE } from "@/lib/money-content-layout";

export default function MoneyImportAllLoading() {
  return (
    <div className={MONEY_CONTENT_PAGE} aria-busy="true" aria-label="Loading ZIP import">
      <div className={MONEY_RECORD_SURFACE}>
        <div className={MONEY_RECORD_LIST}>
          <div className={`space-y-1 ${MONEY_RECORD_HEADER}`}>
            <Skeleton className="h-5 w-56 max-w-full rounded-[var(--radius-sm)]" />
            <Skeleton className="h-5 w-full rounded-[var(--radius-sm)]" />
            <Skeleton className="h-5 w-52 max-w-full rounded-[var(--radius-sm)]" />
          </div>
          <div className={`space-y-2 ${MONEY_RECORD_ROW}`}>
            <Skeleton className="h-5 w-20 rounded-[var(--radius-sm)]" />
            <Skeleton className="h-[3.125rem] w-full rounded-[var(--radius-md)]" />
          </div>
          <div className="flex flex-wrap justify-end gap-2 px-4 py-3">
            <Skeleton className="h-12 w-24 rounded-[var(--radius-sm)]" />
            <Skeleton className="h-12 w-36 rounded-[var(--radius-sm)]" />
          </div>
        </div>
      </div>
    </div>
  );
}
