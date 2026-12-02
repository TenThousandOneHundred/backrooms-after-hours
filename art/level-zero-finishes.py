"""Rebuild the three original seamless Level 0 surface maps (NumPy and Pillow)."""
from pathlib import Path

import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parents[1] / 'public' / 'surfaces'
SIZE = 512
rng = np.random.default_rng(1948)
y, x = np.mgrid[:SIZE, :SIZE]


def noise(cols, rows):
    """Periodic cubic value noise without a seam at the edges of the sheet."""
    field = rng.normal(size=(rows, cols))
    u, v = x * cols / SIZE, y * rows / SIZE
    i, j = u.astype(int), v.astype(int)
    u, v = u % 1, v % 1
    u, v = u*u*(3-2*u), v*v*(3-2*v)
    left = field[j, i]*(1-v) + field[(j+1) % rows, i]*v
    right = field[j, (i+1) % cols]*(1-v) + field[(j+1) % rows, (i+1) % cols]*v
    return left*(1-u) + right*u


def write(name, base, relief):
    pixels = np.clip(np.array(base) + relief[:, :, None], 0, 255).astype('uint8')
    Image.fromarray(pixels).save(OUT / ('office-' + name + '.webp'), quality=92, method=6)


# A two-drop print with pointed, nested leaves and very fine vertical pinstripes.
# The ink wears discontinuously along the grain of the stock.
column = x // 64
u = x % 64 - 32
v = (y + (column % 2)*32) % 128
point = v - 21 - np.abs(u) * 1.35
leaf = np.maximum(0, 1 - np.abs(point) / 18) * np.clip(1-np.abs(u)/20, 0, 1)
vein = np.maximum(0, 1-np.abs(point-3)/2)
ink = np.clip(.72 + .30*noise(96, 14) + .16*noise(64, 64), 0, 1)
stripe = np.exp(-((np.abs(u)-26)/1.5)**2) + .52*np.exp(-((np.abs(u)-21)/1.2)**2)
paper = 2.4*noise(12, 8) + 1.8*noise(80, 20) + rng.normal(0, 1.8, x.shape)
write('paper', [219, 198, 131], paper - ink*(19*leaf+3*vein+7*stripe))

# Short, densely packed tufts with flattened and darker areas from moisture.
nap = 4.1*noise(212, 256) + 5.7*rng.normal(size=x.shape) + 2*np.sin(y*np.pi/2)
wear = 2.1*noise(8, 9) + 1.6*noise(32, 28)
write('carpet', [202, 182, 122], nap + wear)

# The panel edges are a physical .6 x 1.2 metre grid when this sheet spans 2.4m.
edge_x, edge_y = x % 128, y % 256
edge = (edge_x < 4) | (edge_y < 4)
lip = (edge_x == 4) | (edge_y == 4)
fissure = np.maximum(0, noise(96, 152)-.79) * 9
ceiling = 2.8*noise(16, 12) + rng.normal(0, 3.6, x.shape) - fissure
write('ceiling', [172, 139, 73], ceiling + 29*edge - 13*lip)
