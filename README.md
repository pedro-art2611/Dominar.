# Dominar.

**Sua moto. Seus custos. Seu controle.**

Aplicação pessoal para acompanhar o ciclo de vida de veículos, com foco inicial em motocicletas. A Sprint 01 entrega a página inicial, a base técnica e a identidade visual. A evolução dos módulos está no [roadmap](ROADMAP.md).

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

Para validar o build local, abra a página em uma janela desktop e com viewport mobile. Confira o título, o slogan, o carregamento das fontes, a ausência de rolagem horizontal e o console do navegador.

## Stack e estrutura

Next.js com App Router, React, TypeScript strict, Tailwind CSS, ESLint e Prettier. O pnpm usa o lockfile versionado para reproduzir instalações em outras máquinas.

- `src/app` concentra rotas, layout, composição e estilos globais.
- `docs` reúne [produto](docs/produto.md), [arquitetura](docs/arquitetura.md) e [identidade visual](docs/design/identidade.md).
- [AGENTS.md](AGENTS.md) registra as regras de contribuição e o fluxo Git.
