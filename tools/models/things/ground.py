# What lies and stands on the ground in a match: grey boulders, the sign of a rally point, and the gun that looks out of a house with men in it.
from things.things import *
from things.hung import File, after


# ---------------------------------------------------------------- boulders
def worn_stone(a, b, h, seed, sides=5, round_=11., lean=(.5, .74), flat=.25, cols=18, rows=8, faces=None):
    """A boulder, half as long and wide as a and b at the ground, h high, without one edge: wind and rain have rounded off all between its flat places. sides: so many flat places round it. round_: from 2, a ball, to 12, nearly a cut block. lean: how far its sides look up, from the least to the most. flat: how wide its top lies, 0 a blunt peak, 1 a table. faces: its flat places one by one in place of those: [(which way it looks, in degrees, how far up, 0 to 1, how far it is from the middle)]."""
    g = np.random.default_rng(seed); w = np.r_[(np.arange(sides) + g.uniform(-.36, .36, sides)) * 2 * np.pi / sides, np.arange(3) * 2.1 + g.uniform(-.5, .5, 3), 0] + g.uniform(0, 6.3); z = np.r_[g.uniform(*lean, sides), g.uniform(.66, .84, 3), .995]; r = np.r_[g.uniform(.78, 1., sides), g.uniform(.84, .96, 3) + .12 * flat, 1. - .25 * flat]; w, z, r = (w, z, r) if faces is None else np.array(faces, float).T * V(np.pi / 180, 1, 1)[:, None]; N = np.c_[np.cos(w) * np.sqrt(1 - z * z), np.sin(w) * np.sqrt(1 - z * z), z] / r[:, None]
    def at(w, e): d = np.stack([np.cos(w) * np.cos(e), np.sin(w) * np.cos(e), np.sin(e)], -1); return d * (np.maximum(d @ N.T, 0) ** round_).sum(-1, keepdims=True) ** (-1 / round_)
    W, E = np.meshgrid(np.linspace(0, 2 * np.pi, cols + 1), np.radians(np.r_[-9, np.linspace(4, 72, rows - 2), 89.9]), indexing='ij'); P, d = at(W, E), 1e-3; n = np.cross(at(W + d, E) - at(W - d, E), at(W, E + d) - at(W, E - d)); n[:, -1] = V(0, 0, 1)
    fine = at(*np.meshgrid(np.linspace(0, 6.3, 40), np.linspace(0, 1.57, 20), indexing='ij')).reshape(-1, 3); lo, hi = fine.min(0), fine.max(0); k = V(a, b, h) / V(*(hi - lo)[:2] / 2, hi[2]); return [grid((P - V(*(lo + hi)[:2] / 2, 0)) * k, unit(n / k))]

def spots(P, size, seed, often=.5):
    """Spots of all sizes up to half of `size`, none quite round, scattered in space: 1 inside of one. often: in how many of its places there is one."""
    q = P / size + .5 * np.stack([cloud(P, 1.7 / size, seed + 20 + i, 2) - .5 for i in range(3)], 1); cell = np.floor(q); out = np.zeros(len(P))
    for i, j, k in np.ndindex(3, 3, 3): c = cell + (i - 1, j - 1, k - 1); u = [chance(*(c + (0, 0, seed + 5 * n)).T) for n in range(5)]; out = np.maximum(out, step(.06, -.06, np.linalg.norm(q - c - np.stack(u[:3], 1), axis=1) - (.06 + .36 * u[3] ** 2)) * (u[4] < often))
    return out

def stone_paint(colours, seed, h, moss=.3, fleck=0., foot=.75, lie=(16., 40.), streak=1.1):
    """Calm stone: pale where the light falls, fine layers that lean, dark at its foot, and softly lighter and darker from side to side. colours: the stone, its pale back, its dark places, moss. fleck: how thick the moss lies on pale stone. foot: how dark it is there. streak: how thin the layers are, .22 for none."""
    base, pale, dark, green = colours; R = turned(('y', lie[0]), ('z', lie[1])).T
    def skin(c):
        up, q = c.N[:, 2], c.P @ R.T; large = cloud(c.P, .16, seed, 2); layers = cloud(q * V(.22, .22, streak), 1., seed + 1, 3); grain = cloud(c.P, .9, seed + 2, 3); rim = np.exp(-(c.edge / .45) ** 2)
        c.lay(c.all, base * (1 + .6 * (large - .5) + .8 * (layers - .5) + .6 * (grain - .5))[:, None]); c.lay(.5 * step(.35, 1., up + .8 * (layers - .5) + .5 * (grain - .5)), pale); c.lay(.22 * rim * step(.1, .7, up), pale)
        c.lay(.7 * step(.54, .68, layers) * step(.9, .5, up), dark); c.lay(moss * step(.48, .66, cloud(c.P, .24, seed + 9, 3)) * step(1.1, .6, up), green)
        if fleck:          # soft stains that run into one another, more of them towards the foot, and in them ragged smears, which bend as the ground of the stone does and have no one way
            Q = c.P + 1.7 * np.stack([cloud(c.P, .3, seed + 30 + i, 2) - .5 for i in range(3)], 1); low = step(.85 * h, .0, c.z) - .5 * step(.75, 1., up); k = .6 * cloud(Q, .2, seed + 11, 2) + .4 * cloud(Q, .55, seed + 13, 2) + .09 * low; m = .6 * cloud(Q * V(1, 1, 1.5), .9, seed + 15, 3) + .4 * k + .06 * low
            tone = green * (.8 + .5 * cloud(c.P, .5, seed + 12, 2))[:, None]; c.lay(.2 * fleck * step(.52, .72, k), tone * 1.2); c.lay(.7 * fleck * step(.55, .67, m), tone)
        c.lay(foot * step(.5 * h, -.02 * h, c.z + .5 * h * (grain - .5)), dark); c.rough[:] = .95
    return skin

GREY = rgb(128, 125, 106), rgb(204, 203, 190), rgb(48, 46, 36), rgb(92, 94, 62)
MIXED = rgb(156, 148, 124), rgb(190, 185, 170), rgb(50, 46, 34), rgb(74, 82, 46)
LIME = rgb(240, 244, 250), rgb(255, 255, 255), rgb(184, 188, 176), rgb(104, 108, 58)
def heap(part, stones, colours, seed, size=256, snow=.5, **paint):
    """stones: (x, y, half its length, half its width, height, turn, {more for worn_stone}). They stand in one another and a little in the ground, as one heap."""
    def make():
        v = Thing(size=size, side=.8, deep=.5, rim=0., dusty=0., snow=snow); v.on(part)
        for i, (x, y, a, b, h, turn, *more) in enumerate(stones): v.add(worn_stone(a, b, h, **dict(seed=seed * 31 + i) | dict(*more)), stone_paint(colours, seed * 17 + i, h, **paint), put((x, y, 0), turned(('z', turn))))
        return v
    return make


# ---------------------------------------------------------------- the sign of a rally point
def rally():
    """A flag in the army's colour on a pole, which stands in a six-cornered plate of steel. The game waves it with three bones; ours is one cloth that goes with all of them."""
    v = Thing(size=256, army=True, moving=('body',), side=.72, deep=.45, rim=.3, dusty=0., snow=0.); v.on('SCMRALLY'); six = [(4.2 * np.cos(a), 4.2 * np.sin(a)) for a in np.arange(6) * np.pi / 3]
    def plate(c):
        q, a = np.hypot(c.x, c.y), np.arctan2(c.y, c.x) * 3 / np.pi; c.lay(c.all, rgb(128, 130, 128) * (1 + .12 * (cloud(c.P, .5, 3, 2) - .5))[:, None]); up = c.N[:, 2] > .8; c.lay(up * .55 * np.exp(-((q - 2.5) / .09) ** 2), rgb(60, 62, 62)); c.lay(up * .5 * (q > 2.5) * np.exp(-(((a + .5) % 1 - .5) * q / .09) ** 2), rgb(60, 62, 62))
        c.lay(up * step(.34, .24, np.hypot(q - 3.1, ((a) % 1 - .5) * np.pi / 3 * q)), rgb(86, 88, 88)); c.rough[:] = .5; c.lies -= 1
    v.stack(six, [(0., 0.), (.5, 0.), (.85, .35)], plate, w=.12); v.round([(.8, 1.5), (1.15, 1.35), (1.5, .8), (1.9, .62)], put((0, 0, 0), UP), plate, 12)
    def steel(c): c.lay(c.all, rgb(112, 112, 108) * (1 + .3 * (cloud(c.P * V(1, 1, .3), .7, 6, 3) - .5))[:, None]); c.lay(.4 * np.exp(-(c.edge / .14) ** 2), rgb(182, 180, 170)); c.lay(.5 * step(5., 1.5, c.z), rgb(70, 66, 56)); c.rough[:] = .7; c.lies -= 1
    v.stack([(.62, .62), (-.62, .62), (-.62, -.62), (.62, -.62)], [(.5, 0.), (24.75, 0.), (25., .2)], steel, w=.13, fine=.8)          # a plain post, as thick as the old one: from where one plays a thin one is the pole of a parade
    n = 15; rows = np.linspace(0, 1, 7); free = 13.4 - np.array([0, .62, .72, 1.28, 1.3, 1.85, 1.75]); u = np.linspace(0, 1, n); at = lambda x, *q: np.interp(x, [0, 2.6, 5.3, 7.8, 9.9, 11.7, 13.4], q)          # free: where each row of the cloth ends, from its hanging corner below to the one above
    lie, top, low = (lambda y: at(y, .5, 1.05, .95, .45, 0., -1.2, -2.5)), (lambda y: at(y, 24.4, 24.45, 24.3, 24., 23.6, 22.9, 22.2)), (lambda y: at(y, 15.9, 15.7, 15.7, 16.05, 15.95, 14.6, 12.9))
    def cloth_at(k, end, u): y = .5 + (end - .5) * u; sag = np.sin(u * 8.5 + 2.4 * k + .4) * np.minimum(u * 4, 1); return np.stack([lie(y) + .42 * sag - 2.1 * (.45 - k) * u ** 1.5, y, low(y) + (top(y) - low(y)) * k], -1)          # its lower corner swings out to the side, the upper one to the other: in the sun from ahead it would else throw a line and no shadow of cloth
    net = np.array([cloth_at(k, e, u) for k, e in zip(rows, free)])
    def cloth_(c):
        k = np.clip((c.z - low(c.y)) / (top(c.y) - low(c.y)), 0, 1); fold = np.sin(c.y * 1.3 + 2.4 * k * np.minimum(c.y / 4, 1.2) + 1.6 * (cloud(c.P, .22, 4, 2) - .5)); c.lay(c.all, kit.ARMY, team=True); c.col = c.col * 1.18 * (.93 + .14 * fold * np.minimum(c.y / 3, 1))[:, None]
        hang_ = np.exp(-(((c.y - .6) * .8 - (24.3 - c.z)) / 1.1) ** 2) * step(8.5, 2., c.y); c.col = c.col * (1 - .16 * hang_)[:, None]; c.col = c.col * (1 - .3 * step(1.25, 1.05, c.y))[:, None]; c.rough[:] = .9; c.H = 0 * c.H
    v.on('body'); v.add(soft(net), cloth_); v.without = ['HOUSECOLOR01', 'HOUSECOLOR02', 'HOUSECOLOR03']
    joints = {'ROOTTRANSFORM': ((0, 0, 0), None), 'HOUSECOLOR01': ((.3, 0, 20.9), 'ROOTTRANSFORM'), 'HOUSECOLOR02': ((1.1, 5.3, 19.4), 'HOUSECOLOR01'), 'HOUSECOLOR03': ((.1, 9.9, 17.8), 'HOUSECOLOR02')}
    def held(P): a, b = step(4.1, 6.5, P[:, 1]), step(8.7, 11.3, P[:, 1]); return {'HOUSECOLOR01': 1 - a, 'HOUSECOLOR02': a * (1 - b), 'HOUSECOLOR03': b}
    def pane(a, b):          # a closed piece that waves as the cloth does, for the shadow: a straight one lies edge-on in the sun, and its shadow is a scratch
        W = np.linspace(a, b, 6); low_, top_ = cloth_at(0, free[0], W) + V(0, 0, .15), cloth_at(1, free[-1], W) - V(0, 0, .15); d = V(.13, 0, 0); return solid([[p - d, p + d, q + d, q - d] for p, q in zip(low_, top_)], 0.)
    ring = lambda r, z: [(r * np.cos(a), r * np.sin(a), z) for a in np.arange(6) * np.pi / 3]; v.after = after(joints, {'body': held}, [('ROOTTRANSFORM', solid([ring(4., .05), ring(4., .7)], 0.) + solid([ring(.6, .3), ring(.6, 24.6)], 0.)), ('HOUSECOLOR01', pane(0, .4)), ('HOUSECOLOR02', pane(.385, .75)), ('HOUSECOLOR03', pane(.735, .99))]); return v


# ---------------------------------------------------------------- the gun in a window
def window_gun():
    """A black barrel with its sleeve, its sight and the front end of its stock. Whoever is in the house, this is what one sees of him: one hard line of light along its back, which shows in a dark window."""
    v = Thing(size=128, loose=True, moving=('EXGUNBRRL',), side=.8, deep=.5, rim=0., dusty=0.); v.on('EXGUNBRRL'); z = -.3
    def steel(c):
        up = c.N[:, 2] > 0; c.lay(c.all, rgb(30, 31, 34)); c.lay(up * np.maximum(.16 * np.exp(-(c.y / .5) ** 2), step(.27, .12, np.abs(c.y))), rgb(238, 232, 216)); c.rough[:] = .5
        for x in (.55, .8, 5.1, 5.3): c.lay(.75 * band(x, x + .09, c.a, .03), rgb(16, 16, 18))
    n = len(v.pieces); v.gun((-1, 0, z), (7.4, 0, z), [(0, .5), (.19, .5), (.2, .46), (.62, .46), (.64, .4), (.8, .4), (.81, .5), (1., .5)], steel, bore=.55, cols=12)
    for p in v.pieces[n:]: p.sheets = warped(p.sheets, lambda at: at * V(1, 1.46, 1))          # broader than high: from above this bar is the one sign that men are in the house
    v.box((-1, 2.1), (-.42, .42), (-.8, -.5), lambda c: (c.lay(c.all, rgb(104, 76, 48) * (1 + .5 * (cloud(c.P * V(.4, 2, 2), 1., 3, 2) - .5))[:, None])), w=.1); v.box((5.5, 5.75), (-.07, .07), (-.05, .2), rgb(60, 62, 66), w=.02); return v



# ---------------------------------------------------------------- parachutes
RIM = {f'BONE-PARA-{i + 1:02d}': (270 - 30 * i) % 360 - 180 for i in range(12)}          # which way each bone of the rim lies from the middle; the even ones lie higher, where the cloth bows up between two lines
HIGH = {'BONE-PARA-13': -158, 'BONE-PARA-14': 141, 'BONE-PARA-15': 91, 'BONE-PARA-16': 47, 'BONE-PARA-17': -24, 'BONE-PARA-18': -91}; FAR = dict(zip(HIGH, ((8.6, 17.3), (9.5, 16.7), (7.5, 17.5), (8.6, 16.7), (7.6, 17.3), (7.6, 17.6))))          # the ring half way up, how far out and how high
TOP, HARNESS = V(0, .4, 20.7), V(-.4, .2, .4)
def round_about(ring, angle):
    """Shares of the two bones of a ring between which a place lies."""
    names = sorted(ring, key=ring.get); at = np.array([ring[k] for k in names] + [ring[names[0]] + 360.]); a = (np.degrees(angle) - at[0]) % 360 + at[0]; i = np.clip(np.searchsorted(at, a, 'right') - 1, 0, len(names) - 1); t = (a - at[i]) / (at[i + 1] - at[i]); t = t * t * (3 - 2 * t)
    return {k: np.where(i == n, 1 - t, 0) + np.where((i + 1) % len(names) == n, t, 0) for n, k in enumerate(names)}
def parachute():
    """A round one of olive cloth: twelve gores that bow out between their seams, a rim that hangs lower where its six lines are tied, a vent on top. The game opens it, lets it sway and sink together on the ground by its bones."""
    v = Thing(size=256, moving=('body', 'wire'), side=.7, deep=.55, rim=0., dusty=0., snow=0.); v.on('body'); cols = 48; a = np.linspace(0, 2 * np.pi, cols + 1); low = .5 + .5 * np.cos(6 * (a - np.radians(90)))          # 1 where a line pulls it down
    seam = np.abs(np.sin(6 * (a - np.radians(90)))) ** .6; rows = []
    for t in (0, .09, .25, .42, .58, .72, .84, .93, 1.):
        q = t * np.pi * .5; r = 9.95 * np.sin(q) ** .92 * (1 - .05 * t * (1 - seam)) + (.25 * t ** 3 * (1 - low)); z = 11.7 + 2.5 * (1 - low) * t ** 2.5 + (9. - 2.5 * (1 - low) * t ** 2.5) * np.cos(q) ** .95; rows.append(np.c_[np.cos(a) * r, .5 + np.sin(a) * r, z])
    def cloth_(c):
        x, y = c.x, c.y - .5; w = np.arctan2(y, x) - np.radians(90); r = np.hypot(x, y) / 9.95; gore = ((w * 12 / 2 / np.pi) + .5) % 1 - .5; line = np.abs(gore) * r * 9.95 * .52
        c.lay(c.all, OLIVE * (1 + .34 * (cloud(np.c_[np.cos(w) * 2.2, np.sin(w) * 2.2, r * 1.3], 1., 5, 3) - .5))[:, None]); c.col = c.col * (1 - .2 * np.cos(gore * 2 * np.pi) * step(.12, .5, r) + .1 * np.sin(r * 16 + 2 * np.cos(gore * 2 * np.pi)) * step(.3, .6, r))[:, None]
        c.lay(.75 * step(.2, .1, line) * step(.06, .12, r), SEAM); c.lay(.5 * step(.94, .965, r), SEAM); c.lay(step(.105, .085, r), rgb(40, 40, 32)); c.lay(.6 * band(.1, .135, r, .01), SEAM); c.rough[:] = .95
    net = np.array(rows); v.add(soft(net), cloth_)
    ties = V(0, .5, 11.7) + [V(np.cos(w), np.sin(w), 0) * 9.45 for w in np.radians(90 + 60 * np.arange(6))]; v.on('wire'); v.rods([(HARNESS, p - .012 * (p - TOP * V(1, 1, 0))) for p in ties], .14, rgb(30, 29, 24), 3)          # six, black and firm: many thin pale ones are dots on grass
    def on_cloth(P):
        w, r = np.arctan2(P[:, 1] - .5, P[:, 0]), np.hypot(P[:, 0], P[:, 1] - .5); t = np.where(r < 7.6, r / 7.6, 1 + (r - 7.6) / 2.2); t = np.clip(t, 0, 2); out = {'PARA_TOP': np.maximum(1 - t, 0)}
        for ring, k in ((HIGH, np.maximum(1 - np.abs(t - 1), 0)), (RIM, np.maximum(t - 1, 0))): out |= {n: q * k for n, q in round_about(ring, w).items()}
        return out
    def on_line(P): top = P[:, 2] > 6; near = np.linalg.norm(P[:, None] - ties, axis=-1).argmin(1); return {'PARA_ATTCH': 1. * ~top} | {n: q * top for n, q in on_cloth(ties[near]).items()}          # its upper end goes with just the corner of the cloth where it is tied
    lie = {n: V(np.cos(np.radians(w)) * r, .5 + np.sin(np.radians(w)) * r, z) for n, w, r, z in [(n, w, 10., 14.2 if int(n[-2:]) % 2 == 0 else 11.7) for n, w in RIM.items()] + [(n, w, *FAR[n]) for n, w in HIGH.items()]}
    v.after = after({'ROOTTRANSFORM': ((0, 0, 0), None), 'PARA_TOP': (TOP, 'ROOTTRANSFORM'), 'PARA_ATTCH': (HARNESS, 'ROOTTRANSFORM'), **{n: (p, 'ROOTTRANSFORM') for n, p in lie.items()}}, {'body': on_cloth, 'wire': on_line}); return v
OLIVE, SEAM = rgb(84, 84, 62), rgb(140, 140, 116)

ALL = dict(pmparacht_sknc=parachute, scmrally=rally, exgunbrrl=window_gun,
    pmrocks06=heap('MESH01', [(.9, 4.9, 5.1, 6.1, 5.1, 0, dict(seed=5, flat=.8)), (-7., 3.6, 4.4, 3.7, 4.2, -12, {}), (7., 3., 4., 4.2, 4.2, 10, {}), (.9, -1.1, 4.1, 3.9, 3.6, 6, {})], MIXED, 3, moss=.8),
    pmrocks08=heap('PMROCKS08', [(-10.9, .4, 10.9, 11., 16.4, 0, dict(round_=12., cols=32, rows=12, faces=[(20, .2, .9), (95, .3, .95), (160, .22, .9), (215, .34, .95), (275, .2, .9), (330, .3, .95), (70, .985, .72), (255, .64, .92), (350, .72, .95), (160, .66, .97)])), (6.2, -6.6, 7., 6.8, 6.1, 20, dict(sides=7, round_=6., lean=(-.05, .4), flat=.4, cols=20)), (16.6, 6.4, 7.3, 3.7, 4.9, -33, dict(seed=8, sides=6, round_=10., lean=(.05, .4), flat=1., cols=24))], LIME, 5, moss=.1, fleck=.9, foot=.45, streak=.22),
    pmrocks04=heap('PMROCKS04', [(-1.9, -1.9, 4.9, 4.7, 6.7, 20, {}), (-.2, 5.1, 4.3, 3.7, 5.3, 0, {}), (-8.5, 1., 3.7, 3.9, 3.1, 20, {}), (-5.2, 4.4, 2.5, 3., 3.6, 0, {}), (4.9, .6, 3.2, 3., 3.6, 20, {}), (9.9, -.7, 2.6, 2.3, 2.7, 0, {})], GREY, 7),
    pmrocks03=heap('PMROCKS03', [(-19.7, -3., 4.9, 4.7, 5.5, 20, {}), (-14., 2., 3.5, 3.6, 4.3, 0, {}), (-10.4, 0., 3.5, 3., 3.4, 0, {}), (-1.6, 3.6, 3.5, 3.4, 2.9, 0, {}), (-1.2, -1.3, 4.7, 3.4, 3.8, 20, {}), (4.9, 3.8, 3.7, 2.3, 1.8, 0, {}), (-25.4, -3.6, 2.5, 2.2, 2.2, 0, {})], GREY, 9))
