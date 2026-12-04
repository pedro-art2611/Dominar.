# Homologação do Neon pessoal

A aplicação e o CI usam ambientes distintos. A homologação precisa de um projeto pessoal dedicado, uma branch ou database de homologação e a confirmação do proprietário antes de qualquer provisionamento ou migration remota.

## Configurar e conferir o destino

1. No painel do Neon, confirme sua conta pessoal, projeto, branch, database e role. Na caixa Connect, copie a conexão direta da database pretendida com o pooler desligado. A role de migração precisa poder criar objetos e deve ser proprietária dos objetos já existentes que serão alterados. [Conexão no Neon](https://neon.com/docs/connect/connect-from-any-app)
2. Em uma máquina privada, crie `.env.local` a partir do exemplo. Use `DATABASE_URL` para a conexão direta, `BETTER_AUTH_URL` para a origem exata usada no navegador e `BETTER_AUTH_SECRET` para um segredo aleatório de ao menos 32 caracteres, mantido em local privado. Fora de loopback, o aplicativo exige HTTPS e valida a identidade TLS do PostgreSQL.
3. Confirme em uma conexão somente de leitura `select current_database(), current_user;` e `select to_regclass('drizzle.__drizzle_migrations');`. Confira também o endpoint e a branch no painel. Se houver um schema Dominar existente e o histórico de migrations estiver ausente ou divergente, interrompa o procedimento e investigue a origem do schema.
4. Rode `pnpm install --frozen-lockfile`, `pnpm db:check` e aguarde os checks da branch. O teste automatizado instala `0000` a `0003` do zero e também aplica cada etapa a um banco com registros sintéticos da etapa anterior.

## Backup antes de alterar uma base existente

Use `pg_dump` e `pg_restore` em versão compatível com o servidor. Configure um serviço libpq privado chamado `dominar_homolog` com host direto, database, role e TLS `verify-full`, e forneça a senha mediante prompt ou arquivo de senhas protegido. Configure também `dominar_restore`, apontando para uma base vazia descartável separada. Mantenha os serviços, o arquivo de senha e o dump fora do repositório. O dump inclui os dados da conta, hashes, sessões e registros financeiros, então armazene-o com acesso restrito e criptografia.

```text
pg_dump --format=custom --file=dominar-antes-da-migration.dump --dbname=service=dominar_homolog
pg_restore --list dominar-antes-da-migration.dump
pg_restore --exit-on-error --no-owner --no-acl --dbname=service=dominar_restore dominar-antes-da-migration.dump
```

Em Windows, `pg_service.conf` pode ser apontado por `PGSERVICEFILE`. Com TLS `verify-full`, disponibilize a CA confiável para libpq conforme a configuração da máquina. O arquivo de listagem é uma conferência inicial. Para testar a recuperação, confira ledger, volumes esperados e leitura dos registros no destino descartável. Confirme o destino de restauração antes de executar o comando. [Backup e restauração no Neon](https://neon.com/docs/manage/backup-pg-dump)

## Aplicar e homologar

1. Com o backup verificado quando aplicável e o destino autorizado, execute `pnpm db:migrate`. Confirme as quatro entradas em `drizzle.__drizzle_migrations` e execute novamente o comando para confirmar que nada ficou pendente.
2. Em uma base vazia, crie a primeira conta com `pnpm auth:create-owner`, enviando as credenciais pelo procedimento seguro do [README](../README.md#postgresql-migrations-e-primeira-conta). Em uma base restaurada, use a conta existente. As rotas públicas de cadastro ficam fechadas.
3. Rode `pnpm build` e `pnpm start`. Use as URLs conforme a origem configurada. Verifique acesso anônimo, login e logout, seleção de veículos, planejamento, inventário, financeiro e painel. Faça as primeiras mutações somente com registros sintéticos numa base de homologação.
4. Registre SHA, data, destino sem credenciais, migrations, resultado do teste de restauração e resultados do smoke test. Em falha após uma migration, preserve as evidências e restaure em uma database separada antes de decidir a troca de destino.

## Resultado de development

A Sprint 07.2 confirmou PostgreSQL 18.7, TLS 1.3 com verificação de identidade, quatro migrations aplicadas e reaplicação idempotente. Os fluxos privados passaram com conta e registros sintéticos. A persistência foi confirmada após reiniciar a aplicação. O teste concorrente respeitou o limite de cinco conexões do pool.

## Ambiente de uso pessoal

Em cada máquina, mantenha `.env.local` para development e `.env.dominar-uso.local` para uso pessoal. Ambos são ignorados pelo Git. O arquivo de uso pessoal deve conter a URL direta da branch production, a origem `http://127.0.0.1:3260` para uso no navegador da própria máquina e um segredo Better Auth exclusivo desse ambiente. Use um canal privado para configurar a outra máquina e mantenha o mesmo segredo de production entre as duas instalações. Os bancos e segredos de development e production são distintos. Os testes automatizados continuam em PostgreSQL descartável.

Abra um terminal sem `DATABASE_URL`, `BETTER_AUTH_URL` ou `BETTER_AUTH_SECRET` exportados. Use o arquivo de uso pessoal explicitamente. Para iniciar um build já produzido com `pnpm build`, execute:

```powershell
node --env-file=.env.dominar-uso.local ./node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3260
```

Antes de alterar production, confira projeto, branch, endpoint, database, role, TLS, versão, catálogo e ledger em uma conexão somente leitura. Se houver tabelas ou registros inesperados, identifique a origem antes de escrever. Em uma base com dados, teste a restauração de um dump em outra base e confirme o conteúdo esperado. O ensaio de CI usa a versão principal 18, inclui um registro sintético e verifica o ledger e o veículo após restaurar. Guarde o dump real criptografado e fora do Git, com acesso restrito. Registre a data e o resultado do teste de recuperação.

Com destino confirmado e autorização explícita, use o arquivo de production em vez do comando padrão que carrega development:

```powershell
node --env-file=.env.dominar-uso.local ./node_modules/drizzle-kit/bin.cjs migrate
```

Para a primeira conta pessoal, use o procedimento de entrada segura do README e substitua `pnpm auth:create-owner` no pipeline por `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --env-file=.env.dominar-uso.local scripts/create-owner.ts`. Depois confira login e leitura de rotas privadas. Use dados sintéticos exclusivamente em development. A configuração e a validação de production são etapas próprias, sem cópia de dados da homologação.
