# Arquitetura

O Dominar. começa como um monólito modular em Next.js. A página pública estática usa componentes de servidor por padrão. Use componentes de cliente onde houver interação ou uma API que dependa do navegador.

| Caminho          | Responsabilidade                                                         |
| ---------------- | ------------------------------------------------------------------------ |
| `src/app`        | Rotas, layouts e composição das telas                                    |
| `src/components` | Componentes de interface compartilhados, conforme surgirem reutilizações |
| `src/features`   | Funcionalidades organizadas por domínio                                  |
| `src/lib`        | Utilitários e integrações compartilhados                                 |

A Sprint 02 usa `src/app/(garagem)` para compartilhar layout, carregamento e recuperação de erro entre `/visao-geral` e `/garagem`. A entrada pública permanece em `/`. A marca e as primitivas visuais ficam em `src/components`. As listas de rotas, o drawer com `dialog` e o menu de veículo com `popover` isolam a interação em componentes de cliente. Layout e páginas continuam como componentes de servidor.

O seletor exibe o estado atual de garagem vazia e oferece acesso à rota `/garagem`. A visão geral recebe valores opcionais de apresentação. Quando faltam registros, cada indicador informa a ausência de dados. A etapa atual não consulta uma fonte persistida.

A branch `feature/design-system` partiu de `origin/feature/foundation` no commit `217b9b4`. A sincronização da fundação foi conferida antes da criação da branch. A `main` ainda não continha a Sprint 01.

## Evolução dos domínios

- Modele múltiplos veículos por usuário. Preserve o vínculo entre veículo e seu histórico de propriedade, inclusive depois da venda.
- Trate veículos planejados, ativos e vendidos de acordo com seu ciclo de vida. Mantenha aquisição planejada e eventos realizados distinguíveis.
- Considere motorização elétrica e a combustão quando modelar entradas de energia, abastecimentos e indicadores.
- Valide permissões no servidor em cada leitura ou mutação de dados privados e aplique o escopo de usuário nas consultas. Separe fixtures sintéticas de dados reais.
- Derive os indicadores dos registros persistidos e das [regras de produto](produto.md).

Neon PostgreSQL, Drizzle e Better Auth entram quando houver persistência e autenticação. Lucide React é usado nos ícones do shell. As demais opções previstas são shadcn/ui, Motion, Recharts, Zod, Vitest, Playwright, Three.js, React Three Fiber e Drei. Recursos de infraestrutura e dependências entram conforme necessidades comprovadas.
