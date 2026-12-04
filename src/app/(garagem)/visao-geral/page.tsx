import type { Metadata } from "next";
import { Dashboard } from "../../../features/dashboard/dashboard";

export const metadata: Metadata = { title: "Visão geral | Dominar." };

export default function OverviewPage() {
  return <Dashboard data={{}} />;
}
