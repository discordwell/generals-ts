# The bridge of steel trusses (docs/buildings.md, "Bridges"): two roads with a dirty strip between them, under a frame of riveted bars that stands on towers of the same bars.
from buildings.bridge_concrete import *

REPLACES = dict(whole=['tbdoubwide'], damaged=['tbdoubwide_d', 'tbdoubwide_e'])
LEAD, LEAD_DARK = rgb(84, 67, 62), rgb(58, 47, 44)
FROST = .20
TAR, GRIME, SILT = rgb(68, 71, 72), rgb(58, 51, 40), rgb(98, 88, 74)

PURPLE, ORE, BLACK = rgb(136, 112, 106), rgb(112, 72, 48), rgb(32, 27, 27)
def iron(base=LEAD, pitch=2.6, rust=.5, burnt=0., frost=None):
    """Old steel: rust in large soft fields, paler and darker, black where paint still holds the wet, brown streaks down its sides, rivets along its edges. burnt: how black a fire has made it. frost: how much snow or sand at most stays on what is level, .1 to .2 for a grain here and there: closed snow on every bar makes a white drawing of a rusty frame"""
    def paint(c):
        c.lay(c.all, base, .72); P = c.P; wide, near = cloud(P, .11, 5, 3), cloud(P, .46, 9, 3); q = .55 * wide + .45 * near; k = np.linalg.norm(base) / np.linalg.norm(LEAD); c.col = c.col * (1 + .5 * (near - .5))[:, None]; c.lay(1.4 * rust * step(.50, .60, q), PURPLE * k); c.lay(1.7 * rust * step(.50, .40, q), BLACK * (.5 + .5 * k)); c.lay(rust * step(.56, .70, cloud(P * V(.8, .8, .16), .8, 11, 2)) * (np.abs(c.N[:, 2]) < .6), ORE * k); c.lay(.7 * rust * step(.60, .74, cloud(P, .6, 13, 3)), ORE * k * 1.1)
        u = c.a % pitch - pitch / 2; far = np.minimum(np.abs(np.abs(c.b) - .62), 9) if np.ptp(c.b) > np.ptp(c.c) else np.abs(np.abs(c.c) - .62); c.col = c.col * (1 - .32 * np.exp(-(np.hypot(u, far) / .22) ** 2))[:, None]
        if frost is not None: c.lies = frost * (.5 + cloud(P, .3, 62, 2)) - .80
        if burnt: c.lay(burnt * step(.38, .58, .6 * cloud(P, .09, 60, 3) + .4 * cloud(P, .45, 61, 2)), SOOT)
    return paint
def bars(b, ends, wide=1.9, paint=None, high=None, sharp=False, **k):
    """Flat bars from place to place. Those of one length share a picture, every second one another, so that not each has its rust in the same place. sharp: as `lath`, with 6 to 8 faces for 44"""
    long = {}; high = high or wide; o = np.array([(-wide / 2, -high / 2), (wide / 2, -high / 2), (wide / 2, high / 2), (-wide / 2, high / 2)])
    for a, e in ends: d = V(*e) - V(*a); M = along(a, e) if abs(d[2]) < .995 * np.linalg.norm(d) else put(a, about('y', -90 if d[2] > 0 else 90)); l = round(float(np.linalg.norm(d)), 1); up = abs(d[2]) >= .995 * np.linalg.norm(d); long.setdefault((l, up, sum(len(q) for (k, u, _), q in long.items() if (k, u) == (l, up)) % 2), []).append(M)
    for (l, up, _), places in long.items(): b.share(lath(l, sides(wide, high, 'bltr' if up else 'ltr')) if sharp else solid([np.c_[np.full(4, x), o] for x in (0, l)], .12), paint or iron(), places, **{'fine': .6, **k})

class Truss(Flyover):
    """truss: how far inwards its two girders stand; top: their height; bay: how many bays a span has"""
    def __init__(s): super().__init__((.2, 43.3, 129.9, 173.), (-69.9, 23.4), (-60., 86.6, 200.), pave=3., lanes=2); s.truss, s.top, s.bays, s.deep = 4.6, 27., 4, -265.; s.inner = s.half - 1.7; s.kerb = s.inner - 6.
    def joints(s, b): return b.ends[1:3]
    def road(s, b, c):
        """Old tar between yellow and white lines; in the middle and along both sides plates that nobody drives on"""
        side = np.abs(c.y - s.mid); P = b.loop(c); half = (s.inner - 1) / 2; way = np.abs(side - half); edge = half - 6.3; c.lay(c.all, TAR, .92); c.col = c.col * (1 + .30 * (cloud(P, .035, 4, 2) - .5) + .14 * (cloud(P * V(1, .25, 1), .35, 5, 3) - .5))[:, None]; wheels = worn(b, c, [s.mid + m * (half + d) for m in (-1, 1) for d in (-10.5, -3.5, 3.5, 10.5)], 5., .10, .1); rutted(b, c, .7); fade = .5 + .5 * step(.3, .62, cloud(P, .4, 7, 2)); line = lambda d, wide=.3: fade * np.exp(-(np.maximum(np.abs(d) - wide, 0) / .15) ** 2)
        c.lay(.8 * line(way - .6, .2), YELLOW * .75); c.lay(.42 * line(way - edge + 1.6, .3), WHITE * .9); c.edge[:] = 9.; dirt = way > edge; k = np.clip(1 - side / 6.3, 0, 1); oil = .5 * cloud(P * V(.16, 1, .16), .34, 16, 3) + .5 * cloud(P * V(.5, 1, .5), .09, 17, 3); strip = mix(np.broadcast_to(GRIME * 1.15, c.col.shape), np.broadcast_to(SILT, c.col.shape), step(.38, .64, oil)) * (1 + .6 * (cloud(P * V(.3, 1, .3), .9, 18, 3) - .5))[:, None]; strip = mix(strip, np.broadcast_to(rgb(30, 27, 25), strip.shape), .85 * step(.46, .86, .62 * k + .9 * (1 - oil) - .18)); strip = mix(strip, np.broadcast_to(ORE * .8, strip.shape), .34 * step(.54, .72, cloud(P * V(.4, 1, .4), .26, 19, 3)))
        c.col = np.where(dirt[:, None], strip, c.col); c.lay(.75 * line(way - edge - .3, .45), YELLOW * .8); c.lies += .1 * dirt - .42 * ~dirt; c.lay(.7 * np.exp(-(side / .3) ** 2), SOOT); c.lay(.40 * ~dirt * step(.55, .72, cloud(P * V(.25, 1, .25), .14, 21, 3)), SOOT * 1.5); grit = cloud(P * V(.5, 1, .5), 1.6, 22, 2); c.col = c.col * (1 + .36 * ~dirt * (grit - .5))[:, None]; c.lay(.5 * ~dirt * step(.30, .18, grit), SOOT)
        for x in s.joints(b): s.seam(c, x)
        # snow: a thin frost in long streaks, none where wheels run, and no patch, which would come again on each span; more only on the last steps, where it goes over into that of the bank
        streak = lambda f, seed: step(.38, .64, cloud(P * V(.10, 1, .10), f, seed, 3)); bank = np.minimum(c.x - b.ends[0], b.ends[-1] - c.x) + 9 * (cloud(c.P, .2, 64, 3) - .5); want = np.where(dirt, .09 + .17 * streak(.42, 65), .33 * streak(.34, 66) * (1 - wheels)); c.lies = np.maximum(want, .62 * step(11, 1, bank)) - .82 - .3 * wheels * ~dirt
        if b.hurt: c.col = c.col * 1.1                                   # the cracks take so much of its light, and it stays the grey way that it was
        b.hit(c, True, PALE)
    def walk(s, b, c):
        """The low strip of concrete along each side: grey, wet and full of rust from the girder above it"""
        side = np.abs(c.y - s.mid); P = b.loop(c); c.edge[:] = 9.; c.lay(c.all, rgb(100, 94, 84), .95); c.col = c.col * (1 + .5 * (cloud(P, .12, 23, 3) - .5) + .3 * (cloud(P, .8, 24, 2) - .5))[:, None]; c.lay(.55 * step(.48, .68, cloud(P * V(.5, 1, .5), .22, 25, 3)), ORE * .8); c.lay(.55 * step(.54, .38, cloud(P, .15, 26, 3)), GRIME * .7); c.col = c.col * (1 - .4 * step(s.kerb + 1.5, s.inner, side))[:, None]; c.lies = .04 + .17 * step(.38, .64, cloud(P * V(.10, 1, .10), .6, 67, 3)) - 1.; b.hit(c, True)
    def make(s, state='whole'):
        steel = lambda base=LEAD, **k: iron(base, burnt=.8 if state != 'whole' else 0., frost=FROST, **k); strut, beam = steel(LEAD_DARK * .84), steel(); b = Bridge(lambda c: beam(c), s.ends, state); b.mesh = 17., 1.; mid, half, K = s.mid, s.half, s.kerb; bay = b.long / s.bays; w = .5; b.hurt and b.wound(mid, half, 'net')
        for name, x0, x1 in b.pieces_():
            b.on(name); first, last = name == LEFT_, name == RIGHT; way = lambda c: s.road(b, c); flat = mid - s.inner, mid + s.inner
            if first or last: b.approach(name, *((x1, x0) if first else (x0, x1)), flat, .08, way, fine=1.5)
            else: b.add([panel(put((0, 0, .08)), [(x0, flat[0]), (x1, flat[0]), (x1, flat[1]), (x0, flat[1])])], way, fine=1.5)
            for m in (-1, 1):
                y, t = mid + m * half, mid + m * (half - s.truss); b.add([grid(np.array([[(x0, mid + m * K, .08), (x1, mid + m * K, .08)], [(x0, mid + m * (K + .3), .36), (x1, mid + m * (K + .3), .36)]]), np.broadcast_to(unit(V(0, -m, .8)), (2, 2, 3))), grid(np.array([[(x, mid + m * (K + .3), .36) for x in (x0, x1)], [(x, mid + m * s.inner, .36) for x in (x0, x1)]]), np.broadcast_to(V(0, 0, 1.), (2, 2, 3)))], lambda c: s.walk(b, c), fine=.9)
                # the plate along the edge with its low rail
                o = [(0, -5.), (.0, 1.6), (-m * 1.7, 1.6), (-m * 1.7, .2)]; P = np.array([[(x, y + d, z) for x in (x0, x1)] for d, z in o]); b.add([grid(np.repeat(P, 2, 0)[1:-1], np.array([[V(0, m, 0)] * 2, [V(0, m, 0)] * 2, [V(0, 0, 1)] * 2, [V(0, 0, 1)] * 2, [V(0, -m, 0)] * 2, [V(0, -m, 0)] * 2], float), ((1, 3), ()))], steel(LEAD_DARK * 1.15), fine=.7); bars(b, [((x0, y - m * .85, 3.4), (x1, y - m * .85, 3.4))], 1., steel(LEAD * 1.1), fine=.7); bars(b, [((x, y - m * .85, 1.5), (x, y - m * .85, 3.1)) for x in b.ends[1] + (np.arange(-8, 16) + .5) * bay / 2 if x0 < x < x1], .8, strut, fine=.4)
                # the girder: bars up and slanting between two strong ones, its end leaning back from the bank
                a, e = x0 + (21 if first else 0), x1 - (21 if last else 0); bars(b, [((a, t, s.top), (e, t, s.top))], 2.3, beam, fine=.9); bars(b, [((x0, t, 1.), (x1, t, 1.))], 2.3, beam, fine=.8); xs = [x for x in b.ends[1] + np.arange(-3, 8) * bay if a - .5 < x < e + .5]; bars(b, [((x, t, 1.), (x, t, s.top)) for x in xs if x0 <= x < x1 - .5 or last], paint=strut); bars(b, [((x, t, 1.), (x + bay, t, s.top)) if (x + bay / 2) < sum(b.ends[1:3]) / 2 else ((x, t, s.top), (x + bay, t, 1.)) for x in xs if x + bay < e + .5], 1.6, strut)
                if first: bars(b, [((x0 + .8, t, .5), (a, t, s.top))], 2.3, beam)
                if last: bars(b, [((e, t, s.top), (x1 - .8, t, .5))], 2.3, beam)
                [b.add(solid([[(x + u * 2.3, t + v, z + w) for u, w in ((-1, -1.4), (1, -1.4), (1, 1.4), (-1, 1.4))] for v in (-1.25, 1.25)], .1), steel(LEAD * .92), fine=.5) for x in xs for z in (1.6, s.top - .6) if x0 - .1 < x < x1 - .4 or last]
                b.cast_(name, [(a, t - w), (e, t - w), (e, t + w), (a, t + w)], (s.top - w, s.top + w)); [b.cast_side(name, [(x - .4, 0), (x + .4, 0), (x + .4, s.top), (x - .4, s.top)], (t - .3, t + .3)) for i, x in enumerate(xs) if (x0 <= x < x1 - .5 or last) and i % 2]
            # the frame above: beams from one girder to the other where the spans meet and in their middle, and one along the middle
            t0, t1 = mid - half + s.truss, mid + half - s.truss; a, e = x0 + (21 if first else 0), x1 - (21 if last else 0); over = [a] if first else [e] if last else [(x0 + x1) / 2]; bars(b, [((x, t0, s.top), (x, t1, s.top)) for x in over], 2.3, beam, fine=.9); bars(b, [((a, mid, s.top), (e, mid, s.top))], 3.2, beam, fine=.9); [b.cast_(name, [(x - w, t0), (x + w, t0), (x + w, t1), (x - w, t1)], (s.top - w, s.top + w)) for x in over]; b.cast_(name, [(a, mid - w), (e, mid - w), (e, mid + w), (a, mid + w)], (s.top - w, s.top + w))
            b.add([grid(np.array([[(x0, y, -5.) for y in (mid - half, mid + half)], [(x1, y, -5.) for y in (mid - half, mid + half)]]), np.broadcast_to(V(0, 0, -1.), (2, 2, 3)))], LEAD_DARK * .7, fine=.1); b.cast_(name, [(x0, mid - half + .5), (x1, mid - half + .5), (x1, mid + half - .5), (x0, mid + half - .5)], (-4.5, -.4))
            if name == SPAN: s.tower(b, (x0 + x1) / 2, 21.5)
            else: d = -1 if first else 1; x = x1 - 4 if first else x0 + 4; far = x0 + 2 if first else x1 - 2; bars(b, [((far, mid + m * (half - 6), -43), (x, mid + m * (half - 6), -5)) for m in (-1, 1)] + [((far, mid + m * (half - 6), -43), (far, mid + m * (half - 6), -5)) for m in (-1, 1)], 2.2, fine=.3)
        return b.done()
    def tower(s, b, x, w):
        """Four legs, tied crosswise on all sides"""
        mid, y = s.mid, s.half - s.truss; n = 6; z = np.linspace(-5, s.deep, n + 1); C = [(x - w, mid - y), (x + w, mid - y), (x + w, mid + y), (x - w, mid + y)]; dark = iron(LEAD_DARK * 1.1, frost=FROST); bars(b, [((*q, -5), (*q, s.deep)) for q in C], 3.2, dark, fine=.2)
        for i in range(n):
            bars(b, [((*C[k], z[i + 1]), (*C[(k + 1) % 4], z[i + 1])) for k in range(4)], 1.8, dark, fine=.2); bars(b, [((*C[k], z[i]), (*C[(k + 1) % 4], z[i + 1])) if (i + k) % 2 else ((*C[(k + 1) % 4], z[i]), (*C[k], z[i + 1])) for k in range(4)], 1.6, dark, fine=.2)
        [b.casts([(p[0] + a, p[1] + c_) for a, c_ in ((-1.4, -1.4), (1.4, -1.4), (1.4, 1.4), (-1.4, 1.4))], (s.deep, -5)) or b.casts_of.append(SPAN) for p in C]

def make(state): return Truss().make(state)
