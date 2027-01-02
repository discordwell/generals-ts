# The airport of a provincial town (cbairport): a low hall with a glass roof, behind it a higher one for luggage and freight, and on the front hall the tower, whose glass pulpit leans outwards.
from houses.city_open import *

WALL, PALE, ROOF, DARKROOF, BLUE = rgb(178, 174, 166), rgb(168, 164, 154), rgb(98, 94, 86), rgb(70, 64, 55), rgb(70, 104, 130)

def pulpit(c, x0, x1, y0, y1, broken=0.):
    """The glass of the tower: panes that lean outwards, dark below, with the sky in them above"""
    flat = np.abs(c.N[:, 2]) > .8; u = np.where(np.abs(c.N[:, 0]) > .5, c.y - (y0 + y1) / 2, c.x - (x0 + x1) / 2); a = np.abs((u + 2.45) % 4.9 - 2.45); on = ~flat * step(.25, .5, a) * band(52.2, 59.8, c.z, .1); metal(rgb(150, 150, 150))(c); who = men.noise(np.c_[np.floor((u + 2.45) / 4.9), np.round(c.N[:, 0] * 2), np.round(c.N[:, 1] * 2)] * 1., 1.37, 3)
    light = np.clip(.2 + .5 * step(53, 59, c.z) + .2 * (who - .5), 0, 1); pane_(c, on, light); gone_ = on * (who < broken); c.lay(gone_, DARK * .6); c.glow = c.glow + OFFICE * (on * (1 - gone_) * .62 * step(51, 58, c.z))[:, None]

# How far the roofs of the three halls have come down: corners (x, y, how far there) and the triangles between them along which they have broken. Hit, they tip; in ruins they sag in folds; fallen, they lie torn in their halls. s, m, n: the front hall, the one behind it, the high one
CUT4, CUT5 = [(0, 1, 2), (0, 2, 3)], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)]; S, M, N = (-37, 39, -99, -39.8), (-37, 39, -41, 29), (-45, 45, 27, 96)
def creased(c, hall, state):
    """A roof that has come down in folds: each of its fields has another tone, along each fold the felt has split"""
    x0, x1, y0, y1 = dict(s=S, m=M, n=N)[hall]; mx, my, _ = dict(ruin=dict(s=(-8, -62, 0), m=(4, -2, 0), n=(-6, 58, 0)), rubble=dict(s=(4, -66, 0), m=(-4, -8, 0), n=(6, 62, 0)))[state][hall]; p = np.c_[c.x, c.y] + 2.4 * (np.stack([cloud(c.P, .16, 61 + i, 3) for i in (0, 1)], 1) - .5); near = np.full(len(p), 99.); a = []
    for n, q in enumerate(((x0, y0), (x1, y0), (x1, y1), (x0, y1))): d = V(*q) - (mx, my); l = np.linalg.norm(d); t = np.clip((p - (mx, my)) @ d / l, 0, l * (.9, .35, .75, .5)[(n + 'smn'.index(hall)) % 4]); near = np.minimum(near, np.linalg.norm(p - (mx, my) - t[:, None] * d / l, axis=1)); a.append(math.atan2(d[1], d[0]) % (2 * np.pi))
    k = np.searchsorted(sorted(a), np.arctan2(p[:, 1] - my, p[:, 0] - mx) % (2 * np.pi)) % 4; c.col = c.col * np.array([1.3, .74, 1.12, .92])[k][:, None]; c.lay(.55 * band(.5, 1.8, near, .5), np.minimum(c.col * 1.6 + .05, 1)); c.lay(.92 * step(.9, .4, near), COAL)
def fall_(hall, corners, mid=None): x0, x1, y0, y1 = hall; q = [(x0, y0, corners[0]), (x1, y0, corners[1]), (x1, y1, corners[2]), (x0, y1, corners[3])]; return folded(q + ([mid] if mid else []), CUT5 if mid else CUT4)
FALLS = dict(damaged=dict(s=fall_(S, (0, 1.4, 3, .4)), m=fall_(M, (.6, 2.8, .4, 1.6), (6, -4, 4)), n=fall_(N, (0, 7.5, 2, 4.4))),
             ruin=dict(s=fall_(S, (1, 4.5, 6.5, 2), (-8, -62, 7.4)), m=fall_(M, (4, 6.4, 2.6, 6), (4, -2, 10.5)), n=fall_(N, (4, 13, 4, 10.5), (-6, 58, 17))),
             rubble=dict(s=fall_(S, (5, 7, 9, 6.5), (4, -66, 10.5)), m=fall_(M, (8, 10, 7, 9.5), (-4, -8, 14)), n=fall_(N, (12, 17, 13, 18), (6, 62, 25))))
def cbairport(state):
    hurt, ruin, gone = state != 'whole', state in ('ruin', 'rubble'), state == 'rubble'
    b = house('cbairport', state, plaster(WALL), dict(whole=dict(bright=.88), damaged=dict(bright=.94, dusty=.3), ruin=dict(bright=.72, dusty=.3), rubble=dict(bright=.98, dusty=.25))[state], 768, hidden=([f'OBJECT{i:02}' for i in (8, 9, 10)] + ['ROOF', 'ROOF2', 'ROOF4', 'DEFAULT'] + [f'DAMAGE BITS{i:02}' for i in range(3, 10)]) if hurt else [], keep=FORT + BAGS if not ruin else [])
    south, mid, north, shaft = box(-34.3, 36.8, -97.2, -40.4), box(-34.3, 36.8, -40.4, 29.2), box(-42, 42, 29.2, 93.5), box(-7.6, 23.1, -92, -69.4)
    b.soot = dict(whole=[], damaged=[(22, -72, 46, 8), (6, -92, 34, 8), (28, -56, 14, 12), (-20, -60, 14, 11), (-26, -86, 14, 10), (28, -88, 14, 9), (-18, -12, 17, 12), (20, -22, 17, 11), (6, 10, 17, 10), (-22, 18, 17, 9), (30, 60, 30, 14), (-14, 56, 31, 14), (8, 82, 31, 11), (-30, 84, 31, 11), (42, 50, 14, 12), (42, 80, 20, 10), (-42, 64, 16, 12), (37, 6, 8, 10), (37, -62, 7, 9), (-34, -70, 7, 9), (-34, -4, 8, 10), (14, -97, 7, 9), (-16, -97, 6, 8)],
                  ruin=[(14, -76, 30, 16), (26, -52, 12, 13), (-20, -66, 12, 14), (-26, -90, 13, 11), (30, -88, 12, 12), (4, -50, 12, 11), (4, -4, 12, 16), (-24, -28, 15, 13), (26, -30, 14, 12), (26, 16, 14, 13), (-24, 20, 14, 12), (-6, 58, 20, 17), (28, 74, 26, 14), (-30, 80, 26, 14), (30, 40, 26, 13), (-32, 40, 26, 13), (42, 52, 12, 14), (42, 82, 16, 13), (-42, 72, 14, 14), (-42, 42, 14, 12), (37, -8, 8, 13), (37, -66, 7, 12), (-34, -72, 7, 12), (-34, -14, 8, 13), (-34, 16, 8, 11), (20, -97, 6, 11), (-12, -97, 6, 11), (0, 93, 14, 14)],
                  rubble=[(10, -70, 6, 20), (-22, -60, 8, 16), (-24, -88, 8, 13), (30, -50, 8, 15), (2, -6, 5, 20), (-24, -26, 8, 15), (26, 12, 8, 16), (-24, 18, 8, 14), (4, 60, 8, 22), (-26, 78, 10, 18), (30, 44, 12, 17), (30, 84, 12, 16), (-30, 40, 12, 16), (37, -8, 5, 14), (37, -70, 5, 13), (-34, -74, 5, 13), (-34, -10, 5, 14), (10, -97, 5, 13), (-20, -97, 5, 12), (42, 60, 14, 17), (-42, 62, 14, 17), (0, 93, 14, 17)])[state]
    if hurt: b.burn = lambda coat, fires: sooty(coat if not ruin else aged(coat, 1., .45), fires, 1., 2.5 if not ruin else 6, size=.9 if not ruin else .7)
    B = dict(whole=dict(s=[], m=[], n=[], t=[]), damaged=dict(s=[(36.8, -52, 7, 5)], m=[(-34.3, 8, 7, 6)], n=[(42, 62, 9, 18)], t=[]), ruin=dict(s=[(36.8, -60, 9, 3)], m=[(-34.3, -18, 10, 5)], n=[(42, 64, 14, 12), (-12, 93.5, 9, 18)], t=[]), rubble=dict(s=[(36.8, -58, 16, 2), (-12, -97.2, 9, 4)], m=[(36.8, 6, 14, 2), (-34.3, -14, 16, 3)], n=[(42, 66, 13, 13), (-42, 80, 12, 11), (-4, 93.5, 15, 14)], t=[]))[state]
    tall = dict(s=14.2, m=17.3, n=30)
    def coat(top, base=WALL, band_at=None):
        def paint(c):
            plaster(base, 4)(c); c.col = c.col * (1 + dict(whole=.9, damaged=1.6, ruin=1.3, rubble=-.3)[state] * step(-.4, -.8, c.N[:, 1]))[:, None] * (.7 if gone else 1); joints(c, (11.6, c.t, 0), dark=.13, wide=.25)                      # its front with the doors looks away from the sun, and is pale all the same; streaks(c, top - .5, .3, rgb(98, 92, 82), 6); c.lay(.5 * step(1.6, 1.2, c.z), base * .66); hurt and (pocked(c, .5 if not ruin else .8), c.lay((.5 if not ruin else .76) * step(.48, .64, cloud(c.P * V(1, 1, .4), .11, 41, 3)), COAL * 1.5))
            if band_at: c.lay(band(*band_at, c.z, .1) * (np.abs(c.N[:, 2]) < .5) * .85, BLUE)
        return paint
    lit = not ruin; strip = lambda side, at, wide, low=2.6, high=8.1, n=None, on=True: window(side, at, wide, low, high, (n or max(2, round(wide / 4)), 1), on and lit, frame=.5)
    # Sides go round from the front: 0 to -Y, 1 to +X, 2 to +Y, 3 to -X
    gates = [door(1, 32, 22, .2, 15, kind='roller', colour=rgb(150, 154, 156)), window(1, 32, 56, 18.9, 23.7, (14, 1), lit, frame=.5), door(3, 32, 22, .2, 15, kind='roller', colour=rgb(150, 154, 156)), window(3, 32, 56, 18.9, 23.7, (14, 1), lit, frame=.5), door(2, 20, 15, .2, 12, kind='roller', colour=rgb(150, 154, 156)), door(2, 58, 15, .2, 12, kind='roller', colour=rgb(150, 154, 156)), door(2, 39, 4, .2, 7, IRON)]
    stain = lambda base, seed, hall=None: lambda c: (gravel(base, (17.6, 14), seed)(c), ruin and (lambda q: setattr(c, 'col', c.col * (1 - .6 * q[0] + .16 * (q[1] - .5))[:, None]))(splinters(c, 13., seed, .4)), c.lay(.45 * step(.52, .68, cloud(c.P, .05, seed + 4, 3)), base * .66), c.lay(.3 * step(.58, .72, cloud(c.P, .07, seed + 9, 3)), base * 1.3), hurt and (c.lay((.55 if not ruin else .6) * step(.52, .64, cloud(c.P, .055, seed + 14, 4)), COAL * 1.5), c.lay(.5 * step(.56, .7, cloud(c.P, .09, seed + 21, 3)), rgb(104, 84, 66)), ruin and hall and creased(c, hall, state), hall and hurt and c.lay((.7 if not ruin else .45) * step(1.1, .4, c.edge) * (np.abs(c.N[:, 2]) > .5), rgb(150, 144, 132)))); lip = lambda c: (plaster(PALE, 6)(c), joints(c, (11.6, c.t, 0), dark=.14, wide=.25), hurt and c.lay((.6 if not ruin else .8) * step(.46, .62, cloud(c.P, .12, 44, 3)), COAL * 1.5))
    grey = metal(STEEL_ * .92); at_ = lambda k: [(x, y, r * .95, 0) for x, y, r, low in B[k]]; dark_floor = lambda x0, x1, y0, y1: hurt and b.floor(box(x0 + 1.5, x1 - 1.5, y0 + 1.5, y1 - 1.5), .35, crumbled(rgb(52, 47, 43), 4, .7), fine=.25); down = lambda k, high: hurt and sag(b, since, FALLS[state][k], 1, high)
    def tears(*q):
        """Holes in a roof: long ragged splits along its folds. (x, y, half as long, half as wide, turned)"""
        out = []
        for n, (x, y, l, w, t) in enumerate(q): o = ragged(0, 0, (l, w), n + int(abs(x)), 15, .5); t = math.radians(t); out.append(np.c_[x + o[:, 0] * math.cos(t) - o[:, 1] * math.sin(t), y + o[:, 0] * math.sin(t) + o[:, 1] * math.cos(t)])
        return out
    holes = dict(whole=dict(s=[], m=[], n=[]), damaged=dict(s=tears((-20, -84, 3.4, 2.4, 20), (30, -52, 3, 2.4, 0)), m=tears((18, -28, 5, 2, 30), (-16, -14, 3, 2, 80)), n=tears((-4, 62, 12, 2.6, 52), (26, 44, 4, 2, -20))), ruin=dict(s=tears((-20, -80, 6, 2.6, 40), (-22, -52, 6, 2, -30)), m=tears((-14, -18, 9, 3, 50), (18, -24, 7, 2.6, -40), (16, 12, 8, 3, 20), (-20, 14, 6, 2.4, -50)), n=tears((-18, 50, 11, 3, 40), (12, 76, 10, 3, 48), (22, 44, 8, 2.6, -40), (-24, 80, 7, 2.6, -50))),
                 rubble=dict(s=tears((-18, -78, 8, 3, 40), (-16, -50, 8, 2.4, -24)), m=tears((-18, -22, 10, 3.6, 50), (20, -26, 9, 3, -40), (14, 14, 11, 3.6, 20), (-20, 14, 8, 3, -50)), n=tears((-18, 48, 13, 3.6, 40), (16, 80, 12, 4, 48), (22, 44, 10, 3, -40), (-24, 82, 9, 3, -50), (2, 60, 8, 3, 10))))[state]
    # The front hall
    since = b.now(); dark_floor(-34.3, 36.8, -97.2, -40.4)
    b.walls(south, (-3, tall['s']), 1.2, [door(0, 9, 5, .2, 7, BLUE), strip(0, 21, 10, 4, 7), strip(0, 44, 25, 4, 7), strip(1, 17.5, 28), door(1, 45, 14, .2, 9, kind='roller', colour=rgb(132, 136, 138)), strip(3, 16.6, 22), door(3, 39, 12, .2, 9, BLUE, 'double'), strip(3, 49, 5)], B['s'], paint=coat(13.5), inside=rgb(86, 78, 70), low=None if hurt else 13, fine=.52)
    b.roof(south, 14.6, 1.2, .8, 2, at_('s'), holes['s'], stain(ROOF, 3, 's'), lip, 1., fine=.5); machine(b, (-22, -56, 14.6), (11, 6.4, 3.6), 2, 90); duct(b, (-22, -49, 14.6), (-22, -42, 14.6), 3, 2) if not ruin else None; b.fan((30, -88, 14.6), 2, None, grey) if not hurt else None; b.fan((-26, -90, 14.6), 2, None, grey); down('s', 14.4)
    # The hall behind it, with its glass roof: three long gables, by night the hall shines through them
    since = b.now(); dark_floor(-34.3, 36.8, -40.4, 29.2)
    b.walls([mid[1], mid[2]], (-3, tall['m']), 1.2, [door(0, 20, 7, .2, 7.8, BLUE, 'double'), strip(0, 36, 14), strip(0, 54, 18)], B['m'], closed=False, paint=coat(16.6), inside=rgb(86, 78, 70), fine=.52)
    b.walls([mid[3], mid[0]], (-3, tall['m']), 1.2, [door(0, 11, 10, .2, 8.6, kind='roller', colour=rgb(132, 136, 138)), strip(0, 30, 20), strip(0, 53, 14)], B['m'], closed=False, paint=coat(16.6), inside=rgb(86, 78, 70), fine=.52)
    b.walls([(36.8, -40.4), (-34.3, -40.4)][::-1], (12, tall['m']), 1.2, closed=False, bites=[q for q in B['m']], paint=coat(16.6), fine=.4)
    b.roof([(-34.3, -40.4), (36.8, -40.4), (36.8, 29.2), (-34.3, 29.2)], 16.7, 1.2, .8, 1, at_('m'), holes['m'], stain(ROOF * 1.04, 7, 'm'), lip, 1.4, fine=.5)
    if not ruin:
        def sky_(c): a = np.abs((c.a + 2.3) % 4.6 - 2.3); up = np.abs(c.LN[:, 2]) > .3; on = up * step(.18, .36, a) * step(.3, .5, c.edge); metal(rgb(170, 172, 172))(c); who = men.noise(np.c_[np.floor((c.a + 2.3) / 4.6), c.b > 0, c.a * 0] * 1., 1.37, 5); pane_(c, on, np.clip(.42 + .34 * cloud(c.P, .05, 6, 3) + .14 * (who - .5), 0, 1)); hit = on * (who < .28) * hurt; c.lay(hit, DARK * .5); c.glow = c.glow + OFFICE * (on * (1 - hit) * .4)[:, None]
        for y in (2, 11.5, 21): b.bar((-8.4, y, 16.6), (32.6, y, 16.6), [(-4.5, 0), (4.5, 0), (4.5, .7), (0, 3.1), (-4.5, .7)], sky_, .15, fine=.85)
    lifthouse(b, (-25.5, -19.2), (-14.7, -8.4), 16.7, 5.6, plaster(PALE * .92), grey, 2, .25) if not gone else None; machine(b, (-24, 12, 16.7), (9, 5.4, 3.4), 2) if not hurt else None; down('m', 16.6)
    if ruin: b.rods([((x, y, h), (x + 3, y + d, h - 1.5)) for x, y, h, d in ((-6, 2, 13, 25), (4, 2, 12, 24), (14, 3, 12.4, 22), (24, 3, 14, 23))], .5, rgb(74, 68, 66), 4)                                                # the bare frame of the glass roof
    # The high hall: fallen, its walls still stand, black, and the roof lies torn between them
    since = b.now(); dark_floor(-42, 42, 29.2, 93.5)
    b.walls(north, (-3, tall['n']), 1.4, [q for q in gates if q.high < tall['n'] - 2], B['n'], paint=coat(28.5, rgb(168, 162, 152), (25.6, 27.6) if not gone else None), inside=rgb(80, 74, 66), low=None if hurt else 28, fine=.5)
    if gone: since = b.now()
    b.roof(box(-43.4, 43.4, 28.2, 94.5) if not gone else box(-40, 40, 31.2, 91.5), 30.9, 1.3, 1. if not gone else .3, .7, at_('n') if not gone else [], holes['n'], stain(DARKROOF * (1 if not ruin else 1.3), 11, 'n'), lip, 1.3, fine=.5)
    machine(b, (11.5, 32.2, 30.9) if not hurt else (-28, 40, 30.9), (9, 5.4, 5), 2)
    for x, y in ((-22, 48), (0, 62), (22, 48) if not hurt else (-22, 62)): b.vent((x, y, 30.9), (5, 4, 2.6), 0, grey)
    duct(b, (-30, 84, 30.9), (-6, 84, 30.9), 3.4, 2.2) if not ruin else None; down('n', 30.5)
    b.strips = [(box(-36.6, 39.6, -99.9, -40.4), 14.4, [(x, y, r + 3) for x, y, r, _ in B['s']]), (box(-36.8, 40, -42.6, 29.3), 16.3, [(x, y, r + 3) for x, y, r, _ in B['m']]), (box(-46.2, 46.4, 25.5, 97.5), 30.6, [(x, y, r + 3) for x, y, r, _ in B['n']])]
    if state == 'damaged': b.strips = [(*q, lowered(FALLS[state][k])) for q, k in zip(b.strips, 'smn')]
    # The tower: hit, its pulpit has slipped; in ruins it has sunk into the hall and leans, its pulpit askew on it; fallen, it lies broken on the roof
    T = dict(whole=np.eye(4), damaged=np.eye(4), ruin=put((10, -79, 14), turned(('x', -6), ('y', 11), ('z', 5))) @ put((-8, 80, -29)), rubble=put((12, -72, 9), turned(('x', -11), ('y', 24), ('z', 14))) @ put((-8, 80, -35)))[state]; up = 47.7; flat = front(rgb(160, 160, 158), 11.3, 9.4, .16, .84, 14, 34, .86 if not hurt else .25 if not ruin else 0, 4, 1.4, ((23.1 - 7.6) / 2, -80.7), day=.34, broken=0 if not hurt else .45 if not ruin else .8)
    b.on('body', lean=T); w = Opened(shaft, (12, up), 11.6, dict(whole={}, damaged={2: corner_cut(2, 7, 6, .9)}, ruin={1: corner_cut(2, 9, 7, .9), 2: corner_cut(2, 15, 12, .9)}, rubble={1: corner_cut(2, 14, 11, .9), 2: corner_cut(2, 22, 17, .8)})[state], dict(whole={}, damaged={0: [(-4, 32, (5, 4))], 3: [(3, 24, (5, 4))]}, ruin={0: [(-6, 34, (5, 4.6))], 3: [(4, 36, (5, 4))]}, rubble={0: [(-4, 38, (6, 5))]})[state], 6, stump=.25); skin(b, w, as_it_stood(T, lambda c: (flat(c), np.multiply(c.col, 1.6, out=c.col), c.lay(.4 * band(13, 14.8, c.z), DARK))), 1., rgb(60, 54, 50), True, fine=.8)
    if hurt: storeys(b, w, range(1, 3), rgb(140, 136, 130), 1.4, (0, 2), 4, seed=3, pillars=False); hanging(b, w, [(2, .4, 60)], rgb(140, 136, 130)); iron_ends(b, w, (2,))
    roof_open(b, w, 2, shaft, 47, 1.15, .7, .7, [], stain(ROOF, 5), lip, 1., fine=.7) if ruin else b.roof(shaft, 47, .9, .7, .7, [], [], stain(ROOF, 5), lip, 1., fine=.7)
    P = T @ dict(whole=np.eye(4), damaged=put((13, -81, 51), turned(('x', -4), ('y', -6), ('z', 4))) @ put((-13, 81, -51.3)), ruin=put((11, -82, 47.6), turned(('x', 5), ('y', -12), ('z', 17))) @ put((-13, 81, -49.5)), rubble=put((4, -80, 46), turned(('x', 9), ('y', -24), ('z', 32))) @ put((-13, 81, -50)))[state]; b.on('body', lean=P)
    b.box((3.4, 22.5), (-90.3, -71.4), (47 if not ruin else 49.5, 51.8), as_it_stood(P, lambda c: (plaster(PALE * .8)(c), c.lay(band(48.4, 50.6, c.z), DARK))), fine=.7); glassy = lambda c: pulpit(c, 3.4, 22.5, -90.3, -71.4, .0 if not hurt else .45 if not ruin else .8)
    b.stack(box(3.4, 22.5, -90.3, -71.4), [(51.6, 0), (60.6, -2.3)], as_it_stood(P, glassy), w=.15, fine=1.05); b.box((1.1, 24.8), (-92.6, -69.1), (60.6, 62.1), lambda c: (stain(ROOF * 1.1, 6)(c), c.lay(step(1.2, .9, c.edge), PALE * (1 if not ruin else .6))), w=.2, fine=.8); lifthouse(b, (5.7, 12.9), (-85.1, -76.5), 62, 1.2, grey, grey, 0, .1); b.mast((19, -76, 62.1), 1.2, .5, STEEL_, ball=True) if not hurt else None; b.on('body')
    # What lies about it
    tones = (WALL * .95, WALL * .6, COAL * 2, rgb(96, 102, 108)); round_ = [(-34.3, -97.2), (36.8, -97.2), (36.8, 29.2), (42, 29.2), (42, 93.5), (-42, 93.5), (-42, 29.2), (-34.3, 29.2)]; heap_ = lambda k, at, r, h, n: pile(b, (*at, -.1), r, h, n, tones, ((4.6, 8.4), (2.4, 4.6), (1.2, 2.4)), k)
    if hurt: strewn(b, round_, 70 if not ruin else 80, tones, (.5, 11 if not ruin else 14), .4, (1.1, 2.8) if not ruin else (1.2, 3.4), 4, clumps=12)
    if state == 'damaged': heap_(2, (40, -52), (5, 8), 2.2, (1, 7, 9)); heap_(3, (-38, 8), (4.5, 8), 2, (0, 7, 8)); heap_(4, (46, 62), (6, 10), 3, (1, 9, 10)); b.bent([(36, -50, 12), (41, 58, 26)], 3, 4)
    if state == 'ruin': heap_(2, (41, -58), (7, 13), 3.6, (2, 10, 11)); heap_(3, (-39, -18), (6, 12), 3.2, (1, 9, 10)); heap_(4, (47, 64), (7, 15), 4.6, (2, 11, 12)); heap_(5, (-12, 98), (15, 6), 3.6, (1, 9, 10)); heap_(6, (4, -40), (30, 4), 12, (2, 9, 8)); b.bent([(36, -62, 8), (40, 60, 20), (-10, 92, 20), (-32, -18, 9)], 4, 5)
    if gone: heap_(2, (42, -56), (9, 17), 4.6, (3, 12, 13)); heap_(3, (-40, -12), (8, 17), 4, (2, 12, 12)); heap_(4, (47, 66), (8, 15), 5, (2, 12, 12)); heap_(5, (-4, 98), (19, 7), 4.4, (2, 11, 12)); heap_(6, (2, -40), (33, 6), 10, (4, 16, 14)); heap_(7, (-10, -101), (13, 6), 3, (1, 9, 10)); heap_(8, (0, 30), (32, 4), 9, (2, 10, 9)); b.bent([(-20, -60, 9), (20, 0, 8), (-10, 50, 14), (26, 74, 16), (-30, 30, 9), (6, -60, 10)], 4, 6)
    s_ = lambda p, d=.5: np.array(box(p[0][0] + d, p[1][0] - d, p[0][1] + d, p[2][1] - d)); low = dict(whole=(13.8, 17, 31), damaged=(12.6, 15.4, 27), ruin=(9, 10.5, 20), rubble=(5.6, 6, 11))[state]; [b.casts(s_(p, d), (-1, h)) for p, d, h in zip((south, mid, north), (.5, .5, -1 if not gone else .5), low)]
    if not ruin: b.casts(s_(shaft), (13, 47)); b.casts(box(2, 24, -92, -70), (52, 61.4))
    else: b.cast += [solid([v_lean(T, np.c_[flatly(s_(shaft)), np.full(4, z)]) for z in (20, 46)], 0), solid([v_lean(P, np.c_[flatly(box(2, 24, -92, -70)), np.full(4, z)]) for z in (50, 61.6)], 0)]
    if gone: [b.casts(box(*q), (-1, 26)) for q in ((-41.5, -40, 30, 93), (40, 41.5, 30, 93), (-41, 41, 91.5, 93), (-41, 41, 29.5, 31))]
    return b

HOUSES = dict(cbairport=cbairport)
def make(name, state='whole'): return finished(HOUSES[name], state)
