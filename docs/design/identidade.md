# Identidade visual

A [referência oficial](references/dominar-v1.png) orienta a marca e a composição dos módulos futuros. A tela interna adota a sidebar escura e a seleção vermelha da referência, além da hierarquia de indicadores, veículo ativo, distribuição de gastos e próximas ações. A imagem permanece na documentação. A visão geral apresenta o estado vazio da garagem. A rota de demonstração preenche a mesma composição com dados sintéticos identificados por um selo persistente.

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

## Dashboard da Sprint 03

O veículo tem o maior painel da visão geral. Ao lado fica o anel de gastos com valores e percentuais por categoria. Próximas ações e metas ficam abaixo. No mobile, os painéis são empilhados, e o selo de demonstração permanece no cabeçalho.

A imagem [ns400z-pewter-grey.webp](../../public/demonstracao/ns400z-pewter-grey.webp) foi criada com a ferramenta integrada ImageGen para este projeto e convertida para WebP. É uma representação ilustrativa inspirada na NS400Z Pewter Grey, sem uso de fotografia de catálogo. O painel reserva a área da imagem para a futura representação 3D. A demonstração usa a ilustração estática e oferece interação somente no filtro de período, na legenda e na navegação. A ausência de imagem tem um estado visual previsto.

A composição interna preserva o cabeçalho compacto da Sprint 02. O protótipo exibe um banner de marca, controles de rotação, variações dos indicadores e outros módulos. O dashboard desta sprint se concentra no veículo, no período, nos gastos por categoria e nas ações de planejamento.

### Prompt da ilustração

> Create one original photorealistic automotive product illustration to be used as a static image inside a private dashboard preview. A charcoal Pewter Grey Bajaj Pulsar NS400Z–inspired 400cc naked street motorcycle, whole motorcycle visible in three-quarter right-facing side view, compact muscular angular dark graphite tank with a discreet red accent and dark bronze inverted fork, distinctive front LED headlight switched on softly, exposed engine, realistic wheels with restrained red rim pinlines. Standing stationary on a black low oval exhibition platform, a thin muted red accent on the platform edge. Premium virtually black automotive photography studio, near-black corners #0e0e11, soft cool rim lighting revealing silhouette and underbody, no intense bloom. Large motorcycle filling 86% image width, centered horizontally and vertically, full clear wheels and mirrors with a few percent margin. A horizontal 3:2 standalone image. Original illustrative render, not a manufacturer press or catalog photo. No typography, no visible text, no plate, no rider, no watermark, no UI elements, no borders.

## Assets reutilizados na Sprint 09

- A ilustração da NS400Z foi gerada com ImageGen para o Dominar na Sprint 03. Em Manutenções e Componentes, serve como referência visual para a Bajaj NS400Z Pewter Grey. A moto ilustrada não é uma fotografia de catálogo, uma imagem oficial do fabricante ou uma fotografia do veículo cadastrado. O uso segue os termos aplicáveis à geração, sem presumir direitos sobre marcas de terceiros. [Termos de uso da OpenAI](https://openai.com/policies/terms-of-use/).
- Os ícones, incluindo a representação genérica do veículo, vêm de `lucide-react`. O Lucide usa a licença ISC, e os ícones derivados do Feather seguem a licença MIT. Preserve os respectivos avisos ao redistribuir. [Licenças do Lucide](https://lucide.dev/license).
- Inter e Sora vêm do Google Fonts e são carregadas pelo `next/font` do shell existente. Ambas usam SIL Open Font License 1.1. [Licença da Inter](https://github.com/google/fonts/blob/main/ofl/inter/OFL.txt) · [Licença da Sora](https://github.com/google/fonts/blob/main/ofl/sora/OFL.txt).
- O logotipo é o asset de identidade do próprio Dominar, já usado pelo shell. Os protótipos aprovados serviram de referência de composição. Capturas e registros da avaliação permanecem fora do Git.

## Seguro e Documentação

O fundo decorativo `public/seguro/oficina.webp` foi gerado com ImageGen para o Dominar, em uma composição original de oficina, e convertido para WebP. A imagem é decorativa e foi produzida a partir de uma descrição da oficina, sem fotografia de catálogo, marcas de terceiros, texto ou informação do proprietário. A ilustração da NS400Z, a tipografia e os ícones seguem as condições documentadas acima. [Termos de uso do ImageGen](https://openai.com/policies/terms-of-use/).
