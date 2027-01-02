# The Stealth fighter of America: black and matt, nothing but flat facets with a net of thin black joints, a fine bright line only along its front edge and its ridge, one straight leading edge from the nose to the tips of the wings, and a V for a tail.
from vehicles.air import *
from vehicles.stealth_parts import Hit, enamel, facets, mirrored, spars, torn

REPLACES, DAMAGED = 'avstealth', 'avstealth_d'
BLACK, EDGED, PALE, FRAME = rgb(56, 54, 54), rgb(118, 117, 119), rgb(82, 80, 80), rgb(214, 216, 214)
PANE, STRUT, TOP, HEATED = rgb(178, 182, 180), rgb(12, 12, 14), 3.54, rgb(116, 90, 66)

BODY = dict(N=(19.35, 0, .1), S1=(13, 2.68, .1), S2=(8.7, 4.5, .1), S3=(-6.6, 5.2, .1), S4=(-12.3, 1.75, .1),                                   # the nose, and the sharp edge all round below
            C0=(13.9, .6, 1.62), C1=(11.9, 1.65, 1.72), C2=(8.9, 1.9, 2.42), A=(10.4, 0, 3.54), P1=(8, 1, 3.5),                  # foot of the panes, and the one point in which they meet
            I1=(8.9, 2.5, 1.3), E1=(7.9, 2.35, 2.75), F1=(7.7, 4.3, 2.55), P2=(-2.6, 1.45, 3.15), E2=(-2.4, 2.3, 2.75), F2=(-3, 4.6, 2.35),        # the air intake, the back, the engines
            T3=(-6.5, 4.7, 1.9), T4=(-11.9, 1.55, 1.5), P3=(-11.2, 1.1, 1.75))                                                                  # the edge over the exhaust
FACES = dict(nose='N C0 C0~', cheek='N S1 C0', brow='S1 C1 C0', pane0='C0 C0~ A', pane1='C0 C1 A', pane2='C1 C2 A', temple='C2 P1 A', cap='A P1 P1~', chin='S1 S2 I1', jaw='S1 I1 C2 C1', intake='S2 F1 E1 I1', gully='C2 I1 E1', neck='C2 E1 P1',
             spine='P1 P1~ P2~ P2', flank='P1 E1 E2 P2', engine='E1 F1 F2 E2', hip='E2 F2 T3', rump='P2 E2 T3', deck='P2 P2~ P3~ P3', shelf='P2 T3 T4 P3', wall='S2 S3 T3 F2 F1', vent='S3 S4 T4 T3', end='S4 S4~ T4~ P3~ P3 T4', belly='N S1 S2 S3 S4 S4~ S3~ S2~ S1~')
WING = dict(L0=(9.2, 4.3, .08), L1=(-9.85, 12.36, .1), T1=(-12, 12.1, .1), T0=(-12.6, 11.2, .1), B1=(-6.3, 5.1, .1), B0=(-4.6, 3.6, .1), K0=(5.8, 3.9, 1.05), K1=(-10.4, 11.6, .5), M0=(-1.8, 3.9, 1))
SIDES = dict(front='L0 L1 K1 K0', middle='K0 K1 M0', rear='M0 K1 T0 B1 B0', tip='L1 T1 T0 K1', under='L0 L1 T1 T0 B1 B0', root='L0 K0 M0 B0')
FIN = dict(R0=(-8, .15, 1.75), R1=(-14.2, .15, 1.55), O0=(-15.9, 2.7, 4.72), O1=(-19.35, 2.85, 4.78), I0=(-11, .32, 1.7), J0=(-11, -.1, 1.75), I1=(-17.4, 2.85, 4.68), J1=(-17.4, 2.7, 4.8))
BLADES = dict(out0='R0 O0 I1 I0', out1='I0 I1 O1 R1', in0='R0 O0 J1 J0', in1='J0 J1 O1 R1', top='O0 I1 O1 J1', foot='R0 I0 R1 J0')
words = lambda faces: {k: q.split() for k, q in faces.items()}

def span(c):
    """Of a place on the wing: how far out it lies along the trailing edge, 0 to 1, and how far before that edge."""
    a, b = V(*WING['B1'])[:2], V(*WING['T0'])[:2]; d = b - a; long = np.hypot(*d); q = np.c_[c.x, np.abs(c.y)] - a; return q @ d / long ** 2, (q[:, 0] * -d[1] + q[:, 1] * d[0]) / -long

def seams(c, d, wide=.085, dark=.82):
    """A thin black joint where d is 0. They are what one sees of it from above."""
    c.col = c.col * (1 - dark * np.exp(-(d / wide) ** 2))[:, None]

def strutted(c, a, b):
    """How far a place is from the edge between two corners of the body, on both sides alike."""
    a, d = V(*BODY[a]), V(*BODY[b]) - V(*BODY[a]); q = c.P * V(1, 0, 1) + np.abs(c.P) * V(0, 1, 0) - a; t = np.clip(q @ d / (d @ d), 0, .97); return np.linalg.norm(q - t[:, None] * d, axis=1)

def glint(c):
    """How bright an edge is, 0 to 1: the long front edge and the ridge of the back catch the light, all others hardly; and every one of them is rubbed off here and there."""
    front = step(.9, .45, ((19.35 - c.x) * .423 - np.abs(c.y)) * .92) * step(1.3, .6, c.z); ridge = step(2.95, 3.1, c.z) * step(9.6, 7.6, c.x); return (.16 + np.maximum(1.1 * front, .7 * ridge)) * (.25 + .75 * step(.36, .54, cloud(c.P, .42, 23, 2)))

def saw(x, y, long, wide):
    """A lid with teeth at both its ends, as on all lids of such an aircraft: how far a place is outside of it."""
    return np.maximum(np.abs(y) - wide, np.abs(x) - long + .22 * np.abs((y / wide * 2) % 2 - 1))

def wounded(at, faces, seen):
    """What is gone of the wings: the left one has lost its front edge nearly through to its rear spar, and what is left of it out there is a narrow stump; the right one has lost a third of its depth from behind, in straight lines with corners, and where the tear ends a hook is left that points inwards. Back: both lines along which they are torn, seen from above."""
    def plane(a, b, c): p = [V(*at[n]) for n in (a, b, c)]; n = np.cross(p[1] - p[0], p[2] - p[0]); return lambda x, y: (x, y, p[0][2] - ((x - p[0][0]) * n[0] + (y - p[0][1]) * n[1]) / n[2])
    way = lambda a, b, t: tuple(V(*at[a]) * (1 - t) + V(*at[b]) * t); middle, front, rear, inner = plane('K0', 'K1', 'M0'), plane('L0', 'K0', 'K1'), plane('M0~', 'K1~', 'T0~'), plane('K0~', 'K1~', 'M0~')
    path = [('a', way('L0', 'L1', .33)), ('b', front(2.2, 6.4)), ('c', way('K0', 'K1', .23)), ('d', middle(-1.5, 5.5)), ('e', middle(-3.9, 6.6)), ('f', middle(-5.4, 7.9)), ('g', way('K0', 'K1', .67)), ('h', front(-3.5, 9.3)), ('i', way('L0', 'L1', .76))]
    walls, back, low = torn(at, .1, path, (-1.6, 7.9, .4)); lines = [[p[:2] for _, p in path]]
    faces.update(walls); seen.update(back); del faces['front']; faces.update(front='L0 a b c K0'.split(), front2='g h i L1 K1'.split(), middle='K0 c d e f g K1 M0'.split(), under=['L0', *low, *'L1 T1 T0 B1 B0'.split()])
    path = [('j~', way('B1~', 'T0~', .1)), ('k~', rear(-5.5, -5.45)), ('l~', way('M0~', 'K1~', .27)), ('m~', inner(-3.2, -6.7)), ('n~', inner(-4.57, -7.41)), ('o~', inner(-5.93, -8.12)), ('p~', way('M0~', 'K1~', .64)), ('h~', rear(-8.9, -9.7)), ('q~', rear(-9.05, -7.95)), ('r~', way('B1~', 'T0~', .62))]
    walls, back, low = torn(at, .1, path, (-6.6, -7.3, .4)); lines.append([p[:2] for _, p in path]); names = [n for n, _ in path]
    faces.update(walls); seen.update(back); del faces['rear~'], faces['middle~']
    faces.update({'middle~': ['K0~', 'K1~', *names[2:7][::-1], 'M0~'], 'rear~': ['M0~', *names[:3][::-1], 'B1~', 'B0~'], 'rear2~': ['K1~', 'T0~', *names[6:][::-1]], 'under~': 'L0~ L1~ T1~ T0~'.split() + low[::-1] + ['B1~', 'B0~']}); return lines

def make(hurt=False):
    def skin(c, k=None, edges=.85, lift=1.):
        """Black and matt, each facet a tone of its own, mottled in soft fields, large and small; where it ends a fine line, bright only where `glint` says so."""
        tone = lift * (1 + .07 * math.sin(7.3 * sum(map(ord, (k or 'x').rstrip('~'))))); c.lay(c.all, BLACK * tone); c.lay(.5 * step(.42, .62, cloud(c.P * V(.5, 1, 1), .22, 3, 2)), PALE * lift); c.col = c.col * (.86 + .28 * step(.3, .7, cloud(c.P * V(.6, 1.3, 1), 1.1, 13, 3)))[:, None]
        c.lay(edges * glint(c) * np.exp(-(c.edge / .075) ** 2), EDGED * lift); c.lies -= 1
    v = Hit(skin, ash=rgb(116, 114, 112), rust=0.); v.look['rim'] = .04
    if hurt: v.streams = [(4.2, .7, 3.3, 2.1, 3.4), (12.9, -2.2, .9, 1.5, 2.2), (-6.4, 3.4, 2, 1.7, 2.6)]; v.grime = .14; v.shots = [(3.6, .75, 3.3, .75)]          # smoke from a hit in the back, from a graze at the nose, and from one over the exhaust; both wings are black only along what is gone: joints and paint go on up to the tear

    v.on('CHASSIS')
    def body(c, k):
        skin(c, k); broken = hurt and k == 'pane2~'; k = (k or '').rstrip('~')
        if not k:          # the narrow slopes between the panes are their struts
            for n in ('C0', 'C1', 'C2'): c.lay(step(.22, .17, strutted(c, 'A', n)), STRUT)
        if not k or k in ('nose', 'cheek', 'brow', 'jaw'): [c.lay(.9 * step(.19, .1, strutted(c, a, b)), STRUT) for a, b in (('C0', 'N'), ('C1', 'S1'))]          # and they go on along the edges down to the nose
        if k.startswith('pane'):          # a fan of pale panes whose points meet at the top, narrow black struts between them: a mask. Below, the same black facets go on to the nose. In a match the sun is half as strong again as in the sheet, so they are no paler than this
            low = np.clip((TOP - c.z) / 1.75, 0, 1); wide = .06 + .1 * low; end = dict(pane0=.84, pane1=.9, pane2=.66)[k]; pale = PANE * dict(pane0=1.1, pane1=1.05, pane2=.9)[k]; c.lay(step(wide + .05, wide, c.edge), STRUT)
            glass = step(wide, wide + .07, c.edge) * step(end, end - .04, low) * (step(1.25, 1.17, strutted(c, 'A', 'C1')) if k == 'pane2' else 1); c.lay(step(end + .09, end + .02, low), STRUT); c.lay(glass, mix(np.broadcast_to(pale, c.col.shape), pale * .7, step(.3, end, low))); c.rough = c.rough + (.5 - c.rough) * glass; c.bare = c.all
        if broken: c.lay(step(.13, .2, c.edge + .5 * (cloud(c.P, 2, 31, 2) - .5)), CHAR * .5); c.rough = c.all          # one pane is out, its splinters still in the frame
        y = np.abs(c.y); out = (c.x + 6.5) * .54 - (y - 4.7) * .84; along_ = (c.x + 6.5) * .84 + (y - 4.7) * .54          # how far before the edge over the exhaust, and how far along it
        if k == 'spine': seams(c, saw(c.x - 2.3, c.y, 4.2, .84)); seams(c, np.where(np.abs(c.x - 2.3) < 4, c.y, 9), .06); seams(c, np.where(y > .84, c.x - 3.9, 9))
        if k == 'deck': seams(c, c.x + 2.95); seams(c, saw(c.x + 6.5, c.y, 2.5, .74)); seams(c, np.where(y > .74, c.x + 6.9, 9))
        if k == 'flank': seams(c, (c.x + .9 * y - 1.1) % 2.9 - 1.45)
        if k in ('shelf', 'rump', 'hip'): seams(c, out - 2.15); seams(c, np.where(out < 2.15, (along_ + 7.6) % 2.1 - 1.05, 9)); seams(c, np.where(out > 2.15, along_ - 1.4, 9))
        if k == 'wall': seams(c, (c.x + .25 * c.z) % 3.3 - 1.65, .07, .6)
        if k in ('nose', 'cheek', 'belly'): seams(c, c.x - 16.4 + .8 * y)
        if k == 'brow': seams(c, c.x + y - 14.4)
        if k == 'belly': seams(c, saw(c.x - .5, c.y, 4.6, 1.9), .09, -.8); seams(c, np.where(np.abs(c.x - .5) < 4.5, c.y, 9), .09, -.8); [seams(c, saw(c.x - x, np.abs(c.y) - y, 1.3, .6), .07, -.6) for x, y in ((-3.4, 3.4), (11.2, 0))]          # the doors of the bomb bay and of the wheels
        if k == 'intake': d = np.maximum(np.abs(y - 3.38) - .66, np.abs(c.z - 1.5) - .66); mid = np.abs(y - 3.38); c.lay(step(.3, .24, d), FRAME * 1.4); c.lay(step(.03, -.03, d) * step(.1, .16, mid), rgb(5, 5, 6)); c.bare = np.maximum(c.bare, step(.3, .24, d)); c.rough = c.all          # two black slots in a thin pale frame
        if k == 'vent':
            way = ((-c.x - 6.6) * 5.7 + (5.2 - np.abs(c.y)) * 3.45) / 6.66; on = step(.03, -.03, np.maximum(np.abs(way - 3.35) - 2.75, np.abs(c.z - .92) - .52)); c.lay(c.all, PALE * 2); c.lay(on, DARK * .35); c.lay(on * band(.0, .26, way / .92 % 1, .04), PALE * 2)
        if k in ('shelf', 'deck'): c.lay(.55 * step(1.3, .1, (c.x + 6.5) * .54 - (np.abs(c.y) - 4.7) * .84 + .5), HEATED)
    at, faces = mirrored(BODY, words(FACES)); facets(v, at, faces, body, lambda k: (1, 0, 1) if k.rstrip('~') not in ('gully', 'neck', 'flank', 'jaw', 'chin') else (4, 0, -1))
    def wing(c, k):
        if k and k.startswith('wall'): c.lay(c.all, CHAR); c.lay(.5 * np.exp(-(c.edge / .09) ** 2) * (c.z > .25) * step(.45, .6, cloud(c.P, .9, 5, 2)), NAKED * .7); c.bare = c.all; return
        skin(c, k); hurt and c.lay(.75 * step(.5, .66, cloud(c.P * V(.45, 1.1, 1), .42, 37, 3)), PALE * 1.7)          # hit, its paint is bleached in blotches as far as the tear
        if c.N[:, 2].mean() > .5:                                        # the rudders along the trailing edge, and the joints of the plates along the span and across it
            y = np.abs(c.y); part, far = span(c); front = ((19.35 - c.x) * .423 - y) * .92; fold = (c.x - 5.8) * .429 + (y - 3.9) * .903; out = (y - 3.9) * .429 - (c.x - 5.8) * .903
            seams(c, np.where((part > .1) & (part < .93), far - 1.35, 9)); [seams(c, np.where(far < 1.35, (part - t) * 8.8, 9)) for t in (.1, .52, .93)]; seams(c, np.where(far > 1.35, front - .95, 9))
            seams(c, np.where((fold < 0) & (far > 1.35), fold + 1.25, 9)); [seams(c, np.where((fold > 0) & (front > .95), out - t, 9)) for t in (4.3, 9.6, 14)]; [seams(c, np.where((fold < -1.25) & (far > 1.35), out - t, 9)) for t in (7.4, 11.6)]
    at, faces = mirrored(WING, words(SIDES)); seen = {}; fins = dict(FIN)
    if hurt: v.tears = list(zip(wounded(at, faces, seen), (1.1, .36))); spars(v, [((1.3, 5.2, .6), (-.8, 6.35, .55)), ((-5.2, 9.9, .35), (-3.5, 9.05, .4))])
    facets(v, at, faces, wing, lambda k: seen.get(k, (-2, -6 if '~' in k else 6, .3)), skip=('root', 'root~'))
    at, faces = mirrored(FIN, words(BLADES))
    if hurt: at['O1~'] = (-17.7, -2.5, 4.4)          # a corner of one fin is gone
    facets(v, at, faces, lambda c, k: skin(c, k, lift=1.12), lambda k: (-13.8, *((-1.4, 3.2) if k.endswith('~') else (1.4, 3.2))), w=.05, skip=('foot', 'foot~'))
    v.add(solid([[(x, y, a), (x, -y, a), (x, -y * .8, b), (x, y * .8, b)] for x, y, a, b in ((-9.5, 1.1, .2, 1.85), (-14.5, .28, .75, 1.65))], .08), skin)

    v.on('HOUSECOLOR01')
    up = lambda n, z: V(*BODY[n]) + V(0, 0, z); E1, F1, F2, E2 = (up(n, 0) for n in ('E1', 'F1', 'F2', 'E2')); plan = [E1 + (-.05, .08, 0), F1 + (-.05, -.08, 0), F2 + (.9, -.08, 0), (F2 + E2) / 2 + (-.1, 0, .02), E2 + (.9, .08, 0)]
    for s in (1, -1): v.add(solid([[p * V(1, s, 1) + V(0, 0, z) for p in plan] for z in (-.1, .2)], .07), lambda c: enamel(c, [c.x - 4.4, c.x - .6]))
    return v

def various(hurt=False): from vehicles import brought, rank_finds; return brought.jet(rank_finds.stealth(make(hurt), hurt), hurt, (8.9, 13.9, 1.55), .74)
