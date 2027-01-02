# The man at the gun of the Technical, and his guns: uitech_skn, which the game draws on top of the three bodies of the Technical (tools/models/vehicles/technical.py). He is a part of it and no soldier of his own, so the game's own movements move him by the game's bones, as those who ride the
# combat bike (vehicles/rider_parts.py). He is our rebel. Of the guns the game shows one: the plain machine gun, with one upgrade the heavy one, with two the launcher. Each turns and rises on its post, and shots leave from its end.
import os
import rebel, smaller
from things import things
from things.hung import File
from things.things import *

PIVOT = put((-8.4, 0, 11.4), kit.about('z', 180))          # where a gun hangs on its post, and ahead of it is X
IRON, BLUED, WORN, OLIVE, RED_LEAD = rgb(72, 72, 72), rgb(56, 58, 64), rgb(128, 126, 120), rgb(132, 122, 82), rgb(128, 102, 74)

def iron(colour, wear=.5, seed=0):
    """Steel that much use has rubbed pale on its edges and its back."""
    def paint(c): c.lay(c.all, colour * (1 + .35 * (cloud(c.L, .6, seed, 3) - .5))[:, None]); c.lay(wear * step(.55, .95, c.N[:, 2]) * step(.35, .6, cloud(c.L, .8, seed + 3, 2)), WORN); c.lay(.5 * np.exp(-(c.edge / .07) ** 2), WORN); c.rough[:] = .45; c.lies -= 1
    return paint
def barrel(v, a, b, r, colour=BLUED, cols=8): v.add(lathe([(t * (b[0] - a[0]), q) for t, q in r], cols, .04), iron(colour, .35), PIVOT @ put(a))
def body(v, x, y, z, paint=None, **k): v.box(x, y, z, paint or iron(IRON), at=[PIVOT], **k)

def machine_gun(v):
    """A heavy machine gun of the last war: a long box, a short sleeve with round holes, a bare barrel."""
    v.on('20CAL'); z = .68
    def sleeve(c): iron(BLUED, .4, 2)(c); t = np.arctan2(c.b, c.c) * 2 / np.pi; h = c.a / .62; c.lay(step(.17, .1, np.hypot((h % 1 - .5) * .62, ((t + .5) % 1 - .5) * .5)) * band(.1, 2.5, c.a, .05), rgb(20, 20, 20))
    barrel(v, (1.5, 0, z), (8.9, 0, z), [(0, .17), (.93, .16), (.94, .22), (1., .22), (1., .1), (.96, .09), (.96, 0)]); v.add(lathe([(0, .36), (2.6, .34), (2.62, .19)], 8, .03), sleeve, PIVOT @ put((1.7, 0, z)))
    body(v, (-1.7, 1.8), (-.46, .46), (.08, 1.22), w=.08); body(v, (-.2, 1.), (-.5, .5), (1., 1.3), iron(BLUED, .7, 5), w=.06); body(v, (-.5, .9), (.42, .6), (.3, .95), iron(OLIVE, .2), w=.05)
    for s in (-1, 1): v.tube([PIVOT[:3, :3] @ V(x, s * y, q) + PIVOT[:3, 3] for x, y, q in ((-1.6, .3, 1.05), (-2.3, .34, 1.1), (-2.45, .34, .9), (-2.45, .34, .2), (-2.3, .34, .1), (-1.6, .3, .2))], .075, WORN * .6, 4)

def heavy_gun(v):
    """The heavy one: ribs round the root of its barrel, a wide brake at its end, a tray with a belt of rounds, two high handles."""
    v.on('50CAL'); z = .7
    def ribs(c): iron(BLUED, .4, 4)(c); c.col = c.col * (.72 + .5 * step(-.2, .3, np.sin(c.a * 15)))[:, None]
    def belt(c): iron(OLIVE, .2, 6)(c); up = c.N[:, 2] > .8; t = c.a % .3 - .15; c.lay(up * band(-.55, .62, c.b - 1.02, .04) * step(.11, .07, np.abs(t)), rgb(196, 156, 82)); c.lay(up * band(-.55, .62, c.b - 1.02, .04) * step(.07, .11, np.abs(t)), rgb(50, 44, 30)); c.lies -= 1
    barrel(v, (2.2, 0, z), (10.3, 0, z), [(0, .3), (.86, .26), (.87, .44), (.915, .5), (.92, .34), (.935, .34), (.94, .5), (.995, .46), (1., .2), (.95, .18), (.95, 0)], cols=10); v.add(lathe([(0, .52), (2.3, .46), (2.32, .28)], 10, .03), ribs, PIVOT @ put((2.5, 0, z)))
    body(v, (-2., 2.6), (-.7, .7), (-.05, 1.45), w=.1, top=.08); body(v, (-.9, 1.3), (-.62, .62), (1.35, 1.72), iron(BLUED, .8, 7), w=.08); body(v, (-.6, 1.7), (.5, 1.6), (-.35, .5), belt, w=.07); body(v, (-.3, 1.2), (-1.3, -.6), (-.3, .6), iron(OLIVE, .3, 9), w=.08); body(v, (4.9, 5.2), (-.16, .16), (1.05, 1.75), iron(BLUED), w=.04); body(v, (9.2, 9.35), (-.07, .07), (1., 1.9), iron(BLUED), w=.03)
    for s in (-1, 1): v.tube([PIVOT[:3, :3] @ V(x, s * y, q) + PIVOT[:3, 3] for x, y, q in ((-1.5, .5, .5), (-2.3, .55, .7), (-2.55, .55, 1.3), (-2.75, .55, 2.9))], [.1, .1, .13, .13], rgb(44, 42, 40), 5)

def launcher(v):
    """The launcher for rockets: a wide tube in sand and brown, flared at both ends, its sight in a box on top."""
    v.on('RPG'); z = .7
    def tube(c):
        c.lay(c.all, OLIVE * (1.1 + .3 * (cloud(c.L, .3, 2, 2) - .5))[:, None]); c.lay(.8 * step(.5, .56, cloud(c.L * V(.7, 1, 1), .5, 8, 2)), rgb(96, 70, 48)); c.lay(.7 * step(.57, .62, cloud(c.L * V(.7, 1, 1), .55, 18, 2)), rgb(172, 158, 118)); c.rough[:] = .75; c.lies -= 1
        for x in (1.0, 5.6, 7.9, 12.3): c.lay(band(x - .14, x + .14, c.a, .03), rgb(58, 52, 42))
        c.lay(step(.62, .5, np.hypot(c.b, c.c)) * ((c.a < .4) + (c.a > 14.05)), rgb(18, 17, 16))
    v.add(lathe([(.5, 0), (.5, .5), (0, .78), (.15, .84), (.9, .84), (1.3, .56), (12.5, .56), (13., .84), (14.3, .88), (14.5, .8), (14.1, .55), (14.1, 0)], 12, .05), tube, PIVOT @ put((-4.3, 0, z))); dark = iron(rgb(62, 58, 50), .5, 3)
    def sight(c): dark(c); c.lay((c.LN[:, 0] > .8) * step(.05, .12, c.edge), rgb(56, 84, 96)); c.lies -= 1
    body(v, (-1.4, 2.), (-.5, .5), (1.95, 2.95), sight, w=.1); body(v, (-.9, -.5), (-.14, .14), (1.1, 2.1), dark, w=.03); body(v, (1.1, 1.5), (-.14, .14), (1.1, 2.1), dark, w=.03); body(v, (-1.9, 2.3), (-.62, .62), (-.3, .32), iron(rgb(104, 104, 100), .6, 5), w=.08)
    for s in (-1, 1): v.tube([PIVOT[:3, :3] @ V(x, s * y, q) + PIVOT[:3, 3] for x, y, q in ((-1.5, .5, .1), (-2.2, .6, .2), (-2.3, .6, .6), (-2.35, .6, 1.5))], [.09, .09, .12, .12], rgb(44, 42, 40), 5)

def post(v):
    v.on('TUR_POLE'); paint = iron(RED_LEAD, .2, 11)
    def foot(c): paint(c); c.lay(.55 * step(5.2, 6.4, c.z), rgb(52, 46, 42)); c.lies -= .5
    five = [(1.6 * np.cos(a), 1.65 * np.sin(a)) for a in np.arange(6) * np.pi / 3]; at = put((-8.3, 0, 0)); v.stack(five, [(3.4, 0.), (4.1, 0.), (4.45, .35)], foot, w=.1, at=at); v.round([(0, .62), (.5, .46), (6.3, .42), (6.35, .6), (6.9, .6), (6.92, 0)], put((-8.4, 0, 4.3), UP), foot, 10, .05)
    for i in range(3): R = turned(('z', 120 * i + 60)); v.add(solid([[(.3, y, 4.3), (1.35, y, 4.3), (.3, y, 6.)] for y in (-.07, .07)], .02), foot, put((-8.4, 0, 0), R))
    v.box((-8.9, -7.9), (-.66, -.5), (10.9, 11.75), foot, w=.04); v.box((-8.9, -7.9), (.5, .66), (10.9, 11.75), foot, w=.04)


JOINTS = dict(chest=(-.5, 0, 10.4), neck=(-.6, 0, 12.), head=(-.4, 0, 12.6), shoulder=(-.6, .45, 12.), arm=(-.6, 1.65, 11.7), forearm=(-.3, 4.4, 11.5), hand=(.1, 6.3, 11.4), shin=(-.2, .75, 4.2), foot=(-.3, .75, .7), toes=(.8, .85, -.1))
def standing():
    """How he stands at his gun: bent forward, his knees a little bent, both hands on the grips."""
    import rig; from kit import place
    m = rig.Move(.1, False, {'hips.place': (-.5, 0, 7.2), 'hips.turn': (0, 12, 0), 'back.turn': (0, 20, 0), 'foot_l.place': (1.1, 1.5, .75), 'foot_r.place': (-1.7, -1.5, .75), 'fist_l': .95, 'fist_r': .95, 'index_l': .95, 'index_r': .95, 'elbow_l': (-.3, .9, -.5), 'elbow_r': (-.3, -.9, -.5)})
    for s, k in ((1, 'l'), (-1, 'r')): m.hold(f'hand_{k}', rig.Hold('ground', (3.1, .9 * s, 10.4), (1, 0, -.1), (0, -s, .05)))
    m.solve(); return {b: place(p[0], R[0]) for b, (p, R) in m.W.items()}

def carries(man):
    """On foot he has no pack. The game's man has one here, in the army's colour, and from above one sees it before anything else."""
    man.pack(w=2., h=2.7, d=1.15, z=10.5, roll=False, army=True, side=False)
    for n in ('pack', 'pack-back', 'lid'):
        def paint(c, old=man.part(n).paint): old(c); k = c.col.mean(-1, keepdims=True) / .47; on = np.abs(np.abs(c.y) - .55) > .1; c.team = 1. * on; c.col = np.where(on[..., None], kit.ARMY * np.clip(k, .7, 1.), man.look['web'])
        man.part(n).paint = paint

def man(path, name, replaces, grey, pose, points=0, **k):
    """Our rebel on the game's bones. points: of his picture, if it is to be smaller than a soldier's."""
    from vehicles import rider_parts as riders          # not before the guns stand: what it brings along changes the toolbox
    if points: riders.FINER = .17          # he is seen for two seconds
    him = riders.Rider(rebel, 'UITECH', riders.measure(**JOINTS), pose=pose, below=np.zeros((0, 3, 3)), fix=carries, grasp=GRASP, **k); picture, facts = riders.finish(him, grey); k = len(picture) // points if points else 1; picture, facts = ((q.reshape(len(q) // n, n, len(q) // n, n, -1).mean((1, 3))) for q, n in ((picture, k), (facts, k))); riders.write(him, path, None, picture, facts, name, dict(replaces=replaces)); return him.mesh
def finish(name, path, name_, replaces, grey=False):
    """The man out of the toolbox of the men, the guns out of this one, in one file with two pictures. Or the man alone, as the explosion throws him off (the rider of the combat bike goes the same way)."""
    if name == 'uitech_man_skn': from vehicles import rider_parts as riders; mesh = man(path, name, replaces, grey, {b: M.copy() for b, M in riders.men.REST.items()}, 256, whole=True); smaller.file(path); return len(mesh.tri), np.ptp(mesh.co, axis=0).round(1)
    v = Thing(size=256, loose=True, side=.62, deep=.5, rim=.3, dusty=0., snow=0.); [f(v) for f in (machine_gun, heavy_gun, launcher, post)]; v.whole = ('20CAL', '50CAL', 'RPG', 'TUR_POLE'); guns = path[:-4] + '-guns.glb'; n, size = things.finish(v, guns, name, replaces, grey)
    mesh = man(path, name, replaces, grey, standing()); f = File(path); f.put_in(guns); f.save(); os.remove(guns); return n + len(mesh.tri), np.ptp(mesh.co, axis=0).round(1)
GRASP = ((0, 0, 0, 0, 0), (0, 0, 0, 0, 0))
ALL = {name: lambda name=name: name for name in ('uitech_skn', 'uitech_man_skn')}
