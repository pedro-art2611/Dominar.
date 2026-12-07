import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  CircleGauge,
  Coins,
  Disc3,
  Droplet,
  History,
  Layers,
  Pencil,
  Plus,
  Settings2,
  Wrench,
  Zap,
} from "lucide-react";
import type { ReactNode } from "react";
import { isVehicleId, vehicleTitle } from "../garage/model";
import { privateGarage, readGarageSelection } from "../garage/server";
import { money } from "../acquisition/model";
import { financeToday } from "../finance/model";
import { privateUsage } from "../usage/server";
import { usageMetrics } from "../usage/model";
import { privateMaintenance } from "./server";
import {
  addMonths,
  componentLabels,
  componentProgress,
  hasNs400zReference,
  planDeadline,
  serviceLabels,
} from "./model";
import {
  ComponentEditor,
  PlanEditor,
  ServiceEditor,
  type Workshop,
} from "./forms";
import { VehicleSilhouette } from "./silhouette";
import "./maintenance.css";

type Query = {
  veiculo?: string;
  status?: string;
  categoria?: string;
  selecionado?: string;
  acao?: string;
  registro?: string;
  plano?: string;
};
type Component = Workshop["components"][number];
const numbers = new Intl.NumberFormat("pt-BR");
const km = (value: number | null | undefined) =>
  value == null ? "—" : numbers.format(value) + " km";
const date = (day: string | null | undefined) =>
  day ? day.split("-").reverse().join("/") : "—";
const cost = (value: number | null) => (value === null ? "—" : money(value));
const categoryName = (category: string) =>
  componentLabels[category as keyof typeof componentLabels] ?? "Outros";
const serviceName = (category: string) =>
  serviceLabels[category as keyof typeof serviceLabels] ?? "Serviço";
const icons = {
  engine: Droplet,
  brakes: Disc3,
  tires: CircleGauge,
  electric: Zap,
  transmission: Settings2,
};
const statuses = [
  "Programado",
  "Próximo",
  "Vencido",
  "Realizado",
  "Cancelado",
  "Sem previsão",
];
const statusTone = (status: string) =>
  status === "Realizado"
    ? "done"
    : status === "Vencido"
      ? "late"
      : status === "Próximo"
        ? "soon"
        : "neutral";

function upcomingPlans(
  data: Workshop,
  today: string,
  currentKm: number | null,
) {
  return data.plans
    .map((row) => ({
      row,
      due: planDeadline(
        row,
        data.services.find((service) => service.planId === row.id),
        today,
        currentKm,
      ),
    }))
    .sort((a, b) => {
      const weight = (status: string) =>
        status === "Vencido"
          ? 0
          : status === "Próximo"
            ? 1
            : status === "Programado"
              ? 2
              : 3;
      return (
        weight(a.due.status) - weight(b.due.status) ||
        (a.due.day ?? "9999").localeCompare(b.due.day ?? "9999") ||
        (a.due.km ?? Infinity) - (b.due.km ?? Infinity)
      );
    });
}

function Badge({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: string;
}) {
  return (
    <span data-tone={tone} className="workshop-badge">
      {children}
    </span>
  );
}
function PanelHeading({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: typeof Wrench;
  children?: ReactNode;
}) {
  return (
    <header className="workshop-panel-head">
      <h2>
        <Icon size={20} aria-hidden="true" />
        {title}
      </h2>
      {children}
    </header>
  );
}
function VehicleArt({ motorcycle }: { motorcycle: boolean }) {
  return motorcycle ? (
    <Image
      src="/demonstracao/ns400z-pewter-grey.webp"
      fill
      sizes="(max-width: 700px) 95vw, 55vw"
      alt="Ilustração da NS400Z Pewter Grey"
      priority
    />
  ) : (
    <VehicleSilhouette />
  );
}
export async function MaintenancePage({
  mode,
  searchParams,
}: {
  mode: "services" | "components";
  searchParams: Promise<Query>;
}) {
  const [garage, repo, usage, { selected }, query] = await Promise.all([
    privateGarage(),
    privateMaintenance(),
    privateUsage(),
    readGarageSelection(),
    searchParams,
  ]);
  const vehicles = (await garage.list()).filter(
    (row) => row.status !== "planned",
  );
  const car =
    (isVehicleId(query.veiculo)
      ? vehicles.find((row) => row.id === query.veiculo)
      : undefined) ??
    selected ??
    vehicles[0];
  const componentsMode = mode === "components";
  const pathname = componentsMode ? "/componentes" : "/manutencoes";
  const title = componentsMode ? "Componentes" : "Manutenções";
  const description = componentsMode
    ? "Gerencie os componentes do veículo e o histórico de substituições."
    : "Planeje revisões, registre serviços e acompanhe o histórico do veículo.";
  const header = (
    <header className="workshop-title">
      <span aria-hidden="true" />
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
    </header>
  );
  if (!car)
    return (
      <div className="workshop">
        {header}
        <section className="workshop-panel workshop-empty">
          <Wrench aria-hidden="true" />
          <h2>Nenhum veículo disponível</h2>
          <p>Cadastre ou ative um veículo na garagem para começar.</p>
          <Link className="button button--primary" href="/garagem">
            Abrir garagem
          </Link>
        </section>
      </div>
    );

  const [data, readings] = await Promise.all([
    repo.list(car.id),
    usage.list(car.id),
  ]);
  const today = financeToday();
  const currentKm = usageMetrics(
    readings,
    { km: car.initialOdometerKm, day: car.acquiredOn },
    { from: today, to: today },
  ).currentKm;
  const planned = upcomingPlans(data, today, currentKm);
  const next = planned.find(({ due }) =>
    ["Vencido", "Próximo", "Programado"].includes(due.status),
  );
  const filter = statuses.includes(query.status ?? "")
    ? query.status
    : undefined;
  const plans = planned.filter(({ due }) =>
    !filter
      ? !["Cancelado", "Realizado"].includes(due.status)
      : due.status === filter,
  );
  const services = data.services.filter(
    () => !filter || filter === "Realizado",
  );
  const knownCost = data.services.filter(
    (row) => row.day >= addMonths(today, -12) && row.paidCents !== null,
  );
  const costYear = knownCost.length
    ? knownCost.reduce((sum, row) => sum + (row.paidCents ?? 0), 0)
    : null;
  const modelName = vehicleTitle(car);
  const motorcycle = hasNs400zReference(car);
  const installed = data.components.filter((row) => !row.retiredOn);
  const category =
    query.categoria && query.categoria in componentLabels
      ? query.categoria
      : undefined;
  const filtered = installed.filter(
    (row) => !category || row.category === category,
  );
  const active =
    filtered.find((row) => row.id === query.selecionado) ?? filtered[0];
  const open = query.acao;
  const href = (params: Record<string, string> = {}, anchor = "") => {
    const q = new URLSearchParams({
      veiculo: car.id,
      ...(category ? { categoria: category } : {}),
      ...(active && componentsMode ? { selecionado: active.id } : {}),
      ...(filter && !componentsMode ? { status: filter } : {}),
      ...params,
    });
    return pathname + "?" + q.toString() + anchor;
  };
  const editComponent = data.components.find(
    (row) => row.id === query.registro,
  );
  const editService = data.services.find((row) => row.id === query.registro);
  const editPlan = data.plans.find((row) => row.id === query.registro);
  const editor = componentsMode
    ? (open === "componente" &&
        (query.registro ? !!editComponent : car.status !== "sold")) ||
      (open === "substituir" &&
        !!editComponent &&
        !editComponent.retiredOn &&
        car.status !== "sold")
    : (open === "servico" && (!query.registro || !!editService)) ||
      (open === "planejar" &&
        car.status !== "sold" &&
        (!query.registro || (!!editPlan && !editPlan.cancelled))) ||
      (open === "cancelar" && !!editPlan && !editPlan.cancelled);
  return (
    <div className="workshop">
      {header}
      <div className="workshop-toolbar">
        <form action={pathname} className="workshop-filters">
          <label className="garage-field">
            Veículo
            <select name="veiculo" defaultValue={car.id}>
              {vehicles.map((row) => (
                <option value={row.id} key={row.id}>
                  {vehicleTitle(row)}
                  {row.status === "sold" ? " · Vendido" : ""}
                </option>
              ))}
            </select>
          </label>
          {!componentsMode && (
            <label className="garage-field">
              Status
              <select name="status" defaultValue={filter ?? ""}>
                <option value="">Todos os serviços</option>
                {statuses.map((status) => (
                  <option key={status}>{status}</option>
                ))}
              </select>
            </label>
          )}
          <button
            className="button button--secondary workshop-filter-submit"
            type="submit"
          >
            Aplicar
          </button>
        </form>
        {componentsMode ? (
          <div className="workshop-tools">
            {car.status !== "sold" && (
              <Link
                className="button button--primary workshop-primary"
                href={href({ acao: "componente" }, "#editor")}
              >
                <Plus size={17} />
                Adicionar componente
              </Link>
            )}
          </div>
        ) : (
          <div className="workshop-tools">
            {car.status !== "sold" && (
              <Link
                className="button button--primary workshop-primary"
                href={href({ acao: "planejar" }, "#editor")}
              >
                <Plus size={17} />
                Nova manutenção
              </Link>
            )}
            <Link
              className="button button--secondary"
              href={href({ acao: "servico" }, "#editor")}
            >
              <Wrench size={17} />
              Registrar serviço
            </Link>
          </div>
        )}
      </div>
      {componentsMode && (
        <nav className="workshop-tabs" aria-label="Categorias de componentes">
          {[["", "Todos"], ...Object.entries(componentLabels)].map(
            ([key, label]) => (
              <Link
                key={key}
                href={href({ categoria: key, selecionado: "" })}
                aria-current={(category ?? "") === key ? "page" : undefined}
              >
                {label}
                <span>
                  {key
                    ? installed.filter((row) => row.category === key).length
                    : installed.length}
                </span>
              </Link>
            ),
          )}
        </nav>
      )}
      {editor && (
        <section className="workshop-panel workshop-editor" id="editor">
          <PanelHeading
            icon={Pencil}
            title={
              open === "cancelar"
                ? "Cancelar manutenção"
                : open === "substituir"
                  ? "Substituir componente"
                  : open === "servico"
                    ? editService
                      ? "Corrigir serviço"
                      : "Registrar serviço"
                    : open === "componente"
                      ? editComponent
                        ? "Editar componente"
                        : "Adicionar componente"
                      : editPlan
                        ? "Editar manutenção"
                        : "Nova manutenção"
            }
          >
            <Link href={href()}>Fechar</Link>
          </PanelHeading>
          {componentsMode ? (
            <ComponentEditor
              key={open + String(query.registro)}
              vehicleId={car.id}
              data={data}
              id={query.registro}
              replace={open === "substituir"}
            />
          ) : open === "servico" ? (
            <ServiceEditor
              key={open + String(query.registro) + String(query.plano)}
              vehicleId={car.id}
              data={data}
              id={query.registro}
              planId={query.plano}
            />
          ) : (
            <PlanEditor
              key={open + String(query.registro)}
              vehicleId={car.id}
              data={data}
              id={query.registro}
              cancel={open === "cancelar"}
            />
          )}
        </section>
      )}
      {componentsMode ? (
        <div className="workshop-component-grid">
          <section className="workshop-panel workshop-stage">
            <div className="workshop-stage-art">
              <VehicleArt motorcycle={motorcycle} />
              {motorcycle && (
                <div
                  className="workshop-pins"
                  aria-label="Atalhos na ilustração"
                >
                  {[
                    "electric",
                    "suspension",
                    "seat",
                    "transmission",
                    "engine",
                    "brakes",
                    "tires",
                  ].flatMap((kind) => {
                    const row = installed.find(
                      (item) => item.category === kind,
                    );
                    if (!row) return [];
                    return [
                      <Link
                        key={kind}
                        data-pin={kind}
                        aria-current={
                          active?.id === row.id ? "true" : undefined
                        }
                        href={href({ categoria: "", selecionado: row.id })}
                      >
                        {categoryName(kind)}
                      </Link>,
                    ];
                  })}
                </div>
              )}
            </div>
            <div className="workshop-component-picker">
              <span>{motorcycle ? "Ilustração de referência" : modelName}</span>
              {filtered.length ? (
                <div>
                  {filtered.map((row) => (
                    <Link
                      key={row.id}
                      href={href({ selecionado: row.id })}
                      aria-current={active?.id === row.id ? "true" : undefined}
                    >
                      {row.title}
                    </Link>
                  ))}
                </div>
              ) : (
                <p>Nenhum componente instalado nesta seleção.</p>
              )}
            </div>
          </section>
          <section className="workshop-panel workshop-detail">
            {active ? (
              <ComponentDetail
                row={active}
                data={data}
                today={today}
                currentKm={currentKm}
                sold={car.status === "sold"}
                href={href}
              />
            ) : (
              <div className="workshop-empty">
                <Layers aria-hidden="true" />
                <h2>Nenhum componente selecionado</h2>
                <p>
                  Escolha uma categoria com componentes ou registre uma
                  instalação.
                </p>
              </div>
            )}
          </section>
          {data.components.some((row) => row.retiredOn) && (
            <section
              className="workshop-panel workshop-replacements"
              id="substituicoes"
            >
              <PanelHeading icon={History} title="Histórico de substituições" />
              <ul className="workshop-list">
                {data.components
                  .filter((row) => row.retiredOn)
                  .map((row) => (
                    <li key={row.id}>
                      <div>
                        <strong>{row.title}</strong>
                        <small>Substituído em {date(row.retiredOn)}</small>
                      </div>
                      <Link
                        href={href(
                          { acao: "componente", registro: row.id },
                          "#editor",
                        )}
                      >
                        Consultar ou corrigir
                      </Link>
                    </li>
                  ))}
              </ul>
            </section>
          )}
        </div>
      ) : (
        <>
          <div className="workshop-summary">
            <section className="workshop-panel workshop-vehicle">
              <div className="workshop-vehicle-art">
                <VehicleArt motorcycle={motorcycle} />
              </div>
              <div>
                <h2>{modelName}</h2>
                <p>
                  {[car.trim, car.modelYear ?? car.manufactureYear]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                <small>Odômetro atual</small>
                <strong>{km(currentKm)}</strong>
              </div>
            </section>
            <div className="workshop-panel workshop-kpis">
              <Metric
                icon={CalendarDays}
                label="Próxima manutenção"
                value={
                  next
                    ? next.due.km !== null
                      ? km(next.due.km)
                      : date(next.due.day)
                    : "—"
                }
                detail={
                  next
                    ? next.due.km !== null && next.due.day
                      ? "ou " + date(next.due.day)
                      : next.row.title
                    : "Sem programação"
                }
              />
              <Metric
                icon={Wrench}
                label="Serviços no ano"
                value={numbers.format(
                  data.services.filter((row) =>
                    row.day.startsWith(today.slice(0, 4)),
                  ).length,
                )}
              />
              <Metric
                icon={Coins}
                label="Gasto em manutenções"
                value={cost(costYear)}
                detail="Últimos 12 meses · valores informados"
              />
            </div>
          </div>
          <div className="workshop-board">
            <section className="workshop-panel">
              <PanelHeading icon={CalendarDays} title="Próximas manutenções">
                <Link
                  href={
                    filter
                      ? href({ status: "" })
                      : href({ status: "Realizado" })
                  }
                >
                  {filter ? "Limpar filtro" : "Ver realizadas"}
                  <ArrowRight size={14} />
                </Link>
              </PanelHeading>
              {plans.length ? (
                <ul className="workshop-list">
                  {plans.map(({ row, due }) => (
                    <li key={row.id} className="workshop-plan">
                      <span className="workshop-icon">
                        <Wrench size={19} />
                      </span>
                      <div>
                        <strong>{row.title}</strong>
                        <small>
                          {row.description ?? serviceName(row.category)}
                          {row.estimatedCents !== null
                            ? " · Estimativa " + cost(row.estimatedCents)
                            : ""}
                        </small>
                        <div className="workshop-row-links">
                          {!row.cancelled && due.status !== "Realizado" && (
                            <Link
                              href={href(
                                { acao: "servico", plano: row.id },
                                "#editor",
                              )}
                            >
                              Registrar
                            </Link>
                          )}
                          {car.status !== "sold" && !row.cancelled && (
                            <Link
                              href={href(
                                { acao: "planejar", registro: row.id },
                                "#editor",
                              )}
                            >
                              Editar
                            </Link>
                          )}
                          {!row.cancelled && due.status !== "Realizado" && (
                            <Link
                              href={href(
                                { acao: "cancelar", registro: row.id },
                                "#editor",
                              )}
                            >
                              Cancelar
                            </Link>
                          )}
                        </div>
                      </div>
                      <Badge tone={statusTone(due.status)}>{due.status}</Badge>
                      <div className="workshop-target">
                        <strong>
                          {due.km !== null ? km(due.km) : date(due.day)}
                        </strong>
                        {due.km !== null && due.day && (
                          <small>ou {date(due.day)}</small>
                        )}
                        {due.distance !== null && due.distance > 0 && (
                          <small>em {km(due.distance)}</small>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="workshop-empty">
                  Nenhuma manutenção para este filtro.
                </p>
              )}
            </section>
            <section className="workshop-panel" id="historico">
              <PanelHeading icon={History} title="Histórico de serviços" />
              {services.length ? (
                <ul className="workshop-list">
                  {services.map((row) => (
                    <li key={row.id} className="workshop-service">
                      <time dateTime={row.day}>
                        {row.day.slice(8)}
                        <small>
                          {new Intl.DateTimeFormat("pt-BR", {
                            month: "short",
                            timeZone: "UTC",
                          })
                            .format(new Date(row.day))
                            .replace(".", "")
                            .toUpperCase()}
                        </small>
                      </time>
                      <div>
                        <strong>{row.title}</strong>
                        <small>
                          {row.description ??
                            row.shop ??
                            serviceName(row.category)}
                        </small>
                        <Link
                          href={href(
                            { acao: "servico", registro: row.id },
                            "#editor",
                          )}
                        >
                          Corrigir
                        </Link>
                      </div>
                      <small className="workshop-odometer">
                        <CircleGauge size={14} />
                        {km(row.km)}
                      </small>
                      <strong>
                        {row.paidCents === 0
                          ? "Gratuito"
                          : row.paidCents === null
                            ? "Não informado"
                            : cost(row.paidCents)}
                      </strong>
                      <Badge tone="done">Realizado</Badge>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="workshop-empty">
                  Nenhum serviço para este filtro.
                </p>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}

function Metric({
  icon: Icon,
  label,
  value,
  detail,
}: {
  icon: typeof Wrench;
  label: string;
  value: string;
  detail?: string;
}) {
  return (
    <div>
      <span className="workshop-icon">
        <Icon size={24} />
      </span>
      <div>
        <small>{label}</small>
        <strong>{value}</strong>
        {detail && <small>{detail}</small>}
      </div>
    </div>
  );
}
function ComponentDetail({
  row,
  data,
  today,
  currentKm,
  sold,
  href,
}: {
  row: Component;
  data: Workshop;
  today: string;
  currentKm: number | null;
  sold: boolean;
  href: (params?: Record<string, string>, anchor?: string) => string;
}) {
  const Icon = icons[row.category as keyof typeof icons] ?? Layers;
  const progress = componentProgress(row, today, currentKm);
  const history = data.services.filter((service) =>
    service.componentIds.includes(row.id),
  );
  return (
    <>
      <header className="workshop-detail-head">
        <span className="workshop-icon">
          <Icon size={27} />
        </span>
        <div>
          <h2>{row.title}</h2>
          <p>
            {[categoryName(row.category), row.position, row.brand, row.model]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <Badge tone="done">Instalado</Badge>
      </header>
      <dl className="workshop-installed">
        <div>
          <dt>
            <CalendarDays size={15} />
            Instalação
          </dt>
          <dd>{date(row.installedOn)}</dd>
        </div>
        <div>
          <dt>
            <CircleGauge size={15} />
            Quilometragem
          </dt>
          <dd>{km(row.installedKm)}</dd>
        </div>
        <div>
          <dt>
            <Settings2 size={15} />
            Intervalo
          </dt>
          <dd>
            {[
              row.intervalKm ? km(row.intervalKm) : null,
              row.intervalMonths ? row.intervalMonths + " meses" : null,
            ]
              .filter(Boolean)
              .join(" ou ") || "—"}
          </dd>
        </div>
      </dl>
      <div className="workshop-progress">
        <div>
          <strong>Progresso do intervalo</strong>
          <span>
            {progress.progress === null
              ? "Indisponível"
              : progress.progress + "%"}
          </span>
        </div>
        {progress.progress !== null && (
          <progress
            aria-label="Progresso do intervalo configurado"
            max="100"
            value={progress.progress}
          />
        )}
        <small>
          {[
            progress.distance === null
              ? null
              : km(progress.distance) + " percorridos",
            progress.elapsed === null
              ? null
              : progress.elapsed + " dias desde a instalação",
          ]
            .filter(Boolean)
            .join(" · ")}
        </small>
      </div>
      <dl className="workshop-installed">
        <div>
          <dt>Próxima inspeção ou troca</dt>
          <dd>
            {[
              progress.next.km === null ? null : km(progress.next.km),
              progress.next.day ? date(progress.next.day) : null,
            ]
              .filter(Boolean)
              .join(" ou ") || "—"}
          </dd>
          {progress.next.distance !== null && progress.next.distance > 0 && (
            <small>Restam {km(progress.next.distance)}</small>
          )}
        </div>
        <div>
          <dt>Situação</dt>
          <dd>
            <Badge tone={statusTone(progress.next.status)}>
              {progress.next.status}
            </Badge>
          </dd>
        </div>
      </dl>
      {(row.specs || row.condition || row.notes) && (
        <p className="workshop-specs">
          {[row.specs, row.condition, row.notes].filter(Boolean).join(" · ")}
        </p>
      )}
      <div className="workshop-detail-tools">
        <Link
          className="button button--secondary"
          href={href({ acao: "historico" }, "#historico-componente")}
        >
          <History size={16} />
          Ver histórico
        </Link>
        <Link
          className="button button--secondary"
          href={href({ acao: "componente", registro: row.id }, "#editor")}
        >
          <Pencil size={16} />
          Editar
        </Link>
        {!sold && (
          <Link
            className="button button--secondary workshop-replace"
            href={href({ acao: "substituir", registro: row.id }, "#editor")}
          >
            <Settings2 size={16} />
            Substituir
          </Link>
        )}
      </div>
      {history.length > 0 && (
        <div className="workshop-detail-history" id="historico-componente">
          <h3>Serviços associados</h3>
          {history.map((service) => (
            <Link
              key={service.id}
              href={
                "/manutencoes?veiculo=" +
                row.vehicleId +
                "&acao=servico&registro=" +
                service.id +
                "#editor"
              }
            >
              {date(service.day)} · {service.title}
            </Link>
          ))}
        </div>
      )}
      {!history.length && (
        <p className="workshop-detail-history" id="historico-componente">
          Nenhum serviço associado ao componente.
        </p>
      )}
      {row.previousId && (
        <p className="workshop-detail-history">
          Substituiu{" "}
          {data.components.find((item) => item.id === row.previousId)?.title}.{" "}
          <a href="#substituicoes">Consultar histórico</a>
        </p>
      )}
    </>
  );
}
