# What flies: shells, missiles and rockets, and the bottle of the angry mob. One sees each for a second, fast and from above: a clear form, its fins, its tip. All of them share one picture of 128 points, each file has it inside.
# The army's colour is where the game has it: on the fins of most, on the nose of the Patriot's missile and the small rocket. Fire and smoke behind them are the game's.
import smaller
from things import things
from things.hung import File
from things.things import *

WHITE, PALE, STEEL, COAL, BRASS = rgb(226, 227, 222), rgb(196, 200, 194), rgb(150, 152, 150), rgb(40, 41, 44), rgb(188, 150, 84)
DARK_STEEL = rgb(82, 84, 92)
LEAF, SKY_BLUE, RED, GLASS_GREEN, LIQUOR, CLOTH = rgb(128, 146, 134), rgb(66, 116, 178), rgb(178, 40, 30), rgb(104, 112, 48), rgb(92, 46, 22), rgb(206, 194, 164)
SIZE = 128

class Shot:
    """One of them, X ahead. fine: points of the picture for a length, against the others. What throws its shadow (`casts`) is plainer than what one sees: closed, with no two faces that lie nearly in one plane, or dark lines run from it down to the ground."""
    def __init__(s, fine, replaces=None): s.fine, s.calls, s.casts, s.bodies, s.replaces = fine, [], [], set(), replaces
    def body(s, part, profile, paint, cols=10, w=.05):
        if not s.casts: x, r = np.array(profile).T; s.casts = lathe([(x.min(), 0), (x.min(), .8 * r.max()), (x.max() - 1.6 * r.max(), .8 * r.max()), (x.max(), 0)], 6, 0.)
        s.bodies.add(part); s.calls.append((part, lathe(profile, cols, w), paint, [np.eye(4)], 1.))
    def fins(s, part, root, tip, r, paint, n=4, turn=45, thick=.1, fine=1., foot=0.):
        """n plates that stand out from the body. root, tip: from where to where along X. r: how far out they begin and end. thick: of the plate, and foot: where it stands on the body, if more. One of four always looks at the camera with its edge, and is a line: thinner than .2 it is a row of dots."""
        P = np.array([(root[1], 0, r[0]), (tip[1], 0, r[1]), (tip[0], 0, r[1]), (root[0], 0, r[0])], float); t = np.array([foot / thick, 1, 1, foot / thick] if foot else [.25, .2, .6, 1.])[:, None] * V(0, thick / 2, 0); sheets = solid([P - t, P + t], 0.)
        for sh in sheets:          # its foot stands in the body
            T = sh.at[sh.tri]; g = unit(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])); sh.tri = sh.tri[~((g[:, 2] < -.9) & (T[..., 2].max(1) < r[0] + .01))]
        at = [put((0, 0, 0), turned(('x', turn + 360 / n * i))) for i in range(n)]; s.calls.append((part, sheets, paint, at, fine)); flat = V(0, .07, 0)
        for M in at:          # what stands up throws no shadow: it would lie in its own on both sides, and be a black line on the back
            if M[2, 2] < .5: s.casts = s.casts + [Sheet(sh.at @ M[:3, :3].T, sh.normal @ M[:3, :3].T, sh.flat, sh.tri) for sh in solid([P - flat, P + flat], 0.)]

def rings(c, colour, *at, much=1.):
    """Bands round the body, from where to where along it."""
    for a, b in at: c.lay(much * band(a, b, c.a, .05), colour)
def skin(base, dark=.0, x=0., *bands, hot=None, back=0.):
    """One calm colour, lighter along its back, darker behind x by `dark`; then bands: (colour, from, to). hot: what lies behind it is the black mouth of the engine. back: how bright a line of light lies along its back: what is black has no form without one."""
    def paint(c):
        c.lay(c.all, base * (1 + .1 * step(-.2, .9, c.LN[:, 2]) - dark * step(x + .5, x - .5, c.a))[:, None]); c.rough[:] = .5
        for colour, a, b in bands: rings(c, colour, (a, b))
        if back: c.lay(back * step(.14, .05, np.abs(c.b)) * (c.LN[:, 2] > 0), PALE * .8)
        if hot is not None: c.lay(step(hot + .03, hot, c.a) * step(.2, -.2, c.LN[:, 0] + .5), COAL * .6)
    return paint
def flag():
    """A fin in the army's colour, as bright at its rim."""
    def paint(c): c.lay(c.all, np.minimum(kit.ARMY * 1.15, 1), team=True); c.rough[:] = .55
    return paint

def mouth(x, r, deep=.45): return [(x + deep, 0), (x + deep, r * .5), (x, r * .72)]

def shell():
    s = Shot(8.); s.body('AVTANKSHEL', [(-2.1, 0), (-2.1, .6), (-1.9, .7), (.55, .7), (1.2, .57), (2., .34), (2.7, .13), (3.2, 0)], skin(DARK_STEEL, .2, -.4, (DARK_STEEL * .7, -1.62, -1.46), (DARK_STEEL * 1.3, .9, 2.2), (DARK_STEEL * 1.55, 2.2, 3.3)), 12); return s
def defender():
    s = Shot(7.); s.body('MISSILE01', mouth(-1.8, .55) + [(-1.8, .5), (-1.5, .6), (1.3, .64), (2.3, .5), (3.2, .22), (3.8, 0)], skin(PALE * .92, .1, -.4, (LEAF * .65, -.55, -.42), (LEAF * .65, .95, 1.1), (COAL, 2.3, 2.55), (WHITE, 2.55, 3.9), hot=-1.8)); s.fins('HOUSECOLOR01', (-1.3, .9), (-1.15, .1), (.5, 1.1), flag(), thick=.13, foot=.25); return s
def patriot():
    s = Shot(7.); s.body('AVRAPTOR_M', mouth(-3.2, .4) + [(-3.2, .38), (-3., .42), (1.7, .42)], skin(LEAF * .68, .12, -1.6, (PALE * .9, -1.5, -1.05), (LEAF * .45, .1, .2), hot=-3.2), w=.0); s.body('HOUSECOLOR01', [(1.7, .42), (2.3, .33), (2.9, .17), (3.4, 0)], flag(), w=0.)
    s.fins('AVRAPTOR_M', (-3.15, -1.5), (-3.05, -2.3), (.36, .98), skin(LEAF * .75), turn=0); return s
def hunter():
    """A rod as thick in front as behind. Its two crosses are what one knows it by, and stand as an X, so that two plates of each are seen from above on both sides of it: a black one close behind the nose, a pale one that spreads at its tail."""
    s = Shot(7.5); s.body('BOX04', [(-1.5, 0), (-1.5, .22), (-1.3, .27), (4.5, .28), (5.05, .2), (5.35, .09), (5.5, 0)], skin(COAL * .95, .0, 0, (PALE * .72, 1.9, 2.2), (SKY_BLUE * .4, 2.75, 4.), (RED * .45, 4.3, 5.2), (STEEL * .8, 5.25, 5.6), back=.5))
    s.fins('BOX04', (3.2, 3.98), (3.25, 3.8), (.22, .62), skin(COAL * .35), thick=.14, foot=.2, fine=.8); s.fins('BOX04', (-1.7, -.75), (-1.7, -1.35), (.2, .64), skin(STEEL * .98), thick=.12, foot=.2); return s
def scorpion():
    s = Shot(4.6); s.body('MISSILE', mouth(-6.4, .64, .8) + [(-6.4, .6), (-5.9, .71), (4.2, .71), (5.3, .6), (6., .34), (6.2, 0)], skin(WHITE, .1, -3.2, (STEEL * .75, -3.3, -3.05), (SKY_BLUE * 1.1, 3.55, 4.1), hot=-6.4), w=.08)
    s.fins('HOUSECOLOR02', (-6.5, -2.9), (-6.8, -5.1), (.62, 1.5), flag(), thick=.08); s.fins('HOUSECOLOR02', (1.9, 3.8), (1.5, 1.95), (.63, 1.5), flag(), thick=.08); return s
def small_rocket():
    s = Shot(8.); s.body('UVROCKBUG_M', mouth(-2.4, .3, .35) + [(-2.4, .28), (-2.2, .31), (2.1, .31)], skin(STEEL * 1.15, .2, -1., (WHITE, -.5, .9), (COAL, 1.2, 2.1), hot=-2.4), 9, 0.); s.body('HOUSECOLOR01', [(2.1, .31), (2.55, .22), (3.2, 0)], flag(), 9, 0.)
    s.fins('UVROCKBUG_M', (-2.35, -1.2), (-2.3, -1.6), (.27, .6), skin(PALE), turn=0); return s
def tomahawk():
    def coat(c):
        skin(WHITE, .1, -7.6, (LEAF * .75, -8.1, -7.9), (LEAF * .75, -3.9, -3.7), (LEAF * .75, 4.2, 4.4), (STEEL * .6, 9.6, 10.1), hot=-12.2)(c); c.lay(.5 * band(-.12, .12, c.c - .35, .06) * band(-7.9, 9.6, c.a, .1) * (c.c > 0), LEAF * .8)
        c.lay(band(-3.2, -1.4, c.a, .1) * step(-.55, -.8, c.LN[:, 2]), COAL)
    s = Shot(3.4); s.body('MISSILE01', mouth(-12.2, .8, .9) + [(-12.2, .75), (-11.4, .95), (-8.6, 1.3), (9.6, 1.3), (11.2, 1.02), (12., .5), (12.2, 0)], coat, 10, .0)
    s.fins('HOUSECOLOR01', (-12.1, -10.), (-12.1, -10.7), (.9, 3.5), flag(), thick=.1); s.fins('HOUSECOLOR01', (-3.3, 2.5), (-3.3, .2), (1.1, 2.85), flag(), thick=.1); return s
def bottle():
    def glass(c):
        up = c.a; c.lay(c.all, GLASS_GREEN * (1 + .5 * step(.1, -1., up))[:, None]); c.lay(step(.55, .35, up), LIQUOR * 1.1); c.lay(.5 * band(.3, .62, np.arctan2(c.c, c.b), .2) * band(-.6, .9, up, .1), WHITE); c.rough[:] = .25
        c.lay(band(-.3, .06, up, .04), CLOTH * .9)
    def rag(c): c.lay(c.all, CLOTH * (.75 + .5 * cloud(c.P, 1.8, 3, 2))[:, None]); c.lay(step(2., 2.25, c.a), COAL); c.rough[:] = .95
    s = Shot(8.); s.body('body', [(-.7, 0), (-.7, .5), (-.6, .6), (.55, .6), (1., .25), (1.5, .2)], glass, 9, 0.); s.body('body', [(1.35, .2), (1.45, .31), (1.8, .22), (2.05, .3), (2.2, 0)], rag, 6, 0.)
    s.calls = [(part, sheets, paint, [put((0, 0, 0), kit.UP)], fine) for part, sheets, paint, _, fine in s.calls]; s.casts = []; return s

SHOTS = dict(avtankshel=shell, exmssltm=defender, avraptor_m=patriot, exstinger01=hunter, uvscorpion_m=scorpion, uvrockbug_m=small_rocket, avtomahawk_m=tomahawk, mob_botl=bottle)

class Open(kit.Sky):
    """Nothing stands beside what flies, and nothing below it."""
    def of(s, at, *a, **k): return np.ones(len(at))

class Family:
    """All of one family in one picture, and the faces of each. size: points of the picture."""
    def __init__(f, shots, size=SIZE): f.shots, f.size, f.kept, f.all = shots, size, {}, {name: lambda name=name: name for name in shots}
    def lit(f, part, mesh):
        """A fin in the army's colour on the upper half is seen from above nearly along its edge, often its lower side, and by its own light it would be a black slot in the back. So both its sides take the light of what lies flat."""
        at, normal, uv, tri = mesh; return (at, unit(normal + V(0, 0, 2.4) * ((at[:, 2:] > 0) | (normal[:, 2:] > 0))), uv, tri) if 'HOUSECOLOR' in part and part.split(' ', 1)[1] not in f.kept[part.split()[0]].bodies else mesh
    def painted(f):
        """{name: shot}, and under `meshes` {name and part: mesh}."""
        if not f.kept:
            v = Thing(size=f.size, side=.78, deep=.5, rim=.1, dusty=0.)
            for name, make in f.shots.items():
                s = f.kept[name] = make()
                for part, sheets, paint, at, fine in s.calls: v.on(f'{name} {part}'); v.add(sheets, things.swept(paint), at, fine=fine * s.fine / 8)
            before = kit.SIZE, kit.PAD, kit.Sky, kit.drop_hidden; kit.SIZE, kit.PAD, kit.Sky, kit.drop_hidden = f.size, 2, Open, lambda v, sky: None; f.kept['picture'], f.kept['facts'] = kit.finish(v); f.kept['meshes'] = {part: f.lit(part, m) for part, m in kit.meshes(v).items()}; kit.SIZE, kit.PAD, kit.Sky, kit.drop_hidden = before
        return f.kept
    def finish(f, name, path, name_, replaces, grey=False):
        """What make.py calls in place of things.finish."""
        q = f.painted(); parts = {part.split(' ', 1)[1]: m for part, m in q['meshes'].items() if part.startswith(f'{name} ')}; at = np.concatenate([m[0] for m in parts.values()])
        picture = q['picture'] if not grey else np.dstack([q['picture'][..., :3] * 0 + .55, q['picture'][..., 3]]); kit.write(path, parts, picture, q['facts'], name, dict(replaces=q[name].replaces or replaces, lies='red')); things.recast(path, False, True)
        if q[name].casts: g = File(path); g.shadow(g.root(), (0, 0, 0), q[name].casts); g.save()
        smaller.file(path)
        return sum(len(m[3]) for m in parts.values()), np.ptp(at, axis=0).round(1)
FAMILY = Family(SHOTS); ALL, finish = FAMILY.all, FAMILY.finish
