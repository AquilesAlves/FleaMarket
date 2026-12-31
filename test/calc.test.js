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
test('35 digitado vale 35.000', () => {
  const casos = { 35: 35000, '35,5': 35500, '35.5': 35500, 1495: 1495000, 9999: 9999000, 10000: 10000, 35000: 35000, '35.000': 35000,
    '1.495.048': 1495048, '0,8': 800, '35k': 35000, '1,5kk': 1500000, '12m': 12000000, 0: 0 };
  for (const [txt, n] of Object.entries(casos)) assert.equal(C.parseMoney(txt), n, txt);
  for (const txt of ['', 'abc', '-5', null]) assert.equal(C.parseMoney(txt), null);
});
test('preço máximo do ingrediente zera o lucro', () => {
  const items = { a: item({ id: 'a', avg: 100, low: 100 }), z: item({ id: 'z' }) };
  const max = C.evaluate(barter, ctx(items)).parts[0].max;
  assert.equal(max, 180);
  const own = { buy: { a: max }, sell: {}, fee: {}, venue: {} };
  assert.equal(C.evaluate(barter, ctx(items, { overrides: own })).profit, 0);
});
test('troca em cadeia só vale com a opção ligada, e nunca em círculo', () => {
  const items = { a: item({ id: 'a', avg: 100, low: 100 }), z: item({ id: 'z' }), c: item({ id: 'c', avg: 20, low: 20 }) };
  const via = { id: 'v', trader: 'prapor', level: 1, limit: 5, req: [{ item: 'c', count: 2 }], out: { item: 'a', count: 1 } };
  const loop = { id: 'l', trader: 'prapor', level: 1, limit: 9, req: [{ item: 'a', count: 1 }], out: { item: 'a', count: 9 } };
  const barterBy = { a: [via, loop] };
  assert.equal(C.evaluate(barter, ctx(items, { barterBy })).cost, 500);
  const r = C.evaluate(barter, ctx(items, { barterBy, chain: true }));
  assert.equal(r.cost, 200);
  assert.equal(r.parts[0].buy.from, 'barter');
  via.limit = 4; // não dá para fazer as 5 que precisa
  assert.equal(C.evaluate(barter, ctx(items, { barterBy, chain: true })).cost, 500);
});
test('craft: ferramenta não entra no custo e a skill encurta o tempo', () => {
  const items = { a: item({ id: 'a', avg: 100, low: 100 }), t: item({ id: 't', avg: 9999, low: 9999 }), z: item({ id: 'z' }) };
  const craft = { id: 'k', station: 'lavatory', level: 1, duration: 7200, req: [{ item: 'a', count: 1 }, { item: 't', count: 1, tool: true }], out: { item: 'z', count: 1 } };
  const c = ctx(items);
  let r = C.evaluate(craft, c);
  assert.equal(r.cost, 100);
  assert.equal(r.perHour, 400);
  assert.equal(r.use.make, 100);
  assert.equal(r.use.save, 900);
  c.profile.crafting = 50;
  r = C.evaluate(craft, c);
  assert.equal(r.hours, 1.25);
});
test('craft que devolve placa a mais: a placa usada não é gasta e o ganho é a extra', () => {
  const plate = item({ id: 'p', noFlea: true, avg: null, low: null, sell: [{ trader: 'prapor', price: 50 }] });
  const items = { a: item({ id: 'a', avg: 500, low: 500 }), p: plate, z: item({ id: 'z' }) };
  const craft = { id: 'k', station: 'lavatory', level: 1, duration: 3600, req: [{ item: 'a', count: 4 }, { item: 'p', count: 1 }], out: { item: 'z', count: 1 }, inside: [{ item: 'p', count: 2 }] };
  const r = C.evaluate(craft, ctx(items));
  assert.equal(r.ready, true); // placa sem preço não trava a conta
  assert.equal(r.cost, 2000);
  assert.equal(r.profit, 900 + 50 - 2000);
  assert.equal(r.use.item.id, 'p');
  assert.equal(r.use.make, 1100);
  assert.equal(r.use.buy, null);
});
test('feitas: contam até o reset e liberam depois', () => {
  const H = 3600e3;
  const log = [{ id: 'a', t: 0, runs: 1, until: 2 * H }, { id: 'a', t: 1, runs: 2, until: 2 * H }, { id: 'b', t: 0, runs: 1, until: null }, { t: 0 }];
  let d = C.doneNow(log, H);
  assert.deepEqual(d.get('a'), { n: 3, until: 2 * H });
  assert.deepEqual(d.get('b'), { n: 1, until: null });
  assert.equal(d.size, 2);
  d = C.doneNow(log, 2 * H);
  assert.equal(d.has('a'), false);
  assert.equal(C.doneNow(log, 5 * H + 1).size, 0); // reset desconhecido não prende para sempre
});
test('próximo reset: ignora horário que já passou e não estica além do limite', () => {
  const H = 3600e3;
  assert.equal(C.resetAfter(10 * H, 9 * H), null);
  assert.equal(C.resetAfter(10 * H, 12 * H), 12 * H);
  assert.equal(C.resetAfter(10 * H, 30 * H), 15 * H);
});
