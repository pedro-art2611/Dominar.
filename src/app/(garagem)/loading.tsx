import { Card } from "../../components/ui";

export default function GarageLoading() {
  return (
    <div className="loading-state" aria-busy="true">
      <span role="status">Carregando a garagem…</span>
      <Card className="skeleton" aria-hidden="true" />
    </div>
  );
}
