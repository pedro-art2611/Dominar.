import { requireSession } from "../../../../lib/auth/server";
import type { Metadata } from "next";
import { Dashboard } from "../../../../features/dashboard/dashboard";

export const metadata: Metadata = { title: "Visão geral | Dominar." };

export default async function OverviewPage() {
  await requireSession();
  return <Dashboard data={{}} />;
}
