# Relatórios e instalação

A rota privada /relatorios consulta os registros de cada proprietário. A seleção local ao relatório inclui veículos ativos e vendidos. Em Todos os veículos, a projeção inclui lançamentos gerais e gastos efetivos ligados a veículos planejados. O filtro individual mantém o foco em ativos e vendidos. As datas do período são inclusivas, com a virada civil em America/Sao_Paulo. A agenda lista as pendências atuais do escopo e independe do período histórico.

Despesas operacionais seguem a mesma definição do Financeiro e da Visão geral. Compras de equipamentos seguem essa definição e aparecem também identificadas como movimentos patrimoniais. Aquisições e vendas de veículos, juros, principal de empréstimos e movimentos de reservas têm naturezas separadas. Manutenções, abastecimentos e obrigações vinculadas entram uma única vez pelo lançamento financeiro. O valor de aquisição é histórico.

A distância observada depende de leituras disponíveis e informa a cobertura em escopos múltiplos. O consumo e o custo de combustível por quilômetro aparecem somente com um veículo a combustão ou híbrido, usando ciclos válidos do módulo Utilização. Os meses são atribuídos pelo fechamento do ciclo. Abastecimentos avulsos e energia elétrica não são convertidos em médias incompatíveis. Traços representam valores indisponíveis.

## CSV

O botão exporta a seção atual e aplica os mesmos filtros da página. O arquivo usa UTF-8 com BOM, ponto e vírgula, datas ISO e colunas de unidade. Campos desconhecidos ficam vazios. Campos de texto com prefixo de fórmula, variantes Unicode ou caracteres de controle iniciais são neutralizados no CSV original. A proteção não se estende a arquivos salvos novamente por uma planilha. Respostas validam a sessão no servidor e usam cache privado desativado. A exportação consolidada traz custos realizados positivos no Financeiro e preserva estimativas em Utilização. O relatório de utilização isolado também traz o custo informado no registro de origem. Serviços gratuitos e parcelas pagas sem valor conhecido ou com valor zero aparecem no histórico. As despesas positivas vinculadas entram uma única vez pelo Financeiro.

A exportação serve para análise. A recuperação do aplicativo usa um backup PostgreSQL.

## Instalação

No Chrome ou Edge, procure a opção de instalar o Dominar no menu do navegador, quando disponível. O manifesto abre na Visão geral. A página solicita login quando a sessão está ausente ou expirada. A instalação exige uma origem compatível, como o loopback local, ou HTTPS fora dele. Cada dispositivo precisa alcançar a sua origem autorizada.

Esta versão requer conexão. Usa o manifesto do App Router e ícones derivados da marca. A navegação segue a rede, sem service worker ou caches de dados privados. Atualizações usam a versão servida pelo aplicativo. Logout encerra a sessão, e abrir uma rota privada sem conexão depende da indicação do navegador.

- [Manifesto no Next.js](https://nextjs.org/docs/app/api-reference/file-conventions/metadata/manifest)
- [Requisitos de instalação](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable)

## Backup e recuperação

Antes de atualizar uma base, confira o ambiente, branch, endpoint direto, database e role. Preserve o ambiente de uso pessoal, pare instâncias antigas e confira o ledger. Para bancos remotos, use identidade TLS verificada e siga as autorizações do procedimento de [homologação Neon](homologacao-neon.md). Durante esta sprint, a validação usa apenas loopback e dados sintéticos.

1. Faça o dump em formato customizado com pg_dump compatível com o servidor. Proteja o arquivo com criptografia autenticada ou DPAPI da conta local no Windows, com acesso restrito. Evite arquivos intermediários em texto claro, logs com credenciais e diretórios sincronizados. DPAPI CurrentUser exige acesso à mesma conta Windows para recuperar. Mantenha uma estratégia de recuperação em outra máquina.
2. Verifique a integridade criptográfica do arquivo relido e confira o catálogo com pg_restore --list.
3. Confirme um destino vazio e separado. Restaure com pg_restore --exit-on-error --single-transaction --no-owner --no-acl. Confira o ledger, as restrições, as contagens e os vínculos. Use a configuração privada do banco fora do Git.
4. Em falha de migração, interrompa escritas. Preserve o banco atual e o arquivo protegido e teste a recuperação no destino separado antes de decidir uma troca. Conserve o histórico de migrations.

Para ensaiar localmente, configure DOMINAR_TEST_ADMIN_URL para a database postgres do servidor descartável em 127.0.0.1. Disponibilize pg_dump e pg_restore da mesma versão principal no PATH ou informe DOMINAR_PGTOOLS com a pasta dos executáveis. Rode pnpm test:backup. O ensaio mantém o dump sintético em memória, restaura em outra database descartável e compara todas as tabelas, incluindo o ledger e os vínculos de Seguro e Documentação. O ensaio também compara revisões e valores anteriores de um serviço e uma parcela corrigidos. Após pnpm build, use DOMINAR_BACKUP_SMOKE_PORT=3266 para testar login, relatório e CSV em uma instância temporária ligada ao banco restaurado. O procedimento usa somente credenciais sintéticas e mantém o backup em memória. A validação de um backup real exige o procedimento criptografado.

## Revisão e sequência

A revisão de integração cobre cronologia, propriedade, idempotência, auditoria, proteção de origens e a fronteira entre demonstração pública e rotas privadas. A suíte dos domínios existentes continua sendo a base de regressão. A Sprint 11 usa a Sprint 10 aprovada como base local. Integre e homologue primeiro a Sprint 10 e, depois, rode novamente a suíte da Sprint 11 sobre a main integrada antes de publicar.

A V1 usa o protótipo de Relatórios como referência de composição, com o shell, a oficina e a ilustração já existentes. A oficina e a ilustração seguem a documentação de [identidade e licenças](design/identidade.md). A moto ilustrada aparece somente para cadastros compatíveis. Busca global, notificações e avatar do protótipo seguem o backlog do shell.
