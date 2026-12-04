# Arquitetura

O Dominar. começa como um monólito modular em Next.js. A página pública estática usa componentes de servidor por padrão. Use componentes de cliente onde houver interação ou uma API que dependa do navegador.

| Caminho          | Responsabilidade                                                         |
| ---------------- | ------------------------------------------------------------------------ |
| `src/app`        | Rotas, layouts e composição das telas                                    |
| `src/components` | Componentes de interface compartilhados, conforme surgirem reutilizações |
| `src/features`   | Funcionalidades organizadas por domínio                                  |
| `src/lib`        | Utilitários e integrações compartilhados                                 |

A Sprint 01 usa `src/app`. Os demais diretórios passam a existir quando houver código que os justifique.

## Evolução dos domínios

- Modele múltiplos veículos por usuário. Preserve o vínculo entre veículo e seu histórico de propriedade, inclusive depois da venda.
- Trate veículos planejados, ativos e vendidos de acordo com seu ciclo de vida. Mantenha aquisição planejada e eventos realizados distinguíveis.
- Considere motorização elétrica e a combustão quando modelar entradas de energia, abastecimentos e indicadores.
- Valide permissões no servidor em cada leitura ou mutação de dados privados e aplique o escopo de usuário nas consultas. Separe fixtures sintéticas de dados reais.
- Derive os indicadores dos registros persistidos e das [regras de produto](produto.md).

Neon PostgreSQL, Drizzle e Better Auth entram quando houver persistência e autenticação. shadcn/ui, Lucide React, Motion, Recharts, Zod, Vitest, Playwright, Three.js, React Three Fiber e Drei são opções aprovadas para etapas que precisarem delas. Recursos de infraestrutura e dependências entram conforme necessidades comprovadas.
