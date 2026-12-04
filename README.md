# Dominar.

**Sua moto. Seus custos. Seu controle.**

Aplicação pessoal para acompanhar o ciclo de vida de veículos, com foco inicial em motocicletas. O projeto inclui a página inicial, o shell responsivo, a visão geral e a garagem vazia. A evolução dos módulos está no [roadmap](ROADMAP.md).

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

Para validar o build local, abra a página em uma janela desktop e com viewport mobile. Abra a visão geral, navegue até a garagem e confira a indicação da rota ativa. Teste o menu de veículo e a navegação móvel usando Tab, Enter e Escape. Verifique fontes, rolagem horizontal, movimento reduzido e console.

## Stack e estrutura

Next.js com App Router, React, TypeScript strict, Tailwind CSS, ESLint, Prettier e Lucide React para os ícones. O pnpm usa o lockfile versionado para reproduzir instalações em outras máquinas.

- `src/app` concentra rotas, layout, composição e estilos globais.
- `docs` reúne [produto](docs/produto.md), [arquitetura](docs/arquitetura.md) e [identidade visual](docs/design/identidade.md).
- [AGENTS.md](AGENTS.md) registra as regras de contribuição e o fluxo Git.
