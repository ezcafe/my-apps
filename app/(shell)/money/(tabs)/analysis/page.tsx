import { redirect } from "next/navigation";

/** Alias for the Insights dashboard. */
export default function MoneyAnalysisPage() {
  redirect("/money?view=reports");
}
