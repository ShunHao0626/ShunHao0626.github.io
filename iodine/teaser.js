/* Replay of three 300 K trajectories of the iodine interstitial in FAPbI3 for the home page. Data: export.py. */
(() => {
const $ = i => document.getElementById(i), base = document.currentScript.src.replace(/[^/]*$/, '');
const cv = $('ioCv'), tr = $('ioTr'), slider = $('ioT'), cut = 3.6, flash = 260;   // Å, fs
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const rgb = v => { const e = document.createElement('i'); e.style.cssText = `display:none;color:var(${v})`; document.body.append(e); const c = getComputedStyle(e).color.match(/[\d.]+/g).slice(0, 3).map(Number); e.remove(); return c; };
const [ACC, HOT, SOFT, FAINT, RULE, BG] = ['--acc', '--acc2', '--soft', '--faint', '--rule', '--bg'].map(rgb);
const css = (c, a = 1) => `rgba(${c},${a})`, mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const PB = mix(BG, SOFT, 1), IO = [128, 108, 172], FACE = mix(BG, SOFT, .9), MOL = [122, 142, 122];
const AX = [0, 1, 2].flatMap(k => [-1, 1].map(q => [0, 1, 2].map(j => j === k ? q : 0)));
let all, R, t = 0, yaw = -.38, tilt = .26, playing = !calm, seen = false, running = false, last = 0, drag = null, wanted;

async function load(name) {
  wanted = name;
  document.querySelectorAll('#iodine [data-r]').forEach(b => b.setAttribute('aria-pressed', b.dataset.r === name));
  all ??= await (await fetch(base + 'data.json')).json();
  const m = all[name];
  m.x ??= new Int16Array(await (await fetch(base + name + '.bin')).arrayBuffer());
  if (wanted !== name) return;
  m.len = m.d.length;
  R = m; t = 0; slider.max = (R.len - 1) * R.step; if (calm) t = R.snaps[0].t; draw(); start();
}

const pos = (f, i) => {
  const a = Math.floor(f), b = Math.min(a + 1, R.len - 1), g = f - a;
  return [0, 1, 2].map(k => ((1 - g) * R.x[3 * (a * R.n + i) + k] + g * R.x[3 * (b * R.n + i) + k]) / 100);
};
function fit(c) {
  const w = c.clientWidth, h = c.clientHeight, r = devicePixelRatio || 1;
  if (c.width !== Math.round(w * r) || c.height !== Math.round(h * r)) { c.width = Math.round(w * r); c.height = Math.round(h * r); }
  const x = c.getContext('2d'); x.setTransform(r, 0, 0, r, 0, 0); x.clearRect(0, 0, w, h); return [x, w, h];
}
const near = () => R.snaps.reduce((a, s) => Math.abs(s.t - t) < Math.abs(a.t - t) ? s : a);

function crystal() {
  const [x, w, h] = fit(cv), k = Math.min(w, h) / 18.8, f = t / R.step, n = Math.round(f), L = R.cell, nI = R.pb + R.i, nC = nI + R.c;
  const cy = Math.cos(yaw), sy = Math.sin(yaw), ct = Math.cos(tilt), st = Math.sin(tilt), broken = R.d[n] > cut;
  const at = (i, p) => {
    const u = p[0] * cy + p[1] * sy, v = -p[0] * sy + p[1] * cy, z = v * ct + p[2] * st, s = 60 / (60 + z);
    return {i, p, z, s, X: w / 2 + u * k * s, Y: h / 2 - (p[2] * ct - v * st) * k * s, o: 0};
  };
  const far = (a, b) => Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1], a.p[2] - b.p[2]), copy = (p, q) => p.map((v, j) => v - L[j] * Math.round((v - q[j]) / L[j]));
  const fog = z => Math.max(.35, Math.min(1, .75 - z / 26)), items = [], io = new Map(), raw = [];
  const iodine = (i, p) => { const key = i + ',' + p.map((v, j) => Math.round((v - raw[i][j]) / L[j])); if (!io.has(key)) io.set(key, at(i, p)); return io.get(key); };
  for (let i = 0; i < nI; i++) raw.push(pos(f, i));
  const lead = raw.slice(0, R.pb).map((p, i) => at(i, p));

  // the PbI6 octahedra: for each Pb the best iodine in each of the six directions
  for (const a of lead) {
    a.o = 1; const best = AX.map(() => [.6, null]);
    for (let i = R.pb; i < nI; i++) {
      const p = copy(raw[i], a.p), v = p.map((q, j) => q - a.p[j]), d = Math.hypot(...v); if (d > 4.6) continue;
      const b = iodine(i, p); b.o = Math.max(b.o, Math.min(1, (4.6 - d) / .5));
      AX.forEach((e, j) => { const c = (v[0] * e[0] + v[1] * e[1] + v[2] * e[2]) / d; if (c > best[j][0]) best[j] = [c, b]; });
    }
    const c = best.map(b => b[1]);
    for (const q of c) if (q) items.push({z: (a.z + q.z) / 2, go: () => line(a, q, PB, .55 * fog(a.z), .13)});
    for (const i of [0, 1]) for (const j of [2, 3]) for (const l of [4, 5]) {
      const q = [c[i], c[j], c[l]]; if (!q.every(Boolean)) continue;
      const z = (q[0].z + q[1].z + q[2].z) / 3, o = Math.min(...q.map(b => b.o)) * fog(z);
      items.push({z, go: () => { x.beginPath(); q.forEach(b => x.lineTo(b.X, b.Y)); x.closePath(); x.fillStyle = css(FACE, .17 * o); x.fill(); x.strokeStyle = css(FACE, .24 * o); x.lineWidth = 1; x.stroke(); }});
    }
  }
  function line(a, b, c, o, r) { x.strokeStyle = css(c, o); x.lineWidth = k * r; x.beginPath(); x.moveTo(a.X, a.Y); x.lineTo(b.X, b.Y); x.stroke(); }

  // the FA molecules of the central cage and of the cages behind the box faces
  const N = []; for (let i = nC; i < R.n; i++) N.push(pos(f, i));
  for (let c = nI; c < nC; c++) {
    const p = pos(f, c), arms = N.filter(q => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < 1.8);
    for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) for (const d of [-1, 0, 1]) {
      const s = [a * L[0], b * L[1], d * L[2]], q = p.map((v, j) => v + s[j]);
      if (q.some((v, j) => Math.abs(v) > .6 * L[j]) || q.filter((v, j) => Math.abs(v) > .3 * L[j]).length > 1) continue;
      const C = at(c, q); if (C.z < -4) continue;
      const E = arms.map(e => at(0, e.map((v, j) => v + s[j]))), o = .9 * fog(C.z);
      items.push({z: C.z, go: () => { x.lineCap = 'round'; for (const e of E) line(C, e, MOL, o, .3); for (const e of [C, ...E]) { x.fillStyle = css(MOL, o); x.beginPath(); x.arc(e.X, e.Y, k * .33 * e.s, 0, 7); x.fill(); } x.lineCap = 'butt'; }});
    }
  }

  // of the periodic copies, use the middle iodine nearest to the centre and the copies nearest to it
  const tri = R.tri[n], mid = [...io.values()].filter(a => a.i === tri[0]).reduce((a, b) => Math.hypot(...b.p) < Math.hypot(...a.p) ? b : a, iodine(tri[0], copy(raw[tri[0]], [0, 0, 0])));
  const ends = [1, 2].map(j => iodine(tri[j], copy(raw[tri[j]], mid.p))), marked = new Set([mid, ...ends]); marked.forEach(a => a.o = 1);
  const s = near(), glow = calm ? +(Math.abs(s.t - t) < 40) : Math.max(0, 1 - (Math.abs(s.t - t) / flash) ** 2), P = [...lead, ...io.values()];
  const lit = new Map(Object.entries(s.w).map(([i, v]) => [P.filter(a => a.i === +i).reduce((a, b) => far(b, mid) < far(a, mid) ? b : a), v]));
  for (const b of ends) { const d = far(mid, b), o = Math.max(0, Math.min(1, (4.1 - d) / .6));
    items.push({z: Math.min(mid.z, b.z) - .1, go: () => { x.setLineDash(d > cut ? [k * .3, k * .3] : []); line(mid, b, HOT, o, .32); x.setLineDash([]); }}); }
  for (const a of P) items.push({z: a.z, go: () => {
    const hot = marked.has(a), c = hot ? HOT : a.i < R.pb ? PB : IO, r = k * a.s * (hot ? .85 : .55), q = hot ? 1 : fog(a.z), o = glow * Math.min(1, 2.6 * (lit.get(a) || 0));
    x.globalAlpha = a.o * (!hot && [...marked].some(b => a.z < b.z && Math.hypot(a.X - b.X, a.Y - b.Y) < 1.4 * k) ? .3 : 1);
    if (o > .02) { const g = x.createRadialGradient(a.X, a.Y, r * .6, a.X, a.Y, r * 3.4); g.addColorStop(0, css(ACC, o)); g.addColorStop(1, css(ACC, 0)); x.fillStyle = g; x.beginPath(); x.arc(a.X, a.Y, r * 3.4, 0, 7); x.fill(); }
    const flat = mix(BG, c, q * (hot && broken ? .75 : 1)), g = x.createRadialGradient(a.X - r * .35, a.Y - r * .4, r * .1, a.X, a.Y, r);
    g.addColorStop(0, css(mix(flat, [255, 255, 255], .35))); g.addColorStop(1, css(flat)); x.fillStyle = g; x.beginPath(); x.arc(a.X, a.Y, r, 0, 7); x.fill(); x.globalAlpha = 1;
  }});
  items.sort((a, b) => b.z - a.z).forEach(a => a.go());
}

function trace() {
  const [x, w, h] = fit(tr), end = 9600, X = v => 8 + (w - 16) * v / end, Y = d => 12 + (h - 34) * (4 - d) / 1.05, n = Math.round(t / R.step);
  x.font = '12px Inter,system-ui,sans-serif'; x.lineWidth = 1; x.strokeStyle = css(RULE); x.fillStyle = css(SOFT);
  x.beginPath(); x.moveTo(8, h - 20); x.lineTo(w - 8, h - 20); x.stroke();
  for (let p = 0; p <= 9; p += 3) { x.textAlign = p ? 'center' : 'left'; x.fillText(p === 9 ? '9 ps' : p, X(p * 1000), h - 5); }
  x.setLineDash([4, 4]); x.strokeStyle = css(FAINT); x.beginPath(); x.moveTo(8, Y(cut)); x.lineTo(w - 8, Y(cut)); x.stroke(); x.setLineDash([]);
  x.textAlign = 'left'; x.fillText('broken above 3.6 Å', 8, Y(cut) - 6);
  for (const [upto, a] of [[R.len - 1, .3], [n, 1]]) {
    x.lineWidth = 1.6; x.lineJoin = 'round';
    for (let i = 0; i < upto; i++) { x.strokeStyle = css(R.d[i] > cut ? HOT : SOFT, a); x.beginPath(); x.moveTo(X(i * R.step), Y(R.d[i])); x.lineTo(X((i + 1) * R.step), Y(R.d[i + 1])); x.stroke(); }
  }
  for (const s of R.snaps) { x.beginPath(); x.arc(X(s.t), h - 20, 4, 0, 7); x.fillStyle = css(s.share >= 50 ? ACC : BG); x.fill(); x.strokeStyle = css(ACC); x.lineWidth = 1.5; x.stroke(); }
  x.fillStyle = css(HOT); x.beginPath(); x.arc(X(n * R.step), Y(R.d[n]), 4.5, 0, 7); x.fill();
}

function draw() {
  if (!R || !cv.clientWidth) return;
  const n = Math.round(t / R.step), s = near();
  crystal(); trace(); slider.value = t;
  $('ioOut').textContent = `${(t / 1000).toFixed(1)} ps`;
  $('ioD').textContent = `${R.d[n].toFixed(2)} Å, ${R.d[n] > cut ? 'broken' : 'bonded'}`;
  $('ioS').textContent = `${s.share}% at ${(s.t / 1000).toFixed(1)} ps`;
  $('ioPlay').textContent = playing ? 'Pause' : 'Play';
}
function tick(now) {
  if (!seen || !cv.offsetParent || !(playing || drag)) { running = false; return; }
  const dt = Math.max(0, Math.min(60, now - last)); last = now;
  if (playing && !drag) yaw += dt * 6e-5;
  if (playing) t = (t + dt * .22) % ((R.len - 1) * R.step);
  draw(); requestAnimationFrame(tick);
}
const start = () => { if (R && !running && seen) { running = true; last = performance.now(); requestAnimationFrame(tick); } };
new ResizeObserver(draw).observe(cv);
new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; start(); }).observe(cv);
slider.oninput = () => { playing = false; t = +slider.value; draw(); };
$('ioPlay').onclick = () => { playing = !playing; draw(); start(); };
cv.onpointerdown = e => { drag = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); start(); };
cv.onpointermove = e => { if (!drag) return; yaw += (e.clientX - drag[0]) * .008; tilt = Math.max(-1.2, Math.min(1.2, tilt + (e.clientY - drag[1]) * .008)); drag = [e.clientX, e.clientY]; };
cv.onpointerup = cv.onpointercancel = () => { drag = null; draw(); };
tr.onclick = e => { const b = tr.getBoundingClientRect(); t = Math.max(0, Math.min((R.len - 1) * R.step, (e.clientX - b.left - 8) / (b.width - 16) * 9600)); playing = false; draw(); };
document.querySelectorAll('#iodine [data-r]').forEach(b => b.onclick = () => load(b.dataset.r));
load('xy_1');
})();
