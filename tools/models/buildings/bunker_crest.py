# The bunker of China's infantry general: our bunker (bunker.py) with other outworks. Its roof is a steep point of dark armour that stands out over the strip of colour, thick plates stand free before its walls, and against its five corners lean blocks of concrete: so it is the heavy one, one squat mass from any side.
# Into one field of the roof a sign of our own is pressed, a soldier's head and shoulders, a little brighter than the steel. All six states of the bunker.
from buildings import bunker
from buildings.bunker import *
from buildings.broken_stone import Wound, chipped, raw
from buildings.patriot_parts import torn

STATES_ = bunker.STATES
REPLACES = {s: [f'nbbunkeri_{k}{n}{g}'.rstrip('_') for n in ('', 's', 'n', 'ns')] for s, (k, g) in STATES_.items()}
SLATE, GREY = rgb(73, 71, 82), rgb(158, 158, 152)
PEAK, WIDE, LIP = 20.5, 9.9, 13.5                                        # the point; how far it stands out, and at which height

def soldier(u, v):
    """Head and shoulders of a soldier in a helmet, from the front; u to the side, v up. How far a place is outside of him, below 0 within"""
    a = np.abs(u); dome = np.maximum(np.hypot(a / 1.62, (v - .75) / 1.5) * 1.5 - 1.5, .62 - v); brim = np.maximum(a - 2.02 + .5 * np.maximum(v - .5, 0), np.maximum(.3 - v, v - .78)); face_ = np.maximum(a - 1.02 + .3 * np.maximum(-v - .3, 0), np.maximum(-.86 - v, v + .1)); body = np.maximum(np.hypot(a / 2.75, (v + 2.9) / 1.62) * 1.62 - 1.62, np.maximum(-2.75 - v, .72 - np.hypot(a, v + .9)))
    return np.minimum(np.minimum(dome, brim), np.minimum(face_, body))

def foot_(b):
    """A low skirt of dark stone below the walls: the blocks and the plates that stand on it come after"""
    def stones(c): rubble(rgb(150, 136, 106), (3, 1.7))(c); frost(c, 0, 1.1)
    def ledge(c): old(PALE_STONE * .66, (40, 4), 2.9)(c); frost(c, 1., 1.5); c.lay(.45 * (c.N[:, 2] > .9), STAIN * .8); c.lies -= .4 * (c.N[:, 2] > .9)
    tier(b, 20.2, [(-3, 0), (1.1, .2)], 18, stones, w=.3); tier(b, 19.4, [(.9, 0), (2.4, 1.2)], 14.3, ledge, w=.3); skyward(b.pieces[-1].sheets, .62)

def slate(c, i=0, tone=1.):
    """Dark armour: blue grey, pale where rain runs down it, brown in places"""
    plates(SLATE * tone, .35, 6 + i)(c); blotch(c, 1.12, .84, .35, 4 + i)
def roof_(b):
    """Five steep fields of armour that meet in a point and stand out over a lower slope with two rows of rivets; the strip of colour lies round it below."""
    n, rows = (4, 4) if b.hurt else (3, 3); cos = math.cos(math.radians(36)); run = math.hypot(WIDE * cos, PEAK - LIP - .5)
    def skirt(c): slate(c, 2, .78); dots(c, 1. * (c.N[:, 2] < .95), c.t, apothem(c) - 9.1, 1.9, .24, SILVER * .86); c.lies -= .5
    tier(b, LOW, [(EAVES + .1, 0), (EAVES + 2., 3.)], 6, skirt, w=.15); tier(b, WIDE, [(LIP, .1), (LIP + .2, 0), (LIP + .5, .12)], 8.6, lambda c: (slate(c, 1, .9), c.lay(.3 * step(.4, .1, c.edge), SILVER)), w=.12)
    def field_(c, i):
        slate(c, i, (1.02, 1.12, .9, .82, .94)[i]); up = np.hypot(WIDE * cos - c.a, c.c - LIP - .5); ridge = (c.a * math.tan(math.radians(36)) - np.abs(c.b)) * .81; c.lay(.4 * step(.34, .12, ridge), SILVER * .9); joints(c, (60, ridge, .62), (60, up, 3.9), dark=.42, wide=.13); dots(c, 1., c.b, up - .6, 1.9, .2, SILVER * .8); dots(c, 1. * (up > 1.2), up, ridge - 1.1, 1.7, .17, SILVER * .7)
        if i == 1: u, v = c.b / 1.05, (up - 4.1) / 1.05; on = step(.07, -.07, soldier(u, v)); c.col = np.clip(c.col * (1 + .26 * on + 1.5 * np.clip(soldier(u, v + .14) - soldier(u, v - .14), -.28, .28) * step(.3, .08, np.abs(soldier(u, v))))[:, None], 0, 1)          # pressed into the steel: its lower edge takes the light, its upper one lies in the shade
        for k, (u, v) in enumerate(((-3.6, 1.5), (2.6, 1.9), (.5, 7.6))[i % 3:]): c.lay(step(.34, .22, np.hypot(c.b - u, (up - v) * .8)), DARK * .7)                       # where shots have struck
        c.lies += .46 * step(.46, .74, cloud(c.P, .26, 3 + i, 3) + .13 * step(3, 7.4, up) + .04 * step(1.6, .4, up)) * (not b.hurt) - .12          # snow in ragged patches, most of it near the point; where nothing lies the steel stays dark in the desert too
        if b.hurt: char(c, .2 + .3 * step(5, 1, up), 11 + i, .42)
    for i in range(5):
        s, v = np.linspace(-1, 1, n)[None], np.linspace(0, 1, rows)[:, None]; r = WIDE * (1 - v * .995); net = np.stack([r * cos + 0 * s, s * r * SIDE / 2, LIP + .5 + (PEAK - LIP - .5) * v + 0 * s], -1); b.add(sheet_up(net), lambda c, i=i: field_(c, i), turnabout(72 * i), fine=1.3)

def plate(b, i, M=None, long=(-6.7, 6.7), way=0, sooty=.0):
    """A thick plate on two struts before the wall of the side i, its upper edge as high as the slits. M: how it stands after a hit"""
    def steel_(c): slate(c, way + i, .86); u, v = c.b, c.c; e = np.minimum(np.minimum(u - long[0], long[1] - u), np.minimum(v, 7.1 - v)); dots(c, 1. * (e > .2), np.where((v > .9) & (v < 6.2), v, u), e - .62, 1.75, .19, SILVER * .75); joints(c, (60, u, sum(long) / 2 + .4), dark=.5, wide=.13); c.lay(.35 * step(.3, .08, c.edge), SILVER); c.lies -= .3; char(c, sooty, 3 + i, .4) if sooty else None
    at = side_at(i) @ (put((15.5, 0, 1.9), turned(('y', -6.5))) if M is None else M); b.box((-.36, .36), long, (0, 7.1), steel_, at=[at], w=.14, fine=1.1)
    if M is None: b.rods([(tuple((at @ (-.2, s, z, 1))[:3]), tuple((side_at(i) @ (11.9, s, z + 2.2, 1))[:3])) for s in (long[0] + 1.4, long[1] - 1.4) for z in ((1.6, 5.4) if not b.hurt else (5.4,))], .3, IRON * .7, 4)
def ring_of(z, back, ahead, half, rise=0.): return [(back, -half, z + rise), (ahead, -half, z), (ahead, half, z), (back, half, z + rise)]
BLOCK = [ring_of(-2, 12.8, 22., 3.3), ring_of(1.3, 12.8, 21.6, 3.2), ring_of(5.5, 13., 17.8, 2.3, 1.)]
WITHIN = [ring_of(-2, 12.8, 19.6, 3.3), ring_of(1.3, 12.8, 19.6, 3.2), BLOCK[2]]          # where sandbags lie round it
def block(b, i, M=None, wounds=(), sooty=0., body=BLOCK):
    """A block of concrete that leans against a corner, from the ground up to the slits, its face aslant: it closes the outline. Hit, a piece is broken from it"""
    def stone(c): old(GREY, None)(c); frost(c, 0, 1.5); sooty and char(c, sooty * step(-1, 5, c.z), 5 + i, .3)
    at = corner_at(i) @ (np.eye(4) if M is None else M)
    if wounds: chipped(b, body, stone, wounds, 1.7, 3., broken=lambda c, far: raw(c, far, GREY * .72), at=at)
    else: b.add(solid(body, .32), stone, at)

def pipes_(b):
    """Two pipes out of the plate at the left corner, equally thick all along, with a bend and a collar above the ground; hit, they lie across each other as those of the other bunker do"""
    if b.hurt: PIPES(b); return
    for s in (2.5, 5.): b.pipe([(14.2, s, 6.1), (17.9, s, 6.1), (17.9, s, -1)], .95, steel(STEEL_ * .8), 10, at=side_at(1)); b.round([(0, 1.3), (.5, 1.3), (.5, .9)], side_at(1) @ put((17.9, s, 1.1), UP), steel(STEEL_ * .7), 10, w=.08)
def shadow_(b, manned):
    b.cast.append(solid([np.c_[np.array(five(r)), np.full(5, float(z))] for z, r in ((-1, 21.8 if manned else 19.8), (2.2, 21.8 if manned else 17.6), (2.5, 14.6), (6.4, 13.3), (11, 12.3), (11.2, 9.4), (LIP, 9.5), (PEAK - .6, .4))], 0)); b.casts(area_(9.5, 15, -4.4, 4.4), (-1, 9.3))
    for i in range(1, 5): M = side_at(i); b.casts([tuple((M @ (x, y, 0, 1))[:2]) for x, y in ((14.9, -6.4), (15.3, -6.4), (15.3, 6.4), (14.9, 6.4))], (1, 8.6))
    for i in range(5): b.cast.append(solid([[tuple((corner_at(i) @ (x, y * .8, z, 1))[:3]) for x, y, z in r] for r in (ring_of(-1, 13, 21, 3.), ring_of(1.2, 13, 20.8, 3.), ring_of(4.8, 13, 17.2, 2., .9))], 0))          # as the block is, or a hard line lies across it

def outworks(b, form, manned):
    """Plates and blocks, and what a hit has done to them: the one before the breach lies down, others lean, a corner of a block is gone"""
    first = len(b.pieces); lying = {'whole': {}, 'damaged': {1: (put((17., -1.4, 1.7), turned(('x', 9), ('y', 38))), .3), 3: (put((15.9, .3, 1.7), turned(('x', -5), ('y', 11))), .16)}, 'ruin': {1: (put((18.6, -2.2, 1.5), turned(('x', 14), ('y', 66))), .36), 2: (put((16.4, 1., 1.5), turned(('x', -9), ('y', 27))), .25), 4: (put((15.4, 0, 1.7), turned(('x', 8), ('y', -19))), .3)}}[form]
    for i in range(1, 5): plate(b, i, *lying.get(i, (None,))[:1], long=(-6.7, 6.7), sooty=lying.get(i, (0, .12 * b.hurt))[1])
    hit = {'damaged': {1: ((12, 9), [((20.4, .4, 3.2), 3.2, 1.9)]), 0: ((0, 0), [((19.8, -2.6, 3.8), 2.1, 1.)])}, 'ruin': {1: ((17, 12), [((19.6, .6, 4.2), 4., 2.7)]), 0: ((-5, 4), [((19.2, 2.2, 4.4), 2.9, 1.8)]), 2: ((7, 6), [((18.8, -1.8, 4.8), 2.8, 1.7)]), 3: ((-9, 10), [((20.6, 1.2, 2.6), 3.2, 1.8)]), 4: ((0, 5), [((19.4, -2., 4.2), 2.6, 1.5)])}}.get(form, {})
    for i in range(5): tip, holes = hit.get(i, ((0, 0), [])); holes = [] if manned and i in (2, 3, 4) else holes; block(b, i, put((17 + .05 * tip[1], .03 * tip[0], -.02 * abs(tip[1]))) @ put(turn=turned(('x', tip[0]), ('y', tip[1]))) @ put((-17, 0, 0)), [Wound(at, r, deep, (1, .2 * np.sign(at[1]), .9), 3 + i) for at, r, deep in holes], .0 if form == 'whole' else .22 if form == 'damaged' else .42, WITHIN if manned else BLOCK)
    if b.hurt: form == 'ruin' and torn(b, first, [(-12.4, 12., 8.6, 2.6)], 3.4); scorched(b, first); debris(b, (17.4, 13., 0), 3.4, 9 if form == 'damaged' else 11, (.9, 2.2), old(GREY, None), high=.9, seed=12)

PIPES, bunker.star_disc = bunker.pipes, lambda *a: None                  # no badge over the door
bunker.LAMPLIGHT = LAMPLIGHT * .6                                        # its slits shine weakly by night
bunker.foot, bunker.roof, bunker.pipes, bunker.shadow = foot_, roof_, pipes_, shadow_        # what `bunker.make` builds in place of its own
bunker.WOUNDS = bunker.WOUNDS | {'whole': dict(look=dict(bright=.9)), 'damaged': bunker.WOUNDS['damaged'] | dict(fall=((6.2, 4.5), 3.2, 1.3, .4)), 'ruin': bunker.WOUNDS['ruin'] | dict(fall=((5, 3.6), 8, 3.6, 1.4))}
def strip_torn(b):
    """In the ruin the strip of colour hangs over the breach no more: two thirds of it are left, sooty"""
    strip = [p for p in b.pieces if getattr(p, 'spare', False)]; rest = [p for p in b.pieces if not getattr(p, 'spare', False)]; b.pieces = strip; torn(b, 0, [(10.4, 6.6, 8.2, 5.2), (1.2, 11.8, 10.6, 4.6), (-9.6, 7.2, 11.2, 3.4), (4.6, -11.4, 11.2, 3.2)], 3.2)
    for p in b.pieces: p.paint = lambda c, paint=p.paint: (paint(c), char(c, .24, 5, .5))
    b.pieces = rest + b.pieces
def make(state='whole'):
    b = bunker.make(state); STATES_[state][0] == 'e' and strip_torn(b); outworks(b, {'': 'whole', 'd': 'damaged', 'e': 'ruin'}[STATES_[state][0]], STATES_[state][1] == 'g'); return b
