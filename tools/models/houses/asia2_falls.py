# How the houses of the Asian towns' second half are hit, how they fall, and how they stand in winter, on top of asia_faces.py (the first half's page) and asia2_parts.py. Each house falls in its own way, which its program says; no two alike.
#
# seasons                        on `make`: in snow a house is a model of its own, its state is called `whole_snow`, and the snow is part of its paint
# Building                       as of both halves; blotches of soot with a hard edge (`burnt`), no long drips, and snow (`snowed`)
# pane, tall ..                  windows go black one by one where the house is hit, with splinters in the frame and a tongue of soot above
# house                          a house out of its blocks, without any wound: what is gone is said bay by bay, `gaps` = {block: {(side, bay, storey), ..}}
# opened                         what one sees where bays are gone: a floor with a thick pale edge, a dark room, a stump of the wall, edges in steps
# shell, plate                   walls that stand round a roof that has fallen in: their inner side and their upper edge; a piece of that roof, flat, its sides broken straight
# bent                           the whole house gives way along folds
# wall, sliced, set_             a wall as one large picture of its own, whole or cut into bays, and windows set into it
# nail, coils                    what soldiers bring who sit in a house: boards over its windows, rolls of wire
# strewn                         broken pieces on street and grass, as far as the game's lie
from houses.asia_faces import *
from buildings import kit as toolbox
from houses import asia_faces, asia_fits, asia2_parts, asia_parts, town
import json, struct

WINTER, HELD = [False], [False]                                          # which season and whether soldiers sit in the house that is being made
now['winter'] = False
BLACK, ASH, ICE, FROST = rgb(15, 15, 16), rgb(58, 56, 55), rgb(198, 205, 212), rgb(196, 199, 203)
GONE = {'damaged': .42, 'ruin': .97, 'rubble': 1.}                       # what share of the windows is black
VEIL = {'damaged': .13, 'ruin': .3, 'rubble': .3}                          # how dark the thin lines of smoke and water are between the fires


# ---------------------------------------------------------------- summer and winter
def manned(replaces):
    """Soldiers in a house nail boards over its windows, so the game's models with men inside (a g in their name) have files of their own, `held` and `held_damaged`. Where the game shows no boards (OPEN in asia2_parts.py) one file does for both"""
    base = min(replaces['whole'], key=len).rstrip('_'); men_ = lambda m: 'g' in m[len(base):]
    return replaces if 'held' in replaces or base in OPEN else {s: [m for m in q if not men_(m)] for s, q in replaces.items()} | {f'held{"_damaged" * (s == "damaged")}': [m for m in replaces[s] if men_(m)] for s in ('whole', 'damaged')}
def seasons(replaces):
    """On make(state) of a program: `REPLACES` names the game's models for all weathers; those with snow on them go to the file of winter. A house that has none there stays without snow, as in the game. With men inside make gets the plain state, and HELD says so."""
    which = manned(replaces); base = min(which['whole'] + which.get('held', []), key=len); cold = lambda m: 's' in m[len(base):]
    def on(make):
        @functools.wraps(make)
        def made(state='whole'):
            state, _, snow = state.partition('_snow') if state.endswith('_snow') else (state, '', ''); winter = bool(_); WINTER[0], HELD[0] = winter, state.startswith('held')
            try: b = make({'held': 'whole', 'held_damaged': 'damaged'}.get(state, state))
            finally: WINTER[0], HELD[0] = False, False
            both = which[state]; b.replaces = [m for m in both if cold(m) == winter] if any(map(cold, both)) else both; return b
        made.which = which; return made
    return on
def parts_here(plot, state):
    """What of the game's model stays on this house and what goes. With men inside its bags, its pole and its flag stay; its wire goes, for the drawing lays snow on that and it is lost there: `coils` has ours"""
    keep, hidden = asia_fits.parts_of(plot, state)
    if not HELD[0]: return [q for q in keep if plot in OPEN or not q.startswith(('BWR', 'BARBWIRE', 'BARRICADE', 'HOUSECOLOR', 'POLE', 'SNDBG', 'WIRES', 'PLANE'))], hidden
    wire_ = [q for q in keep if q.startswith(('BWR', 'BARBWIRE'))]; return [q for q in keep if q not in wire_], hidden + wire_
def snowed(c):
    """Winter, painted: thick and nearly closed on what is level, in soft clumps, a little blue between them; walls are frosted, more so below their upper edge and on ledges. What `c.lies` has taken away (glass, boards) stays clear, and where it has burnt the snow is grey and thin."""
    soil = c.__dict__.get('soil', 0 * c.x); clump, small = cloud(c.P, .16, 61, 3), cloud(c.P, .7, 62, 2); up = c.N[:, 2]; clear = step(-.75, -.3, c.lies)
    k = step(.18, .62, step(.25, .8, up) * (1.02 - 1.2 * soil - .16 * (now['much'] > 0)) + (.55 + .5 * (now['much'] > 0)) * (clump - .5) + .16 * (small - .5)) * clear; c.col = mix(c.col, ICE * ((.80 + .2 * clump + .12 * small)[:, None] * (1 - (1 - step(.3, .6, clump))[:, None] * V(.06, .035, 0))) * (1 - .55 * soil)[:, None], .93 * k)
    w = step(.5, .2, np.abs(up)) * (.3 + .7 * clear) * (1 - .8 * soil); f = w * np.clip(.58 + 2.9 * (cloud(c.P * V(1, 1, .8), .13, 65, 4) - .5) + .8 * (small - .5), .08, .9); c.col = mix(c.col, FROST * (.92 + .16 * small)[:, None], f); c.glow = c.glow * (1 - .9 * k)[:, None]; c.rough = np.maximum(c.rough, .85 * k); c.lies = c.lies * 0 - 9.
def powder(c, on):
    """A line of snow on a sill or a ledge that is only painted"""
    if now['winter']: c.col = mix(c.col, np.broadcast_to(ICE, c.col.shape), .9 * np.clip(on, 0, 1))


# ---------------------------------------------------------------- men inside
def nail(b, at, share=.5, colour=rgb(214, 158, 84), seed=3, wide=1.25):
    """Boards over the windows. at: [(a matrix, its middle with X along the wall, Y up and Z out of it; how wide; how high)]. Over some of them one board aslant, two that lie nearly alike, or three that lie nearly level: no two windows alike, and no two boards cross or meet, or one would read a letter."""
    if not HELD[0]: return
    g = np.random.default_rng(seed); lots = [[], [], []]; k = 0
    for M, w, h in at:
        if g.uniform() > share or any(np.linalg.norm(M[:3, 3] - q) < 7 for q in getattr(b, 'torn', ())): continue
        n = int(g.choice([1, 2, 2, 3])); way = g.choice([-1, 1]) * g.uniform(14, 40) if n < 3 else g.uniform(-7, 7); gap = min(h * .8, 6.) / n
        for i in range(n): a = way + g.uniform(-6, 6); k += 1; lots[k % 3].append(M @ put((g.uniform(-.08, .08) * w, (i - (n - 1) / 2) * gap + g.uniform(-.3, .3), .2 + .1 * i), turned(('z', a))) @ np.diag((min(w + 1.8, 13.) * g.uniform(.82, 1.12), wide * g.uniform(.85, 1.2), 1, 1)))
    for i, places in enumerate(lots): tone = colour * (1., .82, 1.14)[i]; places and b.add([panel(put((0, 0, .35)), oblong(-.5, .5, -.5, .5)), rim(put((0, 0, .35)), oblong(-.5, .5, -.5, .5), .45)], calm_(lambda c, tone=tone, i=i: (c.lay(c.all, tone, .9), np.multiply(c.col, (.84 + .32 * cloud(c.L * (1.5, 9, 1), 1.3, 5 + i, 2))[:, None], out=c.col), c.lay(.6 * step(.42, .47, np.abs(c.b)) + .5 * (np.abs(c.LN[:, 2]) < .5), tone * .5), np.subtract(c.lies, 2, out=c.lies))), places, fine=.6)
def in_bays(k, kinds):
    """The windows of a block, for `nail`: kinds {name of a bay: [(where along it, its middle above the floor, both of 1, wide, high), ..]}"""
    q = flatly(k.plan); d = np.roll(q, -1, 0) - q; long = np.linalg.norm(d, axis=1); out = []
    for i in range(len(q)):
        n = max(1, round(long[i] / k.bay)); w = long[i] / n; F = upright((*q[i], 0), d[i] / long[i])
        for s, (z, z2) in enumerate(zip(k.levels, k.levels[1:])): out += [(F @ put(((j + u) * w, z + (z2 - z) * v, 0)), wide, high) for j in range(n) for u, v, wide, high in kinds.get(k.kind(i, j, n, s), ())]
    return out
def in_walls(plan, spots, size):
    """The same for what `set_` has set into a wall"""
    q = flatly(plan); d = np.roll(q, -1, 0) - q; long = np.linalg.norm(d, axis=1); return [(upright((*q[i], 0), d[i] / long[i]) @ put((u, v + size[1] / 2, .12)), *size) for i, u, v in spots]
def coils(b, runs, high=4.6):
    """Rolls of wire, dark in every weather: runs [((x, y), (x, y), z), ..]"""
    if not HELD[0]: return
    b.wiring = dict(coil=True)
    for a, e, z in runs: a, e = V(*a, z), V(*e, z); up = V(0, 0, high); net = v_lean(b.lean, np.array([[a, e], [a + up, e + up]])); b.wires.append((b.part, net, toolbox.upright(net), np.array([[(0, 0), (np.linalg.norm(e - a), 0)], [(0, high), (np.linalg.norm(e - a), high)]]) / toolbox.WIRE))
def round_rim(plan, z, seed=3, inside=1., share=.62, sides=None):
    """Runs for `coils` along the rim of a roof: on each side a piece or two, with a gap"""
    q = flatly(plan); q = inset(np.c_[q, 0 * q[:, :1]], V(0, 0, 1), inside, False)[:, :2]; g = np.random.default_rng(seed); out = []
    for i in range(len(q)) if sides is None else sides:
        a, d = q[i], q[(i + 1) % len(q)] - q[i]; n = 1 if np.linalg.norm(d) < 45 else 2
        for j in range(n): t = g.uniform(0, 1 - share); out.append((a + d * (j + t) / n, a + d * (j + t + share) / n, z))
    return out
chain = toolbox.wire
def wire(n=128, coil=False, **k):
    """The picture of the wire: of a fence as the toolbox has it, or of rolls, loop behind loop"""
    if not coil: return chain(n, **k)
    y, x = (np.mgrid[:n, :n] + .5) / n * 8; d = np.min([np.abs(np.hypot((x - a + 4) % 8 - 4, y - h) - r) for a, h, r in ((1.33, 2.3, 1.92), (4., 2.3, 1.92), (6.67, 2.3, 1.92))], 0); return np.dstack([np.broadcast_to(rgb(40, 40, 44), (n, n, 3)) * (1.3 - .4 * step(0, .3, d))[..., None], np.maximum(step(.42, .22, d), 28 / 255)])          # no hole quite without alpha: there Safari's engine forgets the colour
toolbox.wire = wire
smaller = town.small
def small(path, sheet=None):
    """As town.small, which takes the last material of a file for that of the town; where there is wire that one stands behind it, so the two change places first"""
    f = open(path, 'rb').read(); n = struct.unpack('<I', f[12:16])[0]; top = json.loads(f[20:20 + n]); all_ = top['materials']
    if sheet and all_[-1].get('name') == 'wire':
        k = len(all_) - 1; all_[k - 1:] = all_[:k - 2:-1]; change = {k: k - 1, k - 1: k}
        for mesh in top['meshes']:
            for q in mesh['primitives']: q['material'] = change.get(q['material'], q['material'])
        text = json.dumps(top, separators=(',', ':')).encode(); text += b' ' * (-len(text) % 4); open(path, 'wb').write(f[:8] + struct.pack('<I', len(text) + len(f) - 20 - n + 20) + struct.pack('<I4s', len(text), b'JSON') + text + f[20 + n:])
    return smaller(path, sheet)
town.small = small


# ---------------------------------------------------------------- fire
def sooty(P, fires, up, seed=71):
    """How much soot lies at these places, 0 to 1, as `heat` of the first half says where it comes from, but as one sees it near by: drawn out upwards in thin lines, its edge ragged and full of grains. Out: that, and the lines alone"""
    wild = np.stack([cloud(P, .13, seed + k, 2) - .5 for k in (21, 22, 23)], 1) * 7 + np.stack([cloud(P, .6, seed + k, 2) - .5 for k in (24, 25, 26)], 1) * 2.6; h = heat(P + wild, fires, up); way = np.where(up[:, None], V(1, 1, .07), V(.16, 1.1, 1)); line = cloud(P * way, .62, seed, 3) - .5; grain = cloud(P, 1.45, seed + 1, 2) - .5; fine = cloud(P * np.where(up[:, None], V(1, 1, .3), 1.), .55, seed + 2, 3) - .5
    return np.clip(h * (.92 + 1.9 * line) + step(.03, .3, h) * (.75 * line + .8 * fine + .85 * grain), 0, 1.2), line
def burnt(c, fires, much, seed=71, gain=1.):
    """What fire and shots leave on a house: a few places, no two of one size, each begins at a window or a hole and is drawn upwards, black at its heart and grainy at its edge; between them the wall is clean but for thin dark lines where smoke and water ran. On a roof streaks round the hole, black and pale crumbs near it. gain: less than 1 on boards, whose pictures one can still make out"""
    up = np.abs(c.N[:, 2]) < .6; k, line = sooty(c.P, fires, up, seed); k = k * gain; far = step(.45, .68, cloud(c.P * np.where(up[:, None], V(1, 1, .5), 1.), .05, seed + 3, 3)); veil = np.clip(much * (.55 + .9 * far) * (.55 + 2.6 * line) * np.where(up, 1., 1.45), 0, .85); film, core = step(.05, .55, k), step(.36, .72, k)
    c.col = c.col * (1 - veil[:, None] * V(.9, .95, 1.)) * (1 - .6 * film[:, None] * V(.94, .99, 1.)); c.lay(.8 * core, CINDER * (.5 + .9 * cloud(c.P, .8, seed + 4, 3))[:, None]); c.glow = c.glow * (1 - .95 * step(.1, .35, k))[:, None]; c.lies -= .7 * film * (not now['winter']); c.soil = np.maximum(film * .5, core)
    crack = step(.011, .003, np.abs(cloud(c.P, .17, seed + 11, 4) - .5)) * step(.52, .6, cloud(c.P, .06, seed + 12, 2)); c.lay(.7 * crack * gain, CINDER * .8); near = step(.02, .3, k); wild = .5 * (cloud(c.P, 1.2, seed + 5, 2) - .5); pit = specks(c.P, 6.2, .4 + .35 * near, seed + 6, (.1, .34)) + wild; c.lay(.55 * up * step(.5, .1, pit), BROKEN * 1.02); c.lay(.9 * step(.1, -.1, pit), BLACK * 1.4); crumb = specks(c.P, 2.4, .05 + .75 * near, seed + 8, (.14, .36)) + wild; c.lay(.8 * ~up * step(.06, -.1, crumb), np.where((cloud(c.P, .5, seed + 9, 1) > .5)[:, None], BROKEN * .95, CINDER))
def tongue(c, u, v, u0, u1, top, high, seed=0):
    """Soot that has gone up the wall out of an opening: thin lines, widest at its foot, grainy above"""
    a = (v - top) / high; w = (u1 - u0) / 2; d = np.abs(u - (u0 + u1) / 2) - w - .3 + w * .7 * np.clip(a, 0, 1); line, grain = cloud(c.P * V(1, 1, .12), .8, 31 + seed, 3) - .5, cloud(c.P, 1.45, 32 + seed, 2) - .5; c.lay(.85 * step(.35, -.45, d + 3.4 * line + 1.6 * grain) * step(1.05, .2, a + 1.3 * line + .5 * grain) * (a > -.05), CINDER * .8)
who = lambda c, *q: float(one(*(float(c.M[i, 3]) / 7. for i in range(3)), sum(x * k for x, k in zip(q, (1., 3.1, 7.3)))))      # a chance for this window of the one wall on which the piece is painted
def hot(c, u, v): return float(heat(v_lean(c.M, V(u, v, 0)[None]), now['fires'])[0]) if now['much'] and len(now['fires']) else 0.          # how near a fire this window of the piece lies
def splinters_(c, on, d, tone):
    """A pane that is out: black, splinters along its frame"""
    jag = .1 + 2.1 * np.clip(men.noise(c.P, 1.5, 9) - .5, 0, 1); c.lay(on, BLACK, .9); c.lay(.7 * on * step(jag + .1, jag - .1, d), tone * 1.5)
def pane(c, u, v, u0, u1, v0, v1, bars=2, lit=False, frame=rgb(190, 190, 182), curtain=None, glass=GLASS_, across=0, colour=LAMP):
    """As asia_parts.pane; where the house is hit the window is out by chance"""
    q = who(c, u0, v0) if now['much'] else 1.
    if q >= .62 * now['much'] + 1.3 * hot(c, (u0 + u1) / 2, (v0 + v1) / 2): whole_pane(c, u, v, u0, u1, v0, v1, bars, lit, frame, curtain, glass, across, colour); powder(c, field(u, v, u0 - .5, u1 + .5, v0 - .75, v0 - .2)); return
    on = field(u, v, u0, u1, v0, v1); d = np.minimum(np.minimum(u - u0, u1 - u), np.minimum(v - v0, v1 - v)); tongue(c, u, v, u0, u1, v1, (v1 - v0) * (.5 + 1.1 * ((q * 91.7) % 1))); c.lay(field(u, v, u0 - .35, u1 + .35, v0 - .35, v1 + .35), frame * (.3 if (q * 37.3) % 1 > .4 else .7), .9); splinters_(c, on, d, glass); k = (q * 53.1) % 1
    if bars > 1 and k < .5: x = (u - u0) / (u1 - u0) * bars; c.lay(on * step(.22, .12, np.abs((x + .5) % 1 - .5) * (u1 - u0) / bars) * (x > .3) * (x < bars - .3) * (v < v0 + (v1 - v0) * (.4 + 1.2 * k)), frame * .35)
    c.lay(field(u, v, u0 - .5, u1 + .5, v0 - .75, v0 - .3), frame * .8); powder(c, field(u, v, u0 - .5, u1 + .5, v0 - .75, v0 - .2)); c.glow = c.glow * (1 - on)[:, None]; c.lies = c.lies - on
whole_pane = asia_parts.pane
asia_parts.pane = asia2_parts.pane = asia_faces.pane = pane
whole_leaves = asia2_parts.leaves
def leaves(c, u, v, u0, u1, v0, v1, colour):
    """Leaves of wood; in a fire some are gone, or charred below"""
    q = who(c, u0, v0 + 5) if now['much'] else 1.
    if q < .55 * now['much']: on = field(u, v, u0, u1, v0, v1); tongue(c, u, v, u0, u1, v1, (v1 - v0) * .7); c.lay(on, BLACK); c.lies -= on; return
    whole_leaves(c, u, v, u0, u1, v0, v1, colour)
asia2_parts.leaves = leaves

class Building(asia_faces.Building):
    """As of both halves. kinds: in so many kinds a bay that stands often lies on the picture when the house is hit. bare: it stays without snow"""
    bare, smoke, burns = False, 71, 1.
    def __init__(b, *a, **k): super().__init__(*a, **k); b.winter, b.fires = WINTER[0], []
    def add(b, sheets, paint=None, at=None, both=False, fine=1.):
        coat = b.painter(paint); is_board = getattr(coat, '__qualname__', '').startswith(('sign.', 'flagboard.', 'board.')); M = b.lean @ (np.eye(4) if at is None else at if np.shape(at) == (4, 4) else at[0])
        @functools.wraps(coat)
        def skin(c):
            c.M = M; now.update(much=GONE.get(b.state, 0) * min(b.burns, 1.), winter=b.winter, fires=b.fires); coat(c)
            if b.hurt and not (getattr(coat, 'burnt', False) or getattr(coat, 'clean', False)): burnt(c, b.fires, VEIL[b.state] * b.burns * (.6 if is_board else 1.), b.smoke, .5 if is_board else 1.)
            getattr(c, 'after', lambda: None)()                           # what a paint says stays as it is in spite of the fire
            weather(c)
            if b.unlit: c.glow = c.glow * 0
            if b.winter: snowed(c)
            elif b.bare: c.lies = c.lies * 0 - 9.
            now.update(much=0., winter=False, fires=())
        super(asia2_parts.Building, b).add(sheets, skin, at, both, fine)
        for sh in b.pieces[-1].sheets: sh.often = len(b.pieces[-1].places) > 3          # what stands at several places goes onto the town's picture whole or not at all: cut up, it has more triangles at each of them, and some of these showed a black corner of it
        if getattr(coat, 'own', False) or is_board:
            for sh in b.pieces[-1].sheets: sh.own = True
    def share(b, sheets, paint, places, **k):
        if not len(places): return
        b.soot = b.fires
        try: super().share(sheets, paint, places, **k)
        finally: b.soot = []
asia_parts.Building = Building

# How light each house is against the game's own in a match (zz/light.py beside the notes), set once for all its states; and how much more or less than others it burns
LIGHT = dict(cbnaptunit=.86, cbnretal01=1.05, cbnapart01=1.1, cbapt01=1.11, cbnelecrtl=1.14, cbfwfctry=1.13, cbndealers=1.08, cbnhongk01=1.09, cbntraist=1.13, cbngasst=1.1, cbntbuil=1.1, cbnretal04=1.08, cbnaptcom=1.05)
WINTER_LIGHT = dict(cbntvstat=1.17, cbniteclub=1.12, cbngovbuil=1.1, cbnaptunit=1., cbfwfctry=1., cbnelecrtl=.96)          # else 1.05
BURNS = {'damaged': dict(cbngasst=1.5, cbniteclub=1.3, cbngovbuil=1.3, cbnaptunit=1.3, cbnretal01=1.2, cbnretal03=1.1, cbndealers=1.6, cbntbuil=1.3, cbnaptcom=.85, cbnhongk01=.8), 'ruin': dict(cbnaptunit=1., cbnretal01=1.1, cbapt01=2.1, cbnelecrtl=1.35, cbnapart01=1.15, cbntvstat=1.25, cbnretal03=1.35, cbnretal04=1.5, cbntbuil=1.5, cbngovbuil=2.1, cbndealers=2.6, cbnhongk01=.8, cbnaptcom=1.15, cbfwfctry=1.4, cbngasst=1.9, cbniteclub=2.1)}
BRIGHT = {'whole': dict(bright=1.), 'damaged': dict(bright=1., dusty=.35), 'ruin': dict(bright=1., dusty=.4), 'rubble': dict(bright=.92, dusty=.6)}
def licks(blocks, state, seed, gaps=()):
    """Small fires at single windows, beside the large ones that a program names: (x, y, z, radius), at the head of a window, few on each side and no two of one size"""
    g = np.random.default_rng(seed); out = []
    for name, k in blocks.items():
        q = flatly(k.plan); d = np.roll(q, -1, 0) - q; long = np.linalg.norm(d, axis=1)
        for i in range(len(q)):
            n = max(1, round(long[i] / k.bay)); many = long[i] * (k.levels[-1] - k.levels[0]) / {'damaged': 1000, 'ruin': 700}[state]; spots = [(j, s) for j in range(n) for s in range(len(k.levels) - 1) if k.levels[s + 1] - k.levels[s] < 17 and k.kind(i, j, n, s) is not None]
            for j, s in [spots[m] for m in g.permutation(len(spots))[:int(many + g.uniform(0, 1))]]: at = q[i] + d[i] * (j + g.uniform(.3, .7)) / n; out.append((*at, k.levels[s] + (k.levels[s + 1] - k.levels[s]) * g.uniform(.55, .85), 2.4 + 6.5 * g.uniform(0, 1) ** 2.2))
    return out
def house(plot, state, blocks, ground, fires=(), gaps=(), open_=(), look=(), burns=1., kinds=4, colour=BROKEN, pages=1, roofs=(), drops=()):
    """A house out of its blocks (asia_parts.Block), all standing. gaps: {block: {(side, bay, storey)}}, what is gone; open_: blocks without their roof (`shell`); roofs: {block: outline} of a roof from which a piece is gone; drops: {block: how far} its roof has come down inside its walls (b.tops says how high it is now). As rubble it is only the slab: asia2_rubble.py has the rest. Gives the building and up(name, x, y, r): whether something stands on that roof."""
    unlit = plot in UNLIT; burns *= BURNS.get(state, {}).get(plot, 1.); Building.unlit, Building.bare, Building.burns, Building.kinds = unlit, unlit, burns, kinds; gaps, roofs, drops = dict(gaps or {}), dict(roofs or {}), dict(drops or {})
    try:
        if state == 'rubble': b = Building(plaster(RENDER), state, parts_of(plot, state)[1], pages, parts_of(plot, state)[0]); b.fires = list(fires); ground and ground[1] is not None and b.slab(ground[0], .35, 3, ground[1], fine=.35); up = lambda *a: False
        else:
            keep, hidden = parts_here(plot, state); b = Building(plaster(RENDER), state, hidden, pages, keep); b.fires = list(fires) + (licks(blocks, state, sum(map(ord, plot))) if state != 'whole' else []); slabs = [(k.plan, k.levels[0], k.levels[-1]) for k in blocks.values()]; ground and ground[1] is not None and b.slab(ground[0], .35, 3, ground[1], fine=.35)
            for name, k in blocks.items():
                size = np.ptp(flatly(k.plan), axis=0); off = gaps.get(name, ()); over = [(p, top) for p, low, top in slabs if p is not k.plan and low <= k.levels[0] + .1]; kind = (lambda i, j, n, s, k=k, off=off: None if (i, j, s) in off else k.kind(i, j, n, s)); room = abs(turning(flatly(k.plan))); flat = .55 if room < 5000 else .42 if room < 20000 else .26
                block(b, k.plan, k.levels, kind, k.tiles, k.bay, (), (), k.roof, k.rim, k.high, over, k.inside, k.seed, rooms=False, flat=flat, lid=name not in open_ and name not in roofs and name not in drops and k.high is not None)
                if off: opened(b, k, off, k.seed)
                if name in roofs: lid(b, k.plan, roofs[name], k.levels[-1], k.high, k.roof, k.rim, k.seed, flat)
                if name in drops: inside_rim(b, k, drops[name], flat)
                if name not in open_: c = flatly(k.plan).mean(0); b.casts(c + (flatly(k.plan) - c) * (1 - 1.2 / max(size.min() / 2, 3)), (k.levels[0] - (1 if k.levels[0] < 1 else 0), k.levels[-1] - drops.get(name, 0)))
            up = lambda name, x, y, r=3.: name not in open_ and (name not in roofs or asia2_parts.within((x, y), roofs[name]))
    finally: Building.unlit, Building.bare, Building.burns, Building.kinds = False, False, 1., 0
    b.unlit, b.bare, b.burns, b.kinds = unlit, unlit, burns, kinds; b.smoke = 71 + sum(map(ord, plot)) % 97; b.look |= BRIGHT[state] | dict(look); b.look['bright'] *= WINTER_LIGHT.get(plot, 1.05) if WINTER[0] and not unlit else LIGHT.get(plot, 1.); b.torn = [(q[i] + (q[(i + 1) % len(q)] - q[i]) * (j + .5) / max(1, round(np.linalg.norm(q[(i + 1) % len(q)] - q[i]) / k.bay))).tolist() + [(k.levels[s] + k.levels[s + 1]) / 2] for name, off in gaps.items() for k in [blocks[name]] for q in [flatly(k.plan)] for i, j, s in off]; b.tops = {name: k.levels[-1] - drops.get(name, 0) for name, k in blocks.items()}; return b, up


# ---------------------------------------------------------------- towers of glass
def skyglass(c, u, v, at, n=(7, 2), glass=rgb(128, 146, 154), bar=.2, frame=rgb(150, 160, 162), lit=0., rooms=3, seed=0, tone=1.35, vary=.3, shine=.9):
    """A band of glass in which the sky stands, pale, each pane a little other; by night rooms several panes wide are lit, most a warm green, some amber, with what stands in them dark before the light. at: (u0, u1, v0, v1)"""
    u0, u1, v0, v1 = at; before = c.glow.copy(); much, now['much'] = now['much'], 0.; glazed(c, u, v, at, n, glass, bar, frame, lit, V(1., 1., 1.), seed, tone, 0., rooms=rooms, deep=.25, vary=vary, shine=shine); x = np.clip(np.floor((u - u0) / (u1 - u0) * n[0]), 0, n[0] - 1); q = one(np.floor(x / rooms), seed + 3.7); hue = np.where((q > .68)[:, None], V(1., .78, .46), V(.84, 1., .74)); things = .55 + .6 * step(.38, .6, cloud(np.c_[u, v * .7, u * 0 + seed], .5, 77, 3)) * step(-.1, .5, (v - v0) / (v1 - v0) + .3); c.glow = before + (c.glow - before) * hue * np.minimum(things, 1.1)[:, None]; now['much'] = much; much and panes_out(c, u, v, at, n, much, glass)
def panes_out(c, u, v, at, n, much, glass=GLASS_, grow=1.):
    """Panes of a wall of glass that are out: whole fields of them, where the fire was, and single ones beside it"""
    u0, u1, v0, v1 = at; on = field(u, v, u0, u1, v0, v1); x, y = (u - u0) / (u1 - u0) * n[0], (v - v0) / (v1 - v0) * n[1]; i, j = np.clip(np.floor(x), 0, n[0] - 1), np.clip(np.floor(y), 0, n[1] - 1); w, h = (u1 - u0) / n[0], (v1 - v0) / n[1]; away = V((i + .5 - x) * w, (j + .5 - y) * h); X = V(*c.M[:3, 0]); mid = c.P + away[0][:, None] * X + away[1][:, None] * V(0, 0, 1.)          # each pane is asked at its middle
    q = cloud(mid, .055 * grow, 91, 2) + .16 * (one(np.round(mid @ V(.7, .9, .3)), 3) - .5); gone = on * (q < .30 + .42 * much); d = np.minimum(np.minimum(x - i, 1 - x + i) * w, np.minimum(y - j, 1 - y + j) * h); splinters_(c, gone, d, glass * .8); c.glow = c.glow * (1 - gone)[:, None]
def crumple(b, since, much=2., scale=.3, seed=3):
    """Sheet that has been crushed: what was made since stands in flat facets that look every way"""
    for p in b.pieces[since:]:
        for sh in p.sheets:
            at = np.asarray(sh.at, float); g = V(*[men.noise(at, scale, seed + k) - .5 for k in range(3)]).T * 2 * much; at = at + g; q = at[sh.tri].reshape(-1, 3); n = np.cross(q[1::3] - q[::3], q[2::3] - q[::3]); old_ = np.asarray(sh.normal, float)[sh.tri].mean(1); n = unit(n) * np.sign((n * old_).sum(1, keepdims=True) + 1e-9); sh.at, sh.normal, sh.flat, sh.tri = q, np.repeat(n, 3, 0), np.asarray(sh.flat)[sh.tri].reshape(-1, 2), np.arange(len(q)).reshape(-1, 3)


# ---------------------------------------------------------------- what is open
def calm_(f): f.burnt = True; return f
def room_(tone, seed=3):
    """A wall within the house: its faded paint, soot under the ceiling, a dark door in some"""
    def paint(c): c.lay(c.all, tone, .95); blotch(c, 1.15, .6, .16, seed); h = max(float(np.ptp(c.b)), 1.) if len(c.b) else 1.; c.col = c.col * (1 - .6 * step(.35, 1., c.b / h + .6 * (cloud(c.P, .22, seed, 3) - .5)))[:, None]; c.lay(.9 * step(.5, .62, cloud(c.P, .17, seed + 3, 4)), CINDER * .7); c.lies -= 2
    return calm_(paint)
def floor_(tone=BROKEN, seed=5):
    """A broken floor: its edge thick and pale, its field dark with what fell on it"""
    def paint(c):
        up = np.abs(c.N[:, 2]) > .5; c.lay(c.all, tone, .95); blotch(c, 1.08, .8, .25, seed, .7); c.col = c.col * (1 - .6 * up * step(.35, .9, c.edge))[:, None]; crumb = specks(c.P, 2., .6, seed, (.16, .42)) + .5 * (cloud(c.P, 1.3, seed + 2, 2) - .5); c.lay(.8 * up * step(.08, -.08, crumb), tone * .95); c.lay(.7 * step(.55, .66, cloud(c.P, .26, seed + 1, 4)), CINDER); c.lies -= 1.2 * (1 - up) + .4 * up
    return calm_(paint)
LEVEL = np.stack([V(1., 0, 0), V(0, 0, -1.), V(0, 1., 0)], 1)              # columns: X along the wall, Y into the house, Z up, in the space of a wall (X along, Y up, Z out)
def jagged(p, e, step_=2.2, rough=.7, seed=1):
    """A broken edge from p to e: straight pieces with corners, no wave"""
    g = np.random.default_rng(seed); p, e = V(*p), V(*e); long = np.linalg.norm(e - p); n = max(1, round(long / step_)); d = (e - p) / max(long, 1e-6); s = V(-d[1], d[0]); out = [p]; k = 0.
    for i in range(1, n):
        q = p + d * long * (i + g.uniform(-.25, .25)) / n; new = g.uniform(-rough, rough); out += [q + s * k, q + s * new] if g.uniform() < .55 else [q + s * new]; k = new
    return np.array(out + [e])
ROOMS = [rgb(112, 102, 84), rgb(84, 92, 92), rgb(118, 108, 92), rgb(92, 78, 66), rgb(98, 100, 94)]
def opened(b, k, off, seed=1, deep=6.5, thick=1.5):
    """k: the block; off: {(side, bay, storey)} that are gone. One looks into it as into a doll's house."""
    q = flatly(k.plan); n = len(q); d = np.roll(q, -1, 0) - q; long = np.linalg.norm(d, axis=1); d = d / long[:, None]; bays = [max(1, round(l / k.bay)) for l in long]; deep = min(deep, .42 * np.ptp(q, axis=0).min()); g = np.random.default_rng(seed); scrap = []
    for i, j, s in sorted(off):
        w, z, z2 = long[i] / bays[i], k.levels[s], k.levels[s + 1]; h = z2 - z; M = upright((*q[i], 0), d[i]) @ put((j * w, z, 0)); gone = lambda a, t: (a, t, s) in off; left = gone(i, j - 1) if j else None; right = gone(i, j + 1) if j < bays[i] - 1 else None; p, e = (i - 1) % n, (i + 1) % n
        cl = j == 0 and gone(p, bays[p] - 1); cr = j == bays[i] - 1 and gone(e, 0); open__ = lambda a, e_: math.pi - math.atan2(d[a][0] * d[e_][1] - d[a][1] * d[e_][0], d[a] @ d[e_]); x0 = deep / math.tan(open__(p, i) / 2) if cl else 0.; x1 = w - (deep / math.tan(open__(i, e) / 2) if cr else 0.); below, above = (i, j, s - 1) in off, (i, j, s + 1) in off; seed_ = seed * 53 + i * 17 + j * 5 + s; jut = g.uniform(.2, 1.9) if below else .0
        tone = ROOMS[int(dice(i, j, s, 5) * 4.99)]; F = np.eye(4); F[:3, :3] = LEVEL; F[:3, 3] = (0, .06, 0)
        front = jagged((.05, -jut), (w - .05, -jut + (g.uniform(-.9, .9) if below else 0)), 2.6, .7 if below else .15, seed_); plan = np.r_[front, [(x1 - .05 * (not cr), deep), (x0 + .05 * (not cl), deep)]]          # two open rooms meet at a corner of the house in one line
        if s > 0 or k.levels[0] > 1: b.add([panel(M @ F, plan), rim(M @ F, plan, thick)], floor_(seed=seed_ % 7), fine=.7)
        else: b.add([panel(M @ F @ put((0, 0, .35)), plan)], floor_(BROKEN * .7, seed_ % 7), fine=.6)
        top = h - (thick if above else .2); b.add([panel(np.eye(4), oblong(x0, x1, 0, top))], room_(tone, seed_ % 5), M @ put((0, 0, -deep)), fine=.5)
        for x, near, corner, face_ in ((0., left, cl, 1.), (w, right, cr, -1.)):
            if near or corner: continue
            E = np.eye(4); E[:3, :3] = np.stack([V(0, 0, 1.), V(0, 1., 0), V(-1., 0, 0)], 1); E[:3, 3] = (x + .1 * face_, 0, -deep); b.add([panel(np.eye(4), oblong(0, deep - .3, 0, top), (), face_ > 0)], room_(tone * .9, (seed_ + 2) % 5), M @ E, fine=.4)
            if near is None: continue                                    # where the next wall stands its edge is broken in steps, as bricks and frames are
            t = np.linspace(0, h, 6); u = g.uniform(.1, 1.9, 5); line = [(x, 0)] + [(x + face_ * u[m], t[m + a]) for m in range(5) for a in (0, 1)] + [(x, h)]; line = np.array(line) if face_ > 0 else np.array(line)[::-1]; line = line if turning(line) > 0 else line[::-1]; b.add([panel(M, line), rim(M, line, 1.1)], crumb_, fine=.8)
        if g.uniform() < (.65 if not below else .25):                     # here and there a stump of the wall, in steps
            a, e_ = .1, w - .1; a, e_ = (a, a + (e_ - a) * g.uniform(.4, .8)) if g.uniform() < .5 else (e_ - (e_ - a) * g.uniform(.4, .8), e_); m = max(3, round((e_ - a) / 1.9)); t = np.linspace(a, e_, m + 1); u = np.clip(h * g.uniform(.0, .36, m), .15, None); line = [(a, -.1), (e_, -.1)] + [(t[r + c_], u[r]) for r in range(m - 1, -1, -1) for c_ in (1, 0)]; b.add([panel(M, line), rim(M, line, 1.1), panel(M @ put((0, 0, -1.1)), line, (), True)], crumb_, fine=.8)
        scrap.append((M @ put((w * g.uniform(.3, .7), .2, -deep * g.uniform(.25, .6)), LEVEL))[:3, 3])
    if scrap: b.share(solid([np.c_[ragged(0, 0, (1.5, 1.1), 3, 6, .4) * r, np.full(6, z)] for z, r in ((-.2, 1.1), (1.1, .5))], 0), floor_(BROKEN * .9, 3), [put(p, turned(('z', g.uniform(0, 360)))) for p in scrap[::2]], fine=.9)
@calm_
def crumb_(c): c.lay(c.all, BROKEN * .78); blotch(c, 1.12, .7, .3, 4, .8); joints(c, (1.5, c.s, 0), dark=.22, wide=.16); c.lay(.8 * step(.5, .62, cloud(c.P, .3, 8, 4)), CINDER)
def hang(b, M, w, long, steep, tone=BROKEN, seed=1, thick=1.1):
    """A piece of floor or wall that hangs from an edge by its iron. M: the edge, X along it, Y out of the house, Z up"""
    o = np.r_[[(0, 0)], [(w, 0)], jagged((w, long * .9), (0, long * .75), 2.4, .9, seed)]; A = M @ put((0, 0, -.2), turned(('x', -steep))); b.add([panel(A, o), rim(A, o, thick), panel(A @ put((0, 0, -thick)), o, (), True)], floor_(tone, seed % 7), fine=.8)


# ---------------------------------------------------------------- roofs: a corner gone, or fallen in between the walls
def lid(b, plan, left, z, high, paint, edge, seed=1, flat=.55):
    """A flat roof from which pieces are gone. left: what is left of its outline; where that runs along the house there is the parapet"""
    q, l = flatly(plan), flatly(left); M = put((0, 0, z)); b.add([panel(M, l), rim(M, l, 1.3)], lambda c: (b.painter(paint)(c), c.lay(.85 * step(.9, .2, c.edge) * (c.N[:, 2] > .5) + (c.N[:, 2] < .5), BROKEN)), fine=flat); d = np.roll(q, -1, 0) - q
    on = lambda p: min(np.linalg.norm(p - (a + e * np.clip((p - a) @ e / (e @ e), 0, 1))) for a, e in zip(q, d)) < .3
    n = len(l); there = [on(l[i]) and on(l[(i + 1) % n]) and on((l[i] + l[(i + 1) % n]) / 2) for i in range(n)]; path, first = [], there.index(False); rims = []
    for i in [(first + 1 + k) % n for k in range(n)]:
        if there[i]: path = path or [l[i]]; path.append(l[(i + 1) % n])
        elif path: rims.append(path); path = []
    for path in rims: b.walls(np.array(path), (z - 1, z + high), 1.2, closed=False, low=z, paint=edge, seed=seed, fine=flat)
def plate(b, outline, z, tilt=(0., 0.), paint=None, thick=1.3, fine=.6, pale=BROKEN, under=False):
    """A flat piece of a broken roof: its middle at the height z, and how much it climbs for each unit along x and y. Its broken sides are pale and as thick as the slab was."""
    q = flatly(outline); q = q if turning(q) > 0 else q[::-1]; m = q.mean(0); n = unit(V(-tilt[0], -tilt[1], 1.)); coat = b.painter(paint); sheets = []
    for sh in [panel(np.eye(4), q), rim(np.eye(4), q, thick)] + ([panel(put((0, 0, -thick)), q, (), True)] if under else []): at = np.array(sh.at, float); at[:, 2] += z + (at[:, :2] - m) @ np.array(tilt); level = np.abs(np.asarray(sh.normal)[:, 2:]) > .5; sheets.append(Sheet(at, np.where(level, n * np.sign(np.asarray(sh.normal)[:, 2:] + 1e-9), sh.normal), sh.flat, sh.tri, sh.edge))
    b.add(sheets, lambda c: (coat(c), c.lay(.85 * step(.8, .2, c.edge) + (np.abs(c.N[:, 2]) < .4), pale)), fine=fine)
def torn_field(x0, x1, y0, y1, rough=(), seed=1, step_=3.4, much=1.2):
    """A rectangle, the sides of `rough` (0: y0, 1: x1, 2: y1, 3: x0) broken in straight pieces"""
    p = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]; return np.concatenate([jagged(p[i], p[(i + 1) % 4], step_, much, seed + i)[:-1] if i in rough else [p[i]] for i in range(4)])
def shell(b, k, low, paint=None, holes=None, wall=1.3, top=None, edge=None):
    """The walls of a block whose roof is gone, as one sees them from above: their inner side down to `low`, black from the fire, with the openings of its windows (holes: (how wide, from, to, each so many units) for a storey), and their broken upper edge. top: another height than that of the block"""
    q = flatly(k.plan); z1 = k.levels[-1] + (k.high or 0) if top is None else top; d = np.roll(q, -1, 0) - q; long = np.linalg.norm(d, axis=1)
    def inner(c, L=1.):
        c.lay(c.all, (ROOMS[2] if paint is None else paint) * 1.1, .95); blotch(c, 1.2, .65, .14, 5)
        for z in k.levels[1:]: c.lay(.7 * band(z - 1.2, z, c.z, .1), BROKEN * .8)
        if holes:
            for z, z2 in zip(k.levels, k.levels[1:]): w, a, e, gap = holes; x = np.abs((c.a / gap) % 1 - .5) * gap; v = c.z - z; on = step(.12, -.12, x - w / 2) * band(a, z2 - z - e, v, .1); tongue(c, x, v, -w / 2, w / 2, z2 - z - e, 4.); c.lay(step(.12, -.12, x - w / 2 - .4) * band(a - .5, z2 - z - e + .3, v, .1), BROKEN * .9); c.lay(on, rgb(52, 55, 58)); c.lay(on * step(a + 1.2, a, v), rgb(128, 126, 120))
        c.lay(.9 * step(.47, .6, cloud(c.P * V(1, 1, .8), .15, 15, 5)), CINDER * .8); c.lay(.5 * step(low + 9, low, c.z), BLACK * 2); c.lies -= 1.5
    calm_(inner)
    for i in range(len(q)): F = upright((*q[i], 0), d[i] / long[i]); b.add([panel(np.eye(4), oblong(wall, long[i] - wall, low, z1), (), True)], inner, F @ put((0, 0, -wall)), fine=.55)
    inn = inset(np.c_[q, 0 * q[:, :1]], V(0, 0, 1), wall, False)[:, :2]; ring = np.array([np.r_[q, q[:1]], np.r_[inn, inn[:1]]]); net = np.dstack([ring, np.full(ring.shape[:2], z1)]); b.add([grid(net, np.broadcast_to(V(0, 0, 1.), net.shape))], edge if edge is not None else BROKEN, fine=.6)
    for i in range(len(q)): e, w = (i + 1) % len(q), (q[i] + q[(i + 1) % len(q)]) / 2; n = V(d[i][1], -d[i][0]) / long[i]; a = [q[i] - n * .1, q[e] - n * .1, q[e] - n * .8, q[i] - n * .8]; b.cast.append(solid([np.c_[np.array(a), np.full(4, h)] for h in (k.levels[0] - (k.levels[0] < 1), z1 - .6)], 0))
def cracked(coat, lines=3, seed=3):
    """A flat roof that has broken along straight lines"""
    def paint(c):
        coat(c); g = np.random.default_rng(seed); lo, hi = c.P.min(0), c.P.max(0)
        for _ in range(lines): p = lo + (hi - lo) * g.uniform(.1, .9, 3); t = g.uniform(0, np.pi); n = V(math.cos(t), math.sin(t)); u = (c.P[:, :2] - p[:2]) @ n; w = (c.P[:, :2] - p[:2]) @ V(-n[1], n[0]); u = u + .5 * np.sign(np.sin(w * .8 + t * 9)) * (np.abs(w) > 2); on = step(g.uniform(9, 20), 5, np.abs(w)) * (c.N[:, 2] > .5); c.lay(on * step(.3, .14, np.abs(u)), BLACK * 1.3); c.lay(.45 * on * band(.28, .6, u, .08), BROKEN)
    return paint
def inside_rim(b, k, drop, flat=.55):
    """A roof that has come down inside its walls by `drop`, in one piece: the rim stands above it, its inner side burnt"""
    q = flatly(k.plan); z = k.levels[-1] - drop; cast, b.cast = b.cast, []; parapet(b, k); shell(b, k, z - .5, edge=k.rim); b.cast = cast; inn = inset(np.c_[q, 0 * q[:, :1]], V(0, 0, 1), 1.2, False)[:, :2]; b.add([panel(put((0, 0, z)), inn)], cracked(b.painter(k.roof), 4, k.seed), fine=flat)
def parapet(b, k, paint=None, flat=.5):
    """The outer side of a rim above walls that have lost their roof (`shell` has its upper edge)"""
    q = flatly(k.plan); d = np.roll(q, -1, 0) - q; long = np.linalg.norm(d, axis=1); [b.add([panel(upright((*q[i], 0), d[i] / long[i]), oblong(0, long[i], k.levels[-1], k.levels[-1] + k.high))], paint if paint is not None else k.rim, fine=flat) for i in range(len(q))]


def scree(seed=3, tone=BROKEN):
    """Paint of what is left of walls and floors: stones, black and pale, burnt here and there"""
    stones = rubble(tone * .8, (1.7, 1.2), 4)
    def paint(c): stones(c); c.lay(.5, tone * .5); wild = .6 * (cloud(c.P, 1.1, seed, 2) - .5); q = specks(c.P, 2.7, .75, seed + 1, (.2, .46)) + wild; k = specks(c.P, 2., .6, seed + 2, (.2, .46)) + wild; c.lay(.92 * step(.14, -.06, k), BLACK * 1.3); c.lay(.9 * step(.04, -.1, q), tone * 1.1); c.lay(.75 * step(.48, .62, cloud(c.P, .14, seed + 5, 4)), CINDER * .7)
    return calm_(paint)
def faceted(b, tri, paint, fine=.55):
    """Triangles, each flat for itself, all seen from above"""
    at = np.array(tri, float); no = np.cross(at[:, 1] - at[:, 0], at[:, 2] - at[:, 0]); at[no[:, 2] < 0] = at[no[:, 2] < 0][:, ::-1]; no = unit(np.cross(at[:, 1] - at[:, 0], at[:, 2] - at[:, 0])); P = at.reshape(-1, 3); b.add([Sheet(P, np.repeat(no, 3, 0), P[:, :2].copy(), np.arange(len(P)).reshape(-1, 3), lambda q: np.full(len(q), 9.))], paint, fine=fine)
def rubble_field(b, x, y, z, rough=2.4, cell=3.4, seed=3, tone=BROKEN, edge=0., wide=5.):
    """What is left of floors and roof, lying between walls: an uneven field of stones, black and pale. edge: how much lower it lies at its sides, over so many units"""
    g = np.random.default_rng(seed); n, m = (max(3, round((q[1] - q[0]) / cell) + 1) for q in (x, y)); X, Y = np.meshgrid(np.linspace(*x, n), np.linspace(*y, m)); rim_ = np.minimum(np.minimum(X - x[0], x[1] - X), np.minimum(Y - y[0], y[1] - Y)); h = z + g.uniform(-rough, rough, X.shape) * (rim_ > .1) - edge * np.exp(-rim_ / wide); net = np.dstack([X, Y, h]); tri = []
    for i in range(m - 1):
        for j in range(n - 1): a, e, f, k = net[i, j], net[i, j + 1], net[i + 1, j + 1], net[i + 1, j]; tri += [(a, e, f), (a, f, k)] if (i + j) % 2 else [(a, e, k), (e, f, k)]
    faceted(b, tri, scree(seed, tone))
def fallen(b, lots, colour=BROKEN, size=(1.4, 3.6)):
    """Heaps of broken wall: (x, y, z, radius along x, along y, height, pieces): no smooth hill but stones and blocks, every face another way"""
    lots = [q for q in lots if not any(math.hypot(q[0] - x, q[1] - y) < .7 * max(r, 6) and abs(q[2] - z) < 14 for x, y, z, r in b.heaps)]; b.heaps += [(*q[:3], max(q[3:5])) for q in lots]
    for i, (x, y, z, rx, ry, high, n) in enumerate(lots):
        g = np.random.default_rng(i + 3 + int(abs(x) * 7)); m = max(9, min(16, round((rx + ry) * .7))); rings = [[(x + math.cos(t) * q * rx * w, y + math.sin(t) * q * ry * w, z + (h + .22 * v * (0 < q < .95)) * high if h > 0 else z - .6) for t, w, v in zip((np.arange(m) + .5 * (k % 2)) * 2 * np.pi / m, g.uniform(.8, 1.15, m), g.uniform(-1, 1, m))] for k, (h, q) in enumerate(((-1, 1.), (.38, .72), (.74, .42), (1., .14)))]; tri = []
        for a, e in zip(rings, rings[1:]): tri += [t for j in range(m) for t in ((a[j], a[(j + 1) % m], e[j]), (a[(j + 1) % m], e[(j + 1) % m], e[j]))]
        mid = (x, y, z + high); tri += [(rings[-1][j], rings[-1][(j + 1) % m], mid) for j in range(m)]; faceted(b, tri, scree(i + 3, colour), .7); debris(b, (x, y, z), (rx * 1.1, ry * 1.1), n, size, plaster(colour), high=high, seed=i + 11)
asia_parts.fallen = fallen

# ---------------------------------------------------------------- a house gives way
def bent(b, corners, tri, low, high, since=0):
    """All that was made since (a number of b.pieces) comes down along folds: corners (x, y, how far), triangles between them. What is painted on it comes along: a row of windows hangs as its wall does, and soot lies where it burnt"""
    b.pieces[since:] = [p for p in b.pieces[since:] if p.sheets and all(len(sh.tri) for sh in p.sheets)]; before = {id(p) for p in b.pieces}; fold = folded(corners, tri)[0]; sag(b, corners, tri, low, high, since); H = high - low
    def rose(P): D = fold(P)[0]; z = P[:, 2]; Q = np.array(P, float); Q[:, 2] = np.where(z <= low, z, np.where(z >= high - D, z + D, (z - low * D / H) / np.maximum(1 - D / H, .05))); return Q
    def as_it_was(paint, M):
        I = np.linalg.inv(M)
        @functools.wraps(paint)
        def g(c):
            w = Canvas(M, v_lean(I, rose(c.P)), c.LN, c.edge); w.N = c.N; paint(w)
            for k in ('col', 'team', 'lies', 'bare', 'rough', 'glow'): setattr(c, k, getattr(w, k))
        return g
    for p in b.pieces[since:]:
        if id(p) not in before: p.paint = as_it_was(p.paint, p.places[0])
    for k, (part, net, n, uv) in enumerate(b.wires): at = np.array(net, float); q = at.reshape(-1, 3); q[:, 2] -= fold(q)[0] * np.clip((q[:, 2] - low) / H, 0, 1); b.wires[k] = (part, at, n, uv)
    if len(b.fires): q = rose(np.array(b.fires, float)[:, :3]); b.fires = [(*v, f[3]) for v, f in zip(q, b.fires)]
def trough(x0, x1, y0, y1, downs, ends=True):
    """For `bent`: folds across a long house: downs [(x, how far at y0, at y1)]"""
    xs = downs; corners = [(x, y, h) for x, a, e in xs for y, h in ((y0, a), (y1, e))]; return corners, [t for i in range(len(xs) - 1) for t in ((2 * i, 2 * i + 2, 2 * i + 1), (2 * i + 1, 2 * i + 2, 2 * i + 3))]


def flattened(b, since):
    """What was made since, each level face looking where it lies: a roof that `warp` has bent in few large pieces has normals at its corners that lean beside it, and is dark in one street and light in the next"""
    for p in b.pieces[since:]:
        for sh in p.sheets:
            P, tri = np.asarray(sh.at, float), sh.tri; n = np.cross(P[tri[:, 1]] - P[tri[:, 0]], P[tri[:, 2]] - P[tri[:, 0]]); n = n / np.maximum(np.linalg.norm(n, axis=1), 1e-9)[:, None]; old_ = np.asarray(sh.normal, float)[tri].mean(1); on = (n[:, 2] > .8) & (old_[:, 2] > 0)
            if on.any(): more = tri[on].ravel(); k = len(P); new = tri.copy(); new[on] = k + np.arange(len(more)).reshape(-1, 3); sh.at, sh.normal, sh.flat, sh.tri = np.r_[P, P[more]], np.r_[np.asarray(sh.normal, float), np.repeat(n[on], 3, 0)], np.r_[np.asarray(sh.flat, float), np.asarray(sh.flat, float)[more]], new


# ---------------------------------------------------------------- walls as one picture
def wall(b, plan, z0, z1, coat, sides=None, fine=.5, outline=None):
    """Upright sides of an outline, each one field: what is stained and broken there happens once. coat(i) -> paint; c.a, c.b: along the side, up"""
    q = flatly(plan); d = np.roll(q, -1, 0) - q; long = np.linalg.norm(d, axis=1)
    for i in range(len(q)) if sides is None else sides: b.add([panel(np.eye(4), oblong(0, long[i], z0, z1) if outline is None or outline(i) is None else outline(i))], coat(i), upright((*q[i], 0), d[i] / long[i]), fine=fine)
def sliced(name, front, long, n, levels):
    """A side of a house that is one picture, front(c, along all of it, height), cut into the bays of a block, so that single ones can be torn out: its tiles, name + number of the bay + storey"""
    def bay(j, z):
        def f(c, u, v, w, h): M, c.M = c.M, c.M @ put((-j * long / n, -z, 0)); front(c, u + j * long / n, v + z); c.M = M
        return f
    return {f'{name}{j}{s}': (bay(j, z), None) for j in range(n) for s, z in enumerate(levels[:-1])}
def set_(b, plan, spots, paint, size, out=.12, fine=1.1, deep=0.):
    """What is set into such walls: spots (side, along it, height of its lower edge), size (wide, high), paint(c, u, v, w, h)"""
    q = flatly(plan); d = np.roll(q, -1, 0) - q; long = np.linalg.norm(d, axis=1); w, h = size; at = [upright((*q[i], 0), d[i] / long[i]) @ put((u - w / 2, v, out)) for i, u, v in spots]; share_ = {'damaged': .13, 'ruin': .26}.get(b.state, 0)
    for i, u, v in spots:                                                # out of some of them smoke has gone up the wall
        k = float(one(u, v, i + 2.)); k < share_ and b.fires.append((*(q[i] + d[i] / long[i] * u), v + h * .8, (.55 + 1.3 * k / share_ * float(one(v, u, i))) * max(w, h)))
    if at: b.share([panel(np.eye(4), oblong(0, w, 0, h))], lambda c: paint(c, c.a, c.b, w, h), at, fine=fine)
def ledge(b, plan, z, high=.7, out=.7, paint=None, sides=None):
    """A ledge round a house, real, so that it throws a shade and snow lies on it"""
    q = flatly(plan); d = np.roll(q, -1, 0) - q; long = np.linalg.norm(d, axis=1)
    for i in range(len(q)) if sides is None else sides: b.add(slabby((-out * .99, long[i] + out * .99), (z, z + high), (-.2, out)), paint, upright((*q[i], 0), d[i] / long[i]), fine=.7)


# ---------------------------------------------------------------- what lies about
def strewn(b, plan, n=40, far=8., seed=5, tones=None, size=(1.5, 4.8)):
    """Broken pieces on street and grass round a house that is hit, in clumps, as far as the game's lie; twice as many round a ruin. Most before the sides one sees"""
    if not b.hurt: return
    ruin = b.state != 'damaged'; n, far = (int(n * 1.7), far * 1.9) if ruin else (n, far); q = flatly(plan); d = np.roll(q, -1, 0) - q; long = np.linalg.norm(d, axis=1); g = np.random.default_rng(seed); tones = tones or (BROKEN * 1.08, BROKEN * .55, CINDER * .9); m = max(5, n // 4); walls = np.cumsum(long) / long.sum(); spots = []
    for i in range(m): s = (i + g.uniform(.1, .9)) / m; k = int(np.searchsorted(walls, s)); p = q[k] + d[k] * g.uniform(.03, .97); spots.append(p + V(d[k][1], -d[k][0]) / long[k] * (1. + far * g.uniform(.05, .6)))
    hold, b.bare = b.bare, b.bare
    for i, p in enumerate(spots): r = far * g.uniform(.3, .7); b.litter((*p, .12), (r, r), 4, (size[0], size[1] * g.uniform(.6, 1.1)), tones, seed + i, 30., free=lambda x, y: asia2_parts.within((x, y), plan))
    b.bare = hold
