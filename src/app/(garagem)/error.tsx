"use client";

import { CircleAlert } from "lucide-react";
import { Badge, Card, EmptyState, PageHeading } from "../../components/ui";

export default function GarageError({ reset }: { reset: () => void }) {
  return (
    <>
      <PageHeading
        title="Garagem indisponível"
        description="Ocorreu um erro ao carregar esta página."
      />
      <Card aria-labelledby="error-title">
        <div className="panel-heading">
          <h2 id="error-title">Carregamento</h2>
          <Badge tone="error">Erro</Badge>
        </div>
        <EmptyState
          icon={CircleAlert}
          title="A página não carregou"
          description="Tente carregar o conteúdo novamente."
        >
          <button
            className="button button--secondary"
            type="button"
            onClick={reset}
          >
            Tentar novamente
          </button>
        </EmptyState>
      </Card>
    </>
  );
}
