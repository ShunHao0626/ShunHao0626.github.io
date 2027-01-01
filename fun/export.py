"""Write fgt.json from the relaxed junctions: python export.py <results/vasp folder>"""
import json, sys
from pathlib import Path
import numpy as np

HALF = (12.0, 5.2)   # Å, half width and half depth of the block that is shown


def block(path):
    L = path.read_text().split("\n")
    cell = np.array([l.split() for l in L[2:5]], float)
    kinds = [e for e, n in zip(L[5].split(), L[6].split()) for _ in range(int(n))]
    x = np.array([l.split()[:3] for l in L[8:8 + len(kinds)]], float)
    x[:, 2] -= np.round(x[:, 2])   # WSe2 in the middle
    out = []
    for e, f in zip(kinds, x):
        for a in range(-3, 4):
            for b in range(-3, 4):
                p = (f + [a, b, 0]) @ cell + [3.0, 0.3, 0]
                if -HALF[0] <= p[0] < HALF[0] and -HALF[1] <= p[1] < HALF[1]:
                    gap = e == "Fe" and abs(p[2]) < 5   # iron between WSe2 and the electrode
                    out.append([e, *(round(float(v), 2) for v in p), int(gap)])
    return out


root = Path(sys.argv[1])
data = {"clean": block(root / "wse2_large_P_relax/CONTCAR"), "extra": block(root / "wse2_large_interfaceFe_relax/CONTCAR")}
Path(__file__).with_name("fgt.json").write_text(json.dumps(data, separators=(",", ":")))
print({k: (len(v), sum(a[4] for a in v)) for k, v in data.items()})
