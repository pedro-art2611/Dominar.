# Arquitetura

O Dominar. começa como um monólito modular em Next.js. A página pública estática usa componentes de servidor por padrão. Use componentes de cliente onde houver interação ou uma API que dependa do navegador.

| Caminho          | Responsabilidade                                                         |
| ---------------- | ------------------------------------------------------------------------ |
| `src/app`        | Rotas, layouts e composição das telas                                    |
| `src/components` | Componentes de interface compartilhados, conforme surgirem reutilizações |
| `src/features`   | Funcionalidades organizadas por domínio                                  |
| `src/lib`        | Utilitários e integrações compartilhados                                 |

A Sprint 02 usa `src/app/(garagem)` para compartilhar layout, carregamento e recuperação de erro entre `/visao-geral` e `/garagem`. A entrada pública permanece em `/`. A marca e as primitivas visuais ficam em `src/components`. As listas de rotas, o drawer com `dialog` e o menu de veículo com `popover` isolam a interação em componentes de cliente. Layout e páginas continuam como componentes de servidor.

A Sprint 03 acrescenta `/demonstracao` ao mesmo shell. O módulo `src/features/dashboard` contém a composição compartilhada por `/visao-geral` e `/demonstracao`. A primeira rota recebe dados ausentes e a segunda é a única consumidora da fixture sintética. O parâmetro `periodo` seleciona 30 ou 90 dias e é normalizado no servidor. O seletor da garagem real exibe seu estado vazio. No modo demonstração, o cabeçalho mostra um selo persistente e a página oferece retorno à garagem real.

Indicadores e gráfico derivam das mesmas categorias em centavos. A distância usa o valor da amostra do período. As metas e ações planejadas permanecem fixas enquanto o filtro muda. A legenda interativa é um componente de cliente isolado. O anel usa CSS, com rótulos, valores e percentuais disponíveis em botões nativos. Dados indisponíveis rendem o estado vazio. Um período com dados zerados preserva o total de zero e apresenta o anel neutro.

A branch `feature/dashboard` partiu de `origin/feature/design-system` no commit `8ef919f`, com a base local sincronizada.

A branch `feature/design-system` partiu de `origin/feature/foundation` no commit `217b9b4`. A sincronização da fundação foi conferida antes da criação da branch. A `main` ainda não continha a Sprint 01.

## Evolução dos domínios

- Modele múltiplos veículos por usuário. Preserve o vínculo entre veículo e seu histórico de propriedade, inclusive depois da venda.
- Trate veículos planejados, ativos e vendidos de acordo com seu ciclo de vida. Mantenha aquisição planejada e eventos realizados distinguíveis.
- Considere motorização elétrica e a combustão quando modelar entradas de energia, abastecimentos e indicadores.
- Valide permissões no servidor em cada leitura ou mutação de dados privados e aplique o escopo de usuário nas consultas. Separe fixtures sintéticas de dados reais.
- Derive os indicadores dos registros persistidos e das [regras de produto](produto.md).

Neon PostgreSQL, Drizzle e Better Auth entram quando houver persistência e autenticação. Lucide React é usado nos ícones do shell. As demais opções previstas são shadcn/ui, Motion, Recharts, Zod, Vitest, Playwright, Three.js, React Three Fiber e Drei. Recursos de infraestrutura e dependências entram conforme necessidades comprovadas.
