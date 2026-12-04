import { Warehouse } from "lucide-react";
import {
  ButtonLink,
  Card,
  EmptyState,
  PageHeading,
} from "../../../../../components/ui";

export default function VehicleNotFound() {
  return (
    <>
      <PageHeading
        title="Veículo indisponível"
        description="Confira o endereço ou volte para a garagem."
      />
      <Card>
        <EmptyState
          icon={Warehouse}
          title="Veículo não encontrado"
          description="A garagem lista os veículos disponíveis para a sua conta."
        >
          <ButtonLink href="/garagem">Voltar à garagem</ButtonLink>
        </EmptyState>
      </Card>
    </>
  );
}
