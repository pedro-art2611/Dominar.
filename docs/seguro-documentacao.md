# Seguro e documentação

Abra `/seguro-documentacao` para consultar o veículo selecionado e alternar entre Seguro, Documentação e Sinistros. O histórico também está disponível para veículos vendidos.

- **Seguro.** Cadastre uma apólice com datas contratadas, prêmio e forma de pagamento. Renovações usam uma nova apólice. Coberturas, limites, franquias e assistência são informados pelo proprietário. A situação exibida é temporal. A confirmação de cobertura depende do contrato e da seguradora.
- **Documentação.** Cadastre obrigações por exercício, com vencimentos e estimativas quando conhecidos. Registre cada cota ou parcela com seus próprios valores. Informe a regularização separadamente, depois de confirmada.
- **Sinistros.** Registre o atendimento e associe a apólice, o serviço ou a despesa existente. A ocorrência preserva as referências, sem criar outra despesa nem lançar indenização prevista como receita.

## Pagamentos e correções

As parcelas previstas podem ter valores diferentes. O prêmio não gera um gasto inicial. Cada registro efetivamente pago com valor positivo gera uma única despesa em Seguro ou Documentação e impostos. Um pagamento pode ter custo desconhecido ou zero. A previsão, o total pago conhecido e o saldo das parcelas abertas são exibidos separadamente. Corrija pagamentos pela origem. A data efetiva do pagamento pode ser posterior à venda. Sinistros respeitam as datas conhecidas de aquisição e venda, inclusive nas correções de propriedade. As datas ausentes permanecem abertas.

A trava por proprietário é compartilhada com Financeiro e Utilização. Gravação, auditoria, leitura de vínculos e projeção financeira ocorrem em uma única transação. A operação é idempotente, e correções exigem a revisão atual e um motivo. Uma despesa referenciada em sinistro precisa ser desvinculada antes de um estorno que removeria o lançamento. A proteção vale em Seguro e Documentação, Manutenções e Utilização. O vínculo com o serviço pode permanecer mesmo após o estorno da despesa.

O bloqueio provisório cruza proprietário, veículo, categoria, dia civil e valor em centavos entre despesa avulsa e pagamento do módulo. Também é aplicado a mudanças indiretas nas despesas associadas a retiradas de reserva. Compras distintas com a mesma combinação podem ser sinalizadas. Diferenças de data, valor, categoria ou veículo exigem conferência manual. A conciliação explícita permanece no backlog. Cancelamento, renovação e regularização preservam os pagamentos anteriores. Parcelas ainda pendentes continuam na agenda após cancelamento ou regularização, pois esses eventos não determinam quitação.

## Migration e transição

A `0006_seguro_documentacao` é aditiva. Cria apólices, coberturas, obrigações, pagamentos e sinistros com vínculos por veículo e proprietário. Acrescenta uma origem financeira opcional e única por pagamento. Os testes usam PostgreSQL descartável, com instalação limpa, upgrade a partir da `0005` e reaplicação.

A main em `0bc2706` passou seus 42 testes sem skips com a `0006`, em PostgreSQL descartável. Em um teste separado, essa versão conseguiu corrigir a despesa de seguro sem atualizar o pagamento vinculado. Encerre instâncias antigas antes de começar a gravar com a versão nova. A migration remota e a atualização do aplicativo pessoal dependem de aprovação.

## Limites

Esta versão acompanha metadados. Armazenamento futuro de arquivos privados deve definir controle de acesso, criptografia, retenção, backups e recuperação. Integração com órgãos públicos, seguradoras, calendários tributários, notificações e tratamento financeiro de indenizações ficam para etapas posteriores. A imagem de referência da NS400Z segue as condições descritas na identidade visual e só aparece em cadastros compatíveis. [Identidade e assets](design/identidade.md).
