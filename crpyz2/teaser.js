/* Interactive summary for the home page: a live Monte Carlo sheet, M(T), Cv(T) and the HSE06 bands. Needs data.js. */
(() => {
const D = window.DATA, box = document.getElementById('crpyz'), q = s => box.querySelector(s);
const UP = '#f0604f', DN = '#5b86ff', NS = 'http://www.w3.org/2000/svg';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const el = (p, t, a, s) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (s != null) e.textContent = s; p.append(e); return e; };

/* ---------- classical Heisenberg model, same lattice and constants as scripts/mc.c ---------- */
const kB = 0.0861733, J = [-107.298, -2.680, -20.606, -7.291], ANI = -0.0651;   // meV
function sheet(L) {
  const G = 4 * L, id = new Int32Array(G * G).fill(-1), px = [], py = [];
  for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) {
    const a = x % 4, b = y % 4;
    if ((!a && !b) || (a === 2 && b === 2) || (a % 2 && b % 2)) { id[y * G + x] = px.length; px.push(x); py.push(y); }
  }
  const N = px.length, at = (x, y) => id[((y + G) % G) * G + (x + G) % G];
  const S = px.map(x => x % 2 ? .5 : 2), nb = new Int32Array(8 * N), w = new Float64Array(8 * N), s = new Float64Array(3 * N);
  for (let i = 0; i < N; i++) {
    let c = 0; const add = (j, k) => { nb[8 * i + c] = j; w[8 * i + c++] = J[k] * S[i] * S[j]; };
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      const j = at(px[i] + a, py[i] + b);
      if (j >= 0) { add(j, 0); add(at(px[i] + 2 * a, py[i] + 2 * b), S[i] > 1 ? 1 : 3); }
    }
    if (S[i] < 1) for (const [a, b] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) add(at(px[i] + a, py[i] + b), 2);
    s[3 * i + 2] = S[i] > 1 ? 1 : -1;
  }
  const sweep = T => {
    const B = 1 / (kB * T);
    for (let i = 0; i < N; i++) {
      let hx = 0, hy = 0, hz = 0;
      for (let k = 8 * i; k < 8 * i + 8; k++) { const j = 3 * nb[k]; hx += w[k] * s[j]; hy += w[k] * s[j + 1]; hz += w[k] * s[j + 2]; }
      const h = Math.hypot(hx, hy, hz) + 1e-12, x = B * h, u = Math.random();
      hx /= h; hy /= h; hz /= h;
      const c = Math.max(-1, Math.min(1, 1 + Math.log(u + (1 - u) * Math.exp(-2 * x)) / x)), r = Math.sqrt(1 - c * c), p = 2 * Math.PI * Math.random();
      let ax = hy, ay = -hx, az = 0;
      if (Math.abs(hz) > .9) { ax = 0; ay = hz; az = -hy; }
      const n = Math.hypot(ax, ay, az); ax /= n; ay /= n; az /= n;
      const cp = r * Math.cos(p), sp = r * Math.sin(p);
      const X = c * hx + cp * ax + sp * (hy * az - hz * ay), Y = c * hy + cp * ay + sp * (hz * ax - hx * az), Z = c * hz + cp * az + sp * (hx * ay - hy * ax);
      if (S[i] > 1 && Math.random() >= Math.exp(-B * 4 * ANI * (Z * Z - s[3 * i + 2] ** 2))) continue;
      s[3 * i] = X; s[3 * i + 1] = Y; s[3 * i + 2] = Z;
    }
  };
  const moment = () => { const M = [0, 0, 0]; for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) M[k] += 2 * S[i] * s[3 * i + k]; return M; };
  return {G, N, S, px, py, s, sweep, moment, fu: 2 * L * L};
}
if (typeof module !== 'undefined') { module.exports = sheet; return; }

/* ---------- plots ---------- */
function frame(host, W, H, m, x, y, xt, yt, xl, yl, label) {
  const g = el(host, 'svg', {viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': label, style: 'width:100%;height:auto;display:block;font-size:13px;fill:var(--soft)'});
  const X = v => m.l + (v - x[0]) / (x[1] - x[0]) * (W - m.l - m.r), Y = v => H - m.b - (v - y[0]) / (y[1] - y[0]) * (H - m.t - m.b);
  xt.forEach(([v, s]) => el(g, 'text', {x: X(v), y: H - m.b + 19, 'text-anchor': 'middle'}, s));
  yt.forEach(([v, s]) => { el(g, 'line', {x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v), stroke: 'var(--rule)'}); el(g, 'text', {x: m.l - 8, y: Y(v) + 4, 'text-anchor': 'end'}, s); });
  el(g, 'text', {x: (m.l + W - m.r) / 2, y: H - 4, 'text-anchor': 'middle'}, xl);
  el(g, 'text', {transform: `translate(13 ${(m.t + H - m.b) / 2}) rotate(-90)`, 'text-anchor': 'middle'}, yl);
  return {g, X, Y, line: (xs, ys, a) => el(g, 'path', {d: xs.map((v, i) => (i ? 'L' : 'M') + X(v).toFixed(1) + ' ' + Y(Math.max(y[0], Math.min(y[1], ys[i]))).toFixed(1)).join(''), fill: 'none', 'stroke-width': 2, 'stroke-linejoin': 'round', ...a})};
}
const mc = D.mc, Ts = mc.map(r => r[0]), cy = c => (c - 1.8) / 2.8 * 2.2;
const P = frame(q('.cr-mt'), 480, 300, {l: 46, r: 52, t: 14, b: 42}, [0, 700], [0, 2.2], [0, 200, 400, 600].map(v => [v, v]), [0, 1, 2].map(v => [v, v]), 'Temperature (K)', 'Moment (μB per formula unit)', 'Calculated moment and heat capacity against temperature');
[2, 3, 4].forEach(c => el(P.g, 'text', {x: 434, y: P.Y(cy(c)) + 4, style: `fill:${UP}`}, c));
el(P.g, 'text', {transform: 'translate(464 136) rotate(90)', 'text-anchor': 'middle', style: `fill:${UP}`}, 'Heat capacity (kB)');
P.line(Ts, mc.map(r => cy(r[1])), {stroke: UP}); P.line(Ts, mc.map(r => r[2]), {stroke: 'var(--ink)', 'stroke-width': 2.4});
const cursor = el(P.g, 'line', {y1: 14, y2: 258, stroke: 'var(--soft)', 'stroke-dasharray': '4 4'}), dot = el(P.g, 'circle', {r: 6, fill: 'var(--acc2)', stroke: 'var(--bg)', 'stroke-width': 2});

{ const b = D.bands.HSE06, gap = D.summary.HSE06.gap_eV;
  const B = frame(q('.cr-bands'), 480, 330, {l: 46, r: 14, t: 10, b: 30}, [0, 1], [-2, 2], b.ticks.map((t, i) => [t, 'ΓXMΓ'[i]]), [-2, -1, 0, 1, 2].map(v => [v, String(v).replace('-', '−')]), '', 'Energy from mid-gap (eV)', 'HSE06 band structure with a gap of 1.71 eV');
  b.ticks.slice(1, 3).forEach(t => el(B.g, 'line', {x1: B.X(t), x2: B.X(t), y1: 10, y2: 300, stroke: 'var(--rule)'}));
  el(B.g, 'rect', {x: 46, width: 420, y: B.Y(gap / 2), height: B.Y(-gap / 2) - B.Y(gap / 2), fill: 'var(--acc2)', opacity: .1});
  const clip = 'cr' + Math.random().toString(36).slice(2); el(el(B.g, 'clipPath', {id: clip}), 'rect', {x: 46, y: 10, width: 420, height: 290});
  [[b.up, UP], [b.dn, DN]].forEach(([set, stroke]) => set.filter(y => y.some(v => Math.abs(v) < 2)).forEach(y =>
    el(B.g, 'path', {d: b.x.map((x, i) => (i ? 'L' : 'M') + B.X(x).toFixed(1) + ' ' + B.Y(y[i]).toFixed(1)).join(''), fill: 'none', stroke, 'stroke-width': 2, 'clip-path': `url(#${clip})`})));
  el(B.g, 'text', {x: 256, y: B.Y(0) + 6, 'text-anchor': 'middle', style: 'font-size:18px;fill:var(--ink)'}, `${gap.toFixed(2)} eV gap`);
}

/* ---------- live sheet ---------- */
const M = sheet(8), cv = q('canvas'), cx = cv.getContext('2d'), slider = q('input'), out = q('output');
let T = +slider.value, avg = 2, axis = [0, 0, 1], size = 0;
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), A = rgb(UP), Z = rgb(DN), MID = [92, 98, 106];
const tint = p => { const c = p > 0 ? A : Z, t = Math.min(1, Math.abs(p) ** .7); return `rgb(${MID.map((m, i) => Math.round(m + (c[i] - m) * t))})`; };
function paint() {
  if (!size) return;
  const k = size / M.G, e = Math.abs(axis[0]) < .8 ? [1, 0, 0] : [0, 1, 0], d = e[0] * axis[0] + e[1] * axis[1];
  let f = e.map((v, i) => v - d * axis[i]); const n = Math.hypot(...f); f = f.map(v => v / n);
  cx.clearRect(0, 0, size, size); cx.lineCap = 'round';
  for (let i = 0; i < M.N; i++) {
    const s = M.s, j = 3 * i, up = s[j] * axis[0] + s[j + 1] * axis[1] + s[j + 2] * axis[2], side = s[j] * f[0] + s[j + 1] * f[1] + s[j + 2] * f[2];
    const big = M.S[i] > 1, l = k * (big ? 1.15 : .62), x = (M.px[i] + .5) * k, y = (M.py[i] + .5) * k, dx = side * l, dy = -up * l, a = Math.atan2(dy, dx), h = k * (big ? .75 : .45) * Math.hypot(up, side);
    cx.strokeStyle = cx.fillStyle = tint(up); cx.lineWidth = big ? k * .3 : k * .17;
    cx.beginPath(); cx.moveTo(x - dx, y - dy); cx.lineTo(x + dx * .7, y + dy * .7); cx.stroke();
    cx.beginPath(); cx.moveTo(x + dx, y + dy); cx.lineTo(x + dx - h * Math.cos(a - .6), y + dy - h * Math.sin(a - .6)); cx.lineTo(x + dx - h * Math.cos(a + .6), y + dy - h * Math.sin(a + .6)); cx.fill();
  }
}
function measure() {
  const m = M.moment(), n = Math.hypot(...m) || 1;
  avg += (n / M.fu - avg) * .03;
  axis = axis.map((v, i) => v + (m[i] / n - v) * .08); const r = Math.hypot(...axis) || 1; axis = axis.map(v => v / r);
}
function show() {
  out.textContent = `${T} K · ${T - 273} °C`.replace('-', '−');
  cursor.setAttribute('x1', P.X(T)); cursor.setAttribute('x2', P.X(T));
  dot.setAttribute('cx', P.X(T)); dot.setAttribute('cy', P.Y(avg));
  q('.cr-now').textContent = `This small sheet now keeps ${avg.toFixed(1)} of its 2 μB per formula unit.`;
}
let seen = false, frameNo = 0, running = false;
function tick() {
  if (!seen || !cv.offsetParent) { running = false; return; }
  M.sweep(T); measure(); paint(); if (++frameNo % 6 === 0) show();
  requestAnimationFrame(tick);
}
const start = () => { if (!calm && !running && seen) { running = true; requestAnimationFrame(tick); } };
const jump = () => { if (calm) { for (let i = 0; i < 250; i++) { M.sweep(T); measure(); } paint(); } show(); };
new ResizeObserver(() => { const w = cv.clientWidth, r = devicePixelRatio || 1; if (!w) return; size = w; cv.width = cv.height = w * r; cx.setTransform(r, 0, 0, r, 0, 0); paint(); }).observe(cv);
new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; start(); }).observe(cv);
slider.oninput = () => { T = +slider.value; jump(); };
box.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { slider.value = T = +b.dataset.t; jump(); });
jump();
})();
