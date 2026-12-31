/* Busca os dados no tarkov.dev e guarda só o que a página usa. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Api = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const BASE = 'https://json.tarkov.dev/';

  async function get(path) {
    // no-cache = pergunta ao servidor se mudou; se não mudou, reaproveita a cópia local.
    const r = await fetch(BASE + path, { cache: 'no-cache' });
    if (!r.ok) throw new Error(path + ': HTTP ' + r.status);
    const lm = r.headers.get('last-modified');
    return { data: (await r.json()).data, at: lm ? Date.parse(lm) : Date.now() };
  }

  function applyPrice(item, p) {
    item.avg = (p && p.avg24hPrice) || null;
    item.low = (p && p.lastLowPrice) || null;
    item.offers = p ? p.lastOfferCount : null;
    item.change = (p && p.changeLast48hPercent) || 0;
    item.scan = p && p.lastScan ? Date.parse(p.lastScan) : null;
  }

  function slim(raw) {
    const src = raw.items.items, traders = {}, items = {};
    for (const t of Object.values(raw.traders)) {
      traders[t.id] = t.normalizedName;
    }
    const need = new Set();
    for (const b of raw.barters) {
      need.add(b.offeredItem.item);
      b.requiredItems.forEach((r) => need.add(r.item));
    }
    for (const id of need) {
      const i = src[id];
      if (!i) continue;
      items[id] = {
        id,
        name: raw.names[i.name] || i.normalizedName,
        short: raw.names[i.shortName] || '',
        slug: i.normalizedName,
        icon: i.iconLink,
        bg: i.backgroundColor,
        base: i.basePrice,
        noFlea: i.types.includes('noFlea'),
        minFlea: i.minLevelForFlea || 0,
        buy: (i.buyFromTrader || []).map((o) => ({
          trader: traders[o.trader], price: o.priceRUB, level: o.minTraderLevel || 1,
          limit: o.buyLimit || 0, quest: o.taskUnlock || null,
        })),
        sell: (i.sellToTrader || []).map((o) => ({ trader: traders[o.trader], price: o.priceRUB })),
      };
      applyPrice(items[id], i);
    }
    const barters = raw.barters
      .filter((b) => items[b.offeredItem.item] && b.requiredItems.every((r) => items[r.item]))
      .map((b) => ({
        id: b.id,
        trader: traders[b.trader],
        level: b.minTraderLevel,
        limit: b.buyLimit,
        quest: b.taskUnlock ? raw.quests[b.taskUnlock + ' name'] || 'quest' : null,
        req: b.requiredItems.map((r) => ({ item: r.item, count: r.count, minLevel: r.attributes && r.attributes.minLevel })),
        out: { item: b.offeredItem.item, count: b.offeredItem.count },
      }));
    const pics = {};
    for (const t of Object.values(raw.traders)) pics[t.normalizedName] = t.imageLink;
    const f = raw.items.fleaMarket;
    return {
      items, barters, pics,
      flea: { ti: f.sellOfferFeeRate, tr: f.sellRequirementFeeRate, minLevel: f.minPlayerLevel },
    };
  }

  async function loadAll(mode, lang) {
    const [items, barters, traders, names, quests, prices] = await Promise.all([
      get(mode + '/items'), get(mode + '/barters'), get(mode + '/traders'),
      get(mode + '/items_' + lang), get(mode + '/tasks_' + lang), get(mode + '/prices'),
    ]);
    const db = slim({
      items: items.data, barters: barters.data, traders: traders.data.traders || traders.data,
      names: names.data, quests: quests.data,
    });
    mergePrices(db, prices);
    db.loadedAt = Date.now();
    return db;
  }

  function mergePrices(db, res) {
    const p = res.data.prices;
    for (const it of Object.values(db.items)) applyPrice(it, p[it.id] && p[it.id].RUB);
    db.pricesAt = res.at;
  }

  async function refreshPrices(db, mode) {
    mergePrices(db, await get(mode + '/prices'));
  }

  return { loadAll, refreshPrices, slim, mergePrices };
});
