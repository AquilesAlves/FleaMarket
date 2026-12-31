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

  /** Custo de conseguir o item por outra troca. Só um nível, para não entrar em círculo. */
  function chainOptions(item, count, ctx) {
    const out = [];
    for (const b of (ctx.barterBy && ctx.barterBy[item.id]) || []) {
      if (b.id === ctx.current || b.quest || b.level > (ctx.profile.traders[b.trader] || 0)) continue;
      const runs = Math.ceil(count / b.out.count);
      if (runs > (b.limit || 1) || b.req.some((r) => r.item === item.id)) continue;
      let sum = 0;
      for (const r of b.req) {
        const o = buyOption(ctx.items[r.item], r.count * runs, ctx, true);
        if (!o) { sum = null; break; }
        sum += o.unit * r.count * runs;
      }
      if (sum != null) out.push({ from: 'barter', barter: b, unit: Math.ceil(sum / count) });
    }
    return out;
  }

  /** Onde conseguir o item mais barato. O preço digitado pela pessoa vale mais que todos. */
  function buyOption(item, count, ctx, nested) {
    const own = ctx.overrides.buy[item.id];
    const opts = [];
    const p = marketPrice(item, 'buy', ctx.priceMode);
    if (p && fleaOpen(item, ctx)) opts.push({ from: 'flea', unit: p });
    for (const o of item.buy || []) {
      if (o.quest || o.level > (ctx.profile.traders[o.trader] || 0)) continue;
      if (o.limit && o.limit < count) continue;
      opts.push({ from: o.trader, unit: o.price });
    }
    if (ctx.chain && !nested) opts.push(...chainOptions(item, count, ctx));
    opts.sort((a, b) => a.unit - b.unit);
    const best = opts[0] || null;
    if (own != null) return { from: 'own', unit: own, market: best };
    return best && Object.assign({ market: best }, best);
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

  /** Melhor venda de um item, no Flea ou no mercador. id é a troca ou craft com valores digitados. */
  function evalSale(id, out, q, ctx) {
    const ov = ctx.overrides;
    const feeArgs = {
      base: out.base, count: q, ti: ctx.flea.ti, tr: ctx.flea.tr,
      intel: ctx.profile.intel, hideout: ctx.profile.hideout,
    };
    const ownPrice = ov.sell[id], ownFee = ov.fee[id], venue = ov.venue[id] || 'auto';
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
    return { sale, flea, trader, canFlea, feeArgs, ownPrice, ownFee };
  }

  /** src é uma troca ou um craft (tem station). */
  function evaluate(src, ctx) {
    const c = Object.assign({}, ctx, { current: src.id });
    const items = ctx.items, missing = [];
    const inside = src.inside || [];
    const parts = [], tools = [];
    for (const r of src.req) {
      const item = items[r.item];
      const b = buyOption(item, r.count, c);
      if (r.tool) { tools.push({ item, count: r.count, buy: b }); continue; }
      // Placa que entra no craft e volta dentro do colete não é gasta.
      const back = inside.find((x) => x.item === r.item);
      const reuse = back ? Math.min(back.count, r.count) : 0;
      const pay = r.count - reuse;
      if (!b && pay > 0) missing.push(item.id);
      parts.push({ item, count: r.count, reuse, pay, minLevel: r.minLevel, buy: b, total: pay === 0 ? 0 : b ? b.unit * pay : null });
    }
    const cost = missing.length ? null : Math.round(parts.reduce((s, p) => s + p.total, 0));

    const out = items[src.out.item], q = src.out.count;
    const s = evalSale(src.id, out, q, c), sale = s.sale;

    const extras = [];
    for (const x of inside) {
      const used = parts.find((p) => p.item.id === x.item);
      const n = x.count - (used ? used.reuse : 0);
      if (n > 0) extras.push({ item: items[x.item], count: n, repeat: !!used, sale: evalSale('', items[x.item], n, c).sale });
    }
    const bonus = extras.reduce((t, e) => t + (e.sale ? e.sale.net : 0), 0);

    const res = { src, out, parts, tools, extras, bonus, cost, sale, flea: s.flea, trader: s.trader, canFlea: s.canFlea, missing, ready: cost != null && !!sale };
    if (cost != null && !ctx.fast) {
      const target = Math.max(0, cost - bonus);
      const onFlea = sale ? sale.venue === 'flea' : s.canFlea;
      res.breakEven = onFlea ? breakEven(target, Object.assign({ fixedFee: s.ownFee }, s.feeArgs)) : Math.ceil(target / q);
    }
    if (res.ready) {
      const income = sale.net + bonus;
      res.profit = Math.round(income - cost);
      res.roi = cost > 0 ? res.profit / cost : null;
      res.runs = src.limit || 1;
      res.perReset = res.profit * res.runs;
      for (const p of parts) p.max = p.pay > 0 ? Math.floor((income - (cost - p.total)) / p.pay) : null;

      const issues = [];
      if (sale.venue === 'flea' && s.ownPrice == null) {
        for (const k of priceIssues(out, ctx.now)) issues.push({ item: out, kind: k, selling: true });
      }
      for (const p of parts) {
        // Só conta ingrediente que pesa no custo.
        if (!p.buy || p.buy.from !== 'flea' || p.total < cost * 0.15) continue;
        for (const k of priceIssues(p.item, ctx.now)) issues.push({ item: p.item, kind: k, heavy: p.total >= cost * 0.4 });
      }
      res.issues = issues;
      res.trust = !issues.length ? 'high' : issues.some((i) => i.selling || i.heavy) || issues.length >= 3 ? 'low' : 'mid';
    }
    if (src.station) craftExtras(res, c);
    return res;
  }

  /** Tempo, lucro por hora e quanto custa fazer em vez de comprar. */
  function craftExtras(res, ctx) {
    const src = res.src;
    res.hours = (src.duration * (1 - 0.0075 * (ctx.profile.crafting || 0))) / 3600;
    if (res.ready) res.perHour = Math.round(res.profit / res.hours);
    if (res.cost == null) return;
    const dup = res.extras.find((e) => e.repeat);
    let item, n, make;
    if (dup) {
      // Craft que devolve placa a mais: o ganho é a placa, e a venda do colete abate o custo.
      item = dup.item; n = dup.count;
      make = (res.cost - (res.sale ? res.sale.net : 0)) / n;
    } else {
      item = res.out; n = src.out.count;
      make = (res.cost - res.bonus) / n;
    }
    const b = buyOption(item, n, Object.assign({}, ctx, { overrides: Object.assign({}, ctx.overrides, { buy: {} }) }));
    res.use = { item, count: n, make: Math.round(make), buy: b, dup: !!dup, save: b ? Math.round((b.unit - make) * n) : null };
  }

  /**
   * Digitar 35 vale 35.000. Até 9.999 conta como milhar; de 10.000 em diante,
   * ou com ponto de milhar (35.000), vale o número inteiro. Também aceita 35k e 12kk.
   */
  function parseMoney(txt) {
    const t = String(txt == null ? '' : txt).trim().toLowerCase().replace(/[₽\s]/g, '');
    const m = t.match(/^(\d[\d.,]*|,\d+)(kk|k|m)?$/);
    if (!m) return null;
    let n;
    if (!m[2] && /^\d{1,3}(\.\d{3})+$/.test(m[1])) n = Number(m[1].replace(/\./g, ''));
    else {
      n = parseFloat(m[1].replace(',', '.'));
      if (m[2]) n *= m[2] === 'k' ? 1e3 : 1e6;
      else if (n < 10000) n *= 1e3;
    }
    return Number.isFinite(n) ? Math.round(n) : null;
  }

  // O maior intervalo entre resets visto na fonte foi de 4h40.
  const MAX_RESET = 5 * 3600e3;

  /** Quando a troca feita em t libera de novo. null = a fonte ainda não sabe o próximo reset. */
  function resetAfter(t, reset) {
    return reset > t ? Math.min(reset, t + MAX_RESET) : null;
  }

  /** Quantas vezes cada troca ou craft já foi feito e ainda não liberou: id -> { n, until }. */
  function doneNow(log, now) {
    const map = new Map();
    for (const e of log) {
      if (!e.id || (e.until ? e.until <= now : now - e.t > MAX_RESET)) continue;
      const d = map.get(e.id) || { n: 0, until: 0 };
      d.n += e.runs || 1;
      d.until = !e.until || d.until == null ? null : Math.max(d.until, e.until);
      map.set(e.id, d);
    }
    return map;
  }

  return { resetAfter, doneNow, fleaFee, breakEven, marketPrice, buyOption, evaluate, parseMoney, priceIssues };
});
