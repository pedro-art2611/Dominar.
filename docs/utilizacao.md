# Utilização de veículos

A Sprint 08 acrescenta a rota privada `/utilizacao`. Use o seletor da página para consultar veículos ativos ou vendidos. O dashboard continua seguindo o seletor persistido do shell e mostra os últimos 30 dias.

## Leituras e indicadores

A data usa o dia civil de São Paulo. A hora da leitura é opcional e permite ordenar eventos no mesmo dia. Leituras iguais são permitidas. Datas diferentes e horários conhecidos devem respeitar a sequência. Quando uma hora não é informada, a leitura é tratada como pertencente ao dia sem inferir uma posição entre horários daquele dia. Uma leitura inicial datada participa da série. A leitura inicial sem data orienta o limite mínimo e o total atual.

O odômetro atual usa a maior leitura válida e a distância observada usa a leitura do fim do período e a leitura anterior disponível, ou a primeira leitura no período quando há pelo menos duas. Essa distância cobre as leituras utilizadas. Ela não é uma estimativa da quilometragem exata entre as fronteiras do filtro.

A eficiência em km/L usa a soma das distâncias dividida pela soma dos volumes de ciclos válidos que terminam no período. Um ciclo começa em tanque completo, inclui as paradas parciais e termina no próximo tanque completo. O volume e o gasto do tanque de abertura ficam de fora. Quilometragem ausente e ordenação ambígua interrompem o ciclo. O custo por km usa os mesmos ciclos. Recargas mostram energia medida e custos explicitamente efetivos ou estimados. O total de energia medida pode cobrir apenas parte das recargas. Ainda não há cálculo de eficiência elétrica.

## Persistência e correções

A migration `0004_utilizacao` acrescenta `vehicle_usage` e o vínculo único `finance_entry.usage_id`. Combustível usa mililitros, energia usa milésimos de kWh e dinheiro usa centavos. O preço por litro é derivado do valor pago e não altera o lançamento.

Um valor efetivo positivo cria ou atualiza uma única despesa pela origem, na mesma transação do registro de utilização. Valores efetivos zerados, estimados ou desconhecidos ficam no histórico de utilização. Se a correção retirar a condição de despesa efetiva, a projeção sai do extrato e sua versão anterior fica na auditoria. Reenvios usam a chave da operação e correções conferem a revisão do registro. Corrija lançamentos vinculados a partir de Utilização.

A proteção contra dupla contagem compara gastos efetivos de combustível ou energia entre Financeiro e Utilização pelo mesmo proprietário, veículo, dia civil e valor exato em centavos. O bloqueio funciona nos dois sentidos, ao cadastrar ou corrigir valor e data. É possível bloquear compras legítimas com a mesma combinação. Gastos sem veículo, noutra categoria, com data diferente ou com diferença de centavos exigem conferência manual. A migration preserva as despesas avulsas e mantém sua origem de utilização vazia. A [conciliação explícita fica no backlog](produto.md#orçamentos-de-utilização).

A garagem preserva veículos vendidos para consulta e correções do histórico. Novos registros ficam restritos a veículos ativos. Correções de propriedade ou do odômetro inicial devem respeitar as leituras existentes.

A migration segue a sequência da 0003. Valide com `pnpm test:postgres` em PostgreSQL local descartável. A aplicação em Neon exige autorização específica.

## Validação da migration 0004

A atualização de 0003 para 0004 foi validada em PostgreSQL descartável com conta, veículo, plano e despesa legada preservados. A 0004 foi aplicada em Neon development e production, com destino e TLS conferidos, backup lógico protegido e reaplicação sem alterações no ledger. O preflight de development reproduziu o hash da 0003 a partir do SQL versionado, substituindo em memória somente a quebra de linha 73 (LF por CRLF, na linha da restrição acquisition_item_plan_id_uq). A exceção aceitou somente esse hash histórico de development. Nenhum arquivo da 0003 e nenhuma entrada anterior do ledger foram reescritos. A 0004 acrescentou sua própria entrada nas duas bases. Em production, os hashes anteriores correspondiam aos arquivos do Git. Nenhum registro sintético foi inserido em production.

Em PostgreSQL 18 descartável com dados sintéticos, os 18 testes da `main` (`4577b67`) passaram com a `0004` aplicada. Um teste adicional confirmou que essa versão antiga consegue alterar pelo Financeiro uma despesa vinculada a Utilização sem atualizar o registro de origem. Após começar a registrar utilização, use a versão nova para as escritas financeiras e evite manter as duas versões gravando no mesmo banco.
