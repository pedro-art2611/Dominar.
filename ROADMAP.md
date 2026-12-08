# Roadmap

| Etapa | Entrega                                | Situação                                                                                          |
| ----- | -------------------------------------- | ------------------------------------------------------------------------------------------------- |
| 1     | Fundação técnica                       | Implementada na Sprint 01                                                                         |
| 2     | Identidade visual e design system      | Marca, tokens e componentes em uso na Sprint 02                                                   |
| 3     | Application shell e dashboard          | Shell na Sprint 02. Dashboard real vazio e preenchido demonstrativo na Sprint 03                  |
| 4     | Neon e autenticação                    | Persistência e autenticação na Sprint 04. Neon development homologado na Sprint 07.2              |
| 5     | Garagem multiveículos                  | Cadastro, detalhes, edição, propriedade e seleção persistidos na Sprint 05                        |
| 6     | Inventário e planejamento de aquisição | Implementados na Sprint 06 com ofertas, orçamento e checklist persistidos                         |
| 7     | Financeiro, reservas e empréstimos     | Lançamentos, reservas, empréstimos e dashboard integrado na Sprint 07                             |
| 8     | Abastecimentos, recargas e odômetro    | V1 funcional aceita provisoriamente. Migration 0004 validada em development e production          |
| 9     | Manutenções, revisões e componentes    | V1 visual de Manutenções e Componentes aceita provisoriamente. Migration 0005 validada localmente |
| 10    | Garagem interativa em 3D               | Planejada                                                                                         |
| 11    | Seguro e documentação                  | Sprint 10 aprovada tecnicamente. Homologação no Neon e integração pendentes                       |
| 12    | PWA, relatórios, backup e consolidação | Implementação local isolada na Sprint 11                                                          |

A garagem interativa em 3D é parte da identidade do produto. Ela evolui sobre os cadastros e registros dos veículos, em paralelo à evolução dos módulos fundamentais quando houver base para isso.

## Consolidação do MVP

A Sprint 07.1 revisa a integridade dos fluxos existentes, adiciona validação automatizada com PostgreSQL descartável e reúne o procedimento de homologação do banco pessoal. As reformulações da interface seguem o [backlog visual](docs/design/backlog.md). As possibilidades de integração após o MVP ficam na [documentação de produto](docs/produto.md#possibilidades-pós-mvp).

A Sprint 07.2 homologou o Neon development com PostgreSQL 18 e alinhou a versão principal do CI. A configuração do ambiente de uso pessoal permanece separada. A ativação de production depende da conferência do destino, da recuperação de backup quando houver dados e da autorização do proprietário.

## Sequência após a V1 funcional

Concluir os domínios funcionais antes do redesign global. A V1 de Utilização foi aceita provisoriamente na Sprint 08. O redesign reunirá todos os protótipos aprovados e seguirá o [backlog visual](docs/design/backlog.md).

A ordem original colocava a garagem 3D antes de Seguro. Na execução, Seguro e Documentação corresponde à Sprint 10, e Relatórios, PWA e recuperação correspondem à Sprint 11. A garagem 3D segue depois do MVP. A integração da Sprint 11 ocorre somente após homologar e integrar a Sprint 10, com nova validação sobre a main.
