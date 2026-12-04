# AGENTS.md — Dominar.

Dominar. é um projeto pessoal de gestão de veículos, com foco inicial em motocicletas. Mantenha o projeto e seus recursos separados de repositórios, contas e infraestrutura corporativos.

## Engenharia

- Investigue código, documentação e estado do Git antes de modificar. Use evidências reproduzíveis para diagnosticar problemas.
- Preserve contratos, comportamentos existentes e trabalho em andamento. Faça mudanças pequenas, testáveis e reversíveis.
- Priorize a menor solução completa. Adicione diretórios, dependências e abstrações quando houver uso concreto.
- Use Next.js App Router, TypeScript strict, Tailwind CSS e pnpm. Consulte [arquitetura](docs/arquitetura.md) antes de criar um domínio. A persistência usa PostgreSQL, com Neon como serviço previsto, e Drizzle. Supabase fica fora da stack.
- Preserve o dark-first, o ponto da marca, Sora, Inter e a [referência visual oficial](docs/design/identidade.md). Verifique desktop, mobile e movimento reduzido quando alterar a interface.
- Represente apenas funcionalidades reais. Use dados sintéticos em fixtures e demonstrações. Exiba estados vazios quando faltarem registros.
- Atualize a documentação e o [roadmap](ROADMAP.md) junto às mudanças que os afetam.

## Validação e Git

- Confirme o checkout, a conta pessoal, o `origin` e a base remota antes de publicar. Preserve o histórico da branch quando ela já existir.
- Trabalhe na branch da entrega. Faça commits semânticos em português com escopo coerente.
- Execute lint, typecheck, formatação e build antes de versionar. Valide o comportamento afetado, inspecione o diff, a lista de arquivos e o status.
- Revise os arquivos versionados antes de cada push. Publique cada commit relevante e validado, configure o upstream no primeiro push e confirme a branch remota. Informe se faltar um `origin` pessoal verificável.
- Preserve a `main`. Merge e deploy exigem autorização. Use pushes normais e preserve o histórico remoto.

- Em entregas visuais, capture a interface real renderizada em desktop e mobile. Inclua os estados relevantes e disponibilize as imagens em arquivos acessíveis ao proprietário. Para avaliação local, abra a rota principal em um navegador visível e mantenha a aplicação em execução quando solicitado. Informe as URLs usadas na validação.

## Privacidade

- Mantenha credenciais, arquivos de ambiente privados, documentos, apólices, placas, chassis, CPFs e dados financeiros reais fora do Git.
- Use `.env.example` apenas com nomes de variáveis e exemplos seguros. Mantenha dados demonstrativos isolados dos dados reais.
- Autorize cada leitura ou mutação privada no servidor. Use `requireSession()` nas páginas e derive o usuário da sessão do servidor para novas operações. A demonstração usa apenas a fixture sintética.
- Mantenha o escopo por proprietário nas leituras e mutações da garagem. Separe o status de propriedade da seleção atual e preserve os registros vendidos. Teste isolamento com contas sintéticas em uma database descartável antes de publicar mudanças no domínio.
- Preserve o cadastro público desativado. A primeira conta usa a ferramenta local `pnpm auth:create-owner` após a migration. Mantenha senhas e segredos fora do Git, dos argumentos de linha de comando e dos logs.
- Revise o SQL e o histórico das migrations. Use somente banco e credenciais dedicados ao Dominar. A aplicação de migrations remotas e o provisionamento de recursos pagos exigem autorização explícita.

## Planejamento e inventário

- Obtenha o proprietário na sessão server-side e preserve as chaves compostas ao vincular veículo, plano, oferta ou equipamento.
- Use centavos inteiros. O orçamento usa só a oferta de referência e separa reservas de despesas. Preserve a distinção entre zero e valor desconhecido.
- Preserve o histórico de planos encerrados e equipamentos que saíram de uso. Equipamentos vinculados preservam o identificador do inventário. Compras realizadas usam a origem existente e mantêm as estimativas separadas.
- Para validar o domínio, use contas sintéticas e PostgreSQL local descartável. Registre evidências renderizadas do planejamento e inventário em desktop e mobile.

## Financeiro

- Use naturezas distintas, centavos inteiros e datas efetivas. Derive saldos e mantenha o mesmo conjunto de despesas operacionais para cartões e gráficos.
- Preserve a idempotência, as chaves por proprietário e a ordem das travas. Toda correção deve revalidar saldos, manter a origem e guardar a revisão anterior.
- Valide concorrência e atualização de banco no PostgreSQL local descartável. Use apenas dados sintéticos na prévia, nos testes e nas capturas.
