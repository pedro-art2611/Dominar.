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

A homologação remota continua pendente até a autorização e a validação do ambiente pessoal.
