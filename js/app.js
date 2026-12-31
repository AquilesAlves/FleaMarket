(function () {
  'use strict';
  const VERSION = '1.0.0';
  const KEY = 'flea.state.v1', CACHE = 'flea.cache.v1.';
  const PAGE = 40, PRICE_EVERY = 5 * 60e3, FULL_EVERY = 3 * 3600e3;
  const ORDER = ['prapor', 'therapist', 'skier', 'peacekeeper', 'mechanic', 'ragman', 'jaeger', 'ref'];

  const $ = (id) => document.getElementById(id);
  const nf = new Intl.NumberFormat('pt-BR');
  const fmt = (n) => (n == null ? '–' : nf.format(Math.round(n)));
  const sign = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + nf.format(Math.abs(Math.round(n)));
  const pct = (n) => (n == null ? '–' : (n < 0 ? '−' : '') + nf.format(Math.abs(Math.round(n * 100))) + '%');
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const cap = (s) => (s || '').split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

  // ---------- estado salvo ----------
  const blankMode = () => ({
    profile: { level: 40, intel: 1, hideout: 0, budget: 0, traders: Object.fromEntries(ORDER.map((t) => [t, 4])) },
    overrides: { buy: {}, sell: {}, fee: {}, venue: {} },
  });
  const state = load();
  function load() {
    const s = { mode: 'regular', lang: 'en', priceMode: 'safe', sort: 'profit', onlyProfit: true, hideQuest: false, hideLow: false, modes: {} };
    try {
      const saved = JSON.parse(localStorage.getItem(KEY));
      if (saved) Object.assign(s, saved);
    } catch (e) { /* dado corrompido: começa do zero */ }
    for (const m of ['regular', 'pve']) {
      const b = blankMode(), o = s.modes[m] || {};
      s.modes[m] = {
        profile: Object.assign(b.profile, o.profile, { traders: Object.assign(b.profile.traders, o.profile && o.profile.traders) }),
        overrides: Object.assign(b.overrides, o.overrides),
      };
    }
    return s;
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch (e) { setStatus('O navegador não deixou salvar seus valores.', true); }
  }
  const mine = () => state.modes[state.mode];

  // ---------- dados ----------
  let db = null, order = [], shown = PAGE, openId = null, token = 0, busy = false, failed = false;
  const cacheKey = () => CACHE + state.mode + '.' + state.lang;

  function readCache() {
    try { return JSON.parse(localStorage.getItem(cacheKey())); } catch (e) { return null; }
  }
  function writeCache() {
    try { localStorage.setItem(cacheKey(), JSON.stringify(db)); } catch (e) { /* sem espaço: só perde o uso offline */ }
  }

  async function sync(force) {
    const my = ++token, mode = state.mode, lang = state.lang;
    busy = true; failed = false; paintStatus();
    try {
      const stale = !db || Date.now() - db.loadedAt > FULL_EVERY;
      if (stale || force) {
        const fresh = await Api.loadAll(mode, lang);
        if (my !== token) return;
        db = fresh;
      } else {
        const target = db;
        await Api.refreshPrices(target, mode);
        if (my !== token) return;
      }
      writeCache();
    } catch (e) {
      if (my !== token) return;
      failed = true;
      console.error(e);
    }
    busy = false;
    paintStatus();
    if (db) { paintTraders(); refreshList(); }
    else $('list').innerHTML = '<li class="empty">Não consegui baixar os dados do tarkov.dev. Verifique sua internet e clique em Atualizar.</li>';
  }

  function switchData() {
    db = readCache(); openId = null; shown = PAGE;
    if (db) { paintTraders(); rebuild(); }
    else { $('list').innerHTML = '<li class="empty">Baixando trocas e preços…</li>'; $('count').textContent = ''; $('more').hidden = true; }
    sync(false);
  }

  function setStatus(txt, err) { const s = $('status'); s.textContent = txt; s.className = err ? 'err' : ''; }
  function ago(t) {
    const m = Math.max(0, Math.round((Date.now() - t) / 60e3));
    return m < 1 ? 'agora' : m < 60 ? 'há ' + m + ' min' : m < 2880 ? 'há ' + Math.round(m / 60) + ' h' : 'há ' + Math.round(m / 1440) + ' dias';
  }
  function paintStatus() {
    $('refresh').disabled = busy;
    if (busy) return setStatus(db ? 'Atualizando…' : 'Baixando dados…');
    if (failed) return setStatus(db ? 'Sem conexão. Usando preços de ' + ago(db.pricesAt).replace('há ', '') + ' atrás' : 'Sem conexão', true);
    if (db) setStatus('Preços atualizados ' + ago(db.pricesAt));
  }

  // ---------- cálculo e ordem ----------
  const ctx = () => ({
    items: db.items, flea: db.flea, now: Date.now(), priceMode: state.priceMode,
    profile: mine().profile, overrides: mine().overrides,
  });
  const byId = new Map();

  function rebuild() {
    if (!db) return;
    const c = ctx(), p = c.profile, q = $('search').value.trim().toLowerCase();
    byId.clear();
    let noPrice = 0, evaluated = 0, winning = 0;
    const list = [];
    for (const b of db.barters) {
      if (b.level > (p.traders[b.trader] || 0)) continue;
      const r = Calc.evaluate(b, c);
      byId.set(b.id, r);
      const hit = !q || [r.out, ...r.parts.map((x) => x.item)].some((i) => (i.name + ' ' + i.short).toLowerCase().includes(q));
      if (!r.ready) {
        noPrice++;
        // Sem preço completo só aparece se a pessoa procurar por ela.
        if (q && hit) list.push(r);
        continue;
      }
      evaluated++;
      if (r.profit > 0) winning++;
      if (!hit) continue;
      if (state.onlyProfit && !q && r.profit <= 0) continue;
      if (state.hideQuest && b.quest) continue;
      if (state.hideLow && r.trust === 'low') continue;
      if (p.budget && r.cost > p.budget) continue;
      list.push(r);
    }
    const k = state.sort, val = (r) => (r.ready && r[k] != null ? r[k] : -Infinity);
    list.sort((a, b) => { const x = val(a), y = val(b); return x === y ? 0 : y > x ? 1 : -1; });
    order = list.map((r) => r.barter.id);
    $('count').textContent = q
      ? order.length + (order.length === 1 ? ' troca encontrada' : ' trocas encontradas') + ', incluindo as que dão prejuízo'
      : winning + ' de ' + evaluated + ' trocas dão lucro com seus mercadores.' +
        (order.length < (state.onlyProfit ? winning : evaluated) ? ' ' + order.length + ' passam nos seus filtros.' : '') +
        (noPrice ? ' Outras ' + noPrice + ' ficaram de fora porque usam item que você não consegue comprar no Flea, como GP coin.' : '');
    paintList();
  }

  // Com uma troca aberta, atualiza os números sem mudar a posição das linhas.
  function refreshList() {
    if (!openId) return rebuild();
    const c = ctx();
    for (const id of order) {
      const b = db.barters.find((x) => x.id === id);
      if (!b) { openId = null; return rebuild(); }
      byId.set(id, Calc.evaluate(b, c));
      const row = document.querySelector('[data-row="' + id + '"]');
      if (row) row.innerHTML = rowInner(byId.get(id), order.indexOf(id) + 1);
    }
    paintDetailNumbers();
  }

  // ---------- lista ----------
  const cell = (i, n, small) =>
    '<span class="cell ' + (small ? 's ' : '') + 'bg-' + esc(i.bg || 'grey') + '" title="' + esc((n > 1 ? n + '× ' : '') + i.name) + '">' +
    '<img src="' + esc(i.icon) + '" alt="" loading="lazy">' + (n > 1 ? '<b>' + n + '</b>' : '') + '</span>';

  const seller = (s) => (s.venue === 'flea' ? 'Flea' : cap(s.trader) || 'Mercador');

  function rowInner(r, pos) {
    const b = r.barter;
    const tags = (b.quest ? ' · <span class="tag">exige quest</span>' : '') +
      (r.trust === 'low' ? ' · <span class="tag">preço duvidoso</span>' : '');
    const cls = r.ready ? (r.profit > 0 ? 'up' : 'down') : '';
    const flow = r.ready ? fmt(r.cost) + ' → ' + fmt(r.sale.gross) + ' no ' + seller(r.sale) : 'falta preço';
    const reset = state.sort === 'perReset' && r.ready;
    return '<span class="pos">' + pos + '</span>' +
      '<span class="who">' + cell(r.out, b.out.count) + '<span><span class="name">' + esc(r.out.name) + '</span>' +
      '<span class="sub">' + cap(b.trader) + ' LL' + b.level + tags + '</span><span class="sub m-line">' + flow + '</span></span></span>' +
      '<span class="ing c-ing">' + r.parts.map((p) => cell(p.item, p.count, true)).join('') + '</span>' +
      '<span class="num">' + fmt(r.cost) + '</span>' +
      '<span class="num">' + (r.sale ? fmt(r.sale.gross) + '<span class="sub">' + seller(r.sale) + '</span>' : '–') + '</span>' +
      '<span class="num small">' + (r.sale ? fmt(r.sale.fee) : '–') + '</span>' +
      '<span class="num k"><span class="profit ' + cls + '">' + (r.ready ? sign(reset ? r.perReset : r.profit) : 'sem preço') + '</span>' +
      (r.ready ? (reset ? '<span class="sub">em ' + Math.max(1, r.runs) + '×</span>' : '<span class="sub m-line">' + pct(r.roi) + '</span>') : '') + '</span>' +
      '<span class="num">' + (r.ready ? pct(r.roi) : '–') + '</span>';
  }

  function paintList() {
    const ids = order.slice(0, shown);
    if (openId && !ids.includes(openId)) openId = null;
    $('list').innerHTML = ids.length ? ids.map((id, i) =>
      '<li data-li="' + id + '"' + (id === openId ? ' class="open"' : '') + '><button class="row" data-row="' + id + '" aria-expanded="' + (id === openId) + '">' +
      rowInner(byId.get(id), i + 1) + '</button>' + (id === openId ? detail(byId.get(id)) : '') + '</li>').join('')
      : '<li class="empty">' + (mine().profile.level < db.flea.minLevel
        ? 'O Flea só abre no nível ' + db.flea.minLevel + '. Com o nível que você informou, não dá para comprar os ingredientes lá.'
        : 'Nenhuma troca passa nesses filtros. Tente aumentar o dinheiro para investir ou desmarcar algum filtro.') + '</li>';
    $('more').hidden = order.length <= shown;
    if (openId) paintDetailNumbers();
  }

  // ---------- detalhe ----------
  const WHY = {
    few: 'tem poucos anúncios', unstable: 'está com o preço instável',
    moved: 'mudou mais de 30% em 48h', old: 'não é conferido há mais de 12 horas',
  };

  function detail(r) {
    const o = mine().overrides, b = r.barter, v = o.venue[b.id] || 'auto';
    const val = (x) => (x != null ? fmt(x) : '');
    const seg = [['auto', 'O que render mais'], ['flea', 'Flea'], ['trader', 'Mercador']]
      .filter((x) => x[0] !== 'flea' || r.canFlea)
      .map((x) => '<button data-venue="' + x[0] + '" aria-pressed="' + (v === x[0]) + '">' + x[1] + '</button>').join('');
    return '<div class="detail"><div><h3>O que comprar</h3>' +
      r.parts.map((p, i) => '<div class="buy">' + cell(p.item, p.count, true) +
        '<span>' + esc(p.item.name) + '<span class="sub" data-src="' + i + '"></span></span>' +
        '<input class="money" data-buy="' + p.item.id + '" value="' + val(o.buy[p.item.id]) + '" aria-label="Preço unitário de ' + esc(p.item.name) + '" autocomplete="off">' +
        '<span class="t" data-tot="' + i + '"></span></div>').join('') +
      '</div><div class="sell"><h3>Onde vender</h3><div class="seg">' + seg + '</div>' +
      '<label class="f">Preço de venda' + (b.out.count > 1 ? ' (cada)' : '') + '<input class="money" data-sell value="' + val(o.sell[b.id]) + '" autocomplete="off"></label>' +
      '<label class="f" data-feewrap>Taxa que o jogo mostrou<input class="money" data-fee value="' + val(o.fee[b.id]) + '" autocomplete="off"></label>' +
      '<dl class="res" aria-live="polite"></dl><ul class="notes"></ul>' +
      '<div class="links"><button class="link" data-reset>Voltar aos preços de mercado</button>' +
      '<a href="https://tarkov.dev/item/' + encodeURIComponent(r.out.slug) + '" target="_blank" rel="noopener">Ver histórico do preço</a></div></div></div>';
  }

  function paintDetailNumbers() {
    const li = document.querySelector('[data-li="' + openId + '"]'), r = byId.get(openId);
    if (!li || !r) return;
    const o = mine().overrides;
    r.parts.forEach((p, i) => {
      const own = p.buy && p.buy.from === 'own', m = own ? p.buy.market : p.buy;
      const where = m ? (m.from === 'flea' ? 'Flea' : cap(m.from)) : null;
      const ch = m && m.from === 'flea' && Math.abs(p.item.change) >= 5 ? ', ' + (p.item.change > 0 ? 'subiu ' : 'caiu ') + Math.abs(Math.round(p.item.change)) + '% em 48h' : '';
      li.querySelector('[data-src="' + i + '"]').textContent =
        (own ? 'seu preço' + (m ? ' (' + where + ': ' + fmt(m.unit) + ')' : '') : where ? where + ch : 'sem preço, digite o seu') + (p.minLevel ? ', nível ' + p.minLevel + '+' : '');
      li.querySelector('[data-tot="' + i + '"]').textContent = fmt(p.total);
      const inp = li.querySelector('[data-buy="' + p.item.id + '"]');
      inp.placeholder = m ? fmt(m.unit) : 'digite';
      inp.classList.toggle('own', !!own);
    });
    const s = r.sale, sell = li.querySelector('[data-sell]'), fee = li.querySelector('[data-fee]');
    sell.placeholder = s && s.market ? fmt(s.market) : 'digite';
    sell.classList.toggle('own', o.sell[openId] != null);
    fee.placeholder = s ? fmt(s.estFee) : '–';
    fee.classList.toggle('own', o.fee[openId] != null);
    li.querySelector('[data-feewrap]').hidden = !!s && s.venue !== 'flea';

    const line = (a, b, c) => '<div' + (c ? ' class="' + c + '"' : '') + '><dt>' + a + '</dt><dd>' + b + '</dd></div>';
    const each = r.barter.out.count > 1 ? ' cada' : '';
    li.querySelector('.res').innerHTML = line('Custo total', fmt(r.cost) + ' ₽') +
      line('Preço de empate', r.cost == null ? '–' : r.breakEven == null ? 'nenhum preço cobre a taxa' : fmt(r.breakEven) + ' ₽' + each) +
      (r.ready ? line('Venda no ' + seller(s), fmt(s.gross) + ' ₽') +
        (s.venue === 'flea' ? line(o.fee[openId] != null ? 'Taxa' : 'Taxa estimada', fmt(s.fee) + ' ₽') : '') +
        line(r.profit > 0 ? 'Lucro' : r.profit < 0 ? 'Prejuízo' : 'Empate', sign(r.profit) + ' ₽ (' + pct(r.roi) + ')', 'big ' + (r.profit > 0 ? 'up' : 'down')) : '');

    const notes = [];
    if (r.ready) {
      const alt = s.venue === 'flea' ? r.trader : r.flea;
      if (alt) notes.push('Vendendo no ' + seller(alt) + ', o resultado seria ' + sign(alt.net - r.cost) + ' ₽.');
      if (!r.canFlea) notes.push(r.out.noFlea ? 'Este item não pode ser vendido no Flea.' : 'No seu nível, este item ainda não pode ser vendido no Flea.');
      const lim = r.barter.limit;
      notes.push('Limite de ' + lim + (lim === 1 ? ' troca' : ' trocas') + ' por reset' + (r.runs > 1 ? '. Fazendo ' + r.runs + ': ' + sign(r.profit * r.runs) + ' ₽.' : '.'));
      if (s.venue === 'flea' && r.out.offers) notes.push(r.out.offers + ' anúncios deste item na última leitura.');
      for (const i of r.issues) notes.push('!' + i.item.name + ' ' + WHY[i.kind] + '.');
    }
    if (r.barter.quest) notes.push('!Exige a quest ' + r.barter.quest + '.');
    li.querySelector('.notes').innerHTML = notes.map((n) => (n[0] === '!' ? '<li class="w">' + esc(n.slice(1)) : '<li>' + esc(n)) + '</li>').join('');
  }

  // ---------- mercadores e controles ----------
  function paintTraders() {
    const here = new Set(db.barters.map((b) => b.trader));
    const names = ORDER.concat([...here].filter((t) => !ORDER.includes(t))).filter((t) => here.has(t));
    const lv = mine().profile.traders;
    $('traders').innerHTML = names.map((t) => {
      const n = lv[t] || 0;
      return '<label class="' + (n ? '' : 'off') + '"><img src="' + esc(db.pics[t]) + '" alt=""><span class="n">' + cap(t) + '</span>' +
        '<select data-trader="' + t + '">' + [0, 1, 2, 3, 4].map((x) => '<option value="' + x + '"' + (x === n ? ' selected' : '') + '>' + (x ? 'LL' + x : 'Não tenho') + '</option>').join('') + '</select></label>';
    }).join('');
  }

  const HELP = {
    safe: 'Entre a média de 24h e o menor anúncio, compra pelo mais caro e vende pelo mais barato. O lucro real tende a ser igual ou melhor.',
    avg: 'Pode exagerar o lucro quando alguém anuncia muito caro.',
    low: 'Mostra o momento, mas um anúncio isolado pode enganar.',
  };
  function paintControls() {
    const p = mine().profile;
    $('level').value = p.level; $('intel').value = p.intel; $('hideout').value = p.hideout;
    $('hideoutWrap').hidden = p.intel < 3;
    $('budget').value = p.budget ? fmt(p.budget) : '';
    $('priceMode').value = state.priceMode; $('modeHelp').textContent = HELP[state.priceMode];
    $('lang').value = state.lang;
    for (const k of ['onlyProfit', 'hideQuest', 'hideLow']) $(k).checked = state[k];
    for (const g of ['mode', 'sort']) for (const b of $(g).children) b.setAttribute('aria-pressed', b.dataset.v === state[g]);
  }
  function changed() { save(); paintControls(); openId = null; shown = PAGE; rebuild(); }

  $('mode').onclick = (e) => { const v = e.target.dataset.v; if (v && v !== state.mode) { state.mode = v; save(); paintControls(); switchData(); } };
  $('sort').onclick = (e) => { const v = e.target.dataset.v; if (v) { state.sort = v; changed(); } };
  $('traders').onchange = (e) => {
    const n = +e.target.value;
    mine().profile.traders[e.target.dataset.trader] = n;
    e.target.closest('label').className = n ? '' : 'off';
    changed();
  };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, parseInt(v, 10) || a));
  $('level').onchange = (e) => { mine().profile.level = clamp(e.target.value, 1, 79); changed(); };
  $('hideout').onchange = (e) => { mine().profile.hideout = clamp(e.target.value, 0, 51); changed(); };
  $('intel').onchange = (e) => { mine().profile.intel = +e.target.value; changed(); };
  $('budget').onchange = (e) => { mine().profile.budget = Calc.parseMoney(e.target.value) || 0; changed(); };
  $('priceMode').onchange = (e) => { state.priceMode = e.target.value; changed(); };
  $('lang').onchange = (e) => { state.lang = e.target.value; save(); switchData(); };
  for (const k of ['onlyProfit', 'hideQuest', 'hideLow']) $(k).onchange = (e) => { state[k] = e.target.checked; changed(); };
  $('search').oninput = () => { openId = null; shown = PAGE; rebuild(); };
  $('more').onclick = () => { shown += PAGE; paintList(); };
  $('refresh').onclick = () => sync(false);

  $('list').onclick = (e) => {
    const row = e.target.closest('[data-row]');
    if (row) {
      const id = row.dataset.row, closing = openId === id;
      const top = row.getBoundingClientRect().top;
      openId = closing ? null : id;
      // Ao fechar, reordena com os valores que a pessoa digitou.
      if (closing) rebuild(); else paintList();
      const again = document.querySelector('[data-row="' + id + '"]');
      if (again) { if (!closing) window.scrollBy(0, again.getBoundingClientRect().top - top); again.focus({ preventScroll: true }); }
      return;
    }
    const v = e.target.dataset.venue, o = mine().overrides;
    if (v) {
      if (v === 'auto') delete o.venue[openId]; else o.venue[openId] = v;
      for (const b of e.target.parentNode.children) b.setAttribute('aria-pressed', b === e.target);
      save(); refreshList();
    } else if ('reset' in e.target.dataset) {
      for (const p of byId.get(openId).parts) delete o.buy[p.item.id];
      delete o.sell[openId]; delete o.fee[openId]; delete o.venue[openId];
      save(); refreshList(); paintList();
    }
  };
  $('list').oninput = (e) => {
    const d = e.target.dataset, o = mine().overrides, n = Calc.parseMoney(e.target.value);
    const put = (m, k) => { if (n == null) delete m[k]; else m[k] = n; };
    if (d.buy) put(o.buy, d.buy); else if ('sell' in d) put(o.sell, openId); else if ('fee' in d) put(o.fee, openId); else return;
    save(); refreshList();
  };
  $('list').addEventListener('focusout', (e) => {
    if (!e.target.classList.contains('money')) return;
    const n = Calc.parseMoney(e.target.value);
    e.target.value = n == null ? '' : fmt(n);
  });

  $('version').textContent = VERSION;
  if (matchMedia('(max-width:960px)').matches) $('setup').open = false;
  matchMedia('(max-width:960px)').addEventListener('change', (e) => { $('setup').open = !e.matches; });
  paintControls();
  switchData();
  setInterval(() => { if (!busy) paintStatus(); }, 30e3);
  setInterval(() => { if (!document.hidden && !busy) sync(false); }, PRICE_EVERY);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !busy && db && Date.now() - db.pricesAt > PRICE_EVERY * 2) sync(false);
  });
})();
