/* Relaxed Fe3GaTe2 / WSe2 / Fe3GaTe2 junction, with and without an extra iron atom. Data: export.py. */
(() => {
const cv = document.getElementById('fgtCv'), base = document.currentScript.src.replace(/[^/]*$/, ''), buttons = document.querySelectorAll('#fgt [data-s]');
const LOOK = {Fe: [[225, 154, 128], .62], Te: [[112, 146, 186], .8], Ga: [[122, 158, 128], .62], W: [[176, 182, 190], .7], Se: [[206, 184, 112], .62]}, BG = [27, 30, 34];
const BOND = {FeTe: 2.9, TeFe: 2.9, WSe: 2.8, SeW: 2.8}, mix = (a, b, t) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t))})`;
let all, atoms, bonds, yaw = .12, tilt = .1, drag = null;

function choose(name) {
  buttons.forEach(b => b.setAttribute('aria-pressed', b.dataset.s === name));
  atoms = all[name].map(([e, x, y, z, extra]) => ({e, x, y, z, extra})); bonds = [];
  atoms.forEach((a, i) => atoms.slice(i + 1).forEach(b => { if (Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < (BOND[a.e + b.e] || 0)) bonds.push([a, b]); }));
  draw();
}
function draw() {
  const w = cv.clientWidth, h = cv.clientHeight, r = devicePixelRatio || 1; if (!atoms || !w) return;
  cv.width = Math.round(w * r); cv.height = Math.round(h * r);
  const c = cv.getContext('2d'), k = Math.min(w / 29, h / 28), cy = Math.cos(yaw), sy = Math.sin(yaw), ct = Math.cos(tilt), st = Math.sin(tilt);
  c.scale(r, r);
  for (const a of atoms) {
    const v = -a.x * sy + a.y * cy, s = 70 / (70 + v * ct + a.z * st);
    a.d = v * ct + a.z * st; a.s = s; a.X = w / 2 + (a.x * cy + a.y * sy) * k * s; a.Y = h / 2 - (a.z * ct - v * st) * k * s; a.fog = Math.max(0, Math.min(.6, .28 + a.d / 26));
  }
  const items = bonds.map(([a, b]) => [Math.max(a.d, b.d) + .05, () => { c.strokeStyle = mix([130, 137, 146], BG, .3 + a.fog * .9); c.lineWidth = k * .16; c.beginPath(); c.moveTo(a.X, a.Y); c.lineTo(b.X, b.Y); c.stroke(); }]);
  for (const a of atoms) items.push([a.d, () => {
    const [col, size] = LOOK[a.e], R = k * size * a.s * (a.extra ? 1.2 : 1), f = a.extra ? 0 : a.fog, g = c.createRadialGradient(a.X - R * .35, a.Y - R * .4, R * .1, a.X, a.Y, R);
    g.addColorStop(0, mix(col.map(v => v + (255 - v) * .4), BG, f)); g.addColorStop(1, mix(col, BG, f)); c.fillStyle = g; c.beginPath(); c.arc(a.X, a.Y, R, 0, 7); c.fill();
  }]);
  items.sort((a, b) => b[0] - a[0]).forEach(i => i[1]());
  for (const a of atoms) if (a.extra) { c.strokeStyle = '#e3e5e8'; c.lineWidth = 1.5; c.beginPath(); c.arc(a.X, a.Y, k * 1.25, 0, 7); c.stroke(); }
}
cv.onpointerdown = e => { drag = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); };
cv.onpointermove = e => { if (!drag) return; yaw += (e.clientX - drag[0]) * .008; tilt = Math.max(-1.4, Math.min(1.4, tilt + (e.clientY - drag[1]) * .008)); drag = [e.clientX, e.clientY]; draw(); };
cv.onpointerup = cv.onpointercancel = () => { drag = null; };
new ResizeObserver(draw).observe(cv);
fetch(base + 'fgt.json').then(r => r.json()).then(d => { all = d; buttons.forEach(b => b.onclick = () => choose(b.dataset.s)); choose('extra'); });
})();
