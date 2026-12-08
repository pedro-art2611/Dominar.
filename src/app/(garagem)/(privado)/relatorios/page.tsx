import type { Metadata } from "next";
import { requireSession } from "../../../../lib/auth/server";
import { getDatabase } from "../../../../lib/db/connection";
import {
  reportFilters,
  ReportInputError,
  type Query,
} from "../../../../features/reports/model";
import { readReport } from "../../../../features/reports/repository";
import { ReportPage } from "../../../../features/reports/view";

export const metadata: Metadata = { title: "Relatórios | Dominar." };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  const { userId } = await requireSession();
  let filters = reportFilters({});
  let report;
  try {
    filters = reportFilters(await searchParams);
    report = await readReport(getDatabase(), userId, filters);
  } catch (error) {
    if (error instanceof ReportInputError)
      return <ReportPage filters={reportFilters({})} error={error.message} />;
    throw error;
  }
  return <ReportPage report={report} filters={filters} />;
}
