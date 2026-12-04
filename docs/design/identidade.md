# Identidade visual

A [referência oficial](references/dominar-v1.png) orienta a marca e a composição dos módulos futuros. A página inicial estabelece a base visual com HTML e CSS. A imagem é uma referência de design para consulta na documentação.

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
