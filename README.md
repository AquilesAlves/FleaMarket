# FleaMarket

Trocas (barters) e crafts mais lucrativos de Escape from Tarkov, com preços do Flea Market atualizados pela internet.

## Como usar

Baixe a pasta e abra `index.html` com dois cliques. Não precisa instalar nada.

1. Em **Perfil**, escolha seu nível e o dos mercadores (na tela Trocas) ou o das estações (na tela Crafts).
2. Em **Trocas** ou **Crafts**, clique em uma linha para ver o que comprar, até quanto pagar e onde vender.
3. Confira os preços no jogo e digite os que estiverem diferentes. O resultado muda na hora.
4. Clique em **Feita** (ou **Comecei**, nos crafts) para somar seu lucro real em **Feitas**. A linha fica apagada até o reset do mercador ou o fim do craft.

A tela abre no modo resumido, com ícones. O botão ao lado do Perfil troca para o modo detalhado, que explica cada número.

Tudo fica salvo no seu navegador. Limpar os dados do navegador apaga esses valores.

### Digitar preços

| Você digita | Vale |
|---|---|
| `35` | 35.000 |
| `35,5` | 35.500 |
| `1495` | 1.495.000 |
| `35000` ou `35.000` | 35.000 |
| `12kk` | 12.000.000 |
| `0,8` | 800 |

Itens que não se compram no Flea, como GP coin, não têm preço de mercado. Busque pelo item, abra uma das trocas e digite quanto ele vale para você: o valor passa a contar em tudo que usa o item.

### Setas

A seta verde ou vermelha ao lado da posição mostra quem subiu ou desceu por mudança de preço do mercado, em geral na última hora e meia. Passe o mouse para ver o motivo. Valores digitados e filtros não geram seta.

## Como as contas são feitas

- **Lucro** = venda − custo dos ingredientes − taxa do Flea.
- **Taxa**: fórmula do Flea com a porcentagem e o preço base que vêm da API. Intelligence Center nível 3 dá 30% de desconto, e a skill Hideout Management aumenta esse desconto.
- **Preço mais recente** (padrão): menor anúncio da última leitura. Também dá para usar a média de 24h ou o modo cauteloso, que compra pelo maior e vende pelo menor dos dois.
- **Preço duvidoso**: item com menos de 5 anúncios, longe da média de 24h, com mudança de mais de 30% em 48h ou lido há mais de 12 horas. Conta para o item vendido e para o ingrediente que pesa no custo.
- **Trocas em cadeia**: considera conseguir um ingrediente por outra troca, só um nível, sem trocas que exigem quest.
- **Reset dos mercadores**: a hora vem da API, que pode demorar alguns minutos para saber o próximo. Nesse intervalo aparece "aguardando reset".
- **Crafts**: ferramentas não entram no custo. A skill Crafting reduz o tempo em 0,75% por nível. O combustível do gerador não é contado.
- **Placas**: coletes feitos no esconderijo são considerados com as placas da montagem padrão. A placa usada no craft volta dentro do colete.
- A venda para mercador usa o valor informado pela API, sem ajustar pelo seu nível de lealdade.

## Dados

Preços, itens, trocas e crafts vêm da [API JSON do tarkov.dev](https://tarkov.dev/api). A página busca preços a cada 5 minutos, mas cada item é lido no Flea em horários diferentes, geralmente com 1 a 3 horas de idade. Trocas e crafts são atualizados a cada 3 horas. Sem internet, a página usa os últimos dados salvos.

## Desenvolvimento

`js/calc.js` tem os cálculos, `js/api.js` busca os dados e `js/app.js` cuida da tela. Para testar os cálculos:

```bash
npm test
```

A cada versão, atualize `VERSION` em `js/app.js`, `package.json` e o [CHANGELOG](CHANGELOG.md).

Fontes JetBrains Mono, Oxanium, IBM Plex Sans Condensed e Barlow Condensed, licença OFL (pasta `fonts`). Projeto de fã, sem ligação com a Battlestate Games.
