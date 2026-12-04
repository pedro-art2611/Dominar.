# Identidade visual

A [referência oficial](references/dominar-v1.png) orienta a marca e a composição dos módulos futuros. A tela interna adota a sidebar escura e a seleção vermelha da referência, além da hierarquia de indicadores, veículo ativo, distribuição de gastos e próximas ações. A imagem permanece na documentação. A visão geral mostra o estado vazio da garagem sem gráficos, valores ou controles sem dados.

- **Nome** — Dominar. O ponto faz parte da marca em referência à motocicleta DOT.
- **Slogan** — Sua moto. Seus custos. Seu controle.
- **Direção** — Automotiva, esportiva e premium, em preto, vermelho e branco. Lettering inclinado, símbolo D independente e letra O convencional.
- **Tipografia** — Sora nos títulos, Inter na interface. Use números tabulares (`tabular-nums`) nos indicadores financeiros.
- **Movimento** — Transições breves e discretas. Respeite `prefers-reduced-motion`.

## Tokens

| Uso              | Valor     |
| ---------------- | --------- |
| Canvas           | `#09090B` |
| Superfície       | `#141416` |
| Primária         | `#FF172E` |
| Texto            | `#F4F4F5` |
| Texto secundário | `#A1A1AA` |
| Borda            | `#303036` |
| Sucesso          | `#38D989` |
| Erro             | `#FF7182` |
| Aviso            | `#F5BD57` |
| Informação       | `#79B8FF` |

A implementação dos tokens está em [globals.css](../../src/app/globals.css). Use os nomes semânticos no CSS e nas utilidades Tailwind. Combine cor, texto ou ícones para tornar estados compreensíveis e valide o contraste em cada contexto. Use a mesma hierarquia e paleta em desktop e mobile.

## Componentes da Sprint 02

- **Brand** usa o SVG do D. com duas composições. A variante completa inclui o lettering inclinado, o O convencional e o ponto vermelho. A variante compacta exibe o símbolo com nome acessível.
- **ButtonLink e IconButton** aplicam o mesmo espaçamento e foco a ações de navegação e comandos. O estilo primário usa texto escuro sobre vermelho.
- **Card, Badge e PageHeading** estruturam as regiões de conteúdo, títulos e estados semânticos. O separador organiza os grupos de navegação.
- **Indicator** exibe um valor formatado pelo chamador com números tabulares ou informa a ausência de registros.
- **EmptyState** apresenta o contexto de regiões vazias e falhas. O layout inclui um skeleton estático para carregamento e uma ação de nova tentativa em caso de erro.
- **VehicleMenu e MobileNavigation** usam popover nativo e drawer modal para operar com teclado, fechamento com Escape e retorno de foco. No desktop, a sidebar fica visível e destaca a rota atual.

O vermelho de ação usa `#09090B` como cor de texto, com contraste medido de 5,13:1. A variação de hover usa `#FF5264`. O texto vermelho sobre superfícies escuras usa o token `#FF6C7C`. O foco visível usa o token de informação, e a animação do drawer respeita `prefers-reduced-motion`.

Inputs, selects, checkboxes e tooltips entram quando houver fluxos que precisem desses componentes. Menu e drawer usam os controles do navegador. As transições desta etapa usam CSS.
