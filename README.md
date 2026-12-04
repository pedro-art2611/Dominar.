# Dominar.

**Sua moto. Seus custos. Seu controle.**

Aplicação pessoal para acompanhar o ciclo de vida de veículos, com foco inicial em motocicletas. O projeto inclui a página inicial, o shell responsivo, a visão geral, a garagem vazia e um dashboard demonstrativo isolado. A evolução dos módulos está no [roadmap](ROADMAP.md).

## Execução local

Use Node.js 24 e pnpm, na versão indicada em `package.json`. Com Corepack disponível, execute `corepack enable` para habilitar o comando `pnpm`.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Abra [localhost:3000](http://localhost:3000). A aplicação atual roda sem configuração de ambiente. O build usa `next/font` para baixar e hospedar Sora e Inter junto com a aplicação.

```sh
pnpm lint
pnpm typecheck
pnpm format:check
pnpm build
pnpm start
```

Para avaliar o dashboard local, abra [Visão geral](http://localhost:3000/visao-geral) para o estado real vazio e [Demonstração](http://localhost:3000/demonstracao) para o cenário sintético. Na demonstração, alterne entre 30 e 90 dias, selecione uma categoria de gastos e use o atalho para voltar à garagem real.

Para validar o build, confira ambas as rotas em desktop, tablet e mobile. Verifique a rota ativa, o selo fixo da demonstração, a composição, fontes, rolagem horizontal, movimento reduzido e console. Teste a legenda, os menus e o drawer por teclado. Execute `node --test tests/dashboard-data.test.mjs` para conferir os totais, percentuais e o tratamento de zero.

## Stack e estrutura

Next.js com App Router, React, TypeScript strict, Tailwind CSS, ESLint, Prettier e Lucide React para os ícones. O pnpm usa o lockfile versionado para reproduzir instalações em outras máquinas.

- `src/app` concentra rotas, layout, composição e estilos globais.
- `docs` reúne [produto](docs/produto.md), [arquitetura](docs/arquitetura.md) e [identidade visual](docs/design/identidade.md).
- [AGENTS.md](AGENTS.md) registra as regras de contribuição e o fluxo Git.
