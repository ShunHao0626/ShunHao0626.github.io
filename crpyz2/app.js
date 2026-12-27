(() => {
const D = window.DATA, S = D.summary, $ = id => document.getElementById(id);
const UP = '#f0604f', DN = '#5b86ff', BOHR = 0.529177210903;
const f = (x, n) => x.toFixed(n).replace('-', '−');

/* ---------- 3D structure ---------- */
const viewer = $3Dmol.createViewer('mol', {backgroundColor: '#1b1e22', antialias: true});
const REP = 2;
function xyz(s) {
  const L = [];
  for (let u = 0; u < REP; u++) for (let w = 0; w < REP; w++)
    s.xyz.forEach((r, i) => L.push(`${s.species[i]} ${r[0] + u * s.cell[0]} ${r[1] + w * s.cell[1]} ${r[2]}`));
  for (let u = 0; u <= REP; u++) for (let w = 0; w <= REP; w++)          // corner Cr atoms that close the outer rings
    if (u === REP || w === REP) L.push(`Cr ${u * s.cell[0]} ${w * s.cell[1]} ${s.xyz[0][2]}`);
  return `${L.length}\n\n${L.join('\n')}`;
}
const cubes = {};
function cube(state) {                       // periodic grid -> cube text for a REP x REP supercell
  if (cubes[state]) return cubes[state];
  const v = D.spin, [nx, ny, nz] = v.n, raw = Int8Array.from(atob(v.states[state]), c => c.charCodeAt(0));
  const a = D.structures.D4h.cell[0], h = a / nx / BOHR, PAD = 5, X = REP * nx + 1 + 2 * PAD, Y = REP * ny + 1 + 2 * PAD, out = [];
  out.push('spin density', state, `1 ${-PAD * h} ${-PAD * h} ${v.z0 / BOHR}`, `${X} ${h} 0 0`, `${Y} 0 ${h} 0`, `${nz} 0 0 ${v.dz / BOHR}`, '1 0 0 0 0');
  for (let i = 0; i < X; i++) for (let j = 0; j < Y; j++) {
    const row = [];
    for (let k = 0; k < nz; k++) row.push((raw[(((i - PAD + nx) % nx) * ny + (j - PAD + ny) % ny) * nz + k] * v.scale).toFixed(4));
    out.push(row.join(' '));
  }
  return cubes[state] = new $3Dmol.VolumeData(out.join('\n'), 'cube');
}
const STATES = {
  FiM1: 'Ground state. All Cr spins point up and all rings point down.',
  AFM: 'Neighbouring Cr spins alternate. Half of the rings point up.',
  FiM2: 'All Cr up. Rings alternate around each Cr atom.',
  FiM3: 'All Cr up. Rings alternate in rows.',
  FM: 'All spins parallel. This costs the most energy.'};
let state = 'FiM1', framed = false;
function draw() {
  const c2h = $('c2h').checked, s = D.structures[c2h ? 'C2h' : 'D4h'];
  viewer.removeAllModels(); viewer.removeAllShapes();
  viewer.addModel(xyz(s), 'xyz');
  const stick = {radius: 0.09};
  viewer.setStyle({}, {stick, sphere: {scale: 0.17}});
  [['Cr', '#c9962b', 0.3], ['N', '#8fb7ae', 0.2], ['C', '#7a6a5c', 0.2], ['H', '#d8d2cc', 0.16]].forEach(([elem, color, scale]) =>
    viewer.setStyle({elem}, {stick: {...stick, color}, sphere: {scale, color}}));
  if ($('showspin').checked && !c2h) {
    const iso = +$('iso').value, v = cube(state);
    viewer.addIsosurface(v, {isoval: iso, color: UP, opacity: 0.88, smoothness: 1});
    viewer.addIsosurface(v, {isoval: -iso, color: DN, opacity: 0.88, smoothness: 1});
  }
  if (!framed) { viewer.zoomTo(); viewer.rotate(-48, 'x'); viewer.rotate(12, 'z'); viewer.zoom(1.25); framed = true; }
  viewer.render();
  $('isov').textContent = (+$('iso').value).toFixed(2);
  $('stateinfo').textContent = c2h
    ? `The C2h isomer tilts opposite rings to the same side. It lies ${f(S.C2h_minus_D4h_eV_per_fu.relaxed_cell, 2)} eV per formula unit above the D4h structure.`
    : `${STATES[state]} Energy: ${state === 'FiM1' ? '0' : '+' + f(S.dE_eV_per_fu[state], 3)} eV per formula unit.`;
  ['iso', 'showspin'].forEach(i => $(i).disabled = c2h);
  $('states').querySelectorAll('button').forEach(b => b.disabled = c2h);
}
function segment(box, names, get, set) {
  names.forEach(n => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = n;
    b.onclick = () => { set(n); sync(); }; box.append(b);
  });
  const sync = () => [...box.children].forEach(b => b.setAttribute('aria-pressed', b.textContent === get()));
  sync();
}
segment($('states'), Object.keys(STATES), () => state, n => { state = n; draw(); });
$('iso').oninput = $('showspin').onchange = $('c2h').onchange = draw;
draw();

/* ---------- small SVG plots ---------- */
const NS = 'http://www.w3.org/2000/svg';
const el = (p, t, a, s) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (s != null) e.textContent = s; p.append(e); return e; };
function frame(box, W, H, m, x, y, xt, yt, xl, yl) {
  box.replaceChildren();
  const g = el(box, 'svg', {viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `${yl} against ${xl || 'wave vector'}`});
  const X = v => m.l + (v - x[0]) / (x[1] - x[0]) * (W - m.l - m.r), Y = v => H - m.b - (v - y[0]) / (y[1] - y[0]) * (H - m.t - m.b);
  xt.forEach(([v, s]) => { el(g, 'line', {x1: X(v), x2: X(v), y1: H - m.b, y2: H - m.b - 5, stroke: 'var(--ink)'}); el(g, 'text', {x: X(v), y: H - m.b + 18, 'text-anchor': 'middle'}, s); });
  yt.forEach(([v, s]) => { el(g, 'line', {x1: m.l, x2: m.l + 5, y1: Y(v), y2: Y(v), stroke: 'var(--ink)'}); el(g, 'text', {x: m.l - 8, y: Y(v) + 4, 'text-anchor': 'end'}, s); });
  el(g, 'text', {x: (m.l + W - m.r) / 2, y: H - 6, 'text-anchor': 'middle'}, xl);
  el(g, 'text', {transform: `translate(15 ${(m.t + H - m.b) / 2}) rotate(-90)`, 'text-anchor': 'middle'}, yl);
  const id = 'c' + Math.random().toString(36).slice(2);
  el(el(g, 'clipPath', {id}), 'rect', {x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b});
  el(g, 'rect', {x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b, fill: 'none', stroke: 'var(--ink)'});
  return {g, X, Y, body: el(g, 'g', {'clip-path': `url(#${id})`})};
}
const path = (P, xs, ys, a) => el(P.body, 'path', {d: xs.map((x, i) => (i ? 'L' : 'M') + P.X(x).toFixed(1) + ' ' + P.Y(ys[i]).toFixed(1)).join(''), fill: 'none', 'stroke-width': 1.8, ...a});

/* ---------- Monte Carlo ---------- */
{
  const W = 520, H = 330, m = {l: 54, r: 54, t: 12, b: 44}, T = D.mc.map(r => r[0]);
  const P = frame($('mc'), W, H, m, [0, 720], [0, 2.2], [0, 200, 400, 600].map(v => [v, v]), [0, .5, 1, 1.5, 2].map(v => [v, v.toFixed(1)]), 'Temperature (K)', 'Moment M (μB per formula unit)');
  const cy = c => (c - 1.8) / (4.6 - 1.8) * 2.2;
  [2, 3, 4].forEach(c => el(P.g, 'text', {x: W - m.r + 8, y: P.Y(cy(c)) + 4, style: `fill:${UP}`}, c));
  el(P.g, 'text', {transform: `translate(${W - 12} ${(H - 30) / 2}) rotate(90)`, 'text-anchor': 'middle', style: `fill:${UP}`}, 'Heat capacity Cv (kB per f.u.)');
  path(P, T, D.mc.map(r => cy(r[1])), {stroke: UP}); path(P, T, D.mc.map(r => r[2]), {stroke: 'var(--ink)', 'stroke-width': 2.4});
  const line = el(P.body, 'line', {y1: m.t, y2: H - m.b, stroke: 'var(--mute)', 'stroke-dasharray': '4 3'}), dot = el(P.body, 'circle', {r: 5, fill: 'var(--ink)'}), dot2 = el(P.body, 'circle', {r: 5, fill: UP});
  const at = (t, k) => { let i = T.findIndex(v => v >= t); if (i <= 0) return D.mc[0][k]; const w = (t - T[i - 1]) / (T[i] - T[i - 1]); return D.mc[i - 1][k] * (1 - w) + D.mc[i][k] * w; };
  const move = () => {
    const t = +$('temp').value, M = at(t, 2), C = at(t, 1);
    line.setAttribute('x1', P.X(t)); line.setAttribute('x2', P.X(t));
    dot.setAttribute('cx', P.X(t)); dot.setAttribute('cy', P.Y(M)); dot2.setAttribute('cx', P.X(t)); dot2.setAttribute('cy', P.Y(cy(C)));
    $('tv').textContent = `${t} K`; $('mcinfo').textContent = `At ${t} K the sheet keeps ${f(M, 2)} μB per formula unit, ${Math.round(M / 2 * 100)}% of its full moment.`;
  };
  $('temp').oninput = move; move();
  const A = S.Tc_K.with_anisotropy, B = S.Tc_K.no_anisotropy;
  $('tcnote').textContent = `The heat capacity peaks at ${A[0].toFixed(0)} ± ${A[1].toFixed(0)} K with my magnetic anisotropy and at ${B[0].toFixed(0)} ± ${B[1].toFixed(0)} K without it (40×40 cells). The errors are statistical; the choice of fit moves the peak by up to 5 K. The peak is broad, and M still falls with lattice size, so this is an estimate of the ordering scale and not a sharp transition temperature.`;
}

/* ---------- bands ---------- */
let func = 'HSE06';
function bands() {
  const b = D.bands[func], W = 520, H = 440, m = {l: 54, r: 12, t: 12, b: 34};
  const P = frame($('bands'), W, H, m, [0, 1], [-4, 3], b.ticks.map((t, i) => [t, 'ΓXMΓ'[i]]), [-4, -3, -2, -1, 0, 1, 2, 3].map(v => [v, f(v, 0)]), '', 'Energy from mid-gap (eV)');
  b.ticks.slice(1, 3).forEach(t => el(P.body, 'line', {x1: P.X(t), x2: P.X(t), y1: 0, y2: H, stroke: 'var(--line)'}));
  if ($('bup').checked) b.up.forEach(y => path(P, b.x, y, {stroke: UP}));
  if ($('bdn').checked) b.dn.forEach(y => path(P, b.x, y, {stroke: DN}));
  const gap = func === 'HSE06' ? S.HSE06.gap_eV : S.PBEU_gap_eV;
  const base = `${func}: direct gap of ${f(gap, 2)} eV at Γ, from a spin-down valence edge to a spin-up conduction edge.`;
  $('bandinfo').textContent = base;
  const mark = el(P.body, 'circle', {r: 5, fill: 'none', 'stroke-width': 2.5, visibility: 'hidden'}), svg = P.g;
  svg.onpointermove = e => {
    const r = svg.getBoundingClientRect(), px = (e.clientX - r.left) * W / r.width, py = (e.clientY - r.top) * H / r.height;
    let best = [18, null];
    [['up', UP, $('bup').checked], ['dn', DN, $('bdn').checked]].forEach(([s, c, on]) => on && b[s].forEach(y => y.forEach((v, i) => {
      const d = Math.hypot(P.X(b.x[i]) - px, P.Y(v) - py); if (d < best[0]) best = [d, [i, v, s, c]]; })));
    if (!best[1]) { mark.setAttribute('visibility', 'hidden'); $('bandinfo').textContent = base; return; }
    const [i, v, s, c] = best[1];
    mark.setAttribute('cx', P.X(b.x[i])); mark.setAttribute('cy', P.Y(v)); mark.setAttribute('stroke', c); mark.setAttribute('visibility', 'visible');
    $('bandinfo').textContent = `Spin ${s === 'up' ? 'up' : 'down'}, ${f(v, 2)} eV from mid-gap (${v < 0 ? 'occupied' : 'empty'}).`;
  };
  svg.onpointerleave = () => { mark.setAttribute('visibility', 'hidden'); $('bandinfo').textContent = base; };
}
segment($('func'), Object.keys(D.bands), () => func, n => { func = n; bands(); });
$('bup').onchange = $('bdn').onchange = bands; bands();

/* ---------- comparison ---------- */
const dE = S.dE_eV_per_fu, neb = S.NEB_barrier_eV_per_fu, exf = S.exfoliation_J_per_m2, pct = (a, b) => { const d = (a / b - 1) * 100; return (d >= 0 ? '+' : '−') + Math.abs(d).toFixed(1) + '%'; };
const num = (n, a, b, u, k) => [n, `${f(a, k)} ${u}`, `${f(b, k)} ${u}`, pct(a, b)];
[
  ['Ground state', 'ferrimagnetic, 2 μB per f.u.', 'ferrimagnetic, 2 μB per f.u.', 'same'],
  num('FM energy above ground state', dE.FM, .868, 'eV/f.u.', 3), num('AFM energy', dE.AFM, .350, 'eV/f.u.', 3),
  num('FiM2 energy', dE.FiM2, .393, 'eV/f.u.', 3), num('FiM3 energy', dE.FiM3, .406, 'eV/f.u.', 3),
  num('|J₁|, Cr to ring', 107.3, 108.4, 'meV', 1),
  num('Cv peak, with anisotropy', S.Tc_K.with_anisotropy[0], 342, 'K', 0),
  num('HSE06 gap', S.HSE06.gap_eV, 1.72, 'eV', 2),
  num('FM − AFM of [Cr(pyz)₄]²⁻, U = 3 eV', .855, .841, 'eV', 3),
  ['Imaginary phonons', 'none', 'none obvious', 'same'],
  ['Dynamics at 400 K, 9 ps, 3×3 cell', 'no broken bond (force field)', 'intact (DFT)', 'different method'],
  ['C2h above D4h, single layer', `${f(S.C2h_minus_D4h_eV_per_fu.relaxed_cell, 2)} eV/f.u.`, 'not given', '–'],
  ['C2h above D4h, bulk', '0.10 eV/f.u. (inferred LiCl model)', '0.69 eV/f.u.', 'not reproduced'],
  ...(neb != null ? [['C2h → D4h barrier', `${neb > .001 ? f(neb, 2) + ' eV/f.u.' : 'none'} (monolayer)`, '0.08 eV/f.u. (bulk)', 'different system']] : []),
  ...(exf ? [['Exfoliation energy', `${f(exf, 2)} J/m² (inferred LiCl model)`, '0.27 J/m²', 'different model']] : []),
].forEach(r => { const t = $('cmp').tBodies[0].insertRow(); r.forEach(c => t.insertCell().textContent = c); });

/* ---------- stability and limits ---------- */
$('nebbox').innerHTML = D.neb_path
  ? `<figure><img src="img/rotation_path.png?v=2" alt="Energy along the ring rotation path"><figcaption>Rotation path of the rings, C<sub>2h</sub> to D<sub>4h</sub>, for a single layer in the fixed D<sub>4h</sub> cell. The energy falls all the way, so this path has no barrier.</figcaption></figure>`
  : `<figure><img src="img/lattice_and_tilt.png" alt="Energy against lattice constant and ring tilt"><figcaption>The sheet relaxes to a = ${f(S.a_A, 3)} Å with rings tilted by about 44°.</figcaption></figure>`;
[
  exf ? `The exfoliation energy uses an ordered bulk model, Cr(pyz)₂·LiCl, with Li and Cl sites that I inferred. A less stable Li order gives ${f(S.exfoliation_line_model_J_per_m2, 2)} J/m². The real crystal has partly filled Li and Cl sites and THF, and its exact structure was not available to me.` : 'I did not reproduce the exfoliation energy, because the bulk crystal structure was not available to me.',
  `The 9 ps run at 400 K uses a machine-learned force field trained on my DFT data, while the paper uses DFT at every step. On five snapshots of the run its forces differ from DFT by ${f(S.MD.force_rmse_eV_per_A, 3)} eV/Å (root mean square). On a separate, not yet equilibrated DFT run the error rose to 0.125 eV/Å.`,
  'The doped bands use PBE+U, while the paper uses HSE06. The spin of the carriers does not depend on this choice; the gap does.',
  'In the fragment test, U = 2 to 5 eV deviates by 2 to 15% from the paper, and U = 6 eV by 20%.',
  'I did not reproduce the energy between the C2h and D4h isomers of the bulk crystal. My inferred model gives 0.10 eV/f.u., and the paper gives 0.69. The rotation path above refers to a single layer, so it does not test the bulk barrier of 0.08 eV/f.u.',
  `The magnetic easy axis points out of the plane in my calculation, by ${f(S.MAE_meV_per_cell['100'], 2)} meV per cell. The paper gives a similar size of the anisotropy but does not name the axis.`,
].forEach(t => { const li = document.createElement('li'); li.textContent = t; $('limits').append(li); });
})();
