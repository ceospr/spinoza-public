/* Small charts drawn from published numbers. No libraries, no outside requests. */
(function (root) {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const svg = (tag, attrs = {}, text) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); if (text !== undefined) n.textContent = text; return n; };
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
  const ok = v => typeof v === 'number' && Number.isFinite(v);
  const usd = v => !ok(v) ? 'n/a' : '$' + v.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
  const pct = (v, d = 1, sign = true) => !ok(v) ? 'n/a' : Math.abs(v * 100) < .5 / 10 ** d ? (0).toFixed(d) + '%' : (sign && v > 0 ? '+' : v < 0 ? '\u2212' : '') + Math.abs(v * 100).toFixed(d) + '%';
  const big = v => { if (!ok(v)) return 'n/a'; const a = Math.abs(v), s = v < 0 ? '\u2212$' : '$'; const f = (x, u) => s + +(x >= 100 ? x.toFixed(0) : x >= 10 ? x.toFixed(1) : x.toFixed(2)) + u; return a >= 1e12 ? f(a / 1e12, 'T') : a >= 1e9 ? f(a / 1e9, 'B') : a >= 1e6 ? f(a / 1e6, 'M') : s + a.toFixed(0); };
  const day = (s, o = {month: 'short', day: 'numeric', year: 'numeric'}) => new Date(s + 'T12:00:00Z').toLocaleDateString('en-US', {...o, timeZone: 'UTC'});
  const month = s => day(s + '-15', {month: 'long', year: 'numeric'});
  function ticks(lo, hi, n = 3) { const span = hi - lo || 1, raw = span / n, p = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map(k => k * p).find(k => k >= raw); const out = []; for (let v = Math.ceil(lo / step) * step; v <= hi + step * 1e-6; v += step) out.push(Math.abs(v) < step * 1e-6 ? 0 : v); return out; }
  function frame(host, label, h) { host.replaceChildren(); host.classList.add('chart'); const w = Math.max(240, host.clientWidth || 480); const s = svg('svg', {viewBox: `0 0 ${w} ${h}`, width: w, height: h, role: 'img', 'aria-label': label}); const tip = el('div', 'tip'); tip.hidden = true; host.append(s, tip); return {s, tip, w}; }
  function place(host, tip, x, w, lines) { tip.replaceChildren(...lines.map((t, i) => el(i ? 'span' : 'strong', '', t))); tip.hidden = false; const tw = tip.offsetWidth; tip.style.left = Math.max(0, Math.min(w - tw, x - tw / 2)) + 'px'; }
  function line(host, pts, o) {
    pts = pts.filter(p => ok(p[1])); if (pts.length < 2) { host.replaceChildren(el('p', 'none', 'Not enough data to draw.')); return; }
    const H = o.height || 190, {s, tip, w} = frame(host, o.label, H), L = o.left ?? 46, R = o.right ?? 12, T = 14, B = 24, vals = pts.map(p => p[1]).concat(o.ref ? [o.ref.value] : [], o.zero ? [0] : []);
    let lo = Math.min(...vals), hi = Math.max(...vals); const pad = (hi - lo || 1) * .08; lo -= o.zero && lo === 0 ? 0 : pad; hi += pad;
    const x = i => L + i / (pts.length - 1) * (w - L - R), y = v => T + (hi - v) / (hi - lo) * (H - T - B);
    for (const t of ticks(lo, hi)) { s.append(svg('line', {x1: L, x2: w - R, y1: y(t), y2: y(t), class: t === 0 ? 'axis' : 'grid'}), svg('text', {x: L - 8, y: y(t) + 4, 'text-anchor': 'end', class: 'tick'}, o.fmt(t, true))); }
    const d = pts.map((p, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p[1]).toFixed(1)).join('');
    const base = o.zero ? y(0) : H - B;
    s.append(svg('path', {d: d + `L${x(pts.length - 1)} ${base}L${x(0)} ${base}Z`, class: 'area ' + (o.tone || '')}), svg('path', {d, class: 'line ' + (o.tone || '')}));
    if (o.ref) { const ry = y(o.ref.value); s.append(svg('line', {x1: L, x2: w - R, y1: ry, y2: ry, class: 'ref'}), svg('text', {x: L + 4, y: ry < T + 16 ? ry + 14 : ry - 6, class: 'reflabel'}, o.ref.name)); }
    const last = pts.length - 1; s.append(svg('circle', {cx: x(last), cy: y(pts[last][1]), r: 4.5, class: 'dot ' + (o.tone || '')}));
    s.append(svg('text', {x: L, y: H - 6, class: 'tick'}, day(pts[0][0], {month: 'short', year: 'numeric'})), svg('text', {x: w - R, y: H - 6, 'text-anchor': 'end', class: 'tick'}, day(pts[last][0], o.dayEnd ? undefined : {month: 'short', year: 'numeric'})));
    const cur = svg('g', {class: 'cursor', visibility: 'hidden'}), cl = svg('line', {y1: T, y2: H - B}), cd = svg('circle', {r: 4.5}); cur.append(cl, cd); s.append(cur);
    s.addEventListener('pointermove', e => { const r = s.getBoundingClientRect(), i = Math.max(0, Math.min(last, Math.round(((e.clientX - r.left) * w / r.width - L) / (w - L - R) * last))), px = x(i); cl.setAttribute('x1', px); cl.setAttribute('x2', px); cd.setAttribute('cx', px); cd.setAttribute('cy', y(pts[i][1])); cur.setAttribute('visibility', 'visible'); place(host, tip, px, w, [o.fmt(pts[i][1]), day(pts[i][0])]); });
    s.addEventListener('pointerleave', () => { tip.hidden = true; cur.setAttribute('visibility', 'hidden'); });
  }
  /* rows: [label, value, detail]. One color per meaning: 'sales', or up/down by sign. */
  function columns(host, rows, o) {
    rows = rows.filter(r => ok(r[1])); if (!rows.length) { host.replaceChildren(el('p', 'none', 'Nothing published yet.')); return; }
    const H = o.height || 170, {s, tip, w} = frame(host, o.label, H), L = o.left ?? 46, R = 6, T = 20, B = 24; let lo = Math.min(0, ...rows.map(r => r[1])), hi = Math.max(0, ...rows.map(r => r[1])); if (lo < 0) lo -= (hi - lo) * (o.direct ? .16 : .05); hi = hi * 1.08 || Math.abs(lo) * .1 || 1;
    const y = v => T + (hi - v) / (hi - lo) * (H - T - B), band = (w - L - R) / rows.length, bw = Math.min(o.wide || 24, band - 4);
    if (!o.direct) for (const t of ticks(lo, hi, 2)) s.append(svg('line', {x1: L, x2: w - R, y1: y(t), y2: y(t), class: t === 0 ? 'axis' : 'grid'}), svg('text', {x: L - 8, y: y(t) + 4, 'text-anchor': 'end', class: 'tick'}, o.fmt(t, true)));
    rows.forEach((r, i) => {
      const v = r[1], cx = L + band * (i + .5), x0 = cx - bw / 2, y0 = y(0), y1 = y(v), k = Math.min(4, Math.abs(y1 - y0), bw / 2), q = v >= 0 ? 1 : -1;
      const p = `M${x0} ${y0}V${y1 + q * k}Q${x0} ${y1} ${x0 + k} ${y1}H${x0 + bw - k}Q${x0 + bw} ${y1} ${x0 + bw} ${y1 + q * k}V${y0}Z`, g = svg('g', {class: 'col'});
      g.append(svg('rect', {x: cx - band / 2, y: T, width: band, height: H - T - B, class: 'hit'}), svg('path', {d: p, class: 'bar ' + (o.tone || (v >= 0 ? 'up' : 'down'))}));
      if (o.direct) g.append(svg('text', {x: cx, y: v >= 0 ? y1 - 6 : y1 + 15, 'text-anchor': 'middle', class: 'val'}, o.fmt(v)));
      if (o.direct || i === 0 || i === rows.length - 1 || (rows.length > 6 && i === Math.floor(rows.length / 2))) g.append(svg('text', {x: cx, y: H - 6, 'text-anchor': i === rows.length - 1 && !o.direct ? 'end' : i === 0 && !o.direct ? 'start' : 'middle', dx: o.direct ? 0 : i === 0 ? -bw / 2 : i === rows.length - 1 ? bw / 2 : 0, class: 'tick'}, r[0]));
      g.addEventListener('pointerenter', () => place(host, tip, cx, w, [o.fmt(v), r[2] || r[0]])); g.addEventListener('pointerleave', () => { tip.hidden = true; }); s.append(g);
    });
    if (o.direct) s.append(svg('line', {x1: L, x2: w - R, y1: y(0), y2: y(0), class: 'axis'}));
  }
  /* The signature mark: where the price sits against fair value on one dollar scale. */
  function gap(price, value, side, o = {}) {
    const box = el('div', 'gap ' + side), max = Math.max(price, value) * 1.06, a = price / max * 100, b = value / max * 100;
    const track = el('div', 'gap-track'), fill = el('i', 'gap-fill'), p = el('i', 'gap-price'), v = el('i', 'gap-value');
    fill.style.left = Math.min(a, b) + '%'; fill.style.width = Math.abs(a - b) + '%'; p.style.left = a + '%'; v.style.left = b + '%'; track.append(fill, p, v); box.append(track);
    box.setAttribute('role', 'img'); box.setAttribute('aria-label', `Price ${usd(price)}, fair value ${usd(value)}`); return box;
  }
  root.Charts = Object.freeze({line, columns, gap, usd, pct, big, day, month, el, svg, ok});
})(typeof globalThis !== 'undefined' ? globalThis : this);
