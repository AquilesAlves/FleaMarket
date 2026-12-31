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

  function kindOf(t) {
    const has = (...k) => k.some((x) => t.includes(x));
    return has('ammo', 'grenade') ? 'ammo' : has('meds', 'injectors') ? 'meds' : has('provisions') ? 'food'
      : has('armor', 'armorPlate', 'rig', 'helmet', 'backpack', 'wearable') ? 'gear'
        : has('gun', 'mods', 'preset') ? 'guns' : 'other';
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
    // Coletes feitos no esconderijo vêm com as placas da montagem padrão.
    const presets = {};
    for (const i of Object.values(src)) if (i.types.includes('preset')) presets[i.normalizedName] = i;
    const insideOf = (id) => {
      const i = src[id], kind = i && i.properties && i.properties.propertiesType;
      const p = /ChestRig|ItemPropertiesArmor$/.test(kind || '') && presets[i.normalizedName + '-default'];
      return p ? p.containsItems.filter((x) => x.item !== id && src[x.item].properties.propertiesType === 'ItemPropertiesArmorAttachment')
        .map((x) => ({ item: x.item, count: x.count })) : [];
    };
    for (const c of raw.crafts) {
      need.add(c.productItem.item);
      c.requiredItems.forEach((r) => need.add(r.item));
      insideOf(c.productItem.item).forEach((x) => need.add(x.item));
    }
    for (const id of need) {
      const i = src[id];
      if (!i) continue;
      items[id] = {
        id,
        name: raw.names[i.name] || i.normalizedName,
        short: raw.names[i.shortName] || '',
        slug: i.normalizedName,
        kind: kindOf(i.types),
        cls: (i.properties && i.properties.class) || 0,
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
    const stations = {};
    for (const st of Object.values(raw.stations)) stations[st.id] = { slug: st.normalizedName, name: raw.hideout[st.name] || st.normalizedName };
    const crafts = raw.crafts
      .filter((c) => items[c.productItem.item] && c.requiredItems.every((r) => items[r.item]))
      .map((c) => ({
        id: c.id,
        station: stations[c.station].slug,
        level: c.level,
        duration: c.duration,
        quest: c.taskUnlock ? raw.quests[c.taskUnlock + ' name'] || 'quest' : c.requiredQuestItems.length ? 'com item de quest' : null,
        edition: c.gameEditions.length > 0,
        req: c.requiredItems.map((r) => ({ item: r.item, count: r.count, tool: !!(r.attributes && r.attributes.tool) })),
        out: { item: c.productItem.item, count: c.productItem.count },
        inside: insideOf(c.productItem.item),
      }));
    const used = {};
    for (const st of Object.values(stations)) {
      const lv = crafts.filter((c) => c.station === st.slug).map((c) => c.level);
      if (lv.length) used[st.slug] = { name: st.name, max: Math.max(...lv) };
    }
    const pics = {};
    for (const t of Object.values(raw.traders)) pics[t.normalizedName] = t.imageLink;
    const f = raw.items.fleaMarket;
    return {
      items, barters, crafts, stations: used, pics,
      flea: { ti: f.sellOfferFeeRate, tr: f.sellRequirementFeeRate, minLevel: f.minPlayerLevel },
    };
  }

  async function loadAll(mode, lang) {
    const [items, barters, crafts, traders, hideout, prices, names, quests, places] = await Promise.all([
      get(mode + '/items'), get(mode + '/barters'), get(mode + '/crafts'), get(mode + '/traders'), get(mode + '/hideout'), get(mode + '/prices'),
      get(mode + '/items_' + lang), get(mode + '/tasks_' + lang), get(mode + '/hideout_' + lang),
    ]);
    const db = slim({
      items: items.data, barters: barters.data, crafts: crafts.data.crafts || crafts.data,
      traders: traders.data.traders || traders.data, stations: hideout.data.stations || hideout.data,
      names: names.data, quests: quests.data, hideout: places.data,
    });
    mergePrices(db, prices);
    db.resets = resetsOf(traders.data.traders || traders.data);
    db.loadedAt = Date.now();
    return db;
  }

  /** Resumo dos últimos 7 dias de um item. */
  async function week(mode, id) {
    const all = (await get(mode + '/prices/' + id)).data;
    const from = Date.now() - 7 * 864e5;
    const p = all.filter((x) => x.currency === 'RUB' && x.timestamp >= from && x.price > 0).map((x) => x.price);
    if (!p.length) return null;
    return { min: Math.min(...p), max: Math.max(...p), avg: p.reduce((a, b) => a + b, 0) / p.length };
  }

  function mergePrices(db, res) {
    const p = res.data.prices;
    for (const it of Object.values(db.items)) applyPrice(it, p[it.id] && p[it.id].RUB);
    db.pricesAt = res.at;
  }

  const resetsOf = (traders) => Object.fromEntries(Object.values(traders).map((t) => [t.normalizedName, Date.parse(t.resetTime) || 0]));

  async function refreshPrices(db, mode) {
    const [prices, traders] = await Promise.all([get(mode + '/prices'), get(mode + '/traders').catch(() => null)]);
    mergePrices(db, prices);
    // Sem a hora do reset, os preços continuam valendo.
    if (traders) db.resets = resetsOf(traders.data.traders || traders.data);
  }

  return { loadAll, refreshPrices, week, slim, mergePrices };
});
