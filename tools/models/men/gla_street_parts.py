# What the GLA's men from the street wear and carry beyond the library: an open coat, a flat cap, a shawl, a satchel, an iron bar. Each takes the man `m`, as the functions of body.py do.
from body import *

def before_him(parts, y, z): eye = V(2.5, y, z); return min((p.near(eye) for p in parts), key=lambda q: np.linalg.norm(q[0] - eye))
def round_him(parts, degrees, z, fine=120):
    """Place and normal of the outermost of `parts` in this direction (0 before him, 90 to his left) and at this height."""
    found = []
    for p in parts:
        u = np.linspace(0, 1, fine); v = np.linspace(0, 1, fine, endpoint=not p.loop); G = p.at(u, v); turn = (np.degrees(np.arctan2(G[..., 1], G[..., 0])) - degrees + 180) % 360 - 180; i, j = np.unravel_index(((turn * .03) ** 2 + (G[..., 2] - z) ** 2).argmin(), turn.shape)
        found.append((G[i, j], normals(G, p.loop)[i, j] * p.sign))
    return max(found, key=lambda q: np.hypot(*q[0][:2]))
def lay_on(m, name, parts, points, width, paint, thick=.07, bones=W_TRUNK, fine_=1, aim=False, **k):
    """A band that lies on his clothes, on the outermost of `parts`, along points (y, z) before him, (degrees round him, z, 'round'), or `aim`: the clothes next to these places. fine_: so many pieces between two points."""
    at = np.linspace(0, len(points) - 1, (len(points) - 1) * fine_ + 1); Q = np.array([q if aim else q[:2] for q in points], float); Q = curve(np.arange(len(Q)) * 1., Q, at); P = [min((p.near(q) for p in parts), key=lambda r: np.linalg.norm(r[0] - q)) for q in Q] if aim else [(round_him if len(points[0]) > 2 else before_him)(parts, a, z) for a, z in Q]
    P = np.array(P); p, n = P[:, 0], unit(P[:, 1]); t = unit(np.gradient(p, axis=0)); w = np.broadcast_to(np.asarray(width, float), (len(points),)); w, thick = [np.interp(at, np.arange(len(points)), np.broadcast_to(np.asarray(q, float), (len(points),))) for q in (w, thick)]; v = np.cross(n, t) * w[:, None] / 2
    return m.add(name, np.array([[q - v_ - a * .04, q - v_ * .96 + a * thick, q + a * (thick + .025), q + v_ * .96 + a * thick, q + v_ - a * .04] for q, v_, a, thick in zip(p, v, n, thick)]), bones, paint, loop=False, **{'fine': .9, 'inside': (0, 0, 10.5), **k})
def repaint(part, more):
    """More paint on a part that is there already."""
    old = part.paint; part.paint = lambda c: (old(c), more(c)); return part
def with_look(m, part, **look):
    """This part alone has these colours."""
    old = part.paint
    def paint(c): keep = dict(m.look); m.look.update(look); old(c); m.look.update(keep)
    part.paint = paint; return part

# ---------------------------------------------------------------- the coat
def W_COAT(P):
    """Above the belt as the trunk. Below it the front of each half goes with the leg on its side; the back hangs from the hips as one bell and swings only half as far as the legs, so it neither wraps a thigh nor is stretched between two raised knees."""
    front = step(-.9, .9, X(P)); d = step(8.3, 6.3, Z(P)) * (.46 + .50 * front); s = step(-1.9, 1.9, Y(P)) * (1 - front) + step(-.45, .45, Y(P)) * front; k = .16 * step(4.9, 3.9, Z(P)) * front; w = {b: x * (1 - d) for b, x in W_SPINE(P).items()}
    w.update(leg_l=d * s * (1 - k), leg_r=d * (1 - s) * (1 - k), shin_l=d * s * k, shin_r=d * (1 - s) * k); return w
def coat(m, to=3.75, colour=None, girth=1., open_=1.):
    """A long coat, open in front, from the arms down to `to`. Its shoulders are the trunk's, which has to have its colour; the sleeves are `sleeves`. Two halves that part where the legs do. `m.worn` is its surface, for what lies on it."""
    C = m.look['cloth'] if colour is None else colour; R = []
    #       z      cx   front back  half width, how far open to each side
    rows = [(11.02, -.10, 1.05, .98, 1.42, .46), (10.62, -.10, 1.24, 1.15, 1.56, .42), (9.90, -.07, 1.26, 1.14, 1.58, .33), (9.10, -.05, 1.13, 1.10, 1.56, .22), (8.50, -.02, 1.14, 1.25, 1.68, .17), (7.70, 0, 1.24, 1.42, 1.86, .15), (6.70, 0, 1.30, 1.50, 1.94, .16), (5.60, 0, 1.33, 1.56, 1.98, .19), (4.60, 0, 1.38, 1.64, 2.03, .24)]
    rows += [(to + .03, 0, 1.42, 1.70, 2.08, .29), (to, 0, 1.36, 1.64, 2.02, .29)]; n = 19
    for i, (z, cx, f, b, w, o) in enumerate(rows):
        a0 = math.degrees(math.asin(min(.9, o * open_ / w))) + 2; a = np.linspace(a0, 360 - a0, n); P = ring((cx, 0, z), f * girth, b * girth, w * girth, w * girth, 2.2, a); low = step(8.4, 5.5, z); t = np.radians(a)
        P[:, :2] *= (1 + .040 * low * np.cos(t * 7 + .7) + .012 * np.cos(t * 4 + i * 1.3))[:, None]; P[:, 2] += .05 * low * np.cos(t * 3 + 1) * (i > 7)
        for j, e in ((0, 1), (-1, -1)): P[j] = P[j] * V(1, 1, 1) + V(-.12, .05 * e, 0)          # the edge turns in, so that the cloth has a thickness
        R.append(P)
    def paint(c):
        c.lay(c.all, camo(c, *C, size=.5, seed=17, k=.6)); down = step(8.6, 6.2, c.z); t = c.v * 2 * np.pi; c.H += .055 * down * (np.sin(t * 7 + .7 + .5 * np.sin(c.z * 1.1)) + .5 * np.sin(t * 11 + 2)); drape(c, .035, .9, (1, 1, .35), 17)
        folds(c, c.p.lu * c.row(3), .5, 7, .05, .14, .8, (-.4, .4), seed=19); e = np.minimum(c.t, c.p.lv - c.t); seam(c, e - .30, .03, .02, .10); seam(c, c.p.lu - c.s - .30, .03, .02, .10)
        c.col = c.col * (1 - .18 * step(9.4, 4.8, c.z) - .16 * step(5.4, 3.7, c.z + .9 * (cloud(c.P, 1.1, 5, 2) - .5)))[..., None] * mix(np.ones(3), V(1.0, .97, .90), step(6.4, 3.8, c.z))          # worn, and the dust of the road
        for s in (1, -1):          # a pocket with its flap on each side
            q = np.abs(c.y * s - 1.30) + 9 * (c.y * s < 0) + 9 * (c.x < 0); c.lay(band(6.95, 7.25, c.z + .06 * (c.y * s - 1.3), .02) * (1 - step(.40, .43, q)), c.col * 1.05, rise=.03)
    m.worn = Part('worn', np.array([ring((cx, 0, z), f * girth + .01, b * girth, w * girth, w * girth, 2.2, sides(22, 45, 68, 90, 112, 135, 158)) for z, cx, f, b, w, o in rows]), W_COAT, None)          # the coat as if it were closed: whatever lies on it bridges the gap
    return m.add('coat', np.array(R), W_COAT, paint, loop=False, inside=(0, 0, 8), fine=.95)
def lapels(m, parts, colour):
    """The broad turned-over edges of an open coat, from the neck to the breast."""
    def paint(c): c.lay(c.all, colour, .9); drape(c, .02, 1.1, (1, 1, .6), 23); seam(c, edge_of(c) - .09, .025)
    for s, name in ((1, 'lapel'), (-1, 'lapel2')): lay_on(m, name, parts, [(s * y, z) for y, z in ((.36, 9.35), (.54, 9.95), (.70, 10.6), (.76, 11.2), (.76, 11.7))], (.06, .36, .56, .56, .40), paint, .09)

# ---------------------------------------------------------------- what he has on head and neck
def flat_cap(m, name='cap', colour=None, army=True, tilt=8.):
    """A flat cap: a wide soft crown that is pulled ahead over a short stiff peak. tilt: how far he has pushed it back, so that one sees his eyes from above."""
    C = m.look['cloth'] if colour is None else colour; a = np.array(m.DOME); t = np.radians(a); cs = np.cos(t); R = []; back = lambda net: (np.array(net) - V(-.6, 0, 13.5)) @ about('y', -tilt).T + V(-.6, 0, 13.5)
    #        z     size  ahead  how much lower in front
    for z, k, f, low in [(13.40, .88, 0, 0), (13.36, .99, 0, 0), (13.60, 1.03, 0, 0), (13.74, 1.12, .05, .06), (13.94, 1.20, .05, .14), (14.14, 1.20, .06, .20), (14.33, 1.08, .05, .22), (14.46, .82, .0, .19), (14.53, .46, -.04, .10), (14.56, .14, -.06, .03), (14.56, 0, -.06, .03)]:
        P = ring((-.05, 0, 0), .99 * k, 1.0 * k, .88 * k, .88 * k, 2.1, a); P[:, 0] += f; P[:, 2] = z + (.14 * np.clip(cs, 0, 1) - .10 * np.clip(-cs, 0, 1)) * (z < 13.7) - low * cs; P[:, :2] *= (1 + .018 * np.cos(t * 5 + z * 4) * (13.8 < z < 14.4))[:, None]; R.append(P)
    def paint(c):
        c.lay(c.all, ARMY if army else C[0], .9, team=army); n = cloud(c.P, 1.3, 5, 2); c.col = c.col * (.93 + .12 * n)[..., None]; drape(c, .035, 1.5, (1, 1, 1)); top = c.u > c.row(4)
        for q in np.arange(4) * np.pi / 4: seam(c, np.where(top, c.y * np.cos(q) - (c.x - .06) * np.sin(q), 9), .035, .02, .08)
        seam(c, c.s - c.p.lu * c.row(5), .04, .02, .08); c.lay(1 - step(c.row(2) - .012, c.row(2) + .004, c.u), C[2], .9, -.01)
    m.add(name, back(R), HEAD, paint, fine=1.3); a = np.radians(np.linspace(-66, 66, 9)); R = []
    for o, d in ((-.10, .07), (.20, .05), (.38, -.03), (.36, -.08), (.16, -.01), (-.10, .0)): R.append(np.stack([-.05 + (.99 + o * np.cos(a * 1.2)) * np.cos(a), (.88 + o * .22) * np.sin(a), 13.57 + .10 * np.cos(a) + d - .05 * np.sin(a) ** 2], 1))
    def peak(c): c.lay(c.all, ARMY if army else C[0], .9, team=army); c.col = c.col * .93; [seam(c, edge_of(c) - q, .025, .012) for q in (.10, .20)]
    m.add(name + '-peak', back(R), HEAD, peak, loop=False, fine=1.1, inside=(.5, 0, 13.45))
def shawl(m, parts, name='shawl', army=True, colour=None, wide=1., ends=((.25, 8.75), (-.27, 9.55))):
    """A large cloth round neck and shoulders, and its two ends that hang down before him. ends: how far to the side and how low."""
    C = m.look['scarf'] if colour is None else colour; a = np.array(round_(16)); cs, sn = np.cos(np.radians(a)), np.sin(np.radians(a)); R = []
    for z, fb, lr, k in [(12.50, .60, .60, 0), (12.60, .72, .72, .1), (12.44, .96, .98, .25), (12.14, 1.08, 1.16, .5), (11.84, 1.17, 1.36 * wide, .85), (11.50, 1.20, 1.52 * wide, 1.05), (11.42, 1.0, 1.34 * wide, 1.05)]:
        P = ring((-.08, 0, 0), fb, fb * 1.02, lr, lr, 2., a); P[:, 2] = z - (.40 * k + .16 * (k < .4)) * np.clip(cs, 0, 1) ** 2 - .22 * k * np.clip(-cs, 0, 1) ** 2 + .16 * k * np.abs(sn) ** 3 + .05 * np.sin(np.radians(a) * 3 + z * 3); R.append(P)
    def cloth(c): c.lay(c.all, ARMY if army else C[0], .9, team=army); c.col = c.col * (.92 + .14 * cloud(c.P, 1.1, 4, 2))[..., None]
    def paint(c): cloth(c); folds(c, c.p.lu * .5, .75, 11, .08, .13, 1.5, (-.35, .35), seed=12)
    m.add(name, np.array(R), chain(('chest',), ('neck', Z, 11.9, 12.4), ('head', Z, 12.5, 13.2)), paint, fine=1.05)
    def end(c): cloth(c); c.H += .05 * np.sin(c.t * 13 + .6 * c.s); c.lay(step(c.p.lu - .30, c.p.lu - .26, c.s) * (np.sin(c.t * 44) > 0), (ARMY if army else C[0]) * .70, team=army); c.lay(band(c.p.lu - .55, c.p.lu - .42, c.s, .015), (ARMY if army else C[0]) * .80, team=army)
    for i, (y, z) in enumerate(ends): s = math.copysign(1, y); lay_on(m, f'{name}-end{i}', parts, [(s * .30, 11.75), (s * .31, 11.2), (y * .97, 10.5), (y, (10.5 + z) / 2), (y * 1.05, z)], (.44, .42, .42, .45, .48), end, .13)

# ---------------------------------------------------------------- what they have on them
def satchel(m, at=(-1.20, .05, 10.32), w=2.70, h=2.45, d=.98, lean=7, colour=rgb(106, 66, 36)):
    """An old leather bag on his back, its flap over more than half, two straps with buckles. Above it hangs on his shoulders, below it swings against his hips."""
    c0 = V(*at); R = about('x', lean); up, right = R @ V(0, 0, 1), R @ V(0, -1, 0); z0 = at[2]; L = m.look
    def bones(P): t = .5 * step(z0 + .7, z0 - .9, Z(P)); return {'pack': 1 - t, 'hips': t}
    worn = lambda c: c.lay(c.all, mix(np.broadcast_to(colour, c.P.shape), colour * 1.28, .5 * cloud(c.P, 1.4, 6, 2)), .75)
    def bag(c): worn(c); drape(c, .03, 1.1, (1, 1, .7), 9); seam(c, edge_of(c) - .62, .03)
    m.add('satchel', pillow(c0, right, up, (-1, 0, 0), w, h, d, .2, rows=2, cols=2, sink=.05, bulge=.14, wall=.66, top=.90), bones, bag, loop=False, flat=1.6)
    top = h / 2; prof = np.array([(-.02, top - .02), (.22, top + .10), (d * .72, top + .07), (d + .07, top - .13), (d + .20, top - .55), (d + .17, top - h * .62)]); k = np.array([(0, 1), (-.1, 1), (.4, 1), (1, .5), (1, 0), (1, 0)], float); k = unit(k)
    def flap(c): worn(c); c.col = c.col * .92; seam(c, edge_of(c) - .10, .025); drape(c, .03, 1.1, (1, 1, 1), 12); [c.lay(band(q - .09, q + .09, (c.P - c0) @ right, .012) * step(.50, .54, c.u), L['web'], rise=.04) for q in (-.50, .50)]; [c.lay(band(q - .12, q + .12, (c.P - c0) @ right, .012) * band(.80, .87, c.u, .01), rgb(176, 156, 104), .5, .03) for q in (-.50, .50)]
    m.add('flap', np.array([[c0 + up * (pz - nz * e) + V(-1, 0, 0) * (px - nx * e) + right * y * w * .5 * (.95 - .03 * i) for y, e in ((-1.02, .20), (-.95, .04), (0, -.03), (.95, .04), (1.02, .20))] for i, ((px, pz), (nx, nz)) in enumerate(zip(prof, k))]), bones, flap, loop=False, flat=1.5, inside=c0 + V(-.3, 0, 0))
    return bones
def iron_bar(m, bones, low=(-1.62, .98, 8.75), high=(-2.15, -.10, 17.0), thick=.175, colour=rgb(32, 33, 35)):
    """The long dark iron of somebody who opens what is locked: bent like a claw above, flat below."""
    a, b = V(*low), V(*high); t = unit(b - a); back = unit(V(-1, 0, 0) - t * (V(-1, 0, 0) @ t)); path = [a, a + t * .5, a + (b - a) * .35, a + (b - a) * .7, b, b + t * .34 - back * .10, b + t * .55 - back * .36, b + t * .52 - back * .66]
    def iron(c): c.lay(c.all, colour, .55); c.col = c.col * (1 + .22 * step(.1, .95, c.LN @ unit(V(.1, .5, .85))) - .08 * cloud(c.P, 2, 3, 2))[..., None]
    m.add('bar', pipe([tuple(p) for p in path], [(.20, .06), (.18, .12), thick, thick, thick, thick, (.18, .11), (.22, .05)], 7, up=(0, 1, 0), close=(True, True)), lambda P: {k: np.full(len(P), x[0]) for k, x in bones((a + t * 1.6)[None]).items()}, iron, fine=.8)

# ---------------------------------------------------------------- who does not want to be known
def thin_sleeves(m, short=3.0, lean=1., name='sleeve', dark=None, cuff=None):
    """Two sleeves on a thin arm: a short one of the jacket's cloth, and below its hem a close one in the army's colour down to the wrist. cuff: the colour of a band there."""
    R = [(1.00, .44, .44, .49, .49), (1.46, .67, .69, .75, .72), (1.84, .66, .66, .73, .68), (2.30, .61, .60, .65, .63), (short - .16, .58, .57, .60, .59), (short, .57, .56, .59, .58), (short - .01, .50, .49, .51, .50), (short + .30, .46, .46, .47, .47), (3.75, .46, .45, .45, .48), (4.10, .47, .44, .43, .52), (4.45, .46, .45, .45, .51), (4.90, .45, .45, .47, .46), (5.40, .41, .42, .44, .43), (5.75, .39, .40, .42, .41), (5.98, .34, .34, .35, .35)]
    k = lambda y: 1 + (lean - 1) * step(1.5, 2.4, y); z = lambda y: 11.45 + .05 * step(2.4, 1.4, y); net = limb([((-.05, y, z(y)), *(r * k(y) for r in rs), 2.) for y, *rs in R], round_(11), ((0, 0, 1), (1, 0, 0))); net[9:14, :, 1] += .05 * np.cos(np.radians(np.array(round_(11))) * 1 + 1)[None]
    def paint(c):
        below = step(c.row(5) - .002, c.row(5) + .006, c.u); m.cloth(c, 5); drape(c, .03, stretch=(1, .45, 1)); folds(c, .6, .5, 4, .04, .14, .8, (-.5, .5), seed=8); seam(c, c.y - short + .16, .03, .02, .10); el = np.interp(4.12, c.P[:, 0, 1], c.s[:, 0])
        c.lay(below, ARMY if dark is None else dark, .9, team=dark is None); folds(c, el, .55, 6, .035, .13, .7, (-.5, .5), (.45, 1.0), 2); folds(c, el + 1.2, .55, 4, .03, .13, .8, (-.6, .6), seed=7)
        if cuff is not None: c.lay(band(5.52, 5.86, c.y, .015), cuff, .8, .03)
    return m.add(name, net, W_ARM, paint, both=True)
def balaclava(m, name='mask', colour=rgb(38, 38, 43), holes=False, skin=None, mood=-.35):
    """A head in a knitted hood that leaves nothing free but a slit for the eyes; holes: one hole for each eye."""
    m.head(name, skull=True, beard=0, bald=True, skin=skin, mood=mood, fine=1.7); p = m.part(name); k = step(13.0, 13.3, p.net[..., 2])[..., None]; p.net[..., :2] *= 1.055 + .01 * k; p.net[:, :, 2] += .06 * step(13.7, 14.3, p.net[..., 2]); face = p.paint
    def paint(c):
        y = np.abs(c.y); z = c.z - 13.335; d = np.hypot(np.maximum(np.abs(y - .32) - .10, 0) / 1.0, z) - .145 if holes else np.maximum(np.hypot(np.maximum(y - .44, 0), z + .05 * step(.2, .0, y)) - .195, -c.x)
        free = (1 - step(-.012, .012, d)) * (c.x > 0); face(c); H = c.H.copy(); c.H *= 0; c.open = .35; knit = 1 - free; c.lay(knit, colour, .95); c.col = mix(c.col, c.col * (.90 + .22 * cloud(c.P, 1.3, 4, 2))[..., None], knit)
        c.H = H * free * .9 + knit * (.05 + .05 * np.exp(-((d - .05) / .035) ** 2) + .007 * np.sin(c.t * 40)); c.col = mix(c.col, colour * 1.28, .55 * knit * np.exp(-((d - .05) / .04) ** 2)); c.H -= knit * .03 * np.exp(-((c.z - 12.80) / .035) ** 2 - (c.y / .24) ** 4) * (c.x > .3)
        [seam(c, np.where(c.z > 13.9, v, 9), .03, .014, .10) for v in (c.y, c.x + .22)]
    p.paint = paint; return p
def hood_neck(m, colour=rgb(38, 38, 43), name='neck'):
    """The hood goes on round the neck, in soft folds."""
    a = round_(14)
    def paint(c): c.lay(c.all, colour, .95); folds(c, c.p.lu * .5, .5, 7, .05, .09, 1.4, (-.3, .3), seed=6); c.H += .007 * np.sin(c.t * 40)
    m.add(name, np.array([ring((x, 0, z), f, b, w, w, 2, a) for x, z, f, b, w in [(-.07, 11.95, .74, .74, .86), (-.06, 12.16, .70, .74, .78), (-.05, 12.34, .60, .68, .64), (-.03, 12.50, .62, .72, .64), (-.02, 12.62, .50, .68, .58), (0, 12.74, .40, .6, .5)]]), W_NECK, paint, fine=.9)
def goggles_up(m, on, name='goggles', lens=(rgb(44, 40, 32), rgb(86, 78, 52)), frame=rgb(62, 56, 46), band_=rgb(70, 62, 52), army=False):
    """Two round goggles pushed up onto the brow, and their band, which lies close round the head `on`. The glasses are dark: the eyes are to be brighter than they."""
    a = np.linspace(-180, 180, 17)[:-1]; cs = np.cos(np.radians(a)); R = []
    for off, dz in ((-.05, -.16), (.05, -.13), (.055, .13), (-.05, .16)): R.append([(lambda q: q[0] + unit(q[1] * V(1, 1, .3)) * off)(round_him([on], d, 13.84 + .08 * c_ + dz, 240)) for d, c_ in zip(a, cs)])
    m.add(name + '-band', np.array(R), HEAD, lambda c: (c.lay(c.all, ARMY if army else band_, .9, team=army), seam(c, c.p.lu * .5 - c.s, .05, .015)), fine=.9)
    for i, s in enumerate((1, -1)):
        o = V(.74, .29 * s, 14.00); tilt = about('z', 12 * s) @ about('y', -36)
        def cup(c, o=o, tilt=tilt): L = c.L - o; c.lay(c.all, frame, .75); q = (c.u > c.row(4) - .01) * 1.; c.lay(q, mix(np.broadcast_to(lens[0], c.P.shape), lens[1], step(-.25, .25, L @ tilt @ V(0, 0, 1))), .15); g = np.linalg.norm(L - tilt @ V(.2, -.07, .09), axis=-1); c.glow += (q * (1 - step(.03, .09, g)) * .22)[..., None] * V(1, 1, .9)
        m.add(f'{name}{i}', turned([(-.16, .22), (.10, .245), (.16, .245), (.18, .205), (.14, .19), (.16, 0)], 11, tuple(o), tilt), HEAD, cup, fine=1.5)
    m.add(name + '-bridge', block([-.07, .07], -.08, .08, -.05, .05, .02, at=(.83, 0, 14.02), R=about('y', -36)), HEAD, plain(frame * .9, .7), flat=3, fine=.6)
def rope(m, colour=rgb(200, 184, 142), strands=4, thick=.105):
    """A long rope in loose turns over his left shoulder and under his right arm. On the shoulder they lie close together and are bound; from there they fan out over the breast, and one sees his clothes between them. On the hip two loops hang free and swing with the leg."""
    def twist(c, turns=1.): d = (c.s * 2.6 / turns + c.v * 2) % 1 - .5; c.lay(c.all, colour, .9); c.H += .030 * np.sqrt(np.clip(1 - 4 * d * d, 0, 1)); c.col = c.col * (1 - .22 * step(.34, .5, np.abs(d)))[..., None]
    #        before him, from the shoulder to his right side: the topmost turn, and how far from it the lowest one lies
    path = [((-.60, 1.16, 11.9), (0, -.24, 0)), ((.10, 1.16, 12.0), (0, -.26, 0)), ((.95, 1.06, 11.8), (0, -.26, 0)), ((1.5, .84, 11.35), (0, -.20, -.24)), ((1.9, .32, 10.92), (0, -.02, -.86)), ((1.9, -.28, 10.60), (0, .16, -1.14)), ((1.8, -.92, 10.30), (0, .20, -1.06)), ((1.1, -1.8, 10.0), (0, 0, -.82)), ((-.1, -2.4, 9.85), (0, 0, -.64))]
    for i in range(strands):
        k = i / (strands - 1); Q = np.array([m.body.near(V(*p) + V(*d) * k) for p, d in path]); lift = np.array([.15, .16, .16, .13, .10, .10, .09, .09, .07]); P = Q[:, 0] + unit(Q[:, 1]) * lift[:, None]
        m.add(f'rope{i}', pipe(P, [thick] * len(P), 5, up=(.3, .5, 1), close=(False, False)), W_TRUNK, twist, fine=.55, **({} if not i else {'like': 'rope0'}))
    Q = [m.body.near(V(*q)) for q in ((-.1, -2.4, 9.45), (-1.2, -1.7, 9.55), (-1.8, -.85, 10.1), (-1.9, -.10, 10.7), (-1.8, .55, 11.2), (-1.3, .98, 11.6), (-.60, 1.04, 11.9))]; p, n = [np.array([q[j] for q in Q]) for j in (0, 1)]; n = unit(n); t = unit(np.gradient(p, axis=0)); w = np.cross(n, t); up = np.array([-.02, .13, .16, .16, .13, -.02]); x = np.linspace(-1, 1, 6)
    def behind(c): d = c.v * 4 % 1 - .5; twist(c); c.H += .05 * np.sqrt(np.clip(1 - 4 * d * d, 0, 1)); c.col = c.col * (1 - .24 * step(.34, .5, np.abs(d)))[..., None]
    m.add('rope-behind', np.array([[p[i] + w[i] * h * a + n[i] * u for a, u in zip(x, up)] for i, h in enumerate((.42, .40, .38, .36, .34, .32, .30))]), W_TRUNK, behind, loop=False, inside=(0, 0, 10.6), fine=.9)
    # where the turns are bound together, before the shoulder
    q, n0 = m.body.near(V(1.25, .86, 11.55)); n0 = unit(n0); t0 = unit(np.cross(n0, V(0, -1, .25))); t0 = t0 if t0[2] < 0 else -t0; w0 = np.cross(n0, t0); a = np.radians(np.arange(8) * 45.)
    def wound(c): c.lay(c.all, colour * .95, .9); d = c.s % .16 - .08; c.H += .04 * np.sqrt(np.clip(1 - (d / .08) ** 2, 0, 1)); c.col = c.col * (1 - .3 * step(.05, .08, np.abs(d)))[..., None]
    m.add('rope-wound', np.array([[q + t0 * s_ + w0 * (.33 - .05 * e) * math.cos(x) + n0 * (.16 + (.20 - .05 * e) * math.sin(x)) for x in a] for s_, e in ((-.24, 1), (-.19, 0), (.19, 0), (.24, 1))]), stuck(W_TRUNK, q), wound, fine=.8)
    def swing(P): t_ = .75 * step(9.0, 7.0, Z(P)); return {'hips': 1 - t_, 'leg_r': t_}
    for i, (dx, low, wide) in enumerate(((.42, 6.75, .32), (-.02, 7.15, .28))):
        y = -1.58; loop_ = [(dx - wide * .6, y + .12, 9.2), (dx - wide, y - .12, 8.3), (dx - wide * .9, y - .24, low + .5), (dx, y - .28, low), (dx + wide * .9, y - .22, low + .5), (dx + wide, y - .08, 8.3), (dx + wide * .5, y + .16, 9.2)]
        m.add(f'rope-loop{i}', pipe(loop_, [.095] * 7, 5, up=(0, 1, 0), close=(False, False)), swing, twist, fine=.55, **({} if not i else {'like': 'rope-loop0'}))
def pack_straps(m, paint, width=.27):
    """Two straps from a pack over the shoulders and below the arms back to it."""
    for name, s in (('strap', 1), ('strap2', -1)): lay_on(m, name, [m.body], [(-1.6, .72 * s, 11.2), (-1.0, .90 * s, 11.8), (-.1, .98 * s, 12.0), (.9, .92 * s, 11.8), (1.5, .84 * s, 11.3), (1.9, .92 * s, 10.8), (1.7, 1.3 * s, 9.9), (.4, 2.6 * s, 9.45), (-1.2, 2.2 * s, 9.4), (-1.9, 1.0 * s, 9.5)], width, paint, .06, fine_=2, aim=True)

# ---------------------------------------------------------------- bare skin
def skin_of(m, c, colour=None, k=.95):
    c.open = .25; S = m.look['skin'] if colour is None else colour; c.lay(c.all, S * k, .72); c.col = c.col * (.94 + .11 * cloud(c.P, 1.3, 4, 2))[..., None]; return S
def bare_arms(m, name='arm', paint=None, lean=.90):
    """Whole arms without a sleeve, as somebody has who works with them."""
    R = [(1.00, .40, .42, .46, .46), (1.42, .62, .64, .71, .69), (1.80, .65, .63, .71, .67), (2.25, .59, .56, .62, .60), (2.70, .52, .55, .57, .55), (3.15, .47, .53, .54, .52), (3.60, .42, .46, .47, .46), (3.95, .40, .41, .41, .45), (4.25, .42, .41, .45, .48), (4.70, .44, .43, .48, .46), (5.20, .38, .38, .42, .39), (5.70, .31, .32, .35, .33), (6.12, .25, .26, .32, .31)]
    z = lambda y: 11.45 + .05 * step(2.4, 1.4, y); net = limb([((-.05, y, z(y)), *(q * (1 + (lean - 1) * step(6.1, 5.2, y)) for q in (a, b, l, r)), 2.) for y, a, b, l, r in R], round_(12), ((0, 0, 1), (1, 0, 0)))
    def skin(c):
        skin_of(m, c); up, ahead = c.N[..., 2], c.N[..., 0]
        c.H += .05 * np.exp(-((c.y - 2.55) / .30) ** 2) * -np.exp(-((up + .1) / .5) ** 2) * (ahead > 0); c.H += .05 * np.exp(-((c.y - 3.0) / .45) ** 2) * step(.1, .8, ahead); c.H += .04 * np.exp(-((c.y - 4.10) / .10) ** 2) * step(.2, .8, -ahead); c.H -= .03 * np.exp(-((c.y - 4.02) / .07) ** 2) * step(.2, .8, ahead)
        if paint: paint(c)
    return m.add(name, net, W_ARM, skin, both=True, fine=.95)
def bare_hands(m):
    """Hands on bare arms: the wrist has no cuff."""
    m.hands(glove=False); net = m.part('palm').net; c = V(-.05, 0, 11.45); net[:2] = c * V(1, 0, 1) + net[:2] * V(0, 1, 0) + (net[:2] - c) * V(.62, 0, .55); net[2] += V(0, .03, 0)
    m.part('palm').bones = chain(('twist_l',), ('hand_l', Y, 5.85, 6.35), ('fist_l', Y, 6.86, 7.12), ('fist2_l', Y, 7.38, 7.62))          # the wrist stays in the arm, however far the hand bends
def bare_trunk(m, trousers, over=None, lean=.93):
    """The trunk without a shirt: breast, ribs, belly. trousers: the paint of their cloth, which the trunk has up to the waist, so that no skin shows in any movement. lean: how slim he is, most of all at the waist."""
    body = m.trunk(vest=False, belt=False); z = body.net[..., 2:]; body.net[..., :2] *= lean * (1 - .05 * step(8.0, 8.9, z) * step(10.4, 9.6, z) - .06 * step(8.9, 8.3, z))
    body.net[0] = V(0, 0, 6.9) + (body.net[0] - V(0, 0, 7.0)) * .1          # closed below, between the legs
    ahead = step(-.2, .3, body.net[12:14, :, 0]); body.net[12:14, :, 2] += ahead * V(-.12, .08)[:, None]; body.net[12, :, 0] += .02 * ahead[0]; body.net[13, :, 0] += .03 * ahead[1]
    body.net[14:] = np.array([ring((x, 0, z), f, b, w, w, n, COLS) for x, z, f, b, w, n in [(-.12, 11.92, .64, .70, 1.14, 2.2), (-.10, 12.10, .55, .62, .74, 2.0), (-.06, 12.30, .48, .55, .53, 2.0), (-.03, 12.62, .46, .52, .48, 2.0)]])          # the neck grows out of it
    def paint(c):
        skin_of(m, c); f = step(.1, .5, c.x); y, z = np.abs(c.y), c.z
        c.H += .05 * f * np.exp(-((y - .56) / .44) ** 4 - ((z - 10.82) / .40) ** 4) - .05 * f * np.exp(-(y / .07) ** 2) * band(9.2, 11.2, z, .2); [c.__setattr__('H', c.H - .010 * f * np.exp(-((z - q - y * .18) / .08) ** 2 - (y / .5) ** 4)) for q in (9.50, 9.86, 10.20)]
        c.col = c.col * (1 - .10 * f * np.exp(-((z - 10.42 - .10 * (y - .5) ** 2) / .07) ** 2 - ((y - .55) / .42) ** 4))[..., None]; c.col = c.col * (1 - .5 * f * np.exp(-(np.hypot(y * 1.3, z - 9.28) / .06) ** 2))[..., None]
        c.H += .05 * np.exp(-((z - 11.72 + .1 * y) / .07) ** 2) * f * (y < 1.1); b = step(-.1, -.5, c.x); c.H -= .07 * b * np.exp(-(y / .09) ** 2) - .05 * b * np.exp(-((y - .62) / .30) ** 2 - ((z - 10.9) / .5) ** 2)
        low = 1 - step(c.row(7) - .003, c.row(7) + .003, c.u); H, col, open_ = c.H, c.col, c.open; c.H = np.zeros_like(H)          # the seat of his trousers, gathered below the cord
        trousers(c); drape(c, .04, .8, (1, 1, .35)); c.H += .03 * np.sin(c.t * 9) * c.rows(4, 7, .01); seam(c, np.where(c.u < c.row(5), c.y, 9), .035, .03, .12)
        c.H = H + (c.H - H) * low; c.col = mix(col, c.col, low); c.team = c.team * (low > .5); c.open = open_
        if over: over(c)
    body.paint = paint; return body
def bare_feet(m):
    """Bare shins and feet; the toes are one piece for the bone and five for the eye."""
    shin = limb([((.05, .8, 3.75), .48, .60, .50, .48, 2.), ((.04, .8, 3.10), .48, .68, .53, .50, 2.), ((.01, .8, 2.45), .42, .58, .47, .45, 2.), ((-.04, .8, 1.80), .34, .42, .36, .35, 2.), ((-.05, .8, 1.25), .31, .37, .33, .32, 2.), ((-.05, .8, .80), .34, .40, .36, .34, 2.)], round_(10), ((1, 0, 0), (0, 1, 0)))
    def leg(c): skin_of(m, c); c.H += .05 * np.exp(-((c.v - .5) / .07) ** 2); c.H += .05 * np.exp(-(((np.abs(c.y - .8)) - .30) / .12) ** 2 - ((c.z - 1.02) / .14) ** 2); c.col = c.col * mix(np.ones(3), V(.90, .88, .86), step(1.8, .6, c.z))
    m.add('shin', shin, W_LEG, leg, both=True, fine=.8); R = []
    for x, w, h, s in [(-.82, 0, .30, 0), (-.76, .28, .66, .16), (-.58, .42, 1.00, .16), (-.22, .46, 1.22, .16), (.14, .46, 1.14, .16), (.52, .50, .84, .16), (.94, .58, .58, .15), (1.28, .62, .46, .14), (1.56, .59, .39, .13), (1.76, .44, .32, .12), (1.84, 0, .16, 0)]:
        if not w: R.append([(x, 0, h)] * 10); continue
        R.append([(x, y, z) for y, z in [(-w * .86, 0), (-w, s), (-w * .97, h * .48), (-w * .78, h * .80), (-w * .36, h * .99), (w * .36, h), (w * .78, h * .86), (w * .97, h * .52), (w, s), (w * .86, 0)]])
    P = np.array(R); outer_ = step(.9, 1.8, P[..., 0]) * np.clip(P[..., 1], 0, 1); P[..., 0] -= outer_ * .42; P = P @ about('z', 5).T + V(.16, .78, 0)          # the small toes lie farther back
    def foot(c):
        skin_of(m, c); w = c.y - .78 - np.maximum(c.x - .16, 0) * .087; top = step(.15, .5, c.N[..., 2]); tip = 1.84 - .42 * np.clip(w, 0, 1); toe = step(tip - .62, tip - .50, c.x - .16)
        for q in (-.22, .03, .23, .41): d = np.exp(-((w - q) / .028) ** 2) * toe; c.H -= .07 * d; c.col = c.col * (1 - .30 * d)[..., None]
        for q, r in ((-.41, .10), (-.095, .07), (.13, .06), (.32, .055), (.48, .05)): c.lay(.6 * (1 - step(.75, 1.1, np.hypot((w - q) / r, (c.x - .16 - tip + .16) / .085))) * top, m.look['skin'] * V(1.16, 1.14, 1.16), .5)
        [c.__setattr__('H', c.H + .03 * np.exp(-((w - q) / .05) ** 2) * band(.55, 1.15, c.x, .1) * top) for q in (-.30, -.06, .15)]; c.lay(.55 * (1 - step(.06, .16, c.z)), m.look['skin'] * .62); c.col = c.col * mix(np.ones(3), V(.92, .89, .86), step(.9, .1, c.z))
    m.add('foot', P, W_FOOT, foot, both=True, flat=1.5, point=False, fine=1.)

# ---------------------------------------------------------------- what a poor man wears
def thin_cloth(m, army=True, colour=None):
    """The paint of his trousers."""
    def cloth(c): c.lay(c.all, ARMY if army else m.look['cloth'][0] if colour is None else colour[0], .92, team=army); c.col = c.col * (.93 + .12 * cloud(c.P * V(1, 1, .5), .9, 8, 2))[..., None]
    return cloth
def loose_trousers(m, cloth, to=3.0, army=True, wide=.73):
    """Wide trousers of thin cloth that end above the ankle, tied at the waist with a cord."""
    R = [(0, 8.05, .74, .86, .68, .60), (0, 7.35, .92, 1.02, .90, .74), (.03, 6.65, .98, 1.00, .96, .78), (.05, 5.95, .96, .96, .94, .77), (.06, 5.30, .91, .92, .90, .76), (.07, 4.75, .88, .84, .86, .75), (.07, 4.25, .85, .80, .83, .74), (.05, 3.80, .82, .84, .82, .74), (.03, 3.42, .82, .87, .83, .75), (.02, to + .04, .83, .91, .84, .76), (.02, to, .77, .85, .78, .70)]
    net = crumple(limb([((x, .8, z), f * wide, b * wide, l * wide, w * (1 + (wide - 1) * step(6.9, 5.6, z)), 2.1) for x, z, f, b, l, w in R], round_(13), ((1, 0, 0), (0, 1, 0))), 2, [(3.2, 5.4, .03), (5.4, 7.2, .02)], 5); t = np.radians(np.array(round_(13))); net[7:, :, :2] = V(0, .8) + (net[7:, :, :2] - V(0, .8)) * (1 + .05 * np.cos(t * 4 + .8))[None, :, None]
    def paint(c):
        cloth(c); drape(c, .05, .8, (1, 1, .35)); z = -c.z; folds(c, -4.2, .7, 6, .06, .18, .8, (-.5, .5), (-.25, .25), 3, z); folds(c, -6.9, .8, 6, .05, .2, 1.0, (-1, 1), None, 5, z); folds(c, -5.5, .7, 4, .04, .2, .9, (-1, 1), None, 11, z); folds(c, -3.3, .4, 4, .05, .17, 1.0, (-.3, .3), None, 8, z)
        seam(c, (c.v - .75) * c.p.lv, .03); seam(c, c.p.lu - c.s - .28, .03, .02); c.col = c.col * mix(np.ones(3), V(.93, .90, .85), step(3.7, 2.7, c.z)); q = np.hypot((c.y - 1.0) / .36, (c.z - 4.55) / .42) ** 4 + 9 * (c.x < .3)
        if army: c.lay((1 - step(.9, 1.1, q)) * .9, ARMY * .86, .9, .02, team=True); seam(c, np.where(c.x > .3, (q - .72) * .2, 9), .02, .01, .12)          # a patch on the left knee
    m.leg = m.add('trouser', net, W_LEG, paint, both=True)
def waist_cord(m, colour=rgb(226, 216, 190)):
    """The cord that holds thin trousers: round his waist, and its two ends before him."""
    old = m.body.paint
    def paint(c): old(c); on = band(8.74, 8.93, c.z, .015) * c.rows(4, 8, .004); c.lay(on, colour, .9, .05); c.H += .015 * on * np.sin(c.t * 26 + c.s * 18)
    m.body.paint = paint; x = m.body.near(V(2, .15, 8.8))[0][0]
    for i, (y, low) in enumerate(((.06, 7.85), (.24, 7.55))): m.add(f'cord{i}', pipe([(x - .02, .16, 8.82), (x + .07, y, 8.55), (x + .12, y + .03, 8.2), (x + .13, y + .01, low)], [.065, .055, .05, .075], 5, up=(0, 1, 0), close=(False, True)), lambda P: {'hips': np.full(len(P), .7), 'leg_l': np.full(len(P), .3)}, plain(colour), fine=.5)
STRAW = (rgb(212, 184, 116), rgb(228, 204, 140), rgb(186, 156, 94))
def W_VEST(P):
    """A piece without sleeves: as the trunk, and over the shoulder as the arm's own beginning, so that the edge stays on it when he lifts the arm."""
    t = step(10.6, 11.3, Z(P)); a, b = W_TRUNK(P), chain(('chest',), ('shoulder_l', Y, .6, 1.3), ('arm_l', Y, 1.15, 2.1))(P); return {k: a.get(k, 0) * (1 - t) + b.get(k, 0) * t for k in {**a, **b}}
def waistcoat(m, arm, colour=STRAW, to=8.45, off=1.):
    """An open waistcoat without buttons, a cloth of its own: each half goes from the hem before him over the shoulder to the hem behind, and its edges are turned in. arm: his arm, over whose beginning it lies."""
    skin = m.body.paint
    def under(c): y = np.abs(c.y); skin(c); c.lay(band(8.7, 12.06, c.z, .03) * np.where(c.x > 0, step(.72, .78, y), step(.5, .56, y) + (c.z < 11.5)), colour[0] * .96, .9)          # the same cloth below it, so that no skin comes through where it lies close
    m.body.paint = under; parts = [m.body, arm]; grid = [(lambda G, n: (G.reshape(-1, 3), n.reshape(-1, 3)))(*(lambda G: (G, normals(G, p.loop) * p.sign))(p.at(np.linspace(0, 1, 200), np.linspace(0, 1, 200, endpoint=False)))) for p in parts]
    def on(p, way):          # the outermost of trunk and arm at this place: way 1 before him, -1 behind him, 0 from above
        found = []
        for G, n in grid[:1 if way and p[2] < 11.1 else 2]: d = (G[:, 1] - p[1]) ** 2 + ((G[:, 2] - p[2]) ** 2 if way else (G[:, 0] - p[0]) ** 2) + 9 * ((G[:, 0] * way < -.15) if way else (G[:, 2] < 11)); i = d.argmin(); found += [(G[i], n[i])] if d[i] < .01 else []
        return max(found, key=lambda q: q[0][0] * way if way else q[0][2])
    def level(z, o, much, way):          # below the arms: from the open edge, or the middle of his back, to his side
        first = next(a for a in np.arange(5, 90, .5) if round_him([m.body], a, z)[0][1] >= o) if way > 0 else 180.; w = np.linspace(first, 90, 5); w = [w[0]] + list(w); P = []
        for j, q in enumerate(w): p, n = round_him([m.body], q if j else q + 2. * (way < 0), z, 200); n = unit(n * V(1, 1, 0)); P.append(p * V(1, j > 0 or way > 0, 1) + n * (much * off * (1 + .25 * step(9.6, 8.6, z) * math.cos(q * .12)) if j or way < 0 else -.03))
        P = np.array(P); P[:, 2] = z
        if way < 0: P[0, 1] = 0; P[1] = (P[0] + P[2]) / 2
        return P
    def above(x, z, inner, outer, way):          # over the shoulder: from his neck to his arm
        y = np.linspace(inner, outer, 4); y = [y[0] - .03, *y, y[-1] + .05]; P = []
        for j, q in enumerate(y): p, n = on((x, max(q, 0), z), way); P.append(p + unit(n + V(0, 0, .6) * (way == 0)) * ((.15 if way == 0 else .11) * off if 0 < j < 5 or (j == 0 and inner < .05) else .03 if z and z < 10.9 else -.05))
        if inner < .05: P[1] = (P[0] + P[2]) / 2
        return np.array(P)
    R = [level(z, o, q, 1) for z, o, q in ((to, .70, .09), (to + .03, .70, .16), (8.85, .63, .14), (9.35, .57, .11), (9.85, .55, .10), (10.20, .54, .10))]
    R += [above(0, 10.50, .535, 1.34, 1), above(0, 10.80, .54, 1.16, 1), above(0, 11.2, .55, 1.04, 1), above(.35, 0, .60, .98, 0), above(-.10, 0, .64, .99, 0), above(-.50, 0, .56, 1.00, 0), above(0, 11.35, .0, 1.02, -1), above(0, 10.95, .0, 1.10, -1), above(0, 10.55, .0, 1.38, -1)]
    R += [level(z, 0, q, -1) for z, q in ((10.20, .10), (9.85, .10), (9.35, .12), (8.85, .15), (to + .03, .17), (to, .10))]
    def paint(c):
        c.lay(c.all, camo(c, *colour, seed=9, k=.5)); drape(c, .018, 1., (1, 1, .6), 31); folds(c, c.p.lu * .13, .6, 3, .022, .16, .8, (-.5, .5), seed=14); folds(c, c.p.lu * .86, .7, 4, .025, .16, .8, (-.5, .5), seed=15); up = step(10.3, 10.6, c.z)
        rim = np.minimum(np.where((c.x > 0) | (c.z > 11.3), c.t, 9), np.where(up > 0, c.p.lv - c.t, 9)); seam(c, rim - .20, .028, .02, .12); seam(c, np.minimum(c.s, c.p.lu - c.s) - .24, .03, .02, .12); seam(c, np.where(c.z > 11, c.x + .12, 9), .03, .02, .10); c.lay(band(8.98, 9.14, c.z, .015) * band(-.30, .30, c.y - 1.02, .02) * (c.x > 0), colour[2], .9, .04)
    return m.add('waistcoat', np.array(R), W_VEST, paint, loop=False, both=True, inside=(0, .6, 9.9), fine=.95)
def kerchief(m, name='kerchief', army=True):
    """A cloth bound tight over the head, its edge rolled in, knotted behind; the rest of it keeps the sun from his neck."""
    a = np.array(m.DOME); t = np.radians(a); cs = np.cos(t); R = []
    for z, k in [(13.52, .90), (13.48, 1.00), (13.55, 1.055), (13.66, 1.06), (13.74, 1.015), (13.98, 1.00), (14.18, .91), (14.34, .73), (14.45, .46), (14.49, .18), (14.49, 0)]:
        P = ring((-.06, 0, 0), .95 * k, 1.03 * k, .87 * k, .87 * k, 2.1, a); P[:, 2] = z + (.12 * np.clip(cs, 0, 1) - .34 * np.clip(-cs, 0, 1)) * (1 - step(13.7, 14.3, z)); P[:, :2] *= (1 + .012 * np.cos(t * 7 + z * 3))[:, None]; R.append(P)
    def cloth(c): c.lay(c.all, ARMY if army else m.look['scarf'][0], .9, team=army); c.col = c.col * (.92 + .14 * cloud(c.P, 1.2, 6, 2))[..., None]
    def top(c): cloth(c); folds(c, c.p.lu * .45, .5, 9, .035, .09, .9, (-1.1, 1.1), seed=5); drape(c, .03, 1.4, (1, 1, 1)); d = (c.t + c.s * 2.2) % .5 - .25; rim = c.rows(1, 4, .01); c.H += rim * .03 * np.cos(d * 12.6); seam(c, c.s - c.p.lu * c.row(4), .035, .03, .14)
    m.add(name, np.array(R), HEAD, top, fine=1.25); R = []
    for z, back_, side, o, a0 in [(13.42, .99, .84, .0, 104), (13.10, .98, .84, .04, 107), (12.60, .93, .78, .07, 112), (12.10, .97, .76, .08, 118), (11.66, 1.14, .80, .08, 124), (11.20, 1.27, .84, .07, 128)]:
        q = np.linspace(a0, 360 - a0, 11); w = np.radians(q); P = ring((-.06, 0, z), .9, back_, side, side, 2.1, q); P[:, :2] *= (1 + o * .8 * np.cos(w * 7))[:, None]; P[:, 2] -= .16 * step(12.3, 11.4, z) * np.clip(-np.cos(w), 0, 1) ** 3; R.append(P)
    def fall(c): cloth(c); c.H += .05 * step(.1, .5, c.u) * np.sin(c.v * 2 * np.pi * 5 + .6); folds(c, c.p.lu * .6, .7, 5, .03, .12, .9, (-.4, .4), seed=7); seam(c, c.p.lu - c.s - .14, .025); seam(c, np.minimum(c.t, c.p.lv - c.t) - .12, .025)
    m.add(name + '-fall', np.array(R), chain(('chest',), ('neck', Z, 11.5, 12.2), ('head', Z, 12.2, 13.0)), fall, loop=False, inside=(0, 0, 12.8), fine=1.1)
    m.add(name + '-knot', turned([(-.20, 0), (-.19, .12), (-.06, .20), (.10, .19), (.20, .10), (.21, 0)], 7, (-1.14, 0, 13.22), about('z', 90)), HEAD, lambda c: (cloth(c), seam(c, c.a, .05, .03)), fine=.9)

# ---------------------------------------------------------------- his tools
def hammer(m, bone='hand_r', wood=rgb(168, 118, 68), steel=rgb(108, 112, 116), lean=45, out=28):
    """A heavy hammer in the right hand: the handle goes through the fist, leans ahead and a little away from his leg."""
    R = about('x', out) @ about('y', lean); B = solid(bone); on = lambda name, net, paint, **k: m.add(name, net, B, paint, space='weapon', **k); d = lambda s: tuple(R @ V(0, 0, s))
    def handle(c): c.lay(c.all, wood, .75); c.col = c.col * (.90 + .18 * noise(c.L * V(6, 6, 1), 1.6, 3))[..., None]; c.lay(band(.10, .36, c.u, .01), rgb(92, 70, 52), .9, .03)
    on('handle', pipe([d(-.95), d(-.55), d(.1), d(1.1), d(1.95)], [(.15, .17), (.12, .15), (.11, .14), (.10, .13), (.11, .14)], 7, up=(0, 1, 0), close=(True, False)), handle, fine=.8)
    def head(c): c.lay(c.all, steel, .5); light(c, .18); c.lay(1 - step(.0, .10, np.abs(c.L @ R @ V(1, 0, 0)) - .30) * 1., steel * .84, .6)
    N = block([-.62, -.34, .30, .70], -.25, .25, -.27, .27, .07); k = step(-.25, -.62, N[..., 0]); N[..., 2] *= 1 - .6 * k; on('hammerhead', N @ R.T + V(*d(1.98)), head, flat=3)
def shown_in(action, bone):
    """Whether our movements say in this one that what hangs on the bone is seen or not."""
    b = open(os.path.join(HERE, '../../../models/men/movements.glb'), 'rb').read(); J = json.loads(b[20:20 + struct.unpack('<I', b[12:16])[0]]); return any(a['name'] == action and any(J['nodes'][c['target']['node']]['name'] == bone and c['target']['path'] == 'scale' for c in a['channels']) for a in J['animations'])
def supplies(m, bone='other'):
    """The box of boards that he carries before him with both hands, with a band in the army's colour. On `other`: seen only in movements that name it."""
    wood = rgb(164, 132, 88); only, m.only = m.only, 'other' if bone == 'other' else m.only
    def boards(c):
        c.lay(c.all, wood, .85); c.col = c.col * (.88 + .22 * noise(c.L * V(.7, .7, 5), 1.4, 3))[..., None]; [seam(c, c.c - q, .035, .03, .3) for q in (-.40, .05, .50)]; light(c, .10)
        c.lay(band(-.30, .30, c.b, .02), ARMY, .8, .03, team=True); [c.lay(band(.93, 1.30, s * c.b, .02), wood * .78, .8, .05) for s in (1, -1)]
    m.add('box', block([-1.24, 1.24], -1.0, 1.0, -.88, .78, .07, R=about('z', 90)), solid(bone), boards, space=bone, flat=3, fine=.8); m.only = only
def mine_detector(m, bone='load'):
    """What he goes over the ground with for mines: a flat ring on a long pole, a grip, and behind it the box that hums."""
    on = lambda name, net, paint, **k: m.add(name, net, solid(bone), paint, space=bone, **k); dark = rgb(74, 76, 80); pale = rgb(206, 200, 176)
    on('pole', pipe([(-1.5, 0, .30), (-.4, 0, .32), (2.5, 0, .30), (6.9, 0, .26)], [.13, .12, .11, .10], 6, up=(0, 1, 0), close=(True, True)), plain(dark, .6), fine=.6)
    on('pole-grip', pipe([(-.10, 0, -.50), (0, 0, 0), (.06, 0, .34)], [.15, .13, .12], 6, up=(0, 1, 0), close=(True, False)), plain(dark * .8), fine=.5); on('pole-hold', pipe([(1.05, .05, .30), (1.05, .42, .34), (1.05, .90, .36)], [.09, .09, .11], 5), plain(dark * .8), fine=.5)
    on('hum', block([-2.05, -1.15], -.34, .34, -.02, .62, .08), lambda c: (c.lay(c.all, dark * 1.2, .7), light(c, .15), c.lay(step(.9, .97, c.LN[..., 2]) * band(-.24, .24, c.b, .02), ARMY, .8, .02, team=True)), flat=3)
    on('plate', turned([(-.08, 0), (-.08, .66), (0, .80), (.08, .66), (.08, 0)], 12, (7.1, 0, .16), about('y', 45)), lambda c: (c.lay(c.all, ARMY, .8, team=True), c.lay(1 - band(.26, .74, c.u, .01), dark, .7), c.lay(1 - band(.13, .87, c.u, .01), pale, .7)), flat=2, fine=.8)
