# FleaMarket

Ranking das trocas (barters) mais lucrativas de Escape from Tarkov, com preços do Flea Market atualizados pela internet.

## Como usar

Baixe a pasta e abra `index.html` com dois cliques. Não precisa instalar nada.

1. Escolha o nível de cada mercador, o seu nível e o do Intelligence Center.
2. A lista mostra as trocas em ordem de lucro.
3. Clique em uma troca para ver os ingredientes, o preço de empate e corrigir valores. Pode digitar `90k` ou `1,5kk`.

Tudo o que você digita fica salvo no seu navegador. Limpar os dados do navegador apaga esses valores.

Itens que não se compram no Flea, como GP coin, não têm preço de mercado. Busque pelo item, abra uma das trocas e digite quanto ele vale para você: o valor passa a contar em todas as trocas que o usam.

## Como o lucro é calculado

- **Lucro** = venda − custo dos ingredientes − taxa do Flea.
- **Retorno** = lucro ÷ custo dos ingredientes.
- **Preço cauteloso** (padrão): entre a média de 24h e o menor anúncio, compra pelo mais caro e vende pelo mais barato.
- **Taxa**: fórmula do Flea com a porcentagem e o preço base que vêm da API. Intelligence Center nível 3 dá 30% de desconto, e a skill Hideout Management aumenta esse desconto.
- **Preço duvidoso**: item final com menos de 5 anúncios, preço instável, mudança de mais de 30% em 48h ou leitura com mais de 12 horas, ou vários desses sinais nos ingredientes.
- A venda para mercador usa o valor informado pela API, sem ajustar pelo seu nível de lealdade.

## Dados

Preços, itens e trocas vêm da [API JSON do tarkov.dev](https://tarkov.dev/api). Os preços são buscados a cada 5 minutos com a página aberta, e a lista de trocas a cada 3 horas. Sem internet, a página usa os últimos dados salvos.

## Desenvolvimento

`js/calc.js` tem os cálculos, `js/api.js` busca os dados e `js/app.js` cuida da tela. Para testar os cálculos:

```bash
npm test
```

A cada versão, atualize `VERSION` em `js/app.js`, `package.json` e o [CHANGELOG](CHANGELOG.md).

Fonte IBM Plex Sans Condensed, licença OFL (`fonts/LICENSE`). Projeto de fã, sem ligação com a Battlestate Games.
