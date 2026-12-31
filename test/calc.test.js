const test = require('node:test');
const assert = require('node:assert');
const C = require('../js/calc.js');

const rates = { ti: 0.05, tr: 0.05, intel: 1, hideout: 0 };
const item = (o) => Object.assign({ id: 'x', name: 'X', base: 1000, minFlea: 0, avg: 1000, low: 1000, offers: 20, change: 0, buy: [], sell: [] }, o);
const ctx = (items, o) => Object.assign({
  items, flea: { ti: 0.05, tr: 0.05, minLevel: 15 }, now: 0, priceMode: 'safe',
  profile: { level: 40, intel: 1, hideout: 0, budget: 0, traders: { prapor: 4 } },
  overrides: { buy: {}, sell: {}, fee: {}, venue: {} },
}, o);
const barter = { id: 'b', trader: 'prapor', level: 1, limit: 2, req: [{ item: 'a', count: 5 }], out: { item: 'z', count: 1 } };

test('taxa no preço base é Ti + Tr', () => {
  assert.equal(C.fleaFee({ base: 100000, price: 100000, ...rates }), 10000);
});
test('Intelligence Center 3 dá 30% de desconto, e a skill aumenta o desconto', () => {
  assert.equal(C.fleaFee({ base: 100000, price: 100000, ...rates, intel: 3 }), 7000);
  assert.equal(C.fleaFee({ base: 100000, price: 100000, ...rates, intel: 3, hideout: 50 }), 5500);
  assert.equal(C.fleaFee({ base: 100000, price: 100000, ...rates, intel: 2 }), 10000);
});
test('empate: é o menor preço que cobre custo + taxa', () => {
  const o = { base: 1093207, ...rates };
  const be = C.breakEven(1085771, o);
  const net = (p) => p - C.fleaFee({ ...o, price: p });
  assert.ok(net(be) >= 1085771);
  assert.ok(net(be - 1) < 1085771);
});
test('empate com taxa digitada é custo + taxa', () => {
  assert.equal(C.breakEven(1700000, { base: 1, ...rates, fixedFee: 150000 }), 1850000);
});
test('empate impossível devolve null', () => {
  assert.equal(C.breakEven(10000000, { base: 10, ...rates }), null);
});
test('modo cauteloso compra pelo maior e vende pelo menor', () => {
  const i = item({ avg: 100, low: 80 });
  assert.equal(C.marketPrice(i, 'buy', 'safe'), 100);
  assert.equal(C.marketPrice(i, 'sell', 'safe'), 80);
});
test('lucro = venda - custo - taxa', () => {
  const items = { a: item({ id: 'a', avg: 100, low: 100 }), z: item({ id: 'z', base: 1000, avg: 1000, low: 1000 }) };
  const r = C.evaluate(barter, ctx(items));
  assert.equal(r.cost, 500);
  assert.equal(r.sale.fee, 100);
  assert.equal(r.profit, 400);
  assert.equal(r.roi, 0.8);
  assert.equal(r.perReset, 800);
});
test('valores digitados valem mais que os de mercado', () => {
  const items = { a: item({ id: 'a', avg: 100, low: 100 }), z: item({ id: 'z' }) };
  const r = C.evaluate(barter, ctx(items, { overrides: { buy: { a: 50 }, sell: { b: 2000 }, fee: { b: 10 }, venue: {} } }));
  assert.equal(r.profit, 2000 - 250 - 10);
});
test('vende no mercador, sem taxa, quando rende mais ou quando o Flea não aceita', () => {
  const a = item({ id: 'a', avg: 100, low: 100 });
  const sell = [{ trader: 'prapor', price: 950 }];
  let r = C.evaluate(barter, ctx({ a, z: item({ id: 'z', sell }) }));
  assert.equal(r.sale.venue, 'trader');
  assert.equal(r.profit, 450);
  r = C.evaluate(barter, ctx({ a, z: item({ id: 'z', noFlea: true, sell }) }));
  assert.equal(r.sale.fee, 0);
  assert.equal(r.canFlea, false);
});
test('item acima do nível do jogador não vende no Flea', () => {
  const items = { a: item({ id: 'a' }), z: item({ id: 'z', minFlea: 45 }) };
  assert.equal(C.evaluate(barter, ctx(items)).ready, false);
});
test('ingrediente sem preço deixa a troca fora até a pessoa digitar', () => {
  const items = { a: item({ id: 'a', avg: null, low: null }), z: item({ id: 'z' }) };
  assert.equal(C.evaluate(barter, ctx(items)).ready, false);
  const own = { buy: { a: 10 }, sell: {}, fee: {}, venue: {} };
  assert.equal(C.evaluate(barter, ctx(items, { overrides: own })).cost, 50);
});
test('compra no mercador quando é mais barato e o nível permite', () => {
  const a = item({ id: 'a', avg: 100, low: 100, buy: [{ trader: 'prapor', price: 60, level: 3, limit: 0, quest: null }] });
  const items = { a, z: item({ id: 'z' }) };
  assert.equal(C.evaluate(barter, ctx(items)).cost, 300);
  const low = ctx(items); low.profile.traders.prapor = 2;
  assert.equal(C.evaluate(barter, low).cost, 500);
});
test('lê dinheiro do jeito que se escreve', () => {
  assert.equal(C.parseMoney('1.250.000'), 1250000);
  assert.equal(C.parseMoney('90k'), 90000);
  assert.equal(C.parseMoney('1,5kk'), 1500000);
  assert.equal(C.parseMoney('2m'), 2000000);
  assert.equal(C.parseMoney(''), null);
  assert.equal(C.parseMoney('abc'), null);
});
