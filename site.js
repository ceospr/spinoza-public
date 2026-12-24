/* Home page. Every published value is written as text, never as HTML. */
(function () {
  'use strict';
  const {line, columns, gap, usd, pct, big, day, month, el, ok} = Charts, $ = id => document.getElementById(id);
  const text = (id, v) => { const n = $(id); if (n) n.textContent = v; };
  const get = async p => { const r = await fetch(p, {cache: 'no-store'}); if (!r.ok) throw Error(p); return r.json(); };
  const points = v => ok(v) ? (v > 0 ? '+' : v < 0 ? '\u2212' : '') + Math.abs(v).toFixed(2) + '%' : 'Unavailable';
  const plain = v => ok(v) ? Math.abs(v).toFixed(v % 1 ? 2 : 0) + '%' : 'Unavailable';
  const valid = t => t && /^[A-Z0-9][A-Z0-9.-]{0,9}$/.test(t.symbol) && ['long', 'short'].includes(t.side) && /^\d{4}-\d{2}$/.test(t.month) && ok(t.price) && (t.value === null || ok(t.value)) && t.metrics && Array.isArray(t.points);
  let dash = null, theses = [], shown = null, open = null;

  function drawDash() {
    if (!dash) return;
    const h = (dash.performance_history || []).map(r => [r.date, r.return_pct]);
    line($('curve'), h, {label: 'Portfolio return since inception by day', height: 250, zero: true, tone: 'light', dayEnd: true, fmt: (v, t) => t ? v + '%' : points(v)});
    columns($('live-months'), (dash.monthly_performance || []).map(r => [day(r.month + '-15', {month: 'short'}), r.return_pct, month(r.month)]), {label: 'Live account return by month', direct: true, left: 6, height: 220, wide: 44, fmt: points});
  }
  async function dashboard() {
    try { dash = await get('data/public_dashboard.json'); const p = dash.performance || {};
      text('since', points(p.since_inception_return_pct)); text('ytd', points(p.ytd_return_pct)); text('daily', points(p.daily_return_pct)); text('drawdown', plain(p.max_drawdown_pct)); text('winrate', plain(p.win_rate_pct));
      text('asof', 'Live account, ' + new Date(dash.updated_at_utc).toLocaleString('en-US', {dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/New_York'}) + ' New York'); drawDash();
    } catch (_) { text('since', 'Unavailable'); text('asof', 'Results could not be loaded. Refresh the page to try again.'); }
  }
  let lists = [];
  const late = r => /^(Rebuilt|Reconstructed)/.test(r.methodology || '');
  function drawLists() { columns($('list-months'), lists.map(r => [day(r.month + '-15', {month: 'short'}) + (late(r) ? '*' : ''), r.return_pct, `${day(r.start_date)} to ${day(r.end_date)}${r.status === 'final' ? '' : ' so far'}`]), {label: 'Research list return by month', direct: true, left: 6, height: 220, wide: 44, fmt: points}); }

  const away = t => ok(t.value) ? Math.abs(t.value / t.price - 1) : -1;
  function row(t) {
    const li = el('li'), b = el('button', 'idea'); b.type = 'button'; b.addEventListener('click', () => show(t));
    const who = el('span', 'who'); who.append(el('strong', '', t.symbol), el('span', '', t.name));
    const nums = el('span', 'nums'), a = el('span', 'n-price'), c = el('span', 'n-value'); a.append(el('small', '', 'Price'), document.createTextNode(usd(t.price))); c.append(el('small', '', 'Fair value'), document.createTextNode(usd(t.value))); nums.append(a); if (ok(t.value)) nums.append(c);
    const d = el('span', 'diff', ok(t.value) ? pct(t.value / t.price - 1, 0) : ''); b.append(who, ok(t.value) ? gap(t.price, t.value, t.side) : el('span', 'stage-name', t.stage || ''), nums, d); b.setAttribute('aria-label', `${t.symbol}, ${t.name}. Price ${usd(t.price)}${ok(t.value) ? ', fair value ' + usd(t.value) : ''}. Open the numbers.`); li.append(b); return li;
  }
  function list(m) {
    shown = m; const rows = theses.filter(t => t.month === m);
    text('ideas-title', month(m) + ' research'); text('ideas-note', `Prices from ${day(rows[0].price_date)}. ${rows[0].label ? rows[0].label + ' ' : ''}Choose a stock to see the numbers.`);
    for (const s of ['long', 'short']) { const r = rows.filter(t => t.side === s).sort((a, b) => away(b) - away(a)); document.querySelector(`.side.${s} .side-sub`).textContent = r.some(t => !ok(t.value)) ? '' : s === 'long' ? 'Priced below fair value' : 'Priced above fair value'; $(s).replaceChildren(...(r.length ? r.map(row) : [el('li', 'none', 'None this month.')])); }
    for (const b of $('months').children) b.setAttribute('aria-pressed', String(b.dataset.m === m));
  }
  const better = {sales_growth: 1, profit_margin: 1, cash_margin: 1};
  function metric(name, now, before, when, fmt = v => pct(v, 1, false)) {
    const d = el('div', 'metric'); d.append(el('dt', '', name)); const dd = el('dd', '', fmt(now)); d.append(dd);
    if (ok(now) && ok(before)) { const up = now >= before, n = el('p', 'was ' + (up ? 'up' : 'down')); n.append(el('i', ''), document.createTextNode(`${up ? 'Up' : 'Down'} from ${fmt(before)} ${when}`)); d.append(n); } return d;
  }
  function show(t, push = true) {
    const dlg = $('thesis'), m = t.metrics; open = t; dlg.className = t.side; dlg.replaceChildren();
    const head = el('header'), left = el('div'); const h = el('h2', '', t.symbol); h.id = 't-name'; left.append(h, el('p', '', `${t.name}, ${t.sector}`)); const close = el('button', 'close', 'Close'); close.type = 'button'; close.addEventListener('click', () => dlg.close()); head.append(left, close);
    const top = el('section', 't-top'); const verdict = el('p', 'verdict', `${t.side === 'long' ? 'Long' : 'Short'} idea, ${month(t.month)}`); const trio = el('div', 'trio');
    for (const [k, v, c] of [['Price', usd(t.price), 'is-price'], ...(ok(t.value) ? [['Fair value', usd(t.value), 'is-value'], ['Fair value against price', pct(t.value / t.price - 1, 0), 'is-diff']] : []), ...(t.stage && !ok(t.value) ? [['Business', String(t.stage), 'is-stage']] : [])]) { const d = el('div', c); d.append(el('span', '', k), el('strong', '', v)); trio.append(d); }
    top.append(verdict); if (t.idea && t.idea.text) top.append(el('p', 'hunch', String(t.idea.text).slice(0, 280)), el('p', 'range', t.idea.date ? 'Idea from ' + day(t.idea.date) : '')); top.append(trio); if (ok(t.value)) top.append(gap(t.price, t.value, t.side)); if (ok(t.value_low) && ok(t.value_high)) top.append(el('p', 'range', `Fair value range ${usd(t.value_low)} to ${usd(t.value_high)}`)); if (t.stage && ok(t.value)) top.append(el('p', 'range', 'Business: ' + t.stage)); if (t.label) top.append(el('p', 'range', t.label));
    const why = el('ul', 'why'); t.points.forEach(p => why.append(el('li', '', p)));
    const dl = el('dl', 'metrics'); dl.append(metric('Sales growth', m.sales_growth, m.sales_growth_before, 'two quarters earlier', v => pct(v)), metric('Profit margin', m.profit_margin, m.profit_margin_before, 'a year earlier'));
    if (ok(m.cash_margin) && t.sector !== 'Financials') dl.append(metric('Free cash margin', m.cash_margin, m.cash_margin_before, 'a year earlier')); dl.append(metric('Price to earnings', m.pe, null, '', v => ok(v) ? v.toFixed(1) + 'x' : 'n/a'));
    const plots = el('section', 'plots'), mk = (title, cls) => { const f = el('figure'); f.append(el('figcaption', '', title)); const d = el('div', cls); f.append(d); plots.append(f); return d; };
    const byQ = (t.quarters || []).length > 0, sales = byQ && mk('Sales by quarter'), profit = byQ && mk('Profit by quarter'), price = mk('Share price, two years', 'wide');
    price.parentNode.className = 'span'; const src = el('section', 'sources'); src.append(el('h3', '', 'Where the numbers come from')); const ul = el('ul');
    for (const s of t.sources || []) { const li = el('li'); if (/^https:\/\/(www\.sec\.gov|finance\.yahoo\.com)\//.test(s.url || '')) { const a = el('a', '', s.name); a.href = s.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; li.append(a); } else li.append(el('span', '', s.name)); li.append(el('span', '', s.detail)); ul.append(li); }
    if (ok(t.value)) { const how = el('li'); how.append(el('span', '', 'Fair value'), el('span', '', t.value_basis)); ul.append(how); } src.append(ul, el('p', 'fine', ok(t.value) ? 'Research, not advice. Fair value is an estimate and can be wrong.' : 'Research, not advice.'));
    const body = el('div', 't-body'); body.append(top, why, dl, plots, src); dlg.append(head, body); if (!dlg.open) dlg.showModal(); body.scrollTop = 0; drawThesis(sales, profit, price, t);
    if (push) history.replaceState(null, '', `#${t.month}/${t.symbol}`);
  }
  function drawThesis(sales, profit, price, t) {
    const q = t.quarters || [], lab = e => day(e, {month: 'short', year: '2-digit'}).replace(' ', " '"), fmt = v => big(v);
    if (sales) { columns(sales, q.map(r => [lab(r[0]), r[1], 'Quarter ended ' + day(r[0])]), {label: 'Sales by quarter', tone: 'sales', fmt, left: 52, height: 150}); columns(profit, q.map(r => [lab(r[0]), r[2], 'Quarter ended ' + day(r[0])]), {label: 'Profit by quarter', fmt, left: 52, height: 150}); }
    const near = ok(t.value) && t.value > .25 * t.price && t.value < 3 * t.price; line(price, t.prices || [], {label: `${t.symbol} share price`, tone: 'ink', height: 200, left: 52, dayEnd: true, fmt: (v, k) => k ? '$' + v : usd(v), ref: near ? {name: 'Fair value ' + usd(t.value), value: t.value} : null});
  }
  function fromHash() { const m = /^#(\d{4}-\d{2})\/([A-Z0-9.-]+)$/.exec(location.hash); if (!m) return; const t = theses.find(t => t.month === m[1] && t.symbol === m[2]); if (t) { list(t.month); show(t, false); } }
  async function research() {
    try { const d = await get('data/research-theses.json'); if (d.schema_version !== 'spinoza.public-theses.v1') throw Error(); theses = d.theses.filter(valid); if (!theses.length) { text('ideas-note', 'The next research list will appear here.'); return; }
      const ms = [...new Set(theses.map(t => t.month))].sort().reverse(); if (ms.length > 1) $('months').replaceChildren(...ms.slice(0, 6).map(m => { const b = el('button', '', day(m + '-15', {month: 'short', year: 'numeric'})); b.type = 'button'; b.dataset.m = m; b.addEventListener('click', () => list(m)); return b; })); list(ms[0]); fromHash();
    } catch (_) { text('ideas-note', 'The research could not be loaded. Refresh the page to try again.'); }
  }
  async function tracker() { try { const d = await get('data/atlas_pulse_tracker.json'); lists = (d.months || []).filter(r => ok(r.return_pct)); if (lists.some(late)) text('lists-note', 'Equal weight across the names, before costs. * Worked out afterwards, not published at the time.'); drawLists(); } catch (_) { text('lists-note', 'These results could not be loaded.'); } }
  document.addEventListener('DOMContentLoaded', () => {
    const dlg = $('thesis'); dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); }); dlg.addEventListener('close', () => { open = null; history.replaceState(null, '', location.pathname + '#ideas'); });
    dashboard(); research(); tracker(); text('year', new Date().getFullYear()); if (window.renderResearchPreview) renderResearchPreview('#research-preview', {limit: 3});
    setInterval(() => { if (!document.hidden) dashboard(); }, 60000); let w; addEventListener('resize', () => { clearTimeout(w); w = setTimeout(() => { drawDash(); drawLists(); if (open) show(open, false); }, 150); }); addEventListener('hashchange', fromHash);
  });
})();
