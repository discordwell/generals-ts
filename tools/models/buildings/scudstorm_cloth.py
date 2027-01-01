# What moves on the towers of the SCUD storm, a model of its own in the game: on the left one a cloth between four posts that breathes in the wind, on the mast of the right one a vane that turns. In the ruin the cloth lies in what is left of the tower.
from buildings.scud_parts import *

REPLACES = {'whole': ['ubscudstrm_a6'], 'damaged': ['ubscudstrm_da6'], 'ruin': ['ubscudstrm_ea6']}
BONES = {'PLANE23': (-54.38, 35, 22.68), 'MESH21': (-54.38, 39.08, 22.9), 'MESH23': (-54.38, 42.99, 23.65), 'MESH22': (-54.38, 46.34, 23.25)}          # one behind the other, from the front of the tower to its back
CLOTH = rgb(206, 124, 56)


def canvas(hurt):
    def paint(c):
        u, v = c.x + 54.5, c.y - 43; c.lay(c.all, CLOTH, .95); blotch(c, 1.16, .80, .16, 6); c.col = c.col * (1 + .3 * (cloud(c.P * V(1, .5, 1), .6, 3, 2) - .5))[:, None]; e = np.minimum(7.9 - np.abs(u), 7.4 - np.abs(v)); c.lay(band(.9, 1.7, e, .08), CREAM * .9); joints(c, (5.3, c.x, 1), dark=.16, wide=.2)
        for x, y, w, h, tone in ((3.4, -2.6, 1.7, 1.4, CREAM * .8), (-3.2, 3.6, 1.3, 1.6, BURNT * .8)): d = np.maximum(np.abs(u - x) - w, np.abs(v - y) - h); c.lay(step(.08, -.08, d), tone); c.lay(.5 * band(-.3, 0, d, .06), TIMBER)
        c.bare = c.all * .7; c.col = c.col * np.where(c.N[:, 2] > 0, 1, .62)[:, None]
        if hurt: q = np.hypot(u - 5.5, v + 5) / 4.6 + 1.1 * (cloud(c.P, .4, 9, 2) - .5); c.lay(step(1.5, .95, q), SOOT)
    return paint
def sheets(b, names, rest, corner, sag, seed=3, n=9, waves=.35, gone=None):
    """corner: f(u, v) -> height of the cloth's edge, u along X and v along Y from 0 to 1"""
    u, v = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, n), indexing='ij'); x, y = -62.3 + 15.8 * u, 35.2 + 15.2 * v; hang = 4 * (u * (1 - u) + v * (1 - v)) / 2; pull = .9 * (4 * u * (1 - u) * (np.abs(v - .5) * 2) ** 4 + 4 * v * (1 - v) * (np.abs(u - .5) * 2) ** 4); x, y = x + pull * np.sign(.5 - u) * (np.abs(u - .5) * 2) ** 3, y + pull * np.sign(.5 - v) * (np.abs(v - .5) * 2) ** 3
    net = np.stack([x, y, corner(u, v) - sag * hang + waves * np.sin(u * 9 + v * 4) * hang * .5], -1); top = sheet_up(net)[0]
    if gone: q = net.reshape(-1, 3)[top.tri].mean(1); top.tri = top.tri[~gone(q[:, 0], q[:, 1])]
    low = Sheet(top.at - up_ * .04, -top.normal, top.flat, top.tri, top.edge); held = b.part; b.on(names[0]); b.add([top, low], canvas(b.hurt), fine=1.)
    far = np.array(rest, float)[:, 1]; hold = np.eye(1).repeat(n * n, 0) if len(names) == 1 else np.stack([np.interp(net.reshape(-1, 3)[:, 1], (far + np.r_[far[1:], far[-1] + 4]) / 2, np.eye(len(names))[i]) for i in range(len(names))], -1)
    b.cloths.append((names, np.array(rest, float), [(top, hold), (low, hold)])); b.without += names[1:]; b.on(held)
def vane(b, lean):
    """Four arms with cups, on an axle"""
    b.on('VAIN'); M = put((63.69, 49.82, 31.76)) @ lean; iron = metal(IRON * 1.5, rust=.3); b.round([(-.9, 0), (-.9, .75), (.5, .75), (.9, .3), (.9, 0)], M @ put(turn=UP), iron, 8, w=.08)
    for t in range(4): R = M @ put(turn=about('z', 90 * t + 3)); b.add(soft(men.pipe([(.4, 0, 0), (3.7, 0, 0)], [.24, .2], 5, up=(.01, .02, 1), close=(True, True)), True), iron, R, fine=.8); b.box((3.3, 4.6), (-.9, .9), (-.45, .45), metal(rgb(186, 176, 146), rust=.4), at=[R @ put((0, .3, 0))], w=.1)
    b.on('body')

def make(state='whole'):
    b = Building(mud(), state); names, rest = list(BONES), list(BONES.values()); b.look |= dict(dusty=0)
    if state == 'ruin': sheets(b, ['MESH22'], [(-53.48, 45.34, 12.4)], lambda u, v: 13.9 - 3.4 * u - 2.2 * (1 - v) + .8 * np.sin(u * 7 + v * 5), 1.6, waves=1.1)
    else: sheets(b, names, rest, lambda u, v: 23.3 - (2.4 * np.clip(u - .55, 0, 1) * np.clip(.5 - v, 0, 1) * 9 if b.hurt else 0), 1.5, gone=(lambda x, y: np.hypot(x + 46.5, y - 35.2) < 4.6) if b.hurt else None)
    vane(b, put(turn=turned(('x', 6))) if b.hurt else np.eye(4)); return b
