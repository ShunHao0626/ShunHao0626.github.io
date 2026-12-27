/* Live Heisenberg sheet of Cr(pyz)2 for the home page. Same lattice and constants as scripts/mc.c. */
(() => {
const kB = 0.0861733, J = [-107.298, -2.680, -20.606, -7.291], ANI = -0.0651;   // meV
function sheet(Lx, Ly) {
  const W = 4 * Lx, H = 4 * Ly, id = new Int32Array(W * H).fill(-1), px = [], py = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const a = x % 4, b = y % 4;
    if ((!a && !b) || (a === 2 && b === 2) || (a % 2 && b % 2)) { id[y * W + x] = px.length; px.push(x); py.push(y); }
  }
  const N = px.length, at = (x, y) => id[((y + H) % H) * W + (x + W) % W];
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
  const sweep = (T, spot) => {                 // heat bath; spot = [x, y] adds a hot area
    for (let i = 0; i < N; i++) {
      const t = spot ? T + 1500 * Math.exp(-((px[i] - spot[0]) ** 2 + (py[i] - spot[1]) ** 2) / 18) : T, B = 1 / (kB * t);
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
  return {W, H, N, S, px, py, s, sweep, moment, fu: 2 * Lx * Ly};
}
if (typeof module !== 'undefined') { module.exports = sheet; return; }

const $ = i => document.getElementById(i), cv = $('crCv'), cx = cv.getContext('2d'), slider = $('crT');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const rgb = v => { const e = document.createElement('i'); e.style.cssText = `display:none;color:var(${v})`; document.body.append(e); const c = getComputedStyle(e).color.match(/[\d.]+/g).slice(0, 3).map(Number); e.remove(); return c; };
const UP = rgb('--acc2'), DN = rgb('--acc'), MID = [84, 90, 98];
const tint = p => { const c = p > 0 ? UP : DN, t = Math.abs(p) ** .7; return `rgb(${MID.map((m, i) => Math.round(m + (c[i] - m) * t))})`; };
let M, k = 0, T = +slider.value, avg = 2, axis = [0, 0, 1], spot = null, seen = false, running = false, n = 0;

function paint() {
  if (!k) return;
  const e = Math.abs(axis[0]) < .8 ? [1, 0, 0] : [0, 1, 0], d = e[0] * axis[0] + e[1] * axis[1];
  let f = e.map((v, i) => v - d * axis[i]); const q = Math.hypot(...f); f = f.map(v => v / q);
  cx.clearRect(0, 0, (M.W + 1) * k, (M.H + 1) * k); cx.lineCap = 'round';
  for (let i = 0; i < M.N; i++) {
    const j = 3 * i, s = M.s, up = s[j] * axis[0] + s[j + 1] * axis[1] + s[j + 2] * axis[2], side = s[j] * f[0] + s[j + 1] * f[1] + s[j + 2] * f[2];
    const big = M.S[i] > 1, l = k * (big ? 1.1 : .6), x = (M.px[i] + 1) * k, y = (M.py[i] + 1) * k, dx = side * l, dy = -up * l, a = Math.atan2(dy, dx), h = k * (big ? .75 : .45) * Math.hypot(up, side);
    cx.strokeStyle = cx.fillStyle = tint(up); cx.lineWidth = k * (big ? .28 : .16);
    cx.beginPath(); cx.moveTo(x - dx, y - dy); cx.lineTo(x + dx * .7, y + dy * .7); cx.stroke();
    cx.beginPath(); cx.moveTo(x + dx, y + dy); cx.lineTo(x + dx - h * Math.cos(a - .6), y + dy - h * Math.sin(a - .6)); cx.lineTo(x + dx - h * Math.cos(a + .6), y + dy - h * Math.sin(a + .6)); cx.fill();
  }
}
function step() {
  M.sweep(T, spot);
  const m = M.moment(), q = Math.hypot(...m) || 1;
  avg += (q / M.fu - avg) * .03;
  axis = axis.map((v, i) => v + (m[i] / q - v) * .08); const r = Math.hypot(...axis) || 1; axis = axis.map(v => v / r);
}
function show() { $('crOut').textContent = `${T} K`; $('crM').textContent = `${Math.round(avg / 2 * 100)}%`; }
function tick() {
  if (!seen || !cv.offsetParent) { running = false; return; }
  step(); paint(); if (++n % 10 === 0) show();
  requestAnimationFrame(tick);
}
const start = () => { if (!calm && !running && seen) { running = true; requestAnimationFrame(tick); } };
const jump = () => { T = +slider.value; if (calm) { for (let i = 0; i < 250; i++) step(); paint(); } show(); };
new ResizeObserver(() => {
  const w = cv.clientWidth, r = devicePixelRatio || 1; if (!w) return;
  const Lx = w < 560 ? 7 : 13, Ly = 5;
  if (!M || M.W !== 4 * Lx) { M = sheet(Lx, Ly); for (let i = 0; i < 150; i++) step(); }
  k = w / (M.W + 1); const h = (M.H + 1) * k; cv.style.height = h + 'px'; cv.width = w * r; cv.height = h * r; cx.setTransform(r, 0, 0, r, 0, 0); paint(); show();
}).observe(cv);
new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; start(); }).observe(cv);
slider.oninput = jump;
cv.onpointermove = cv.onpointerdown = e => { const b = cv.getBoundingClientRect(); spot = [(e.clientX - b.left) / k - 1, (e.clientY - b.top) / k - 1]; };
cv.onpointerleave = cv.onpointercancel = () => { spot = null; };
document.querySelectorAll('#crpyz [data-t]').forEach(b => b.onclick = () => { slider.value = b.dataset.t; jump(); });
})();
