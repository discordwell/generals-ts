# Fences: wire on steel posts, some with strands of barbed wire on top, and a white one of pales. Wire is painted, and what lies between is a hole.
from things.things import *

WIRE, POST, BARBED = rgb(182, 186, 186), rgb(196, 198, 196), rgb(190, 194, 196)

def pane(x, z, y=0., tip=0.):
    """A flat pane from x[0] to x[1] and z[0] to z[1], seen from both sides. tip: how far its upper edge stands over to +y."""
    a, b, c, d = (V(x[i], y + tip * k, z[k]) for i, k in ((0, 0), (1, 0), (1, 1), (0, 1))); n = unit(np.cross(b - a, d - a)); flat = V(0, 0, x[1] - x[0], 0, x[1] - x[0], 1, 0, 1).reshape(4, 2) * (1, np.linalg.norm(d - a)); P = np.array([a, b, c, d]); tri = np.array([(0, 1, 2), (0, 2, 3)])
    return [Sheet(P + n * s * .03, np.tile(n * s + V(0, 0, .5), (4, 1)), flat, tri) for s in (1, -1)]

def net(c, tone):
    """Woven wire: large diamonds, and a tighter one above and below."""
    c.lay(c.all, WIRE * tone)
    u, w = c.a / 2.7, c.c / 2.7; d = np.minimum(np.abs((u + w + .5) % 1 - .5), np.abs((u - w + .5) % 1 - .5)) * 2.7 / 2 ** .5; rim = np.minimum(np.abs(c.c - c.c.min()), np.abs(c.c - c.c.max())); on = np.maximum(step(.25, .13, d), step(.3, .16, rim)); c.team = 1 - on; c.bare = c.all; c.rough[:] = .5; c.lies -= 1

def barbs(c, tone):
    """Three strands of barbed wire, a barb in each three units."""
    c.lay(c.all, BARBED * tone); long = np.ptp(c.c); z = .15 + (c.c - c.c.min()) / long * 1.9; n = np.floor(z + .5); d = np.abs(z - n) * long / 1.9; s = (c.a + n * 1.3) % 3 - 1.5
    barb = np.minimum(np.abs(s - d), np.abs(s + d)) + step(.5, .7, d); c.team = 1 - np.maximum(step(.22, .1, d), step(.24, .1, barb)); c.bare = c.all; c.rough[:] = .4; c.lies -= 1

def chain(part, x, high=18.3, barbed=None, tone=1.):
    def make():
        v = Thing(size=512, holes=True); v.on(part); a, b = x; steel = lambda c: (c.lay(c.all, POST * tone), c.__setattr__('rough', np.full(len(c.a), .5)))
        ends = [(a, 0, 0), (b, 0, 0)]; v.round([(0, .56), (high - 1., .56), (high - .8, .74), (high - .2, .62), (high, 0)], [put(p, UP) for p in ends], steel, 7, 0., fine=.7)
        mid = (a + b) / 2; v.round([(0, 0), (0, .24), (b - a, .24), (b - a, 0)], [put((a, 0, high - 1.6)), put((a, 0, .9))], steel, 5, 0., fine=.5); v.add(pane((a + .3, b - .3), (.6, high - 1.5)), lambda c: net(c, tone))
        if barbed:
            z, tip = barbed; v.add(pane((a, b), (high - .3, z), 0, tip), lambda c: barbs(c, tone), fine=1.5)
            for p in ends: v.round([(0, .3), (1, .22), (1, 0)], along((p[0], 0, high - .6), (p[0], tip * .96, z - .1)) @ np.diag([float(np.hypot(tip, z - high + .6)), 1, 1, 1]), steel, 5, 0., fine=.5)
        return v
    return make

def pales():
    """A white fence of pales, pointed, before two rails."""
    v = Thing(rgb(222, 220, 212)); v.on('PMWALPCKT1'); w, n = 32.1, 24; s = w / n; pale = [(-.45, .1), (.45, .1), (.45, 7.8), (0, 8.7), (-.45, 7.8)]
    def white(c): c.lay(c.all, rgb(224, 222, 214) * (1 - .1 * cloud(c.P, .5, 4, 2))[:, None]); c.lay(step(1.6, .1, c.z + .8 * (cloud(c.P, .6, 2, 2) - .5)) * .5, rgb(132, 122, 96))
    groups = [range(i, n, 4) for i in range(4)]
    for g in groups: v.add(solid([[(x, y, z) for x, z in pale] for y in (-.16, .14)], 0.), white, [put((-w / 2 + s * (i + .5), 0, 0)) for i in g])
    v.add(block(w, .22, .8, .05), white, [put((0, .22, z)) for z in (1.9, 5.9)], fine=.6); return v

ALL = {'pmwallchn1': chain('PMWALLCHN1', (.1, 27.7), tone=.42), 'pmwallchn2': chain('PMWALLCHN2', (.1, 27.7), tone=.9), 'pmwallchnt': chain('PMWALLCHNT', (-13.8, 13.8), tone=.42),
       'pmwallchn3': chain('PMWALLCHN3', (-13.8, 13.8), barbed=(22.5, 1.5), tone=.42), 'pmwallchn4': chain('PMWALLCHN4', (-13.8, 13.8), barbed=(22.5, 1.5), tone=.9), 'pmwallchn5': chain('PMWALLCHN5', (-14.5, 14.5), barbed=(22.4, -3.2), tone=.42), 'pmwallchn6': chain('PMWALLCHN6', (-14.5, 14.5), barbed=(22.4, -3.2), tone=.9), 'pmwalpckt1': pales}
