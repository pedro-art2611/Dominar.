import type { Metadata } from "next";
import { Package } from "lucide-react";
import {
  Badge,
  ButtonLink,
  Card,
  EmptyState,
  PageHeading,
} from "../../../../components/ui";
import { saveAcquisition } from "../../../../features/acquisition/actions";
import {
  choices,
  equipmentFields,
} from "../../../../features/acquisition/fields";
import {
  equipmentLabels,
  equipmentStatusLabels,
  money,
} from "../../../../features/acquisition/model";
import { RecordForm } from "../../../../features/acquisition/record-form";
import { privateAcquisition } from "../../../../features/acquisition/server";
import { formatDate } from "../../../../features/dashboard/dashboard-data";

export const metadata: Metadata = { title: "Inventário | Dominar." };

export default async function InventoryPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; categoria?: string; situacao?: string }>;
}) {
  const [repo, filters] = await Promise.all([
    privateAcquisition(),
    searchParams,
  ]);
  const [inventory, vehicles] = await Promise.all([
    repo.listEquipment(),
    repo.vehicles(),
  ]);
  const categories = choices(equipmentLabels);
  const statuses = choices(equipmentStatusLabels);
  const category =
    categories.find(({ value }) => filters.categoria === value)?.value ?? "";
  const status =
    statuses.find(({ value }) => filters.situacao === value)?.value ?? "";
  const query =
    typeof filters.q === "string" ? filters.q.trim().slice(0, 100) : "";
  const needle = query.toLocaleLowerCase("pt-BR");
  const filtered = inventory.filter(
    (item) =>
      (!category || item.category === category) &&
      (!status || item.status === status) &&
      (!needle ||
        [item.name, item.make, item.model].some((value) =>
          value?.toLocaleLowerCase("pt-BR").includes(needle),
        )),
  );
  const options = vehicles.map(({ id, label }) => ({ value: id, label }));

  return (
    <>
      <PageHeading
        title="Inventário"
        description="Organize equipamentos pessoais e itens vinculados aos veículos."
      />
      <Card className="purchase-panel">
        <details open={!inventory.length}>
          <summary>Adicionar equipamento</summary>
          <RecordForm
            action={saveAcquisition.bind(null, { kind: "equipment", id: null })}
            label="Cadastrar equipamento"
            fields={equipmentFields(options)}
          />
        </details>
      </Card>
      {inventory.length > 0 && (
        <Card className="purchase-panel">
          <form action="/inventario" className="purchase-filters">
            <label className="garage-field">
              <span>Buscar equipamento</span>
              <input
                name="q"
                type="search"
                defaultValue={query}
                maxLength={100}
              />
            </label>
            <label className="garage-field">
              <span>Filtrar categoria</span>
              <select name="categoria" defaultValue={category}>
                <option value="">Todas</option>
                {categories.map(({ value, label }) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="garage-field">
              <span>Filtrar situação</span>
              <select name="situacao" defaultValue={status}>
                <option value="">Todas</option>
                {statuses.map(({ value, label }) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <div className="garage-buttons">
              <button className="button button--primary" type="submit">
                Filtrar
              </button>
              <ButtonLink href="/inventario">Limpar</ButtonLink>
            </div>
          </form>
        </Card>
      )}
      {filtered.length ? (
        <div className="garage-grid">
          {filtered.map((item) => (
            <Card key={item.id} className="purchase-panel purchase-entry">
              <div className="garage-card-title">
                <h2>{item.name}</h2>
                <Badge
                  tone={
                    item.status === "owned"
                      ? "success"
                      : item.status === "planned"
                        ? "info"
                        : "neutral"
                  }
                >
                  {equipmentStatusLabels[item.status]}
                </Badge>
              </div>
              <p>
                {[equipmentLabels[item.category], item.make, item.model]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              <p>
                {item.quantity} un. ·{" "}
                {item.vehicleId
                  ? vehicles.find(({ id }) => id === item.vehicleId)?.label
                  : "Pessoal"}
              </p>
              {item.estimatedCents !== null && (
                <p>{money(item.estimatedCents)} estimados por unidade</p>
              )}
              {item.acquiredCents !== null && (
                <p>{money(item.acquiredCents)} pagos por unidade</p>
              )}
              {item.acquiredOn && (
                <p>Adquirido em {formatDate(item.acquiredOn)}</p>
              )}
              {item.notes && <p className="purchase-notes">{item.notes}</p>}
              {item.url && (
                <a
                  className="purchase-link"
                  href={item.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  Abrir referência
                </a>
              )}
              <details>
                <summary>Editar equipamento</summary>
                <RecordForm
                  action={saveAcquisition.bind(null, {
                    kind: "equipment",
                    id: item.id,
                  })}
                  label="Salvar equipamento"
                  fields={equipmentFields(options, item)}
                />
              </details>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <EmptyState
            icon={Package}
            title={inventory.length ? "Nenhum resultado" : "Inventário vazio"}
            description={
              inventory.length
                ? "Ajuste a busca ou os filtros."
                : "Adicione seu primeiro equipamento ou uma compra que você esteja planejando."
            }
          />
        </Card>
      )}
    </>
  );
}
