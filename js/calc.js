/* Cálculos puros: nada aqui mexe na tela nem na internet, para poder ser testado. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Calc = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /**
   * Taxa do Flea. Mesma fórmula do tarkov.dev / wiki:
   * VO·Ti·4^PO·Q + VR·Tr·4^PR·Q, com desconto do Intelligence Center nível 3.
   */
  function fleaFee(o) {
    const base = o.base, price = o.price, q = o.count || 1;
    if (!(base > 0) || !(price > 0)) return 0;
    let po = Math.log10(base / price);
    let pr = Math.log10(price / base);
    if (price < base) po = Math.pow(po, 1.08);
    else pr = Math.pow(pr, 1.08);
    const mult = o.intel >= 3 ? 1 - 0.3 * (1 + 0.01 * (o.hideout || 0)) : 1;
    const raw = base * o.ti * Math.pow(4, po) * q + price * o.tr * Math.pow(4, pr) * q;
    return Math.round(Math.ceil(raw) * mult);
  }

  /** Menor preço unitário em que venda - taxa cobre o custo. null = nenhum preço cobre. */
  function breakEven(cost, o) {
    const q = o.count || 1;
    if (o.fixedFee != null) return Math.ceil((cost + o.fixedFee) / q);
    const net = (p) => p * q - fleaFee(Object.assign({}, o, { price: p }));
    let lo = Math.max(1, Math.floor(cost / q));
    if (net(lo) >= cost) return lo;
    let hi = lo;
    // A taxa cresce mais rápido que o preço em valores muito acima da base,
    // então o lucro pode nunca chegar a zero: por isso a busca tem um teto.
    for (let i = 0; i < 400; i++) {
      hi = Math.ceil(hi * 1.02) + 1;
      if (net(hi) >= cost) {
        while (hi - lo > 1) {
          const mid = Math.floor((lo + hi) / 2);
          if (net(mid) >= cost) hi = mid; else lo = mid;
        }
        return hi;
      }
      lo = hi;
    }
    return null;
  }

  /** mode: 'safe' compra pelo maior e vende pelo menor; 'avg' média 24h; 'low' menor anúncio. */
  function marketPrice(item, side, mode) {
    const avg = item.avg || null, low = item.low || null;
    if (!avg || !low) return avg || low;
    if (mode === 'avg') return avg;
    if (mode === 'low') return low;
    return side === 'buy' ? Math.max(avg, low) : Math.min(avg, low);
  }

  function fleaOpen(item, ctx) {
    const lvl = ctx.profile.level;
    return !item.noFlea && lvl >= ctx.flea.minLevel && lvl >= (item.minFlea || 0);
  }

  /** Onde comprar uma unidade mais barato. */
  function buyOption(item, count, ctx) {
    const own = ctx.overrides.buy[item.id];
    const opts = [];
    const p = marketPrice(item, 'buy', ctx.priceMode);
    if (p && fleaOpen(item, ctx)) opts.push({ from: 'flea', unit: p });
    for (const o of item.buy || []) {
      if (o.quest || o.level > (ctx.profile.traders[o.trader] || 0)) continue;
      if (o.limit && o.limit < count) continue;
      opts.push({ from: o.trader, unit: o.price });
    }
    opts.sort((a, b) => a.unit - b.unit);
    const best = opts[0] || null;
    if (own != null) return { from: 'own', unit: own, market: best };
    return best && { from: best.from, unit: best.unit, market: best };
  }

  function bestTrader(item, ctx) {
    let best = null;
    for (const s of item.sell || []) {
      if (!(ctx.profile.traders[s.trader] > 0) && s.trader !== 'fence') continue;
      if (!best || s.price > best.price) best = s;
    }
    return best;
  }

  /** Sinais de que o preço do Flea pode não ser real. */
  function priceIssues(item, now) {
    const out = [];
    if (!item.avg) return out;
    if (item.offers != null && item.offers < 5) out.push('few');
    if (item.low) {
      const r = item.low / item.avg;
      if (r < 0.7 || r > 1.5) out.push('unstable');
    }
    if (Math.abs(item.change || 0) > 30) out.push('moved');
    if (item.scan && now - item.scan > 12 * 3600e3) out.push('old');
    return out;
  }

  function evaluate(barter, ctx) {
    const items = ctx.items, ov = ctx.overrides;
    const missing = [];
    const parts = barter.req.map((r) => {
      const item = items[r.item];
      const b = buyOption(item, r.count, ctx);
      if (!b) missing.push(item.id);
      return { item, count: r.count, minLevel: r.minLevel, buy: b, total: b ? b.unit * r.count : null };
    });
    const cost = missing.length ? null : parts.reduce((s, p) => s + p.total, 0);

    const out = items[barter.out.item], q = barter.out.count;
    const feeArgs = {
      base: out.base, count: q, ti: ctx.flea.ti, tr: ctx.flea.tr,
      intel: ctx.profile.intel, hideout: ctx.profile.hideout,
    };
    const ownPrice = ov.sell[barter.id], ownFee = ov.fee[barter.id];
    const venue = ov.venue[barter.id] || 'auto';
    const canFlea = fleaOpen(out, ctx);

    let flea = null;
    const mp = marketPrice(out, 'sell', ctx.priceMode);
    const fp = ownPrice != null && venue !== 'trader' ? ownPrice : mp;
    if (canFlea && fp) {
      const est = fleaFee(Object.assign({ price: fp }, feeArgs));
      const fee = ownFee != null ? ownFee : est;
      flea = { venue: 'flea', unit: fp, market: mp, gross: fp * q, fee, estFee: est, net: fp * q - fee };
    }
    let trader = null;
    const bt = bestTrader(out, ctx);
    const tp = ownPrice != null && (venue === 'trader' || !canFlea) ? ownPrice : bt && bt.price;
    if (tp) trader = { venue: 'trader', trader: bt && bt.trader, unit: tp, market: bt && bt.price, gross: tp * q, fee: 0, estFee: 0, net: tp * q };

    let sale;
    if (venue === 'flea') sale = flea;
    else if (venue === 'trader') sale = trader;
    else if (ownPrice != null && flea) sale = flea;
    else sale = !flea ? trader : !trader ? flea : flea.net >= trader.net ? flea : trader;

    const res = { barter, out, parts, cost, sale, flea, trader, canFlea, missing, ready: cost != null && !!sale };
    if (cost != null) {
      const onFlea = sale ? sale.venue === 'flea' : canFlea;
      res.breakEven = onFlea
        ? breakEven(cost, Object.assign({ fixedFee: ownFee }, feeArgs))
        : Math.ceil(cost / q);
    }
    if (res.ready) {
      res.profit = sale.net - cost;
      res.roi = cost > 0 ? res.profit / cost : null;
      const limit = barter.limit || 1;
      const afford = ctx.profile.budget && cost > 0 ? Math.floor(ctx.profile.budget / cost) : limit;
      res.runs = Math.max(0, Math.min(limit, afford));
      res.perReset = res.profit * Math.max(1, res.runs);

      const issues = [];
      if (sale.venue === 'flea' && ownPrice == null) {
        for (const k of priceIssues(out, ctx.now)) issues.push({ item: out, kind: k, selling: true });
      }
      for (const p of parts) {
        // Só conta ingrediente que pesa no custo.
        if (p.buy.from !== 'flea' || p.total < cost * 0.15) continue;
        for (const k of priceIssues(p.item, ctx.now)) issues.push({ item: p.item, kind: k });
      }
      res.issues = issues;
      const selling = issues.filter((i) => i.selling).length;
      res.trust = !issues.length ? 'high' : selling >= 1 || issues.length >= 3 ? 'low' : 'mid';
    }
    return res;
  }

  /** Aceita "1.250.000", "90k", "1,5kk" e "2m". Vazio ou inválido = null. */
  function parseMoney(txt) {
    const m = String(txt == null ? '' : txt).trim().toLowerCase().replace(/[₽\s]/g, '')
      .match(/^([\d.,]+)(kk|k|m)?$/);
    if (!m) return null;
    let n;
    if (m[2]) n = parseFloat(m[1].replace(',', '.')) * (m[2] === 'k' ? 1e3 : 1e6);
    else n = parseInt(m[1].replace(/[.,]/g, ''), 10);
    return Number.isFinite(n) ? Math.round(n) : null;
  }

  return { fleaFee, breakEven, marketPrice, buyOption, evaluate, parseMoney, priceIssues };
});
