# Produto

Dominar. reúne registros de propriedade e uso de veículos em uma garagem pessoal. O foco inicial são motocicletas, com espaço para veículos a combustão e elétricos. A gestão financeira pessoal ampla fica fora do escopo atual.

A garagem acompanha veículos planejados, ativos e vendidos, preservando o registro patrimonial após a venda. Mais de um veículo pode estar ativo. A seleção de um deles só define o que aparece no painel. O produto inclui planejamento de aquisição, EPIs e acessórios, despesas e reservas, empréstimos e amortizações, abastecimentos, consumo, odômetro, manutenções, revisões, componentes, personalizações, seguro, sinistros, documentação e relatórios. A garagem 3D complementará a experiência de acompanhamento.

## Regras financeiras

- Modele despesas, aquisições patrimoniais, empréstimos, amortizações e reservas segundo sua natureza. O provisionamento de reserva é um valor destinado a uso futuro. Registre a despesa realizada quando houver o gasto.
- Associe amortizações à dívida correspondente e mantenha a aquisição do veículo como um evento patrimonial único. Assim, o principal amortizado não duplica o custo de aquisição.
- Mantenha previsões separadas de valores realizados. Associe os registros aos veículos correspondentes e preserve o histórico após a venda.
- Use os registros persistidos como fonte dos indicadores. Abastecimentos, revisões, manutenções e compras devem alimentar os totais uma única vez, mesmo quando aparecem em mais de um módulo.
- Represente dinheiro com precisão decimal ou unidades inteiras da menor fração da moeda. Evite ponto flutuante em armazenamento e cálculos monetários.
- Indique indisponibilidade quando faltarem registros para inferir consumo, quilometragem ou despesas. Mostre zero quando os registros sustentarem esse valor.

A garagem registra a propriedade e a leitura inicial do odômetro. A Sprint 07 registra as movimentações financeiras. As métricas de uso evoluem com abastecimentos e manutenção.

## Planejamento e inventário

Um veículo desejado da garagem pode ter um plano aberto com várias ofertas. O proprietário escolhe a oferta de referência, registra o orçamento disponível e detalha despesas, reservas e o valor estimado da venda de outro veículo. O checklist indica quantas etapas foram concluídas e pode ser editado enquanto o plano está aberto.

O inventário reúne equipamentos pessoais e itens associados a veículos. As situações são Planejado, Possuído, Vendido e Descartado. Vincular um item existente preserva o seu identificador. Enquanto o plano estiver aberto, apenas o equipamento ainda planejado entra no custo futuro. Ao atualizar um equipamento para Possuído, o valor estimado e o valor de aquisição podem ser mantidos lado a lado.

A conclusão ativa o veículo e preserva o orçamento previsto no histórico. Cancelar preserva o plano e o orçamento associado. Os valores de venda e compra desta etapa são referências de planejamento. O proprietário pode registrar a aquisição efetiva no financeiro usando o identificador do veículo ou equipamento existente.

## Financeiro realizado

O fluxo líquido do período soma recebimentos de empréstimos e vendas e deduz compras de veículos, despesas operacionais, amortizações e juros pagos. Aportes e retiradas aparecem no histórico de suas reservas e ficam fora do fluxo. Uma retirada pode acompanhar a despesa efetiva na mesma operação. A despesa entra uma vez nos indicadores.

A compra de equipamento é despesa operacional, classificada em Equipamentos ou Acessórios a partir do inventário. A compra de veículo é um evento patrimonial. No plano, os desembolsos vinculados aparecem ao lado do orçamento original. O restante previsto abate a linha correspondente até sua estimativa, separa reservas e mantém o custo desconhecido quando faltam estimativas de itens ainda pendentes. Orçamento disponível e venda prevista são recursos estimados.

O empréstimo mostra saldo do principal recebido menos amortizações, com juros pagos e parcela planejada apresentados separadamente. A reserva mostra aportes menos retiradas e progresso frente à meta opcional. A aplicação exibe o fluxo dos lançamentos registrados no período. O saldo bancário fica fora do produto.

## Possibilidades pós-MVP

- Integração pessoal com Meu Pluggy.
- Importação e conciliação de transações bancárias.
- Assistente via Telegram.
- Cadastro de registros por texto e áudio.
- Leitura de comprovantes e notas fiscais.
- Consultas em linguagem natural.
- Integração alternativa via WhatsApp, condicionada à avaliação de viabilidade, consentimento, privacidade e riscos da integração.

As possibilidades acima ficam no backlog, com escopo e aprovação próprios antes de qualquer implementação.

## Orçamentos de utilização

Acompanhar valores mensais previstos, gastos efetivos e saldo restante por categoria fica no backlog financeiro. Uma possível etapa seguinte é oferecer transferência explícita da sobra de combustível para a reserva de manutenção. Valores iniciais e destinação devem ser configuráveis pelo proprietário e ficar separados de despesas e aportes já realizados.

Também fica no backlog a conciliação explícita entre uma despesa financeira avulsa e um registro de utilização. O proprietário deverá poder localizar e confirmar a despesa correspondente, preservando o registro original, o histórico de correções e um único efeito no extrato. A combinação de proprietário, veículo, data e valor serve apenas de proteção provisória contra duplicidade.
