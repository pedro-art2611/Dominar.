import { CalendarDays, ChevronDown } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Dashboard } from "../../../features/dashboard/dashboard";
import { formatDate } from "../../../features/dashboard/dashboard-data";
import {
  demoPeriods,
  demoReferenceDate,
  getDemoDashboard,
} from "../../../features/dashboard/demonstration-data";

export const metadata: Metadata = { title: "Demonstração | Dominar." };

export default async function DemoPage({
  searchParams,
}: {
  searchParams: Promise<{ periodo?: string | string[] }>;
}) {
  const { periodo } = await searchParams;
  const period = periodo === "90" ? "90" : "30";

  return (
    <Dashboard
      data={getDemoDashboard(period)}
      demoControls={
        <details key={period} className="period-menu">
          <summary className="button button--secondary">
            <CalendarDays size={17} aria-hidden="true" /> Últimos {period} dias
            <ChevronDown size={15} aria-hidden="true" />
          </summary>
          <div className="panel period-options">
            <p>Até {formatDate(demoReferenceDate)}</p>
            <ul aria-label="Períodos da demonstração">
              {demoPeriods.map((option) => (
                <li key={option}>
                  {option === period ? (
                    <span aria-current="true">Últimos {option} dias</span>
                  ) : (
                    <Link href={`/demonstracao?periodo=${option}`}>
                      Últimos {option} dias
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </details>
      }
    />
  );
}
