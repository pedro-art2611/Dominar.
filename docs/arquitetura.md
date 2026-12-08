# Arquitetura

O Dominar. começa como um monólito modular em Next.js. A página pública estática usa componentes de servidor por padrão. Use componentes de cliente onde houver interação ou uma API que dependa do navegador.

| Caminho          | Responsabilidade                                                         |
| ---------------- | ------------------------------------------------------------------------ |
| `src/app`        | Rotas, layouts e composição das telas                                    |
| `src/components` | Componentes de interface compartilhados, conforme surgirem reutilizações |
| `src/features`   | Funcionalidades organizadas por domínio                                  |
| `src/lib`        | Utilitários e integrações compartilhados                                 |

A Sprint 02 usa `src/app/(garagem)` para compartilhar layout, carregamento e recuperação de erro entre `/visao-geral` e `/garagem`. A entrada pública permanece em `/`. A marca e as primitivas visuais ficam em `src/components`. As listas de rotas, o drawer com `dialog` e o menu de veículo com `popover` isolam a interação em componentes de cliente. Layout e páginas continuam como componentes de servidor.

A Sprint 03 acrescenta `/demonstracao` ao mesmo shell. O módulo `src/features/dashboard` contém a composição compartilhada por `/visao-geral` e `/demonstracao`. A primeira rota recebe somente os dados persistidos disponíveis para o proprietário. A rota pública é a única consumidora da fixture sintética. O parâmetro `periodo` seleciona 30 ou 90 dias e é normalizado no servidor. O seletor da garagem real carrega os veículos ativos da conta e exibe um estado vazio quando nenhum estiver disponível. No modo demonstração, o cabeçalho mostra um selo persistente e a página oferece retorno à garagem real.

Indicadores e gráfico derivam das mesmas categorias em centavos. A distância usa o valor da amostra do período. As metas e ações planejadas permanecem fixas enquanto o filtro muda. A legenda interativa é um componente de cliente isolado. O anel usa CSS, com rótulos, valores e percentuais disponíveis em botões nativos. Dados indisponíveis rendem o estado vazio. Um período com dados zerados preserva o total de zero e apresenta o anel neutro.

A branch `feature/dashboard` partiu de `origin/feature/design-system` no commit `8ef919f`, com a base local sincronizada.

A branch `feature/design-system` partiu de `origin/feature/foundation` no commit `217b9b4`. A sincronização da fundação foi conferida antes da criação da branch. A `main` ainda não continha a Sprint 01.

## Persistência e autenticação

A Sprint 04 usa Drizzle ORM e driver `pg` em Node.js, compatíveis com PostgreSQL local e com o endereço direto do Neon. Conexões fora de loopback exigem TLS com validação de identidade do servidor. A migration de autenticação versiona `user`, `session`, `account` e `verification`, com chaves, unicidade e cascata para registros da conta. A migration e a reaplicação foram validadas em PostgreSQL local descartável. A homologação depende de um Neon pessoal dedicado e de autorização para aplicar o SQL remoto.

O Better Auth valida as credenciais, gera o hash de senha, persiste sessões, verifica origem e aplica limite de tentativas por instância. O endpoint HTTP aceita apenas login por e-mail e saída. Em caso de sucesso, a resposta propaga os cookies sem devolver dados de sessão no corpo. Em falhas, a interface mostra mensagens genéricas. Os cookies de sessão são HttpOnly e SameSite Lax. Secure é obrigatório em HTTPS. A sessão é consultada no banco, com validade de sete dias e renovação conforme atividade após um dia. Endereços HTTP são aceitos somente em loopback.

O método `requireSession()` resolve a identidade no servidor. Layout e páginas privadas chamam a verificação, com reutilização por requisição. As próximas operações server-side devem obter a identidade da sessão e filtrar registros por seu `userId`. O shell de demonstração é público, não recebe a identidade e continua usando unicamente a fixture sintética.

A ferramenta `auth:create-owner` aceita dados via stdin e usa o fluxo de cadastro da biblioteca em uma instância local sem rota pública. Uma transação com trava impede duas criações iniciais simultâneas no mesmo banco. A aplicação pública bloqueia cadastro na configuração e no roteamento. O produto ainda não oferece recuperação de senha por e-mail.

## Garagem multiveículos

A migration `0001_garagem` acrescenta `vehicle` e `garage_selection` ao PostgreSQL sem modificar as tabelas de autenticação. O veículo possui UUID estável, proprietário, identificação, atributos técnicos opcionais, status, datas de propriedade e timestamps. Modelo ou apelido é o mínimo de identificação. Anos, odômetro e datas desconhecidos permanecem nulos. O valor zero é válido para a leitura inicial.

O banco valida a identificação, os limites de anos e odômetro, a coerência entre datas e o status e a referência ao proprietário. Leituras e mutações usam `requireSession()` e aplicam o proprietário derivado da sessão no repositório. As Server Actions reaplicam a validação e usam o status atual do banco na edição.

A escolha para o dashboard é uma linha por proprietário em `garage_selection`. A chave estrangeira composta associa o mesmo proprietário e veículo. A seleção aceita apenas ativos por meio do serviço. Seleção e mudança de status travam a linha do veículo, e vender o selecionado remove sua escolha na mesma transação. Sem escolha válida, o dashboard usa o ativo cadastrado primeiro ou exibe o estado vazio. Ativar um veículo não desativa os demais.

O fluxo de propriedade é planejado → ativo → vendido. Também é possível registrar diretamente um veículo já adquirido ou vendido para compor a garagem e o histórico. As datas de aquisição e venda são opcionais, com ordem cronológica quando ambas forem informadas. A venda preserva o registro e encerra as transições desse veículo. A edição corrige os detalhes sem reabrir o ciclo. Não há fluxo de exclusão física na garagem.

`VehicleSummary` permanece um modelo de apresentação. Ele recebe atributos opcionais do veículo selecionado e identifica a leitura inicial como tal. O dashboard mantém os indicadores sem registros de utilização ou financeiro vazios. A demonstração pública continua isolada.

A branch `feature/garage` partiu de `origin/feature/persistence-auth` no commit `e08c750`. A atualização de `0000` para `0001` foi validada em PostgreSQL local com conta anterior preservada. A homologação no Neon pessoal permanece pendente.

## Evolução dos domínios

- Modele múltiplos veículos por usuário, com identificador estável por veículo. Preserve vínculos e histórico de propriedade, inclusive depois da venda.
- Trate veículos planejados, ativos e vendidos de acordo com seu ciclo de vida. Mantenha aquisição planejada e eventos realizados distinguíveis.
- Modele métricas compatíveis com veículos elétricos e a combustão. Mantenha dados desconhecidos opcionais e preserve a distinção entre zero e ausência de informação. O `VehicleSummary` atual é um modelo de apresentação do dashboard.
- Valide permissões no servidor em cada leitura ou mutação de dados privados e aplique o escopo de usuário nas consultas. Separe fixtures sintéticas de dados reais.
- Derive os indicadores dos registros persistidos e das [regras de produto](produto.md).

A fundação de PostgreSQL, Drizzle e Better Auth cobre persistência de identidade e sessão. Lucide React é usado nos ícones do shell. As demais opções previstas são shadcn/ui, Motion, Recharts, Zod, Vitest, Playwright, Three.js, React Three Fiber e Drei. Recursos de infraestrutura e dependências entram conforme necessidades comprovadas.

## Sprint 06 · Planejamento e inventário

A branch feature/acquisition-inventory partiu de origin/feature/garage no commit 58a65d1.

`src/features/acquisition` reúne o cálculo, validação de entrada, repositório Drizzle e ações de servidor. As rotas privadas usam a sessão nas leituras e mutações. A migration `0002_planejamento-inventario` adiciona tabelas de planos, ofertas, itens, checklist e equipamentos. Chaves estrangeiras compostas vinculam cada registro ao mesmo proprietário. Índices parciais garantem um plano aberto por veículo e uma oferta de referência por plano.

A troca de oferta, os vínculos e o fechamento do plano ocorrem em transações com bloqueio da linha do plano. O fechamento grava um resumo dos valores calculados e a lista de itens incluídos. Isso permite ler o orçamento histórico mesmo que um equipamento vinculado mude de situação mais tarde. Na conclusão, o veículo planejado passa a ativo na mesma transação. O cancelamento preserva o estado de propriedade do veículo.

Os valores unitários vão de zero a 100 milhões de centavos e as quantidades vão de 1 a 1.000. O cálculo usa centavos inteiros e mantém estimativa ausente separada de zero. Se houver uma oferta de referência, seu preço negociado prevalece, caso informado, seus custos adicionais entram uma única vez e os itens classificados como aquisição do veículo ficam fora da soma. Reservas aparecem separadas das despesas. O capital e o montante faltante dependem das estimativas disponíveis. A venda prevista é uma fonte estimada. As operações desta sprint preservam apenas dados de planejamento.

O item de orçamento referencia o identificador do equipamento original. A associação registra quantidade e estimativa como dados do plano, enquanto estimativa e preço pago permanecem no inventário. O módulo financeiro poderá registrar uma despesa ligada ao equipamento e reconciliar o previsto e o realizado pelo identificador, evitando duplicidade.

## Sprint 07 · Modelo financeiro

A branch feature/finance parte de origin/feature/acquisition-inventory em 059f96e. A tabela finance_entry é a fonte dos valores realizados. Cada lançamento tem natureza, valor positivo em centavos, data efetiva e vínculos explícitos. Despesas operacionais, compra de veículo ou equipamento, venda, recebimento de empréstimo, principal amortizado, juros e movimentações internas de reserva são naturezas distintas. Equipamentos comprados entram no grupo de despesas operacionais com uma origem única no inventário. Entradas e saídas produzem o fluxo líquido do período. Aportes e retiradas de reserva ficam fora de ambas.

Empréstimos e reservas armazenam contrato, meta e planejamento mensal. Os saldos são derivados dos lançamentos. Validação dentro da transação protege a sequência de saldos por data e impede amortização ou retirada em excesso. Um identificador de operação garante reenvios idempotentes. Correções mantêm natureza e origem e guardam a versão anterior para auditoria.

O registro explícito de uma compra ou venda reaproveita o veículo ou equipamento existente. Compras e vendas de veículos têm unicidade por veículo e natureza, e compras de equipamento são únicas por equipamento. Os vínculos usam chaves estrangeiras por proprietário. Ofertas, recursos disponíveis e vendas previstas continuam estimativas. O orçamento encerrado permanece congelado. O plano exibe o realizado vinculado e o previsto restante, com abatimento limitado à linha paga. Os futuros módulos de abastecimento e manutenção devem gravar seus registros e o lançamento vinculado na mesma transação, com unicidade por origem.

A migration `0003_financeiro` acrescenta `finance_entry`, `finance_operation`, `finance_loan` e `finance_reserve`. As operações financeiras travam a linha do proprietário em modo `FOR NO KEY UPDATE`. Isso serializa as validações de saldo na conta e preserva o acesso concorrente às referências de chaves estrangeiras. A ordem por dia impede que uma correção retroativa crie saldo negativo entre a operação original e o saldo atual. Entradas e saídas de um mesmo dia são agregadas, pois o domínio registra datas e não horários.

Compras e vendas atualizam a garagem ou o inventário junto ao lançamento. Alterações de datas financeiras e do custo adquirido passam pela correção auditada. Se o total de um equipamento não for divisível pela quantidade em centavos, o lançamento conserva o valor total exato e o inventário deixa o preço unitário em branco. Os lançamentos aceitam valores positivos de até R$ 1.000.000,00 e totais usam somas inteiras verificadas.

Os futuros módulos de abastecimento e manutenção devem criar uma chave estrangeira com o proprietário e índice único para a origem, reunir origem e lançamento em uma transação e encaminhar correções pelo mesmo serviço. O gráfico do dashboard agrega as despesas operacionais da mesma seleção e período dos indicadores. A demonstração continua lendo sua fixture pública.

## Sprint 07.1 · Consolidação do MVP

A branch `feature/mvp-hardening` parte de `origin/feature/finance` em `8468b94`. A compra de equipamento vinculada encerra a linha planejada. Um pagamento operacional vinculado ao plano sem item específico abate apenas os adicionais estimados da oferta de referência, até o limite dessa estimativa. Pagamentos vinculados a itens abatem apenas suas próprias linhas. O orçamento congelado, os lançamentos realizados e os saldos mantêm seus registros originais. Uma correção de data em uma retirada com despesa associada atualiza os dois lançamentos na mesma transação, valida o saldo na nova data e guarda as versões anteriores na trilha de correção.

A instalação limpa e a atualização incremental usam as migrations `0000` a `0003` e um PostgreSQL descartável. O [procedimento do Neon pessoal](homologacao-neon.md) cobre backup, restauração, migrations e primeira conta. A `main` é ancestral comum de toda a cadeia de sprints. Para a integração futura, abra um PR único da branch de consolidação para `main`, confira o diff cumulativo e a execução de CI no SHA candidato e aprove uma estratégia que preserve os commits. A aplicação das migrations no Neon é uma operação explícita e independente do Git.

## Sprint 07.2 · Homologação do Neon

O ambiente development passou no PostgreSQL 18.7 com TLS 1.3 e verificação da identidade do servidor. As migrations `0000` a `0003` foram aplicadas e reaplicadas, com as quatro entradas conferidas no histórico. A primeira conta sintética validou login, logout, rotas privadas, garagem, planejamento, inventário, financeiro e dashboard. Uma nova execução da aplicação confirmou a persistência. Dez consultas concorrentes foram atendidas com o limite de cinco conexões e sem fila ao fim da amostra.

O CI usa PostgreSQL 18 descartável e verifica a restauração de um dump de formato custom em uma base vazia, com o histórico Drizzle e um vínculo da garagem preservados. O ambiente de uso pessoal tem arquivo local, origem, segredo e conexão separados. A homologação de development e o ensaio de recuperação do CI são evidências distintas da autorização e da verificação do ambiente de uso pessoal.

## Sprint 08 · Utilização

`vehicle_usage` é a origem da série do odômetro e dos eventos de abastecimento e recarga. O vínculo composto de `finance_entry` exige a mesma conta e o mesmo veículo e impede mais de um gasto por evento. A trava de operações financeiras por proprietário e a trava do veículo serializam correções e validam o histórico junto com a garagem. A interface autenticada compartilha os cálculos do [módulo de utilização](utilizacao.md) com o dashboard. A demonstração pública mantém suas amostras independentes.

## Sprint 09 · Manutenções e componentes

Plano, serviço e instalação são registros distintos. A manutenção reutiliza a trava financeira do proprietário, seguida pela trava do veículo. A operação audita o estado anterior e grava serviço, leitura e despesa na mesma transação. As chaves opcionais e únicas de origem protegem a relação com a série de Utilização e o Financeiro. Componentes preservam a cadeia de substituições e vínculos com serviços, sem replicar o preço da operação. Consulte as [regras e limitações](manutencao.md).

## Sprint 10 · Seguro e documentação

O domínio separa apólice, cobertura, obrigação documental, pagamento e sinistro. Um pagamento pertence a uma apólice ou obrigação. A origem financeira opcional é única, usa a mesma transação de auditoria e protege as correções independentes. Sinistros referenciam registros existentes de manutenção e financeiro. [Regras e transição](seguro-documentacao.md).

## Sprint 11 · Relatórios, PWA e recuperação

Relatórios usam os repositórios existentes, com sessão e escopo por proprietário, sem projeções persistidas ou migração de schema. Os filtros são partilhados entre a página e a exportação CSV protegida. Veja [relatórios, instalação e recuperação](relatorios-pwa.md) para a definição dos indicadores, a política de cache e a restauração em bancos descartáveis.
