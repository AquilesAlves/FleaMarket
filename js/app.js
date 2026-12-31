(function () {
  'use strict';
  const VERSION = '2.4.1';
  const KEY = 'flea.state.v1', CACHE = 'flea.cache.v2.';
  const PAGE = 60, MIN = 60e3, HOUR = 3600e3, PRICE_EVERY = 5 * MIN, FULL_EVERY = 3 * HOUR;
  const TRADERS = ['prapor', 'therapist', 'skier', 'peacekeeper', 'mechanic', 'ragman', 'jaeger', 'ref'];
  const KINDS = { gear: 'Proteção', ammo: 'Munição', meds: 'Remédios', food: 'Comida', guns: 'Armas', other: 'Outros' };
  const FLAGS = ['onlyProfit', 'bestStation', 'hideQuest', 'hideLow', 'chain', 'onlyStar'];

  const $ = (id) => document.getElementById(id);
  const nf = new Intl.NumberFormat('pt-BR'), nf2 = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });
  const fmt = (n) => (n == null ? '–' : nf.format(Math.round(n)));
  const qty = (n) => nf2.format(n);
  const sign = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + nf.format(Math.abs(Math.round(n)));
  const pct = (n) => (n == null ? '–' : (n < 0 ? '−' : '') + nf.format(Math.abs(Math.round(n * 100))) + '%');
  const plural = (n, a, b) => n + ' ' + (n === 1 ? a : b);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const cap = (s) => (s || '').split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  // Valor no campo de um jeito que, se for lido de novo, dá o mesmo número.
  const inText = (n) => (n == null ? '' : n > 0 && n < 1000 ? String(n / 1000).replace('.', ',') : fmt(n));
  function ago(t) {
    const m = Math.max(0, Math.round((Date.now() - t) / MIN));
    if (m < 1) return 'agora';
    if (m < 60) return 'há ' + m + ' min';
    if (m < 1440) return 'há ' + Math.floor(m / 60) + 'h' + (m < 600 && m % 60 ? String(m % 60).padStart(2, '0') : '');
    return 'há ' + plural(Math.round(m / 1440), 'dia', 'dias');
  }
  function span(h) {
    const m = Math.round(h * 60);
    return m < 60 ? m + ' min' : Math.floor(m / 60) + 'h' + (m % 60 ? String(m % 60).padStart(2, '0') : '');
  }

  const THEMES = { ice: ['Gelo', '#151a20', '#8fd3ff'], gold: ['Clássico', '#22261f', '#e0b862'] };
  const FONTS = { mono: ['Mono', 'Mono'], oxanium: ['Oxanium', 'Oxanium'], condensed: ['Condensada', 'Barlow'] };
  const PATHS = {
    refresh: 'M20 5v5h-5M4 19v-5h5M19 10a7.5 7.5 0 0 0-13-3M5 14a7.5 7.5 0 0 0 13 3',
    user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 20c1-4 4-5.5 8-5.5s7 1.5 8 5.5',
    paint: 'M12 21a9 9 0 1 1 9-9c0 3-2 4-4 4h-2a2 2 0 0 0-1.5 3.3c.8 1-.2 1.7-1.5 1.7M7.5 12v.1M10 7.5v.1M15 7.5v.1',
    text: 'M4 6h16M4 11h16M4 16h9', clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 7v5l3 2',
    gain: 'M3 17l6-6 4 4 8-9M15 6h6v6', quest: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 7v6M12 16.5v.1',
    warn: 'M12 4 2.5 20h19zM12 10v4.5M12 17.3v.1', link: 'M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1',
    star: 'M12 3.5l2.6 5.5 6 .8-4.4 4.2 1.1 6L12 17l-5.3 3 1.1-6L3.4 9.8l6-.8z',
    best: 'M7 4h10v5a5 5 0 0 1-10 0zM7 6H4c0 3 1 4.5 3.5 5M17 6h3c0 3-1 4.5-3.5 5M12 14v4M8 20h8',
    pen: 'M4 20l1-4L16 5l3 3L8 19z', check: 'M4 12.5l5 5L20 6.5', wrench: 'M20 7a5 5 0 0 1-7 5.5L6.5 19 4 16.5 10.5 10A5 5 0 0 1 16 4l-2.5 3 2.5 2.5z',
    gear: 'M12 3l8 3v6c0 5-3.5 7.5-8 9-4.5-1.5-8-4-8-9V6z', ammo: 'M9 21V10c0-3 1.5-5.5 3-7 1.5 1.5 3 4 3 7v11zM9 16h6',
    meds: 'M9 4h6v5h5v6h-5v5H9v-5H4V9h5z', food: 'M6 3v7a2.5 2.5 0 0 0 5 0V3M8.5 3v18M17 21V3c-2.5 1.5-3 5-3 9h3',
    guns: 'M3 7h17v4h-8l-1 3H8l-1.5 5H3l2-8H3z', other: 'M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8',
  };
  const icon = (n, tip) => '<svg class="i" viewBox="0 0 24 24"' + (tip ? ' role="img"><title>' + esc(tip) + '</title>' : ' aria-hidden="true">') + '<path d="' + PATHS[n] + '"/></svg>';

  // ---------- estado salvo ----------
  const blankOv = () => ({ buy: {}, sell: {}, fee: {}, venue: {} });
  const blankMode = () => ({
    profile: { level: 40, intel: 1, hideout: 0, crafting: 0, stations: {}, traders: Object.fromEntries(TRADERS.map((t) => [t, 4])) },
    overrides: blankOv(), stars: {}, log: [],
  });
  const state = load();
  function load() {
    const s = {
      v: 2, brief: true, theme: 'ice', font: 'mono', tab: 'trades', mode: 'regular', lang: 'en', priceMode: 'low', sort: 'profit', craftView: 'sell', away: 0,
      kinds: ['gear', 'ammo', 'meds', 'food', 'guns'], where: [],
      onlyProfit: true, bestStation: false, hideQuest: false, hideLow: false, chain: false, onlyStar: false, modes: {},
    };
    try {
      const saved = JSON.parse(localStorage.getItem(KEY));
      // Na versão 1 o preço cauteloso era o padrão; agora é o mais recente.
      if (saved && !saved.v) saved.priceMode = 'low';
      if (saved) Object.assign(s, saved, { v: 2 });
      else s.fresh = true;
    } catch (e) { /* dado corrompido: começa do zero */ }
    for (const m of ['regular', 'pve']) {
      const b = blankMode(), o = s.modes[m] || {};
      s.modes[m] = {
        profile: Object.assign({}, b.profile, o.profile, { traders: Object.assign(b.profile.traders, o.profile && o.profile.traders) }),
        overrides: Object.assign(b.overrides, o.overrides), stars: o.stars || {}, log: o.log || [],
      };
      // O Intelligence Center era pedido duas vezes. Agora um valor só serve para a taxa e para os crafts.
      const pr = s.modes[m].profile, ic = pr.stations['intelligence-center'];
      if (ic != null) { if (pr.intel === 1) pr.intel = ic; delete pr.stations['intelligence-center']; }
    }
    return s;
  }
  if (!THEMES[state.theme]) state.theme = 'ice';
  if (!FONTS[state.font]) state.font = 'mono';
  const brief = () => state.brief;
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch (e) { toast('O navegador não deixou salvar seus valores.'); }
  }
  const mine = () => state.modes[state.mode];

  // ---------- dados ----------
  let db = null, token = 0, busy = false, failed = false;
  const srcById = new Map();
  const cacheKey = () => CACHE + state.mode + '.' + state.lang;

  function readCache() {
    try { return JSON.parse(localStorage.getItem(cacheKey())); } catch (e) { return null; }
  }
  function writeCache() {
    try { localStorage.setItem(cacheKey(), JSON.stringify(db)); } catch (e) { /* sem espaço: só perde o uso offline */ }
  }
  function setDb(next) {
    db = next;
    srcById.clear();
    db.barters.concat(db.crafts).forEach((s) => srcById.set(s.id, s));
    db.barterBy = undefined;
    by = {};
    db.barters.forEach((b) => (by[b.out.item] = by[b.out.item] || []).push(b));
  }
  let by = {};
  const snapshot = (d) => {
    const p = {};
    for (const i of Object.values(d.items)) if (i.avg) p[i.id] = [i.avg, i.low];
    return { at: d.syncedAt || Date.now(), p };
  };
  // Guarda preços da última hora e meia, para mostrar quem subiu ou desceu.
  function keepSnap(old, next) {
    const snaps = (old.snaps || []).slice(), last = snaps[snaps.length - 1];
    if (!last || Date.now() - last.at > 20 * MIN) snaps.push(snapshot(old));
    while (snaps.length > 1 && Date.now() - snaps[0].at > 90 * MIN) snaps.shift();
    next.snaps = snaps;
  }

  async function sync() {
    const my = ++token, mode = state.mode, lang = state.lang;
    busy = true; failed = false; paintStatus();
    try {
      if (!db || Date.now() - db.loadedAt > FULL_EVERY) {
        const fresh = await Api.loadAll(mode, lang);
        if (my !== token) return;
        if (db) keepSnap(db, fresh);
        setDb(fresh);
      } else {
        const before = { items: Object.fromEntries(Object.entries(db.items).map(([k, i]) => [k, { id: k, avg: i.avg, low: i.low }])), snaps: db.snaps, syncedAt: db.syncedAt };
        const target = db;
        await Api.refreshPrices(target, mode);
        if (my !== token) return;
        keepSnap(before, target);
      }
      db.syncedAt = Date.now();
      writeCache();
    } catch (e) {
      if (my !== token) return;
      failed = true;
      console.error(e);
    }
    busy = false;
    paintStatus();
    if (!db) { $('list').innerHTML = '<li class="empty">Não consegui baixar os dados do tarkov.dev. Verifique sua internet e clique em Atualizar.</li>'; return; }
    settleResets();
    paintProfile();
    if (typing()) paintNumbers(); else rebuild();
    checkStars();
  }

  // Descobre a hora de voltar das trocas marcadas antes de a fonte saber o próximo reset.
  function settleResets() {
    let dirty = false;
    for (const e of mine().log) {
      if (!e.id || e.until || !e.trader) continue;
      e.until = Calc.resetAfter(e.t, (db.resets || {})[e.trader] || 0);
      if (e.until) dirty = true;
    }
    if (dirty) save();
  }

  function switchData() {
    openId = null; detail = null; rows.clear(); $('list').innerHTML = ''; $('side').innerHTML = '';
    db = null;
    const c = readCache();
    if (c && c.crafts) { setDb(c); paintProfile(); rebuild(); }
    else { $('list').innerHTML = '<li class="empty">Baixando trocas, crafts e preços…</li>'; $('count').textContent = ''; }
    sync();
  }

  function paintStatus() {
    const s = $('status');
    $('refresh').disabled = busy;
    s.className = failed ? 'err' : '';
    $('refresh').classList.toggle('spin', busy);
    if (busy) { s.textContent = db ? 'Atualizando…' : 'Baixando dados…'; return; }
    if (!db) { s.textContent = 'Sem conexão'; return; }
    const t = Object.values(db.items).filter((i) => i.avg && i.scan).map((i) => i.scan).sort((a, b) => a - b);
    const read = t.length ? ago(t[t.length >> 1]) : '–';
    s.textContent = (failed ? 'Sem conexão. ' : '') + 'Flea lido ' + read;
    s.title = 'Metade dos preços foi lida no Flea ' + read + ' ou depois. Cada item mostra a própria idade nos detalhes.';
  }

  // ---------- cálculo ----------
  let done = new Map(), order = [], shown = PAGE, openId = null, moves = {}, res = new Map(), titles = {};
  const crafts = () => state.tab === 'crafts';
  const using = () => crafts() && state.craftView === 'use';

  function ctx(old) {
    let items = db.items;
    if (old) {
      items = {};
      for (const i of Object.values(db.items)) { const p = old.p[i.id]; items[i.id] = Object.assign({}, i, { avg: p ? p[0] : null, low: p ? p[1] : null }); }
    }
    return { items, flea: db.flea, now: Date.now(), priceMode: state.priceMode, chain: state.chain, barterBy: by, fast: !!old, profile: mine().profile, overrides: mine().overrides };
  }

  const full = (id) => { const d = done.get(id), s = srcById.get(id); return !!d && d.n >= ((s && !s.station && s.limit) || 1); };
  const back = (d) => (d.until == null ? 'aguardando reset' : span(Math.max(1 / 60, (d.until - Date.now()) / HOUR)));

  function unlocked(s) {
    const p = mine().profile;
    if (!s.station) return s.level <= (p.traders[s.trader] || 0);
    if (s.station === 'intelligence-center') return s.level <= p.intel;
    const lv = p.stations[s.station];
    return s.level <= (lv == null ? db.stations[s.station].max : lv);
  }

  // Das mais usadas para as menos usadas. Estação nova na API entra no fim.
  const BENCH_ORDER = ['workbench', 'lavatory', 'medstation', 'nutrition-unit', 'intelligence-center', 'water-collector', 'booze-generator', 'bitcoin-farm', 'christmas-tree'];
  const benchRank = (k) => (BENCH_ORDER.indexOf(k) + 1) || 99;
  const byBench = (a, b) => benchRank(a) - benchRank(b) || db.stations[a].name.localeCompare(db.stations[b].name);

  // Estações com algum craft liberado no perfil.
  const benches = () => Object.keys(db.stations).filter((k) => db.crafts.some((s) => s.station === k && unlocked(s)))
    .sort(byBench);

  function compute(c) {
    const q = $('search').value.trim().toLowerCase(), away = +state.away;
    const out = { list: [], noPrice: 0, total: 0, winning: 0, map: new Map(), titles: {} };
    const where = crafts() ? benches().filter((k) => state.where.includes(k)) : []; // vazio = todas
    for (const s of crafts() ? db.crafts : db.barters) {
      if (!unlocked(s)) continue;
      const r = Calc.evaluate(s, c);
      out.map.set(s.id, r);
      const pin = s.id === openId;
      if (where.length && !pin && !where.includes(s.station)) continue;
      const names = [r.out, r.use && r.use.item].concat(r.parts.map((x) => x.item)).filter(Boolean);
      const hit = !q || names.some((i) => (i.name + ' ' + i.short).toLowerCase().includes(q));
      const ok = using() ? !!r.use : r.ready;
      if (!ok) { out.noPrice++; if ((q && hit) || pin) out.list.push(r); continue; }
      out.total++;
      if (using() ? r.use.save > 0 : r.profit > 0) out.winning++;
      if (pin) { out.list.push(r); continue; }
      if (!hit || (state.hideQuest && s.quest) || (state.onlyStar && !mine().stars[s.id])) continue;
      if (using()) {
        if (!q && !state.kinds.includes(r.use.item.kind)) continue;
        if (!q && r.use.save != null && r.use.save <= 0 && !r.use.dup) continue;
      } else {
        if (state.onlyProfit && !q && r.profit <= 0 && !full(s.id)) continue;
        if (state.hideLow && r.trust === 'low' && !full(s.id)) continue;
        if (crafts() && away && r.hours > away && !full(s.id)) continue;
      }
      out.list.push(r);
    }
    const k = using() ? null : crafts() ? (away ? 'profit' : 'perHour') : state.sort;
    const val = (r) => (using() ? (r.use ? r.use.save == null ? -1e12 + (r.use.dup ? 1e11 : 0) - r.use.make : r.use.save : -Infinity)
      : r.ready && r[k] != null ? r[k] : -Infinity);
    out.list.sort((a, b) => { const x = val(a), y = val(b); return x === y ? 0 : y > x ? 1 : -1; });
    if (crafts() && !using() && state.bestStation) {
      // Estação com craft rodando está ocupada: não sugere outro nela.
      const seen = new Set(out.list.filter((r) => full(r.src.id)).map((r) => r.src.station));
      out.list = out.list.filter((r) => r.src.id === openId || full(r.src.id) || (!seen.has(r.src.station) && seen.add(r.src.station)));
    }
    if (using()) {
      const cheap = out.list.find((r) => r.use && r.use.save != null), only = out.list.find((r) => r.use && r.use.save == null);
      if (cheap) out.titles[cheap.src.id] = [brief() ? 'Mais barato fazer' : 'Sai mais barato fazer do que comprar', ''];
      if (only) out.titles[only.src.id] = ['Só fazendo', brief() ? '' : 'Você não consegue comprar no Flea nem direto com seus mercadores.'];
    }
    out.order = out.list.map((r) => r.src.id);
    return out;
  }

  function rebuild() {
    paintControls();
    if (state.tab === 'log') return paintLog();
    if (!db) return;
    done = Calc.doneNow(mine().log, Date.now());
    const now = compute(ctx());
    res = now.map; order = now.order; titles = now.titles; moves = {};
    const snap = db.snaps && db.snaps[0];
    if (snap && !using() && !$('search').value) {
      const old = compute(ctx(snap));
      const was = new Map(old.order.map((id, i) => [id, i]));
      order.forEach((id, i) => {
        const o = was.get(id);
        if (o === i) return;
        moves[id] = { d: o == null ? null : o - i, from: o, why: reason(old.map.get(id), res.get(id)), at: snap.at };
      });
    }
    if (!res.has(openId)) openId = null;
    $('work').className = openId ? '' : 'solo';
    paintCount(now);
    paintList();
    paintDetail();
  }

  function reason(a, b) {
    if (!a || !b || !a.ready || !b.ready) return '';
    let best = { v: 0 };
    const see = (item, x, y, weight) => { const v = Math.abs((y - x) * weight); if (x && y && v > Math.abs(best.v)) best = { v, item, p: y / x - 1 }; };
    see(b.out, a.sale.unit, b.sale.unit, b.src.out.count);
    b.parts.forEach((p, i) => { const o = a.parts[i]; if (p.buy && o.buy) see(p.item, o.buy.unit, p.buy.unit, p.pay); });
    return best.v && Math.abs(best.p) >= 0.005 ? best.item.name + (best.p > 0 ? ' subiu ' : ' caiu ') + pct(Math.abs(best.p)) : 'outras mudaram de preço';
  }

  function paintCount(n) {
    const q = $('search').value.trim();
    let t;
    if (q) t = plural(order.length, 'resultado', 'resultados') + ', incluindo os que não compensam';
    else if (using()) t = plural(n.winning, 'craft sai', 'crafts saem') + ' mais barato do que comprar.';
    else {
      t = n.winning + ' de ' + n.total + (crafts() ? ' crafts' : ' trocas') + ' dão lucro agora.';
      if (n.noPrice && !brief()) t += ' Outros ' + n.noPrice + ' usam item que não se compra no Flea.';
      if (!crafts()) t = t.replace('Outros', 'Outras').replace(' usam item que não se compra no Flea.', ' usam item que não se compra no Flea, como GP coin.');
    }
    if (brief()) t = q ? plural(order.length, 'resultado', 'resultados') : using() ? n.winning + ' compensam' : n.winning + ' com lucro';
    $('count').textContent = t;
    const o = mine().overrides, k = Object.keys(o.buy).length + Object.keys(o.sell).length + Object.keys(o.fee).length;
    $('mineBar').hidden = !k;
    $('mineBar').firstElementChild.textContent = plural(k, 'valor seu', 'valores seus') + (brief() ? '' : ' no lugar do mercado.');
  }

  // ---------- lista ----------
  const cell = (i, n, size, runs, made) =>
    '<span class="cell ' + (size || '') + ' bg-' + esc(i.bg || 'grey') + '" title="' + esc((n > 1 ? qty(n) + '× ' : '') + i.name) + '">' +
    '<img src="https://assets.tarkov.dev/' + i.id + (size === 'l' ? '-512' : '-icon') + '.webp" alt="" loading="lazy">' +
    (n !== 1 ? '<b>' + qty(n) + '</b>' : '') + (made && made >= (runs || 1) ? '<i class="ok">' + icon('check') + '</i>' : made ? '<i title="Feitas ' + made + ' de ' + runs + '">' + made + '/' + runs + '</i>' : runs > 1 ? '<i title="Dá para fazer ' + runs + ' vezes por reset">' + runs + '×</i>' : '') + '</span>';
  const seller = (s) => (s.venue === 'flea' ? 'Flea' : cap(s.trader) || 'Mercador');
  const face = (t) => '<img class="face" src="' + esc(db.pics[t]) + '" alt="' + cap(t) + '" title="' + cap(t) + '">';
  const spot = (s) => (s.station || !brief() ? place(s) : face(s.trader) + ' LL' + s.level);
  const place = (s) => (s.station ? esc(db.stations[s.station].name) + ' ' + s.level : cap(s.trader) + ' LL' + s.level);
  const ownIn = (r) => {
    const o = mine().overrides;
    return o.sell[r.src.id] != null || o.fee[r.src.id] != null || r.parts.some((p) => o.buy[p.item.id] != null);
  };

  function arrow(id) {
    const m = moves[id];
    if (!m) return '';
    const up = m.d == null || m.d > 0;
    const tip = (m.d == null ? 'Entrou na lista' : 'Era ' + (m.from + 1) + 'º') + ' ' + ago(m.at) + (m.why ? '. ' + m.why : '');
    return '<span class="mv ' + (up ? 'up' : 'down') + '" title="' + esc(tip) + '">' + (up ? '▲' : '▼') + (m.d == null ? '' : Math.abs(m.d)) + '</span>';
  }

  function columns() {
    if (using()) return ['Ingredientes', 'Fazer', 'Comprar', 'Tempo', 'Qtd.', 'Economia'];
    if (crafts()) return ['Ingredientes', 'Custo', 'Venda', 'Tempo', 'Lucro', +state.away ? 'Lucro' : brief() ? 'Por hora' : 'Lucro por hora'].map((x, i) => (i === 4 && +state.away ? 'Por hora' : x));
    return ['Ingredientes', 'Custo', 'Venda', 'Taxa', 'Retorno', state.sort === 'perReset' ? 'Lucro por reset' : 'Lucro'];
  }

  function rowHtml(r, i, max) {
    const s = r.src, u = using() && r.use, item = u ? r.use.item : r.out, n = u ? r.use.count : s.out.count;
    const tag = (on, cls, ic, short, tip) => (on ? ' <span class="' + cls + '">' + (brief() ? icon(ic, tip) : short) + '</span>' : '');
    const dn = done.get(s.id);
    const tags = (dn ? ' <span class="up" title="Quando libera de novo">' + icon('clock') + ' ' + back(dn) + '</span>' : '') + tag(s.quest, 'tag', 'quest', 'quest', 'Exige quest') + (s.edition ? ' <span class="tag">EOD</span>' : '') +
      tag(!u && r.trust === 'low', 'tag', 'warn', 'preço duvidoso', 'Preço duvidoso') +
      tag(ownIn(r), 'own', 'pen', 'preço seu', 'Usa preço digitado por você') + tag(mine().stars[s.id], 'own', 'star', '★', 'Acompanhando');
    let a, b, c, d, main, sub = '', val;
    if (u) {
      val = r.use.save;
      a = fmt(r.use.make) + (n > 1 ? '<span class="sub">cada</span>' : '');
      b = r.use.buy ? fmt(r.use.buy.unit) : '–';
      c = span(r.hours); d = qty(n);
      main = val == null ? '–' : sign(val);
    } else {
      const k = crafts() ? (+state.away ? 'profit' : 'perHour') : state.sort === 'perReset' ? 'perReset' : 'profit';
      val = r.ready ? r[k] : null;
      a = fmt(r.cost);
      b = r.sale ? fmt(r.sale.gross) + (brief() ? (r.sale.trader ? ' ' + face(r.sale.trader) : '') : '<span class="sub">' + seller(r.sale) + '</span>') : '–';
      c = crafts() ? span(r.hours) : r.sale ? fmt(r.sale.fee) : '–';
      d = !r.ready ? '–' : crafts() ? sign(k === 'profit' ? r.perHour : r.profit) : pct(r.roi);
      main = r.ready ? sign(val) : 'sem preço';
      sub = !r.ready ? '' : crafts() ? span(r.hours) : pct(r.roi);
    }
    const tone = val == null ? '' : val > 0 ? 'up' : 'down';
    const flow = u ? 'fazer ' + fmt(r.use.make) + (r.use.buy ? ', comprar ' + fmt(r.use.buy.unit) : '') : r.ready ? fmt(r.cost) + ' → ' + fmt(r.sale.gross) : 'falta preço';
    return '<span><span class="mvs">' + arrow(s.id) + '</span><span class="pos">' + (i + 1) + '</span></span>' +
      '<span class="who">' + cell(item, n, '', s.station ? 0 : s.limit, dn && dn.n) + '<span><span class="name">' + esc(item.name) + '</span>' +
      '<span class="sub">' + spot(s) + (u && r.use.dup ? (brief() ? ' + ' : ', junto com o ') + esc(r.out.short || r.out.name) : '') + tags + '</span><span class="sub flow">' + flow + '</span></span></span>' +
      '<span class="ing c-ing n">' + r.parts.map((p) => '<span>' + cell(p.item, p.count, 's') + '<em>' + esc(p.item.short || p.item.name) + '</em></span>').join('') + '</span>' +
      '<span class="n">' + a + '</span><span class="n">' + b + '</span><span class="n quiet c-t">' + c + '</span><span class="n c-x">' + d + '</span>' +
      '<span><span class="profit ' + tone + '">' + main + '</span>' +
      (val > 0 && max > 0 ? '<span class="meter up" style="--w:' + Math.max(3, Math.round((val / max) * 100)) + '%"></span>' : '') +
      '<span class="sub flow">' + sub + '</span></span>';
  }

  const rows = new Map(); // id -> li, reaproveitado para poder animar
  const calm = matchMedia('(prefers-reduced-motion:reduce)');

  // Mexe só nas linhas que mudaram de lugar. Recolocar todas fazia a tela piscar.
  function arrange(list, want) {
    const keep = new Set(want);
    for (const c of [...list.childNodes]) if (!keep.has(c)) c.remove();
    let cur = list.firstChild;
    want.forEach((w, i) => {
      if (w === cur) { cur = cur.nextSibling; return; }
      if (cur && cur.nextSibling === w && want[i + 1] !== cur) { cur = w.nextSibling; return; }
      list.insertBefore(w, cur);
    });
  }
  const heads = new Map();

  let anchor = null; // { id, top } da linha que não pode sair do lugar
  // Posição na tela sem contar a animação em andamento.
  const topOf = (li) => $('list').getBoundingClientRect().top + li.offsetTop;
  function keepPlace(id, act) {
    const li = rows.get(id);
    anchor = li ? { id, top: topOf(li) } : null;
    act();
    const goal = anchor && anchor.top, end = performance.now() + 340;
    anchor = null;
    if (goal == null) return;
    // As linhas podem quebrar de outro jeito enquanto o painel desliza.
    const hold = () => {
      const now = rows.get(id);
      if (hold.stop || !now || !now.isConnected) return;
      const d = topOf(now) - goal;
      if (Math.abs(d) >= 1) window.scrollBy(0, d);
      if (performance.now() < end) requestAnimationFrame(hold);
    };
    hold();
    addEventListener('wheel', () => { hold.stop = true; }, { once: true, passive: true });
  }

  function paintList(still) {
    const list = $('list'), ids = order.slice(0, shown);
    if (openId && order.includes(openId) && !ids.includes(openId)) ids.push(openId);
    const before = new Map();
    for (const [id, li] of rows) before.set(id, li.getBoundingClientRect().top);
    const key = using() ? null : crafts() ? (+state.away ? 'profit' : 'perHour') : state.sort === 'perReset' ? 'perReset' : 'profit';
    const max = Math.max(0, ...ids.map((id) => { const r = res.get(id); return (using() ? r.use && r.use.save : r.ready ? r[key] : 0) || 0; }));
    if (!still) $('head').innerHTML = '<span></span><span>' + (crafts() ? 'Craft' : 'Troca') + '</span>' + columns().map((c, i) => '<span class="' + (i === 0 ? 'c-ing' : i === 4 ? 'c-x' : i === 3 ? 'c-t' : '') + '">' + c + '</span>').join('');
    $('head').hidden = !ids.length;

    const want = [];
    ids.forEach((id) => {
      let li = rows.get(id);
      if (!li) {
        li = document.createElement('li');
        li.innerHTML = '<button class="row" data-row="' + id + '"></button>';
        rows.set(id, li);
      }
      const r = res.get(id), html = rowHtml(r, order.indexOf(id), max), btn = li.firstChild;
      if (li._html !== html) {
        btn.innerHTML = html;
        const v = using() ? r.use && r.use.save : r.profit;
        if (li._html && li._v != null && v != null && li._v !== v && li._tab === key) flash(btn, v > li._v);
        li._html = html; li._v = v; li._tab = key;
      }
      li.className = (id === openId ? 'on' : '') + (full(id) ? ' made' : '');
      btn.setAttribute(wide.matches ? 'aria-pressed' : 'aria-expanded', id === openId);
      btn.removeAttribute(wide.matches ? 'aria-expanded' : 'aria-pressed');
      if (titles[id]) {
        const html = titles[id][0] + (titles[id][1] ? '<small>' + titles[id][1] + '</small>' : '');
        if (!heads.has(html)) {
          const t = document.createElement('li');
          t.className = 'title';
          t.innerHTML = html;
          heads.set(html, t);
        }
        want.push(heads.get(html));
      }
      want.push(li);
    });
    if (still) return;
    for (const id of [...rows.keys()]) if (!ids.includes(id)) rows.delete(id);
    if (!ids.length) {
      const e = document.createElement('li');
      e.className = 'empty';
      e.textContent = mine().profile.level < db.flea.minLevel
        ? 'O Flea só abre no nível ' + db.flea.minLevel + '. Com o nível do seu perfil, não dá para comprar os ingredientes lá.'
        : 'Nada passa nesses filtros. Tente desligar algum deles.';
      want.push(e);
    }
    arrange(list, want);
    // Mantém a linha clicada parada na tela, antes de animar as outras.
    if (anchor && rows.has(anchor.id)) window.scrollBy(0, topOf(rows.get(anchor.id)) - anchor.top);
    $('more').hidden = order.length <= shown;
    if (calm.matches) return;
    for (const [id, li] of rows) {
      const was = before.get(id);
      if (was == null) continue;
      const dy = was - li.getBoundingClientRect().top;
      if (Math.abs(dy) > 2 && Math.abs(dy) < 3000) li.animate([{ transform: 'translateY(' + dy + 'px)' }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' });
    }
  }
  // Animação avulsa: toca uma vez e não repete quando a linha é redesenhada.
  function flash(el, up) {
    if (!calm.matches) el.animate([{ backgroundColor: 'color-mix(in srgb,var(--' + (up ? 'up' : 'down') + ') 30%,transparent)' }, { backgroundColor: 'transparent' }], { duration: 1100, easing: 'ease-out' });
  }

  // ---------- detalhes ----------
  const WHY = { few: 'tem poucos anúncios', unstable: 'está longe da média de 24h, pode ser um anúncio isolado', moved: 'mudou mais de 30% em 48h', old: 'não é lido há mais de 12 horas' };
  const wide = matchMedia('(min-width:1100px)');
  let detail = null, times = 1;
  const weeks = {};
  const typing = () => document.activeElement && document.activeElement.classList.contains('money');

  const field = (attr, label) => '<span class="in"><button class="undo" data-undo="' + attr + '" title="Voltar ao preço de mercado" aria-label="Voltar ao preço de mercado: ' + esc(label) + '" hidden>↺</button>' +
    '<input class="money" data-f="' + attr + '" aria-label="' + esc(label) + '" inputmode="decimal" autocomplete="off"></span>';

  function grow(el, from, to) {
    el.style.overflow = 'hidden';
    const a = el.animate([{ height: from + 'px', opacity: from ? 1 : 0 }, { height: to + 'px', opacity: to ? 1 : 0 }], { duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)', fill: to ? 'none' : 'forwards' });
    a.onfinish = () => { el.style.overflow = ''; };
    return a;
  }
  // Fecha deslizando: o conteúdo só sai da página no fim da animação.
  function leave(el) {
    if (!el) return;
    el.inert = true;
    if (!wide.matches && !calm.matches) grow(el, el.offsetHeight, 0);
    setTimeout(() => el.remove(), calm.matches ? 0 : 300);
  }

  function paintDetail() {
    const r = res.get(openId);
    if (!r) { leave(detail); detail = null; return; }
    const stamp = openId + state.tab + state.craftView + state.lang + state.brief;
    if (!detail || detail._stamp !== stamp) {
      const swap = wide.matches && detail;
      if (swap) detail.remove(); else leave(detail);
      if (wide.matches) $('side').replaceChildren();
      times = 1;
      detail = document.createElement('div');
      detail.className = 'detail';
      detail._stamp = stamp;
      const s = r.src;
      detail.innerHTML =
        '<button class="close" data-close aria-label="Fechar detalhes" title="Fechar (Esc)">×</button><div class="dhead">' + cell(r.out, s.out.count, 'l', s.station ? 0 : s.limit) + '<div><h2>' + esc(r.out.name) + '</h2><span class="sub">' + spot(s) +
        (s.station ? ', ' + span(r.hours) : brief() ? '' : ', limite de ' + plural(s.limit, 'troca', 'trocas') + ' por reset') + '</span></div></div>' +
        '<div class="score"><strong></strong><span></span></div>' +
        '<div class="acts">' + (!s.station && s.limit > 1 ? '<span class="step"><button data-step="-1" aria-label="Uma a menos">−</button><output></output><button data-step="1" aria-label="Uma a mais">+</button></span>' : '') +
        '<button class="btn main" data-done title="Soma o lucro na aba Feitas e marca até liberar de novo">' + (s.station ? (brief() ? icon('clock') + ' Comecei' : 'Marcar que comecei') : brief() ? icon('check') + ' Feita' : 'Marcar como feita') + '</button><button class="btn" data-undone title="Tira a marca e o registro em Feitas">Desmarcar</button><button class="btn" data-star></button></div>' +
        '<div class="cols"><div><h3>Comprar</h3>' + r.parts.map((p, i) => '<div class="buy" data-i="' + i + '"><span data-ic></span><span>' + esc(p.item.name) + '<span class="sub" data-src></span></span>' +
          (p.pay ? field('buy:' + p.item.id, 'Preço de ' + p.item.name) : '<span class="sub">volta no craft</span>') + '<span class="t"><span data-max></span><b data-tot></b></span></div>').join('') +
        (r.tools.length ? (brief() ? '<div class="tools" title="Ferramentas: voltam no fim do craft">' + icon('wrench') + r.tools.map((t) => cell(t.item, 1, 's')).join('') + '</div>'
          : '<h3>Ferramentas</h3><p class="sub">Voltam no fim do craft: ' + r.tools.map((t) => esc(t.item.name)).join(', ') + '.</p>') : '') +
        '</div><div><h3>Vender</h3><div class="seg" data-venues>' + [['auto', brief() ? 'Melhor' : 'O que render mais'], ['flea', 'Flea'], ['trader', 'Mercador']].filter((x) => x[0] !== 'flea' || r.canFlea)
          .map((x) => '<button data-venue="' + x[0] + '">' + x[1] + '</button>').join('') + '</div>' +
        '<div class="f"><span>' + (brief() ? 'Preço' : 'Preço de venda') + (s.out.count > 1 ? ' de cada' : '') + '<small data-sellage></small></span>' + field('sell', 'Preço de venda') + '</div>' +
        '<div class="f" data-feewrap><span>' + (brief() ? 'Taxa' : 'Taxa que o jogo mostrou') + '</span>' + field('fee', 'Taxa que o jogo mostrou') + '</div>' +
        '<dl class="res"></dl></div></div><ul class="notes"></ul><p class="acts"><a href="https://tarkov.dev/item/' + encodeURIComponent(r.out.slug) + '" target="_blank" rel="noopener">' + (brief() ? '' : 'Ver ' + esc(r.out.short || 'item') + ' no ') + 'tarkov.dev</a></p>';
      fillInputs();
      if (wide.matches) $('side').scrollTop = 0;
      loadWeek(r.out);
    }
    const home = wide.matches ? $('side') : rows.get(openId);
    if (home && detail.parentNode !== home) {
      home.appendChild(detail);
      if (!wide.matches && !calm.matches) grow(detail, 0, detail.offsetHeight);
    }
    paintNumbersOf(r);
  }

  const slot = (f) => { const o = mine().overrides, a = f.split(':'); return a[0] === 'buy' ? [o.buy, a[1]] : [o[a[0]], openId]; };
  function fillInputs() {
    if (!detail) return;
    for (const i of detail.querySelectorAll('.money')) {
      if (i === document.activeElement) continue;
      const [m, k] = slot(i.dataset.f);
      i.value = inText(m[k]);
    }
  }

  function paintNumbersOf(r) {
    const s = r.src, o = mine().overrides, g = (q) => detail.querySelector(q), sale = r.sale;
    const dn = done.get(s.id), left = Math.max(1, (s.limit || 1) - (dn ? dn.n : 0));
    times = Math.min(times, left);
    const t = times;
    // resultado
    const box = g('.score'), u = using() && r.use;
    let big, small, tone;
    if (u) {
      tone = r.use.save == null ? '' : r.use.save > 0 ? 'up' : 'down';
      big = fmt(r.use.make) + ' ₽';
      if (brief()) small = 'cada ' + esc(r.use.item.short || r.use.item.name) + (r.use.buy ? ' (comprar: ' + fmt(r.use.buy.unit) + ')' : '');
      else small = 'custa cada ' + esc(r.use.item.short || r.use.item.name) + (r.use.dup ? ' a mais, vendendo o colete' : '') + (r.use.buy ? '. Comprar custa ' + fmt(r.use.buy.unit) + ' ₽.' : '. Não dá para comprar.');
    } else if (!r.ready) { tone = ''; big = 'Falta preço'; small = 'Digite o valor do que está sem preço.'; }
    else {
      tone = r.profit > 0 ? 'up' : 'down';
      big = sign(r.profit * t) + ' ₽';
      if (brief()) small = pct(r.roi) + (s.station ? ' · ' + sign(r.perHour) + '/h' : '');
      else small = (r.profit > 0 ? 'de lucro, ' : 'de prejuízo, ') + pct(r.roi) + ' de retorno' + (s.station ? ', ' + sign(r.perHour) + ' ₽ por hora' : '') + (t > 1 ? ', fazendo ' + t + ' vezes' : '');
    }
    box.className = 'score ' + tone;
    box.firstChild.textContent = big; box.lastChild.innerHTML = small;
    if (g('.step')) {
      g('output').textContent = plural(t, 'vez', 'vezes');
      g('[data-step="-1"]').disabled = t <= 1; g('[data-step="1"]').disabled = t >= left;
      g('.step').hidden = full(s.id);
    }
    const star = mine().stars[s.id];
    g('[data-star]').innerHTML = brief() ? icon('star') : star ? '★ Acompanhando' : '☆ Acompanhar';
    g('[data-star]').setAttribute('aria-label', 'Acompanhar');
    g('[data-star]').classList.toggle('lit', !!star);
    g('[data-star]').title = 'Avisa quando o lucro mudar bastante, com esta página aberta';
    g('[data-star]').setAttribute('aria-pressed', !!star);
    g('[data-done]').disabled = !r.ready;
    g('[data-done]').hidden = full(s.id);
    g('[data-undone]').hidden = !dn;

    // compra
    r.parts.forEach((p, i) => {
      const el = g('[data-i="' + i + '"]'), own = p.buy && p.buy.from === 'own', m = p.buy && p.buy.market;
      const ic = cell(p.item, p.count * t, 's');
      if (el._ic !== ic) { el.querySelector('[data-ic]').innerHTML = ic; el._ic = ic; }
      let txt = '', old = false;
      if (m && m.from === 'flea') {
        txt = brief() ? (own ? 'Flea ' + fmt(m.unit) : p.item.scan ? ago(p.item.scan) : 'Flea') : 'Flea' + (own ? ' ' + fmt(m.unit) : '') + (p.item.scan ? ', lido ' + ago(p.item.scan) : '');
        old = p.item.scan && Date.now() - p.item.scan > 3 * HOUR;
      } else if (m && m.from === 'barter') {
        txt = (brief() ? '' : 'Troca no ') + cap(m.barter.trader) + ' LL' + m.barter.level + ': ' + m.barter.req.map((q) => qty(q.count) + '× ' + (db.items[q.item].short || db.items[q.item].name)).join(' + ');
      } else if (m) txt = cap(m.from) + (own ? ' ' + fmt(m.unit) : '');
      else txt = own || !p.pay ? '' : 'sem preço, digite o seu';
      if (p.minLevel) txt += (txt ? ', ' : '') + 'nível ' + p.minLevel + '+';
      const src = el.querySelector('[data-src]');
      src.innerHTML = (own ? '<span class="own">' + (brief() ? '' : 'seu preço: ') + fmt(p.buy.unit) + '</span>' + (txt ? ', ' : '') : '') + '<span class="' + (old && !own ? 'tag' : '') + '">' + esc(txt) + '</span>';
      const mx = el.querySelector('[data-max]');
      mx.textContent = u || p.max == null ? '' : p.max > 0 ? (brief() ? 'até ' : 'Pague até ') + fmt(p.max) : brief() ? 'não compensa' : 'Não compensa por nenhum preço';
      mx.title = 'Preço máximo por unidade para não ter prejuízo';
      mx.className = !u && p.max != null && p.buy && p.buy.unit > p.max ? 'down' : '';
      el.querySelector('[data-tot]').textContent = !p.pay ? '' : p.total == null ? '–' : fmt(p.total * t) + ' ₽';
      const inp = el.querySelector('.money');
      if (inp) inp.placeholder = m ? fmt(m.unit) : 'digite';
    });

    // venda
    const v = o.venue[openId] || 'auto';
    for (const b of g('[data-venues]').children) b.setAttribute('aria-pressed', b.dataset.venue === v);
    const sell = g('[data-f=sell]'), fee = g('[data-f=fee]');
    sell.placeholder = sale && sale.market ? fmt(sale.market) : 'digite';
    fee.placeholder = sale ? fmt(sale.estFee) : '–';
    g('[data-sellage]').innerHTML = o.sell[openId] != null ? '<span class="own">' + (brief() ? '' : 'seu preço: ') + fmt(o.sell[openId]) + '</span>' : sale && sale.venue === 'flea' && r.out.scan ? (brief() ? '' : 'Flea, lido ') + ago(r.out.scan) : sale ? seller(sale) : '';
    g('[data-feewrap]').hidden = !!sale && sale.venue !== 'flea';
    for (const b of detail.querySelectorAll('.undo')) {
      const [m, k] = slot(b.dataset.undo), on = m[k] != null;
      b.hidden = !on; b.nextElementSibling.classList.toggle('own', on);
    }
    const line = (a, b) => '<div><dt>' + a + '</dt><dd>' + b + '</dd></div>';
    g('.res').innerHTML = line(brief() ? 'Custo' : 'Custo total', r.cost == null ? '–' : fmt(r.cost * t) + ' ₽') +
      (sale && !brief() ? line('Venda no ' + seller(sale), fmt(sale.gross * t) + ' ₽') + (sale.venue === 'flea' ? line(o.fee[openId] != null ? 'Taxa' : 'Taxa estimada', fmt(sale.fee * t) + ' ₽') : '') : '') +
      r.extras.map((e) => line('Sobra ' + qty(e.count) + '× ' + esc(e.item.short || e.item.name) + (e.sale ? ' (' + seller(e.sale) + ')' : ''), e.sale ? fmt(e.sale.net) + ' ₽' : 'sem preço')).join('') +
      line(brief() ? 'Empate' : 'Preço de empate', r.cost == null ? '–' : r.breakEven == null ? 'nenhum preço cobre a taxa' : fmt(r.breakEven) + ' ₽' + (s.out.count > 1 ? ' cada' : ''));

    // observações
    const notes = [], mv = moves[openId];
    if (dn && !brief()) notes.push((s.station ? 'Em andamento' : 'Feitas ' + dn.n + ' de ' + s.limit) + (dn.until == null ? '. Esperando a fonte informar o próximo reset.' : '. Libera de novo em ' + back(dn) + '.'));
    if (mv) notes.push((mv.d == null ? 'Entrou na lista' : 'Era ' + (mv.from + 1) + 'º ' + ago(mv.at)) + (mv.why ? '. ' + mv.why : '') + '.');
    if (r.ready) {
      const alt = sale.venue === 'flea' ? r.trader : r.flea;
      if (alt) notes.push('Vendendo no ' + seller(alt) + ', o resultado seria ' + sign((alt.net + r.bonus - r.cost) * t) + ' ₽.');
      if (!r.canFlea) notes.push(r.out.noFlea ? 'Este item não pode ser vendido no Flea.' : 'No seu nível, este item ainda não pode ser vendido no Flea.');
      if (sale.venue === 'flea' && r.out.offers) notes.push(plural(r.out.offers, 'anúncio', 'anúncios') + ' deste item na última leitura.');
      const w = weeks[r.out.id + state.mode];
      if (w) notes.push('Nos últimos 7 dias, o preço médio ficou entre ' + fmt(w.min) + ' e ' + fmt(w.max) + ' ₽.');
      for (const i of r.issues) notes.push('!' + i.item.name + ' ' + WHY[i.kind] + '.');
    }
    if (r.parts.some((p) => p.reuse)) notes.push('!Você precisa ter ' + r.parts.filter((p) => p.reuse).map((p) => qty(p.reuse) + '× ' + p.item.name).join(' e ') + ' para começar. Volta dentro do colete, por isso não entra no custo.');
    if (s.quest) notes.push('!' + (s.quest === 'com item de quest' ? 'Este craft usa item de quest.' : 'Exige a quest ' + s.quest + '.'));
    if (s.edition) notes.push('!Só para contas Edge of Darkness.');
    g('.notes').innerHTML = notes.filter((n) => !brief() || n[0] === '!').map((n) => (n[0] === '!' ? '<li class="w">' + esc(n.slice(1)) : '<li>' + esc(n)) + '</li>').join('');
  }

  async function loadWeek(item) {
    const k = item.id + state.mode;
    if (k in weeks || !item.avg) return;
    weeks[k] = null;
    try { weeks[k] = await Api.week(state.mode, item.id); } catch (e) { delete weeks[k]; return; }
    const r = res.get(openId);
    if (detail && r && r.out.id === item.id) paintNumbersOf(r);
  }

  // Atualiza os números sem mudar a ordem, enquanto a pessoa digita.
  function paintNumbers() {
    const c = ctx();
    for (const id of order) res.set(id, Calc.evaluate(srcById.get(id), c));
    paintList(true);
    if (detail && res.get(openId)) paintNumbersOf(res.get(openId));
  }

  // Confirma uma edição: reordena e oferece desfazer se a posição mudou.
  let undoPoint = null;
  const mark = () => { if (!undoPoint) undoPoint = { ov: JSON.stringify(mine().overrides), pos: order.indexOf(openId), id: openId, mode: state.mode }; };
  function commit(msg, closing) {
    const u = undoPoint;
    undoPoint = null;
    if (!u || JSON.stringify(mine().overrides) === u.ov) return;
    save();
    // Na tela estreita os detalhes ficam dentro da lista: só reordena ao fechar.
    if (!wide.matches && !msg && !closing) { undoPoint = u; paintNumbers(); return; }
    if (closing) openId = null;
    rebuild(); fillInputs();
    const now = order.indexOf(u.id), r = res.get(u.id);
    const text = msg || (!r || now === u.pos || u.pos < 0 ? '' : r.out.name + (now < 0 ? ' saiu da lista com o seu preço.' : ' foi de ' + (u.pos + 1) + 'º para ' + (now + 1) + 'º.'));
    if (text) toast(text, 'Desfazer', () => { state.modes[u.mode].overrides = Object.assign(blankOv(), JSON.parse(u.ov)); save(); rebuild(); fillInputs(); });
  }

  function toast(text, act, fn, ms) {
    const t = document.createElement('div');
    t.className = 'toast';
    t.innerHTML = '<span>' + esc(text) + '</span>' + (act ? '<button class="link">' + act + '</button>' : '');
    if (act) t.lastChild.onclick = () => { t.remove(); fn(); };
    $('toasts').append(t);
    while ($('toasts').children.length > 3) $('toasts').firstChild.remove();
    setTimeout(() => t.remove(), ms || 9000);
  }

  // ---------- acompanhadas ----------
  function checkStars() {
    const st = mine().stars, c = ctx();
    let dirty = false;
    for (const id of Object.keys(st)) {
      const s = srcById.get(id);
      if (!s) continue;
      const r = Calc.evaluate(s, c);
      if (!r.ready) continue;
      const old = st[id].p, d = r.profit - old;
      if (old == null) { st[id].p = r.profit; dirty = true; continue; }
      if (r.profit > 0 === old > 0 && Math.abs(d) < Math.max(10000, Math.abs(old) * 0.15)) continue;
      st[id].p = r.profit; dirty = true;
      const msg = r.out.name + (s.station ? ' (craft)' : '') + ': lucro foi de ' + sign(old) + ' para ' + sign(r.profit) + ' ₽.';
      toast(msg, 'Ver', () => { state.tab = s.station ? 'crafts' : 'trades'; if (s.station) state.craftView = 'sell'; openId = id; save(); rebuild(); }, 20000);
      if (document.hidden && window.Notification && Notification.permission === 'granted') { try { new Notification('Mercado do Tarkov', { body: msg }); } catch (e) { /* alguns celulares não permitem */ } }
    }
    if (dirty) save();
  }

  // ---------- feitas ----------
  function paintLog() {
    const log = mine().log, gain = (e) => e.gross - e.fee - e.cost;
    openId = null; rows.clear(); if (detail) { detail.remove(); detail = null; }
    $('head').hidden = true; $('more').hidden = true; $('mineBar').hidden = true;
    const sum = log.reduce((a, e) => a + gain(e), 0);
    $('count').innerHTML = log.length ? '<span class="total ' + (sum >= 0 ? 'up' : 'down') + '">' + sign(sum) + ' ₽</span> em ' + plural(log.length, 'registro', 'registros') + (brief() ? '' : '. Corrija a venda e a taxa quando o item vender.') : '';
    $('list').innerHTML = log.length ? log.map((e, i) => '<li><div class="logrow" data-log="' + i + '">' + cell(e.item, e.count, '') +
      '<span><span class="name">' + esc(e.item.name) + '</span><span class="sub">' + new Date(e.t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) + ', ' + esc(e.where) + '</span></span>' +
      '<span class="lcost"><span class="sub">Custo</span>' + fmt(e.cost) + '</span>' +
      '<label>Vendi por<input class="money" data-lf="gross" inputmode="decimal" value="' + inText(e.gross) + '"></label><label>Taxa<input class="money" data-lf="fee" inputmode="decimal" value="' + inText(e.fee) + '"></label>' +
      '<span class="lres profit ' + (gain(e) >= 0 ? 'up' : 'down') + '">' + sign(gain(e)) + '</span><button class="link" data-del>Apagar</button></div></li>').join('')
      : '<li class="empty">Nada registrado ainda. Abra uma troca ou um craft e clique em "Marcar como feita" para somar seu lucro real aqui.</li>';
  }

  // ---------- controles ----------
  const HELP = {
    low: 'Usa o menor anúncio da última leitura. É o mais próximo de agora, mas um anúncio isolado pode enganar.',
    avg: 'Mais estável, mas demora a mostrar mudanças.',
    safe: 'Entre a média e o mais recente, compra pelo mais caro e vende pelo mais barato.',
  };
  const press = (id, v) => { for (const b of $(id).children) b.setAttribute('aria-pressed', b.dataset.v === v); };
  function paintControls() {
    const p = mine().profile, view = state.tab === 'trades' ? 'trades' : state.craftView, log = state.tab === 'log';
    press('tab', state.tab); press('sort', state.sort); press('craftView', state.craftView);
    if (log) $('work').className = 'solo log';
    document.querySelector('.bar').hidden = log;
    $('sort').hidden = view !== 'trades'; $('craftView').hidden = view === 'trades';
    $('awayWrap').hidden = view !== 'sell'; $('kinds').hidden = view !== 'use';
    for (const l of $('flags').children) l.hidden = !l.dataset.for.split(' ').includes(view);
    for (const k of FLAGS) $(k).checked = state[k];
    $('kinds').innerHTML || ($('kinds').innerHTML = Object.entries(KINDS).map(([k, n]) => '<label title="' + n + '"><input type="checkbox" data-kind="' + k + '"><span>' + icon(k) + '<em>' + n + '</em></span></label>').join(''));
    for (const i of $('kinds').querySelectorAll('input')) i.checked = state.kinds.includes(i.dataset.kind);
    $('where').hidden = state.tab !== 'crafts' || !db;
    if (!$('where').hidden) {
      const list = benches(), on = list.filter((k) => state.where.includes(k)), key = list.join();
      if ($('where').dataset.key !== key) {
        $('where').dataset.key = key;
        $('where').innerHTML = [['', 'Todas']].concat(list.map((k) => [k, db.stations[k].name])).map(([k, n]) => '<label><input type="checkbox" data-where="' + k + '"><span>' + esc(n) + '</span></label>').join('');
      }
      for (const i of $('where').querySelectorAll('input')) i.checked = i.dataset.where ? on.includes(i.dataset.where) : !on.length;
    }
    $('away').value = state.away;
    for (const k of ['level', 'intel', 'hideout', 'crafting']) if (document.activeElement !== $(k)) $(k).value = p[k];
    $('hideoutWrap').hidden = p.intel < 3;
    for (const k of ['mode', 'priceMode', 'lang']) $(k).value = state[k];
    $('modeHelp').textContent = HELP[state.priceMode];
document.body.classList.toggle('brief', brief());
    const lab = (id, ic, txt) => { $(id).innerHTML = icon(ic) + ' ' + txt; };
    lab('refresh', 'refresh', 'Atualizar'); lab('profileBtn', 'user', 'Perfil');
    lab('dense', 'text', brief() ? 'Detalhado' : 'Resumido');
    lab('lookBtn', 'paint', 'Visual');
    for (const b of $('lookMenu').querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.theme ? b.dataset.theme === state.theme : b.dataset.font === state.font);
    document.documentElement.dataset.theme = state.theme;
    document.documentElement.dataset.font = state.font;
    document.querySelector('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue('--panel').trim();
    // Cada tela mostra só o que ela usa.
    $('profileBtn').hidden = log;
    if (log) openProfile(false);
    for (const e of document.querySelectorAll('[data-on]')) e.hidden = e.dataset.on !== state.tab;
  }
  function paintProfile() {
    if ($('profile').contains(document.activeElement)) return;
    const p = mine().profile, here = new Set(db.barters.map((b) => b.trader));
    const opts = (n, max, f) => Array.from({ length: max + 1 }, (_, x) => '<option value="' + x + '"' + (x === n ? ' selected' : '') + '>' + (x ? f + x : 'Não') + '</option>').join('');
    $('traders').innerHTML = TRADERS.filter((t) => here.has(t)).map((t) => '<label class="' + (p.traders[t] ? '' : 'off') + '"><img src="' + esc(db.pics[t]) + '" alt=""><span>' + cap(t) + '</span><select data-trader="' + t + '">' + opts(p.traders[t] || 0, 4, 'LL') + '</select></label>').join('');
    $('stations').innerHTML = Object.entries(db.stations).filter(([k]) => k !== 'intelligence-center').sort((a, b) => byBench(a[0], b[0])).map(([k, s]) => {
      const n = p.stations[k] == null ? s.max : p.stations[k];
      return '<label class="' + (n ? '' : 'off') + '"><span>' + esc(s.name) + '</span><select data-station="' + k + '">' + opts(n, s.max, 'Nv ') + '</select></label>';
    }).join('');
  }
  function changed() { save(); shown = PAGE; if (!wide.matches) openId = null; rebuild(); }
  function openProfile(on) { $('profile').hidden = !on; $('profileBtn').setAttribute('aria-expanded', on); }

  $('lookMenu').innerHTML = '<p>Cores</p><div>' + Object.entries(THEMES).map(([k, t]) => '<button data-theme="' + k + '"><i class="sw" style="--a:' + t[1] + ';--b:' + t[2] + '"></i>' + t[0] + '</button>').join('') +
    '</div><p>Fonte</p><div>' + Object.entries(FONTS).map(([k, f]) => '<button data-font="' + k + '" style="font-family:' + f[1] + ';font-weight:600">' + f[0] + ' 1.234</button>').join('') + '</div>';
  const openLook = (on) => { $('lookMenu').hidden = !on; $('lookBtn').setAttribute('aria-expanded', on); };
  $('lookBtn').onclick = () => openLook($('lookMenu').hidden);
  document.addEventListener('pointerdown', (e) => { if (!$('look').contains(e.target)) openLook(false); });
  $('lookMenu').onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    // O menu fica aberto para comparar uma opção com a outra.
    if (b.dataset.theme) state.theme = b.dataset.theme; else state.font = b.dataset.font;
    save();
    if (document.startViewTransition && !calm.matches) document.startViewTransition(paintControls); else paintControls();
  };
  $('dense').onclick = () => { state.brief = !state.brief; save(); paintStatus(); rebuild(); };
  $('profileBtn').onclick = () => openProfile($('profile').hidden);
  const segClick = (id) => { $(id).onclick = (e) => { const v = e.target.dataset.v; if (v && v !== state[id]) { state[id] = v; openId = null; if (id === 'tab') { rows.clear(); $('search').value = ''; } changed(); } }; };
  ['tab', 'sort', 'craftView'].forEach(segClick);
  $('away').onchange = (e) => { state.away = +e.target.value; openId = null; changed(); };
  for (const k of FLAGS) $(k).onchange = (e) => { state[k] = e.target.checked; if (k === 'onlyStar' || k === 'bestStation') openId = null; changed(); };
  $('where').onchange = (e) => {
    const k = e.target.dataset.where;
    state.where = !k ? [] : e.target.checked ? state.where.concat(k) : state.where.filter((x) => x !== k);
    openId = null;
    changed();
  };
  $('kinds').onchange = (e) => {
    const k = e.target.dataset.kind;
    state.kinds = e.target.checked ? state.kinds.concat(k) : state.kinds.filter((x) => x !== k);
    changed();
  };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, parseInt(v, 10) || a));
  for (const [k, a, b] of [['level', 1, 79], ['hideout', 0, 51], ['crafting', 0, 51]]) $(k).onchange = (e) => { mine().profile[k] = clamp(e.target.value, a, b); e.target.value = mine().profile[k]; changed(); };
  $('intel').onchange = (e) => { mine().profile.intel = +e.target.value; changed(); };
  $('traders').onchange = (e) => { mine().profile.traders[e.target.dataset.trader] = +e.target.value; e.target.closest('label').className = +e.target.value ? '' : 'off'; changed(); };
  $('stations').onchange = (e) => { mine().profile.stations[e.target.dataset.station] = +e.target.value; e.target.closest('label').className = +e.target.value ? '' : 'off'; changed(); };
  $('priceMode').onchange = (e) => { state.priceMode = e.target.value; changed(); };
  for (const k of ['mode', 'lang']) $(k).onchange = (e) => { state[k] = e.target.value; save(); paintControls(); switchData(); };
  $('search').oninput = () => { openId = null; shown = PAGE; rebuild(); };
  $('more').onclick = () => { shown += PAGE; paintList(); paintDetail(); };
  $('refresh').onclick = () => sync();
  $('clearAll').onclick = () => {
    const o = mine().overrides, n = Object.keys(o.buy).length + Object.keys(o.sell).length + Object.keys(o.fee).length;
    mark();
    mine().overrides = Object.assign(blankOv(), { venue: o.venue });
    commit(plural(n, 'valor seu apagado.', 'valores seus apagados.'));
  };

  document.addEventListener('click', (e) => {
    const row = e.target.closest('[data-row]');
    if (row) {
      const id = row.dataset.row, was = openId;
      keepPlace(id, () => { commit('', true); openId = was === id ? null : id; rebuild(); });
      return;
    }
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset, r = res.get(openId);
    if ('del' in d) {
      const i = +b.closest('[data-log]').dataset.log, log = mine().log, [gone] = log.splice(i, 1);
      save(); paintLog();
      toast(gone.item.name + ' apagado.', 'Desfazer', () => { log.splice(i, 0, gone); save(); if (state.tab === 'log') paintLog(); });
    }
    if (!detail || !detail.contains(b) || !r) return;
    if ('close' in d) closeDetail();
    else if (d.undo) { mark(); const [m, k] = slot(d.undo); delete m[k]; commit(); fillInputs(); paintNumbers(); }
    else if (d.venue) { mark(); if (d.venue === 'auto') delete mine().overrides.venue[openId]; else mine().overrides.venue[openId] = d.venue; commit(); }
    else if (d.step) { times = Math.max(1, times + +d.step); paintNumbersOf(r); }
    else if ('star' in d) {
      const st = mine().stars;
      if (st[openId]) delete st[openId];
      else { st[openId] = { p: r.ready ? r.profit : null }; if (window.Notification && Notification.permission === 'default') Notification.requestPermission(); }
      save(); paintNumbers();
    } else if ('done' in d) {
      const s = r.src, it = r.out;
      const t = Date.now(), log = mine().log;
      const e2 = { t, id: s.id, runs: times, trader: s.trader, until: s.station ? t + r.hours * HOUR : Calc.resetAfter(t, (db.resets || {})[s.trader] || 0), item: { id: it.id, name: it.name, bg: it.bg }, count: s.out.count * times, where: s.station ? db.stations[s.station].name : cap(s.trader), cost: r.cost * times, gross: Math.round((r.sale.gross + r.bonus) * times), fee: r.sale.fee * times };
      log.unshift(e2);
      save();
      done = Calc.doneNow(log, t);
      const dn = done.get(s.id);
      rebuild();
      toast(it.name + (full(s.id) ? (dn.until == null ? ': esperando o próximo reset.' : ': libera em ' + back(dn) + '.') : ': ' + dn.n + ' de ' + s.limit + ' feitas.'), 'Desfazer', () => { const i = log.indexOf(e2); if (i >= 0) log.splice(i, 1); save(); rebuild(); });
    } else if ('undone' in d) {
      const m = mine(), old = m.log, now = Date.now(), name = r.out.name;
      m.log = old.filter((x) => x.id !== openId || !Calc.doneNow([x], now).size);
      save(); rebuild();
      toast(name + ' desmarcado.', 'Desfazer', () => { m.log = old; save(); rebuild(); });
    }
  });
  function closeDetail() {
    const id = openId;
    keepPlace(id, () => { commit('', true); openId = null; rebuild(); });
    const li = rows.get(id);
    if (li) li.firstChild.focus({ preventScroll: true });
  }
  document.addEventListener('focusin', (e) => { if (e.target.dataset.f) { mark(); e.target.select(); } });
  document.addEventListener('input', (e) => {
    const f = e.target.dataset.f;
    if (!f) return;
    mark();
    const n = Calc.parseMoney(e.target.value), [m, k] = slot(f);
    if (n == null) delete m[k]; else m[k] = n;
    save(); paintNumbers();
  });
  document.addEventListener('change', (e) => {
    const lf = e.target.dataset.lf;
    if (!lf) return;
    const i = +e.target.closest('[data-log]').dataset.log;
    mine().log[i][lf] = Calc.parseMoney(e.target.value) || 0;
    save(); paintLog();
  });
  document.addEventListener('focusout', (e) => {
    if (!e.target.dataset.f || !detail || !detail.contains(e.target)) return;
    const [m, k] = slot(e.target.dataset.f);
    e.target.value = inText(m[k]);
    // Espera o clique ou o próximo campo receber o foco antes de reordenar.
    setTimeout(() => commit(), 0);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('lookMenu').hidden) { openLook(false); $('lookBtn').focus(); return; }
    if (e.key === 'Escape' && openId && !(e.target.id === 'search' && e.target.value)) { closeDetail(); return; }
    if (e.key === 'Enter' && e.target.classList.contains('money')) e.target.blur(); });
  wide.addEventListener('change', () => { if (db) rebuild(); });

  // Remove a cópia de dados da versão 1.
  for (const k of Object.keys(localStorage)) if (k.startsWith('flea.cache.v1.')) localStorage.removeItem(k);
  $('version').textContent = VERSION;
  const FLAG_ICON = { onlyProfit: 'gain', bestStation: 'best', hideQuest: 'quest', hideLow: 'warn', chain: 'link', onlyStar: 'star' };
  for (const k of FLAGS) { const t = $(k).nextElementSibling, n = t.textContent; t.innerHTML = icon(FLAG_ICON[k]) + '<em>' + n + '</em>'; $(k).parentNode.title = n; }
  if (state.fresh) { delete state.fresh; openProfile(true); }
  paintControls();
  switchData();
  setInterval(() => { if (!busy) paintStatus(); }, MIN);
  setInterval(() => {
    if (!db || state.tab === 'log' || !done.size) return;
    const before = JSON.stringify([...done].map(([id, d]) => [id, d.n]));
    done = Calc.doneNow(mine().log, Date.now());
    if (JSON.stringify([...done].map(([id, d]) => [id, d.n])) !== before && !typing()) rebuild(); else paintNumbers();
  }, 30e3);
  setInterval(() => { if (!document.hidden || Object.keys(mine().stars).length) { if (!busy) sync(); } }, PRICE_EVERY);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !busy && db && Date.now() - (db.syncedAt || 0) > PRICE_EVERY) sync(); });
})();
