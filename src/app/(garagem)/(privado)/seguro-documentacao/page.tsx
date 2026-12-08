import type { Metadata } from "next";
import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  CarFront,
  ChevronRight,
  ClipboardList,
  CreditCard,
  FileText,
  History,
  Plus,
  ShieldCheck,
  Siren,
  Wrench,
} from "lucide-react";
import { money } from "../../../../features/acquisition/model";
import { financeToday } from "../../../../features/finance/model";
import { isVehicleId, vehicleTitle } from "../../../../features/garage/model";
import {
  privateGarage,
  readGarageSelection,
} from "../../../../features/garage/server";
import { hasNs400zReference } from "../../../../features/maintenance/model";
import {
  InsuranceEditor,
  type Dossier,
  type EditorKind,
} from "../../../../features/insurance/forms";
import {
  claimKinds,
  claimStates,
  documentKinds,
  insuranceUpcoming,
  obligationStatus,
  paymentMethods,
  paymentSummary,
  policyStatus,
} from "../../../../features/insurance/model";
import { privateInsurance } from "../../../../features/insurance/server";
import "../../../../features/garage/garage.css";
import "../../../../features/insurance/insurance.css";

export const metadata: Metadata = { title: "Seguro e documentação | Dominar." };
const tabs = {
  seguro: { title: "Seguro", icon: ShieldCheck },
  documentacao: { title: "Documentação", icon: FileText },
  sinistros: { title: "Sinistros", icon: Siren },
} as const;
type Tab = keyof typeof tabs;
type Query = {
  veiculo?: string;
  aba?: string;
  historico?: string;
  acao?: string;
  registro?: string;
  origem?: string;
  hoje?: string;
  apolice?: string;
  ano?: string;
};
type Href = (patch?: Record<string, string>, anchor?: string) => string;
const route = "/seguro-documentacao";
const displayDate = (day: string | null | undefined) =>
  day ? day.split("-").reverse().join("/") : "Sem data informada";
const amount = (cents: number | null | undefined) =>
  cents == null ? "Não informado" : money(cents);
const label = (labels: Record<string, string>, key: string) =>
  labels[key] ?? key;
const editorNames: Record<EditorKind, string> = {
  policy: "Apólice",
  coverage: "Cobertura",
  obligation: "Obrigação documental",
  payment: "Pagamento",
  claim: "Sinistro",
};
const updateLink = (href: Href, kind: EditorKind, id: string) =>
  href({ acao: kind, registro: id }, "#editor");

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  const [query, garage, repo, { selected }] = await Promise.all([
    searchParams,
    privateGarage(),
    privateInsurance(),
    readGarageSelection(),
  ]);
  const vehicles = (await garage.list()).filter(
    (vehicle) => vehicle.status !== "planned",
  );
  const car =
    (isVehicleId(query.veiculo)
      ? vehicles.find((vehicle) => vehicle.id === query.veiculo)
      : undefined) ??
    selected ??
    vehicles[0];
  const tab: Tab =
    query.aba === "documentacao" || query.aba === "sinistros"
      ? query.aba
      : "seguro";
  const title = (
    <div className="insurance-title">
      <span aria-hidden="true" />
      <div>
        <h1>Seguro e documentação</h1>
        <p>Gerencie o seguro, os documentos e as obrigações do veículo.</p>
      </div>
    </div>
  );
  if (!car)
    return (
      <div className="insurance">
        {title}
        <section className="insurance-panel insurance-empty">
          <CarFront />
          <h2>Nenhum veículo disponível</h2>
          <p>
            Selecione ou cadastre um veículo para acompanhar suas obrigações.
          </p>
          <Link className="button button--primary" href="/garagem">
            Abrir garagem
          </Link>
        </section>
      </div>
    );
  const data = await repo.list(
    car.id,
    tab === "sinistros" || query.acao === "claim",
  );
  const today = financeToday();
  const current = data.policies.find((row) =>
    ["Vigente", "Próxima do término"].includes(policyStatus(row, today)),
  );
  const policy =
    data.policies.find((row) => row.id === query.apolice) ?? current;
  const reference = hasNs400zReference(car);
  const history =
    query.historico === "documentos" ||
    (tab === "documentacao" && query.historico !== "apolices")
      ? "documentos"
      : "apolices";
  const href: Href = (patch = {}, anchor = "") => {
    const params = new URLSearchParams({
      veiculo: car.id,
      aba: tab,
      ...(query.apolice ? { apolice: query.apolice } : {}),
      ...(query.ano ? { ano: query.ano } : {}),
      ...(query.historico ? { historico: query.historico } : {}),
      ...patch,
    });
    for (const [key, value] of params) if (!value) params.delete(key);
    return route + "?" + params.toString() + anchor;
  };
  const action =
    query.acao && Object.prototype.hasOwnProperty.call(editorNames, query.acao)
      ? (query.acao as EditorKind)
      : undefined;
  const due = insuranceUpcoming(data, today);
  const firstRenewal = due.find((row) => row.action === "policy");
  const visibleDue = firstRenewal
    ? [firstRenewal, ...due.filter((row) => row.id !== firstRenewal.id)]
    : due;
  const nextPayment = due.find(
    (row) => row.action === "payment" && row.tab === tab,
  );
  const canPay =
    tab === "documentacao"
      ? data.obligations.length > 0
      : data.policies.length > 0;
  const paymentHref = nextPayment
    ? href({ acao: "payment", registro: nextPayment.id, hoje: "1" }, "#editor")
    : href({ acao: "payment", origem: policy?.id ?? "", hoje: "1" }, "#editor");
  return (
    <div className="insurance">
      <header className="insurance-top">
        {title}
        <form action={route} className="insurance-vehicle-form">
          <input type="hidden" name="aba" value={tab} />
          <label className="garage-field">
            Veículo
            <select name="veiculo" defaultValue={car.id}>
              {vehicles.map((vehicle) => (
                <option key={vehicle.id} value={vehicle.id}>
                  {vehicleTitle(vehicle)}
                  {vehicle.status === "sold" ? " · Vendido" : ""}
                </option>
              ))}
            </select>
          </label>
          {vehicles.length > 1 && (
            <button className="button button--secondary" type="submit">
              Aplicar
            </button>
          )}
        </form>
      </header>
      <section className="insurance-hero insurance-panel">
        <div className="insurance-hero-art">
          {reference ? (
            <Image
              src="/demonstracao/ns400z-pewter-grey.webp"
              alt="Ilustração de referência da Bajaj NS400Z Pewter Grey"
              fill
              priority
              sizes="(max-width: 700px) 34vw, 28vw"
            />
          ) : (
            <CarFront size={64} aria-hidden="true" />
          )}
        </div>
        <div className="insurance-hero-copy">
          <h2>{car.model ?? vehicleTitle(car)}</h2>
          <p>Seguro, documentos e obrigações em um só lugar.</p>
          {car.status === "sold" && (
            <small>Veículo vendido · histórico preservado</small>
          )}
        </div>
      </section>
      <nav
        aria-label="Seções de Seguro e documentação"
        className="insurance-tabs"
      >
        {(Object.entries(tabs) as [Tab, (typeof tabs)[Tab]][]).map(
          ([key, { title, icon: Icon }]) => (
            <Link
              key={key}
              href={href({ aba: key, historico: "" })}
              aria-current={tab === key ? "page" : undefined}
            >
              <Icon size={20} />
              {title}
            </Link>
          ),
        )}
      </nav>
      {action && (
        <section id="editor" className="insurance-panel insurance-editor">
          <PanelHeading
            icon={ClipboardList}
            title={
              (query.registro ? "Editar " : "Cadastrar ") +
              editorNames[action].toLowerCase()
            }
          >
            <Link href={href()}>Fechar</Link>
          </PanelHeading>
          <InsuranceEditor
            key={[action, query.registro, query.origem, tab].join(":")}
            kind={action}
            data={data}
            vehicleId={car.id}
            id={query.registro}
            source={query.origem}
            documents={tab === "documentacao"}
            recordNow={query.hoje === "1"}
          />
        </section>
      )}
      {tab === "sinistros" ? (
        <section className="insurance-panel">
          <PanelHeading icon={Siren} title="Histórico de sinistros">
            <Add href={href({ acao: "claim" }, "#editor")}>
              Registrar sinistro
            </Add>
          </PanelHeading>
          {data.claims.length ? (
            <ul className="insurance-records">
              {data.claims.map((row) => (
                <li key={row.id}>
                  <div>
                    <strong>
                      {label(claimKinds, row.kind)} · {displayDate(row.day)}
                    </strong>
                    <p>{row.description}</p>
                    {row.policyId && (
                      <small>
                        Apólice ·{" "}
                        {
                          data.policies.find((item) => item.id === row.policyId)
                            ?.insurer
                        }
                      </small>
                    )}
                    {row.protocol && <small>Protocolo · {row.protocol}</small>}
                    {row.serviceId && (
                      <Link
                        href={
                          "/manutencoes?veiculo=" +
                          car.id +
                          "&acao=servico&registro=" +
                          row.serviceId +
                          "#editor"
                        }
                      >
                        Serviço ·{" "}
                        {
                          data.services.find(
                            (item) => item.id === row.serviceId,
                          )?.title
                        }
                      </Link>
                    )}
                    {row.expenseId && (
                      <span>
                        Despesa ·{" "}
                        {
                          data.expenses.find(
                            (item) => item.id === row.expenseId,
                          )?.title
                        }
                      </span>
                    )}
                    {row.notes && <p>{row.notes}</p>}
                  </div>
                  <Badge>{label(claimStates, row.state)}</Badge>
                  <Link href={updateLink(href, "claim", row.id)}>Editar</Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="insurance-empty">
              Nenhum sinistro registrado para este veículo.
            </p>
          )}
        </section>
      ) : (
        <>
          <div className="insurance-columns">
            {tab === "seguro" ? (
              <PolicyPanel
                policy={policy}
                data={data}
                today={today}
                href={href}
                current={policy?.id === current?.id}
              />
            ) : (
              <DocumentsPanel
                data={data}
                today={today}
                href={href}
                year={query.ano}
                vehicleId={car.id}
              />
            )}
            <aside className="insurance-panel insurance-due">
              <PanelHeading icon={CalendarDays} title="Próximas obrigações" />
              {due.length ? (
                <ul className="insurance-records">
                  {visibleDue.slice(0, 4).map((item) => (
                    <li key={item.id}>
                      <Link
                        href={href(
                          {
                            aba: item.tab,
                            acao: item.action,
                            registro: item.id,
                          },
                          "#editor",
                        )}
                        className="insurance-due-link"
                      >
                        <span className="insurance-icon">
                          {item.tab === "seguro" ? (
                            <ShieldCheck size={20} />
                          ) : (
                            <FileText size={20} />
                          )}
                        </span>
                        <div>
                          <strong>{item.title}</strong>
                          <small>{item.detail}</small>
                        </div>
                        <div className="insurance-due-value">
                          <strong>{displayDate(item.day)}</strong>
                          {item.cents != null && (
                            <strong>{money(item.cents)}</strong>
                          )}
                        </div>
                        <ChevronRight size={17} />
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="insurance-empty">Nenhuma obrigação pendente.</p>
              )}
              {canPay && (
                <div className="insurance-due-action">
                  <Link
                    className="button button--primary insurance-primary"
                    href={paymentHref}
                  >
                    <CreditCard size={19} />
                    Registrar pagamento
                  </Link>
                </div>
              )}
            </aside>
          </div>
          <section className="insurance-panel insurance-history">
            <PanelHeading icon={History} title="Histórico" />
            <nav
              aria-label="Histórico"
              className="insurance-tabs insurance-history-tabs"
            >
              <Link
                href={href({ historico: "apolices" })}
                aria-current={history === "apolices" ? "page" : undefined}
              >
                <ShieldCheck size={17} />
                Apólices
              </Link>
              <Link
                href={href({ historico: "documentos" })}
                aria-current={history === "documentos" ? "page" : undefined}
              >
                <FileText size={17} />
                Documentos anuais
              </Link>
            </nav>
            {history === "apolices" ? (
              data.policies.length ? (
                <div className="insurance-table-wrap">
                  <table className="insurance-table">
                    <thead>
                      <tr>
                        <th>Período de vigência</th>
                        <th>Seguradora</th>
                        <th>Prêmio contratado</th>
                        <th>Situação</th>
                        <th>Ações</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.policies.map((row) => (
                        <tr key={row.id}>
                          <td>
                            {displayDate(row.startsOn)} –{" "}
                            {displayDate(row.endedOn ?? row.endsOn)}
                          </td>
                          <td>{row.insurer}</td>
                          <td>{amount(row.premiumCents)}</td>
                          <td>
                            <Badge>{policyStatus(row, today)}</Badge>
                          </td>
                          <td>
                            <Link
                              href={href({ aba: "seguro", apolice: row.id })}
                            >
                              Consultar
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="insurance-empty">Nenhuma apólice no histórico.</p>
              )
            ) : data.obligations.length ? (
              <div className="insurance-table-wrap">
                <table className="insurance-table">
                  <thead>
                    <tr>
                      <th>Obrigação</th>
                      <th>Exercício</th>
                      <th>Vencimento</th>
                      <th>Situação</th>
                      <th>Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.obligations.map((row) => (
                      <tr key={row.id}>
                        <td>{row.title}</td>
                        <td>{row.year ?? "—"}</td>
                        <td>{displayDate(row.dueOn)}</td>
                        <td>
                          <Badge>
                            {obligationStatus(
                              row,
                              paymentSummary(
                                data.payments.filter(
                                  (item) => item.obligationId === row.id,
                                ),
                                today,
                              ),
                              today,
                            )}
                          </Badge>
                        </td>
                        <td>
                          <Link
                            href={href(
                              {
                                aba: "documentacao",
                                acao: "obligation",
                                registro: row.id,
                              },
                              "#editor",
                            )}
                          >
                            Consultar
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="insurance-empty">Nenhum documento no histórico.</p>
            )}
          </section>
        </>
      )}
    </div>
  );
}

function PanelHeading({
  icon: Icon,
  title,
  children,
}: {
  icon: typeof FileText;
  title: string;
  children?: ReactNode;
}) {
  return (
    <header className="insurance-panel-head">
      <h2>
        <Icon size={21} aria-hidden="true" />
        {title}
      </h2>
      {children}
    </header>
  );
}
function Badge({ children }: { children: ReactNode }) {
  return <span className="insurance-badge">{children}</span>;
}
function Add({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link className="button button--secondary insurance-add" href={href}>
      <Plus size={16} />
      {children}
    </Link>
  );
}
function PolicyPanel({
  policy,
  data,
  today,
  href,
  current,
}: {
  policy?: Dossier["policies"][number];
  data: Dossier;
  today: string;
  href: Href;
  current: boolean;
}) {
  if (!policy)
    return (
      <section className="insurance-panel">
        <PanelHeading icon={ShieldCheck} title="Apólice atual">
          <Add href={href({ acao: "policy" }, "#editor")}>Nova apólice</Add>
        </PanelHeading>
        <p className="insurance-empty">
          Nenhuma apólice em vigência. Consulte as anteriores e futuras no
          histórico.
        </p>
      </section>
    );
  const coverage = data.coverages.filter((row) => row.policyId === policy.id);
  const payments = data.payments.filter((row) => row.policyId === policy.id);
  const totals = paymentSummary(payments, today);
  return (
    <section className="insurance-panel insurance-policy">
      <div className="insurance-policy-top">
        <div>
          <small className="insurance-kicker">
            {current ? "Apólice atual" : "Apólice selecionada"}
          </small>
          <h2>{policy.reference ?? "Seguro do veículo"}</h2>
          <p>Seguradora: {policy.insurer}</p>
        </div>
        <div>
          <small>Vigência</small>
          <strong>
            <CalendarDays size={17} />
            {displayDate(policy.startsOn)} –{" "}
            {displayDate(policy.endedOn ?? policy.endsOn)}
          </strong>
        </div>
        <div>
          <small>Prêmio contratado</small>
          <strong>{amount(policy.premiumCents)}</strong>
        </div>
      </div>
      <div className="insurance-policy-links">
        <Badge>{policyStatus(policy, today)}</Badge>
        <Link href={updateLink(href, "policy", policy.id)}>Editar apólice</Link>
        <Link href={href({ acao: "policy" }, "#editor")}>
          <Plus size={14} />
          Nova apólice
        </Link>
      </div>
      <div className="insurance-coverages">
        <div>
          <h3>Coberturas</h3>
          {coverage.length ? (
            <ul>
              {coverage.map((row) => (
                <li key={row.id}>
                  <ShieldCheck size={16} />
                  <div>
                    <Link href={updateLink(href, "coverage", row.id)}>
                      {row.title}
                    </Link>
                    {(row.limitCents !== null || row.fipe !== null) && (
                      <small>
                        {[
                          row.limitCents !== null
                            ? "Até " + amount(row.limitCents)
                            : null,
                          row.fipe !== null ? row.fipe + "% da FIPE" : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </small>
                    )}
                    {row.notes && <small>{row.notes}</small>}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p>Nenhuma cobertura informada.</p>
          )}
          <Link href={href({ acao: "coverage", origem: policy.id }, "#editor")}>
            <Plus size={14} />
            Adicionar cobertura
          </Link>
        </div>
        <div>
          <h3>Franquias</h3>
          {coverage.some((row) => row.deductibleCents !== null) ? (
            <ul className="insurance-deductibles">
              {coverage
                .filter((row) => row.deductibleCents !== null)
                .map((row) => (
                  <li key={row.id}>
                    <span>{row.title}</span>
                    <strong>{amount(row.deductibleCents)}</strong>
                  </li>
                ))}
            </ul>
          ) : (
            <p>Nenhuma franquia informada.</p>
          )}
          {(policy.assistance || policy.towKm !== null) && (
            <p className="insurance-assistance">
              <Wrench size={15} />
              Assistência {policy.assistance ?? ""}
              {policy.towKm !== null
                ? " · guincho até " + policy.towKm + " km"
                : ""}
            </p>
          )}
        </div>
      </div>
      {(policy.broker || policy.contact || policy.notes) && (
        <p className="insurance-policy-notes">
          {[policy.broker, policy.contact, policy.notes]
            .filter(Boolean)
            .join(" · ")}
        </p>
      )}
      <div className="insurance-installments">
        <div>
          <small>{label(paymentMethods, policy.method)}</small>
          <strong>
            {payments.length
              ? payments.length +
                (payments.length === 1
                  ? " parcela cadastrada"
                  : " parcelas cadastradas")
              : "Sem parcelas cadastradas"}
          </strong>
        </div>
        {payments.length > 0 && (
          <>
            <div
              className="insurance-segments"
              role="progressbar"
              aria-label="Progresso das parcelas cadastradas"
              aria-valuenow={totals.paidCount}
              aria-valuemax={payments.length}
              aria-valuemin={0}
            >
              {payments.length <= 24 ? (
                payments.map((row) => (
                  <span key={row.id} data-paid={Boolean(row.paidOn)} />
                ))
              ) : (
                <progress value={totals.paidCount} max={payments.length} />
              )}
            </div>
            <small>
              {totals.paidCount} de {payments.length} pagas
            </small>
          </>
        )}
      </div>
      <div className="insurance-payment-body">
        <p>
          Parcelas cadastradas: previsto {amount(totals.expected)} · Pago{" "}
          {amount(totals.paid)}
          {totals.unknownPaid ? " + valores desconhecidos" : ""} · A pagar{" "}
          {amount(totals.balance)}
          {totals.overdue ? " · " + totals.overdue + " vencidas" : ""}. Confira
          o contrato para confirmar a quitação integral da apólice.
        </p>
        {payments.length > 0 && (
          <details>
            <summary>Ver pagamentos do seguro</summary>
            <PaymentRows rows={payments} href={href} />
          </details>
        )}
        {(policy.method !== "single" || !payments.length) && (
          <Link href={href({ acao: "payment", origem: policy.id }, "#editor")}>
            <Plus size={14} />
            Adicionar parcela
          </Link>
        )}
      </div>
    </section>
  );
}
function PaymentRows({
  rows,
  href,
}: {
  rows: Dossier["payments"];
  href: Href;
}) {
  if (!rows.length) return null;
  return (
    <ul className="insurance-payments">
      {rows.map((row) => (
        <li key={row.id}>
          <span>
            #{row.number} · {displayDate(row.dueOn)}
          </span>
          <strong>{amount(row.expectedCents)}</strong>
          <span>
            {row.paidOn
              ? "Pago em " +
                displayDate(row.paidOn) +
                " · " +
                amount(row.paidCents)
              : "Pendente"}
          </span>
          <Link
            href={href(
              {
                acao: "payment",
                registro: row.id,
                hoje: row.paidOn ? "" : "1",
              },
              "#editor",
            )}
          >
            {row.paidOn ? "Corrigir" : "Registrar"}
          </Link>
        </li>
      ))}
    </ul>
  );
}
function DocumentsPanel({
  data,
  today,
  href,
  year,
  vehicleId,
}: {
  data: Dossier;
  today: string;
  href: Href;
  year?: string;
  vehicleId: string;
}) {
  const years = [
    ...new Set(data.obligations.flatMap((row) => (row.year ? [row.year] : []))),
  ].sort((a, b) => b - a);
  const rows = data.obligations.filter(
    (row) => !year || String(row.year) === year,
  );
  return (
    <section className="insurance-panel">
      <PanelHeading icon={FileText} title="Obrigações do veículo">
        <Add href={href({ acao: "obligation" }, "#editor")}>Nova obrigação</Add>
      </PanelHeading>
      {years.length > 0 && (
        <form className="insurance-year" action={route}>
          <input type="hidden" name="veiculo" value={vehicleId} />
          <input type="hidden" name="aba" value="documentacao" />
          <label className="garage-field">
            Exercício
            <select name="ano" defaultValue={year ?? ""}>
              <option value="">Todos</option>
              {years.map((y) => (
                <option key={y}>{y}</option>
              ))}
            </select>
          </label>
          <button className="button button--secondary">Aplicar</button>
        </form>
      )}
      {rows.length ? (
        <div className="insurance-docs">
          {rows.map((row) => {
            const payments = data.payments.filter(
              (item) => item.obligationId === row.id,
            );
            const summary = paymentSummary(payments, today);
            return (
              <article key={row.id}>
                <header>
                  <div>
                    <h3>{row.title}</h3>
                    <p>
                      {label(documentKinds, row.kind)}
                      {row.year ? " · Exercício " + row.year : ""}
                    </p>
                  </div>
                  <Badge>{obligationStatus(row, summary, today)}</Badge>
                </header>
                <p>
                  Vencimento {displayDate(row.dueOn)} · Previsto{" "}
                  {amount(row.expectedCents)} · Pago {amount(summary.paid)}
                  {summary.unknownPaid ? " + valores desconhecidos" : ""}
                </p>
                {row.completedOn && (
                  <small>Regularizada em {displayDate(row.completedOn)}</small>
                )}
                {row.notes && <p>{row.notes}</p>}
                <PaymentRows rows={payments} href={href} />
                <div className="insurance-policy-links">
                  <Link href={updateLink(href, "obligation", row.id)}>
                    Editar obrigação
                  </Link>
                  <Link
                    href={href({ acao: "payment", origem: row.id }, "#editor")}
                  >
                    Adicionar parcela <ArrowRight size={14} />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <p className="insurance-empty">
          Nenhuma obrigação para o exercício selecionado.
        </p>
      )}
    </section>
  );
}
