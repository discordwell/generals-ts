# More of what flies (shots.py has the rest): what aircraft drop, the missiles of the A-10 and the stealth fighter, the shells of the gunship and of the Strategy Center, the Ranger's grenade, and the gunship's two gatling guns, which the game hangs on it as a thing of their own.
# One picture of 128 points for all of them. Fire, smoke and the streak of light behind the gunship's shell are the game's.
from things.shots import *

STRAW, GRASS, SCARLET, KHAKI, SLATE, OLIVE, COPPER = rgb(216, 196, 112), rgb(118, 158, 96), rgb(196, 40, 30), rgb(176, 164, 118), rgb(84, 84, 90), rgb(78, 74, 34), rgb(150, 96, 54)

def cast(base, seed, *bands, cloudy=.3, dark=rgb(128, 112, 76)):
    """Thick steel in sand colour: faint hoops, large soft clouds where it is worn, paler along its back, and bands as on a shell."""
    def paint(c):
        c.lay(c.all, base * (1 + .1 * step(-.3, .9, c.LN[:, 2]))[:, None]); c.lay(cloudy * step(.42, .66, cloud(c.P * V(1., .7, .7), .28, seed, 3)), dark); c.col = c.col * (1 - .07 * band(.0, .5, c.a / .9 % 1, .2))[:, None]; c.rough[:] = .6
        for colour, a, b in bands: rings(c, colour, (a, b), much=.9)
    return paint

def heavy():
    """The bomb that needs a whole aircraft: as fat as a barrel, its blunt nose ahead, four broad blades in the army's colour behind."""
    s = Shot(3.4); s.body('BOMB01', [(-8.5, 0), (-8.5, 1.15), (-6.6, 1.85), (-3.6, 2.7), (-.6, 3.), (2.4, 2.9), (4.8, 2.15), (6.3, 1.15), (6.9, .75), (7.2, 0)], cast(KHAKI, 3, (SLATE * .7, -5.1, -4.8), (KHAKI * 1.14, 4.75, 7.3), (SLATE * .55, 4.5, 4.8)), 14, .0)
    s.fins('HOUSECOLOR FINS', (-8.2, -2.2), (-11.2, -6.6), (1.7, 4.4), flag(), turn=0, thick=.2, foot=.4, fine=.8); return s
def cluster():
    """Mines fall out of it: a case in two halves, a joint along its sides and two belts round it, three blades behind."""
    def case(c): cast(KHAKI * .98, 11, (SLATE * .7, -3.5, -3.2), (KHAKI * 1.14, 6.1, 8.7), (SLATE * .55, 5.8, 6.1), (SLATE * .7, 3.2, 3.4))(c); c.col = c.col * (1 - .55 * band(-3.3, 3.3, c.a, .05) * np.exp(-((np.abs(c.LN[:, 2]) - .1) / .09) ** 2))[:, None]
    s = Shot(3.4); s.body('BOMB01', [(-7.2, 0), (-7.2, .95), (-5.4, 1.6), (-3.4, 2.35), (-1., 2.6), (4.6, 2.55), (6.6, 1.8), (8.1, .8), (8.65, 0)], case, 14, .0)
    s.fins('HOUSECOLOR01', (-6.8, -1.), (-8.7, -4.8), (1.5, 3.4), flag(), n=3, turn=-90, thick=.2, foot=.4, fine=.8); return s
def carpet():
    """They fall in rows, a dozen and more: a slim bomb in straw yellow whose four blades begin at its shoulder and run out to a wide tail."""
    marks = (COAL, -1.35, -.75), (GRASS, -.75, .25), (COAL, .25, .85), (COAL * 1.3, 2.9, 3.15), (SCARLET, 5.3, 6.5), (STEEL * 1.2, 6.5, 9.5)
    s = Shot(3.8); s.body('EXCARPTBMB', [(-3.3, 0), (-3.3, .95), (-1.6, 1.3), (3.4, 1.35), (5.3, 1.1), (7.6, .5), (9.2, .08), (9.3, 0)], skin(STRAW, .1, -2., *marks), 12, .0)
    s.fins('EXCARPTBMB', (-3.3, 4.6), (-3.7, -2.7), (1., 3.7), skin(STRAW * .97, 0, 0, (STEEL * 1.15, -3.8, -3.), *marks[:3]), turn=0, thick=.16, foot=.34); return s

def warthog():
    s = Shot(7.); s.body('AVWARTHOG_M', mouth(-4., .46) + [(-4., .42), (-3.7, .47), (2.5, .47), (3.3, .34), (3.8, .14), (4., 0)], skin(rgb(50, 56, 46), .1, -2.6, (LEAF * .75, 1.75, 1.95), (LEAF * .75, 2.4, 2.65), (COAL * .9, 3.3, 4.), hot=-4., back=.22), w=.0)
    s.fins('HOUSECOLOR01', (-4., -2.5), (-4.1, -3.2), (.44, 1.42), flag(), thick=.12, foot=.22); return s
def stealth():
    """Dark as the aircraft that carries it, its nose in the army's colour."""
    s = Shot(7.); s.body('AVRAPTOR_M', mouth(-3.3, .46) + [(-3.3, .42), (-3.05, .47), (3.34, .44)], skin(SLATE * .95, .15, -2., (SLATE * .6, -2.05, -1.9), (SLATE * 1.35, 1.9, 2.05), hot=-3.3, back=.25), w=.0); s.body('HOUSECOLOR02', [(3.34, .44), (4.1, .3), (4.7, .13), (4.98, 0)], flag(), w=.0)
    s.fins('AVRAPTOR_M', (-3.3, -2.5), (-3.3, -2.9), (.42, 1.2), skin(SLATE * .9), thick=.12, foot=.22); s.fins('AVRAPTOR_M', (-.9, .05), (-1.05, -.55), (.42, 1.6), skin(SLATE * 1.02), thick=.13, foot=.24); return s

def howitzer():
    """Out of the gunship, seen for a moment within its streak of light: a bare steel shell with a copper belt, glowing behind."""
    s = Shot(6.); s.body('body', [(-2.2, 0), (-2.2, .62), (-2., .72), (.5, .72), (1.3, .58), (2.1, .33), (2.7, 0)], skin(STEEL, .2, -1., (rgb(250, 190, 90), -2.3, -1.95), (COPPER, -1.6, -1.25), (COAL, 1.9, 2.8)), w=.0); return s
def fort():
    """The shell of the Strategy Center and of the artillery platform, in olive as the gun."""
    s = Shot(8.); s.body('BOX01', [(-1.77, 0), (-1.77, .52), (-1.65, .58), (1.5, .58), (2.3, .48), (3.05, .22), (3.37, 0)], skin(OLIVE, .25, -.6, (COPPER * .95, -1.35, -1.1), (OLIVE * 1.5, .72, .88), (OLIVE * .6, 2.45, 3.4)), w=.0); return s
def grenade():
    """What a Ranger shoots to drive men out of a house: a short fat charge on a tube with a ring of fins."""
    s = Shot(10.); s.body('NVBUGGY_M', [(-1.57, 0), (-1.57, .13), (-.5, .13), (-.25, .23), (.95, .25), (1.38, .19)], skin(WHITE * 1.08, .1, -1.1, (STEEL * .7, -.26, -.14), (STEEL, .78, .92)), w=.0); s.body('HOUSECOLOR01', [(1.38, .19), (1.75, .13), (2.05, .06), (2.12, 0)], flag(), w=.0)
    s.fins('NVBUGGY_M', (-1.55, -.85), (-1.55, -1.05), (.12, .46), skin(PALE), thick=.09, foot=.14); return s

def gatlings():
    """They look out of its left side: two bundles of five barrels each, held together by three rings."""
    s = Shot(5.); left = V(1, 0, 0), V(0, 1, 0)
    def tube(c): c.lay(c.all, rgb(176, 180, 184) * (1 + .15 * step(-.2, .9, c.LN[:, 2]))[:, None]); c.lay(step(8.9, 9.1, c.a), COAL); c.rough[:] = .4
    def ring(c): c.lay(c.all, rgb(112, 114, 120) * (1 + .2 * step(0, .9, c.LN[:, 2]))[:, None]); c.rough[:] = .5
    for part, x in (('BARREL01', 20.02), ('BARREL02', 17.25)):
        M = put((x, 5.2, -4.03), turned(('z', 90))); s.calls.append((part, lathe([(0, .19), (9.35, .19), (9.35, 0)], 5, 0.), tube, [M @ put((0, .42 * np.cos(a), .42 * np.sin(a))) for a in np.arange(5) * 2 * np.pi / 5 + .3], .8)); s.calls.append((part, lathe([(0, .3), (9., .3), (9., 0)], 5, 0.), lambda c: c.lay(c.all, COAL), [M], .3))
        s.calls.append((part, lathe([(0, 0), (0, .66), (.5, .66), (.5, 0)], 9, 0.), ring, [M @ put((q, 0, 0)) for q in (0, 4.3, 8.2)], .8))
    return s

def warheads():
    """The rocket over the town at the end of the GLA's last mission: a capsule and the three warheads that come out of it, all glowing from the air they fall through. The game moves each of them, and the trails behind them are its own."""
    def glow(c): k = cloud(c.L * V(.6, 1, 1), .55, 5, 3) + .25 * step(.2, 1., c.LN[:, 0]); c.lay(c.all, rgb(236, 132, 28)); c.lay(step(.48, .68, k), rgb(255, 214, 92)); c.lay(step(.44, .3, k), rgb(168, 58, 14)); c.lay(step(.6, .85, -c.LN[:, 0]), rgb(206, 140, 24)); c.rough[:] = .9; c.bare = c.all
    s = Shot(2.4); cone = lambda long, r: lathe([(-long / 2, 0), (-long / 2, .66 * r), (-long * .42, .86 * r), (-long * .24, r), (long * .05, .84 * r), (long * .4, .28 * r), (long / 2, .07 * r)], 12, 0.)
    for part, at, to, long, r in (('BOMB_01', (66., 29.9, 281.7), (.55, .6, -.58), 7.6, 1.68), ('BOMB_02', (74.5, -27.8, 281.7), (.55, -.6, -.58), 7.6, 1.68), ('BOMB_03', (73.8, 0, 304.5), (.88, 0, -.47), 7.6, 1.68), ('CAPSULE', (10.2, 0, -1999.1), (.8, 0, -.6), 9.4, 3.95)): s.calls.append((part, cone(long, r), glow, [along(at, V(*at) + V(*to))], 1. if r < 2 else .7))
    return s

BOMBS = dict(excarptbmb=carpet, avbomber_b=heavy, examine_a=cluster, avwarthog_m=warthog, avstealth_m=stealth, avspectreshell1=howitzer, nvnukecn_b=fort, nvmbuggy_m=grenade, avsgunship_gun=gatlings, cv8bombcn=warheads)
FAMILY = Family(BOMBS); ALL, finish = FAMILY.all, FAMILY.finish
