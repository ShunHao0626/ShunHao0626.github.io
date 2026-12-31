"""Data of the iodine figure on the home page. Run in the project directory on the cluster:  python3 export.py OUT_DIR

For each run: OUT_DIR/RUN.bin has the Pb, I, C and N positions (int16, 0.01 A, one frame per 20 fs, periodic jumps removed) and
data.json has the 100 fs mean of the shortest I-I contact, the trimer of each frame and the hole weights of the HSE+SOC snapshots.
"""
import json, re, sys
from collections import Counter
from pathlib import Path
import numpy as np

RUNS = {"xy_2": range(1500, 9000, 1000), "xy_1": range(2000, 8500, 1000), "xy_5": range(1500, 9000, 1000)}  # fixed snapshot times
STEP, OUT = 20, Path(sys.argv[1])
OUT.mkdir(exist_ok=True)

def frames(run):
    f = []
    for x in sorted(Path("1.8_md", run).glob("seg_*/XDATCAR"), key=lambda p: int(p.parent.name[4:])):
        l = x.read_text().split("\n")
        cell = np.array([s.split() for s in l[2:5]], float)
        n = [int(s) for s in l[6].split()]
        for k in range(8, len(l) - sum(n), sum(n) + 1):
            f.append([s.split() for s in l[k:k + sum(n[:4])]])
    return cell, n, np.array(f, float)

def hole(run, t, n):
    d = Path("1.9_snapshots", f"{run}_{t}", "hse")
    ne = int(re.search(r"NELECT = (\d+)", (d / "INCAR").read_text()).group(1))
    b = next(b for b in re.split(r"\nband\s+", (d / "PROCAR").read_text(errors="ignore"))[1:] if int(b.split()[0]) == ne + 1)
    x = np.array([float(l.split()[-1]) for l in b.split("\n") if re.match(r"\s+\d+\s", l)][:97])
    return (x / x.sum())[:n]

data = {}
for run, times in RUNS.items():
    cell, (npb, ni, nc, *_), f = frames(run)
    f = f[0] + np.concatenate([[0 * f[0]], np.cumsum((d := np.diff(f, axis=0)) - np.round(d), axis=0)])
    f -= (f[:, :npb] - f[0, :npb]).mean(1)[:, None]  # remove the drift of the crystal
    d1, who = [], []
    for q in f[:, npb:npb + ni]:
        v = q[:, None] - q[None]
        r = np.linalg.norm((v - np.round(v)) @ cell, axis=2) + 99 * np.eye(len(q))
        near = np.sort(r, axis=1)[:, :2]
        i = int(near.sum(1).argmin())
        d1.append(near[i, 0]); who.append((i + npb, *(int(j) + npb for j in np.sort(np.argsort(r[i])[:2]))))
    at = range(0, len(f), STEP)
    win = [slice(max(0, t - 50), t + 50) for t in at]
    snaps = []
    for t in times:
        w = hole(run, t, npb + ni)
        snaps.append({"t": t, "share": round(100 * w[list(who[t - 1])].sum()), "w": {int(i): round(float(w[i]), 2) for i in np.flatnonzero(w >= .02)}})
    # the box shows whole octahedra: Pb planes at 1/4 and 3/4, with the trimer as close to the centre as possible
    u = f[:, :npb].mean(0); q = (u - np.round(2 * (u - u[0])) / 2).mean(0) + .25
    mid = np.array([x[w[0]] for x, w in zip(f, who)]); mid = np.angle(np.exp(2j * np.pi * mid).mean(0)) / (2 * np.pi)
    f -= q + np.round(2 * (mid - q)) / 2
    f -= np.round(f.mean(0))
    for k in range(2 * nc):  # keep each N next to its C
        i, c = npb + ni + nc + k, f[0, npb + ni:npb + ni + nc]
        v = c - f[0, i]
        f[:, i] += np.round(v)[np.linalg.norm((v - np.round(v)) @ cell, axis=1).argmin()]
    (f[::STEP] @ cell * 100).round().astype("<i2").tofile(OUT / f"{run}.bin")
    data[run] = {"cell": [round(float(cell[i, i]), 2) for i in range(3)], "pb": npb, "i": ni, "c": nc, "n": f.shape[1], "step": STEP, "ps": round(len(f) / 1000, 2),
                 "d": [round(float(np.mean(d1[s])), 2) for s in win], "tri": [Counter(who[s]).most_common(1)[0][0] for s in win], "snaps": snaps}
    print(run, len(f), "broken fs", int((np.convolve(d1, np.ones(100) / 100, "valid") > 3.6).sum()), [s["share"] for s in snaps])
(OUT / "data.json").write_text(json.dumps(data, separators=(",", ":")))
