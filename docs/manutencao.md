# Manutenções e componentes

Abra `/manutencoes` para programar revisões e registrar ou corrigir serviços. Abra `/componentes` para acompanhar instalações, filtrar categorias e registrar substituições. Escolha o veículo no filtro. Veículos vendidos ficam disponíveis para consulta e registros históricos anteriores à venda. A ilustração é uma referência da Bajaj NS400Z Pewter Grey e aparece quando fabricante, modelo, versão e tipo informado são compatíveis. Os demais cadastros usam uma representação genérica. Os atalhos exibem apenas categorias que têm componentes cadastrados.

## Vencimento e histórico

Informe data e/ou quilometragem para o primeiro vencimento. A combinação usa o primeiro limite alcançado. Um plano único passa a realizado quando recebe um serviço. Um plano recorrente usa a data e, quando conhecida, a leitura do último serviço para calcular o próximo vencimento. O alerta de proximidade usa 30 dias ou 500 km. Informe os intervalos do manual ou de sua preferência. O sistema não estima uma data a partir do odômetro.

Registre componentes originais mesmo que a instalação seja desconhecida. Uma substituição encerra o registro anterior e cria uma instalação vinculada a ele. O progresso representa apenas a maior fração disponível do intervalo configurado. Serviços podem associar mais de um componente e guardam uma única despesa. O histórico de substituições aparece também quando a peça antiga deixa a lista de instalados.

## Odômetro e financeiro

O serviço vincula opcionalmente uma leitura ao domínio de Utilização. A consistência cronológica usa a mesma regra da série. Para corrigir quilometragem ou gasto de origem, abra o serviço associado. A revisão guarda os dados anteriores do serviço, da leitura, da despesa e dos vínculos na auditoria. Uma única transação registra, corrige e valida esses dados.

Valor pago positivo gera uma despesa. Zero indica serviço gratuito e o campo vazio indica custo desconhecido. Estimativas ficam no planejamento. O bloqueio de duplicidade compara proprietário, veículo, data e centavos entre despesas avulsas e despesas geradas pela manutenção. Compras legítimas com campos iguais podem coincidir. Uma categoria, data ou valor divergente pode exigir conferência manual. A conciliação explícita continua no backlog.

Para usar uma reserva, faça no Financeiro uma retirada **sem despesa vinculada** e registre o valor efetivo no serviço. Este fluxo mantém a alocação interna e o gasto separados. Retirada e serviço são operações distintas, sem vínculo nem transação conjunta nesta versão.

## Migration e compatibilidade

`0005_manutencao_componentes` cria planos, serviços, componentes e vínculos compostos por proprietário e veículo. Acrescenta referências únicas opcionais em Utilização e Financeiro. As chaves anteriores e os lançamentos sem vínculo são preservados. Valide a instalação e o upgrade de `0004` para `0005` com `pnpm test:postgres` e um PostgreSQL local descartável.

Os 25 testes da main em 41d6d55 passaram sem skips com a 0005 em PostgreSQL descartável. Em um ensaio separado da mesma versão, uma despesa e uma leitura vinculadas puderam ser editadas sem alterar o serviço. A compatibilidade cobre registros e fluxos anteriores. A versão antiga é inadequada para escritas em paralelo depois de começar a usar Manutenções. Encerre instâncias anteriores antes de começar a gravar registros pelo módulo novo. A publicação da migration e a atualização do ambiente pessoal exigem autorização própria.

## Revisão de encerramento

A V1 visual de Manutenções e Componentes foi aceita provisoriamente. O redesign global permanece no backlog após os domínios funcionais.

O vínculo entre serviço e componente respeita os limites de instalação e substituição por data e quilometragem quando conhecidos, inclusive em ajustes retroativos. O dia e a quilometragem da troca podem ser associados às duas instalações. As datas da cadeia de substituições permanecem vinculadas, e a edição que criaria divergência é bloqueada. Um plano com mais de um serviço já registrado mantém a recorrência. Ao corrigir um serviço, o próximo vencimento é derivado do último serviço da série.
