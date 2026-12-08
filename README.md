# Dominar.

**Sua moto. Seus custos. Seu controle.**

Aplicação pessoal para acompanhar o ciclo de vida de veículos, com foco inicial em motocicletas. O projeto inclui a página inicial, o shell responsivo, a visão geral, a garagem multiveículos, planejamento de aquisição, inventário, financeiro e um dashboard demonstrativo isolado. A evolução dos módulos está no [roadmap](ROADMAP.md).

## Execução local

Use Node.js 24 e pnpm, na versão indicada em `package.json`. Com Corepack disponível, execute `corepack enable` para habilitar o comando `pnpm`.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Abra [localhost:3000](http://localhost:3000). A página inicial e a demonstração funcionam sem configuração de banco. As rotas privadas exigem autenticação. O build usa `next/font` para baixar e hospedar Sora e Inter junto com a aplicação.

```sh
pnpm lint
pnpm typecheck
pnpm format:check
pnpm test
pnpm build
pnpm start
```

Para avaliar o dashboard local, entre pelo [login](http://localhost:3000/login) para acessar a [visão geral privada](http://localhost:3000/visao-geral) ou abra a [demonstração pública](http://localhost:3000/demonstracao) para o cenário sintético. Na demonstração, alterne entre 30 e 90 dias, selecione uma categoria de gastos e use o atalho para voltar à garagem real.

Para validar o build, confira ambas as rotas em desktop, tablet e mobile. Verifique a rota ativa, o selo fixo da demonstração, a composição, fontes, rolagem horizontal, movimento reduzido e console. Teste a legenda, os menus e o drawer por teclado. Execute `pnpm test` para conferir as validações do projeto.

## PostgreSQL, migrations e primeira conta

1. Use um PostgreSQL local exclusivo para desenvolvimento ou um projeto e uma database pessoais do Dominar no Neon, com uma role autorizada e o endereço direto. Use bancos e segredos distintos por ambiente.
2. Copie `.env.example` para `.env.local`. Informe `DATABASE_URL` com a conexão PostgreSQL, `BETTER_AUTH_URL` com a origem exata utilizada no navegador e `BETTER_AUTH_SECRET` com um segredo aleatório de ao menos 32 caracteres. O comando abaixo gera um valor novo. Mantenha o resultado em local privado, fora do Git e de logs compartilhados.

   ```sh
   node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('base64url'))"
   ```

3. Use `pnpm db:generate --name <nome>` após editar o schema, revise o SQL e execute `pnpm db:check`. As migrations `0000_auth-inicial`, `0001_garagem`, `0002_planejamento-inventario`, `0003_financeiro` e `0004_utilizacao` estão versionadas. Com o banco de destino confirmado, rode `pnpm db:migrate`. Aplique migrations no Neon somente após autorização explícita do proprietário. A aplicação não executa migrations na inicialização.
4. Crie a primeira conta em um terminal local com acesso ao banco, usando o script abaixo. O cadastro pelo navegador e pela API está fechado. Se uma conta já existir, o comando termina sem cadastrar outra.

   ```powershell
   $nome = Read-Host 'Nome'
   $email = Read-Host 'E-mail'
   $senha = Read-Host 'Senha de 14 a 128 caracteres' -AsSecureString
   $ponteiro = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($senha)
   $codificacaoAnterior = $OutputEncoding
   try {
     $OutputEncoding = [System.Text.UTF8Encoding]::new($false)
     @{
       name = $nome
       email = $email
       password = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ponteiro)
     } | ConvertTo-Json -Compress | pnpm auth:create-owner
   } finally {
     [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ponteiro)
     $OutputEncoding = $codificacaoAnterior
     Remove-Variable senha
   }
   ```

5. Rode `pnpm dev`, abra a mesma origem indicada em `BETTER_AUTH_URL` e entre em `/login`. Para reproduzir em outra máquina, use o mesmo lockfile, crie seu próprio `.env.local` e aplique as migrations em ordem ao banco dedicado daquela instalação. Execute o bootstrap só se o banco ainda estiver vazio.

HTTPS é obrigatório fora do loopback. Se a aplicação usa `http://localhost:3000`, abra esse endereço exato. Para usar `http://127.0.0.1:3000`, configure essa origem em vez de `localhost`.

## Garagem

Após entrar, abra `/garagem` para cadastrar, filtrar e editar veículos. Em cada detalhe, a aquisição pode ativar um planejado, e a venda encerra o ciclo de um ativo. O seletor do cabeçalho usa os ativos da sua conta. A escolha aparece em `/visao-geral` e é preservada por proprietário.

Para repetir os testes de integração, aplique as migrations versionadas em um PostgreSQL descartável em `127.0.0.1`, com database de nome iniciado por `dominar_garage_test_`. Defina `DOMINAR_GARAGE_TEST_DATABASE_URL` apenas no ambiente do processo e execute `pnpm test`. O teste usa identificadores sintéticos e remove somente as contas que ele próprio criou. Sem essa variável, a suíte executa os testes unitários e pula a integração. Para reproduzir a atualização, prepare primeiro a migration inicial e confirme que uma conta sintética já existente continua disponível após aplicar `0001_garagem`.

## Planejamento e inventário

Cadastre o veículo desejado na garagem com status Planejado. Em `/planejamento`, abra um plano, cadastre as ofertas e selecione uma referência para calcular o orçamento. Inclua custos adicionais e reservas, organize o checklist e vincule equipamentos planejados já cadastrados em `/inventario`. Você pode registrar o valor estimado de venda de outro veículo como recurso previsto. Ao concluir a aquisição, a garagem passa o veículo para Ativo. Ao concluir ou cancelar, o plano e seu orçamento permanecem consultáveis.

Em `/inventario`, cadastre equipamentos pessoais ou vinculados a veículos e use busca, categoria e situação para encontrá-los. Preencha estimativas e valores de aquisição por unidade quando conhecidos.

Para repetir a integração da Sprint 06, aplique as migrations em PostgreSQL descartável em `127.0.0.1`, com database de nome iniciado por `dominar_acquisition_test_`. Informe `DOMINAR_ACQUISITION_TEST_DATABASE_URL` apenas no ambiente do processo e execute `pnpm test`. O teste cria e remove as próprias contas sintéticas. Sem a variável, essa integração é pulada. Para validar o upgrade, aplique primeiro `0000` e `0001`, crie um veículo sintético, aplique `0002` e confirme a preservação do registro.

## Financeiro, empréstimos e reservas

Acesse `/financeiro` e use as seções Visão financeira, Movimentações, Empréstimos e Reservas. Informe data e valor efetivos. No detalhe de um lançamento, use Corrigir lançamento e registre o motivo. Compras e vendas de veículos e compras de equipamentos reutilizam registros existentes. No planejamento, o atalho Registrar compra efetiva abre o formulário com o veículo e o plano preenchidos.

O resumo usa os lançamentos do período e os filtros de veículo e natureza. O dashboard usa despesas operacionais dos últimos 30 dias. Quando houver veículo selecionado, ele exclui as despesas gerais da garagem. Os totais de empréstimos e reservas nas próprias seções usam o histórico inteiro.

Para executar a integração financeira, aplique as migrations em um PostgreSQL descartável em `127.0.0.1` com database de nome iniciado por `dominar_finance_test_`. Informe `DOMINAR_FINANCE_TEST_DATABASE_URL` somente no ambiente do processo e rode `pnpm test`. Use bancos descartáveis separados e atualizados para a suíte de garagem e aquisição. Para validar o upgrade, aplique primeiro `0000` a `0002`, crie um plano sintético, aplique `0003` e confira que o plano foi preservado.

## Utilização

Abra `/utilizacao` para registrar odômetro, abastecimentos e recargas por veículo. Consulte as [regras de leitura, ciclos e integração financeira](docs/utilizacao.md).

## Validação integrada

Para reproduzir a pipeline, use um PostgreSQL descartável em 127.0.0.1 e informe `DOMINAR_TEST_ADMIN_URL` no ambiente do processo com a conexão à database `postgres` e uma role de testes com permissão para criar databases. Execute `pnpm test:postgres`. O script instala as migrations em bancos vazios, confere a evolução por etapas e remove as databases descartáveis que criou. O GitHub Actions usa um serviço PostgreSQL efêmero.

O Neon development foi homologado no PostgreSQL 18. O CI valida instalação, atualização e a restauração de um backup sintético nessa mesma versão principal. Para isolar o ambiente de uso pessoal em cada máquina, consulte o [procedimento de homologação do Neon pessoal](docs/homologacao-neon.md) e o [backlog visual da V1](docs/design/backlog.md).

## Stack e estrutura

Next.js com App Router, React, TypeScript strict, Tailwind CSS, ESLint, Prettier e Lucide React para os ícones. A persistência e a conta pessoal usam PostgreSQL, Drizzle e Better Auth. O pnpm usa o lockfile versionado para reproduzir instalações em outras máquinas.

- `src/app` concentra rotas, layout, composição e estilos globais.
- `docs` reúne [produto](docs/produto.md), [arquitetura](docs/arquitetura.md) e [identidade visual](docs/design/identidade.md).
- [AGENTS.md](AGENTS.md) registra as regras de contribuição e o fluxo Git.

## Manutenções e componentes

As rotas privadas `/manutencoes` e `/componentes` tratam de revisões, serviços realizados, instalações e substituições. Veja o [guia de manutenção](docs/manutencao.md) para regras de vencimento, vínculo com Utilização e Financeiro, reservas e a migration `0005`.

## Seguro e documentação

Use `/seguro-documentacao` para acompanhar apólices, parcelas, obrigações por exercício e sinistros. A [documentação do módulo](docs/seguro-documentacao.md) explica pagamentos, correções e a migration `0006`.

## Relatórios e instalação

Acesse /relatorios para consultar o Financeiro, a Utilização e os serviços por veículo e período. A exportação CSV usa o mesmo escopo. Veja [relatórios, instalação e recuperação](docs/relatorios-pwa.md) para metodologia, PWA e ensaio local de restauração.
