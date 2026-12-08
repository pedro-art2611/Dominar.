import { readSession } from "../../../../../lib/auth/server";
import { getDatabase } from "../../../../../lib/db/connection";
import { exportReport } from "../../../../../features/reports/export";
import {
  reportFilters,
  ReportInputError,
  type Query,
} from "../../../../../features/reports/model";
import { readReport } from "../../../../../features/reports/repository";

const cache = { "Cache-Control": "private, no-store, max-age=0" };

export async function GET(request: Request) {
  const session = await readSession();
  if (session.status !== "authenticated")
    return new Response("Sessão indisponível.", {
      status: session.status === "unavailable" ? 503 : 401,
      headers: cache,
    });
  const params = new URL(request.url).searchParams;
  const query: Query = {};
  for (const name of ["aba", "veiculo", "periodo", "inicio", "fim"]) {
    const values = params.getAll(name);
    if (values.length) query[name] = values.length === 1 ? values[0] : values;
  }
  try {
    const filters = reportFilters(query);
    const report = await readReport(getDatabase(), session.userId, filters);
    return new Response(exportReport(report, filters.tab), {
      headers: {
        ...cache,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition":
          'attachment; filename="dominar-' + filters.tab + '.csv"',
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if (error instanceof ReportInputError)
      return new Response(error.message, { status: 400, headers: cache });
    throw error;
  }
}
