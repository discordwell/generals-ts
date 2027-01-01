# What the GLA's men from the street wear and carry beyond the library: an open coat, a flat cap, a shawl, a satchel, an iron bar. Each takes the man `m`, as the functions of body.py do.
from body import *

def movements():
    """What is in our movements: {name: the bones of which it says whether what hangs on them is seen}."""
    b = open(os.path.join(HERE, '../../../models/men/movements.glb'), 'rb').read(); J = json.loads(b[20:20 + struct.unpack('<I', b[12:16])[0]]); return {a['name']: {J['nodes'][c['target']['node']]['name'] for c in a['channels'] if c['target']['path'] == 'scale'} for a in J['animations']}
def carries(own, other='bare'):
    """His own way to stand and go, as soon as the movements have it."""
    return own if own + '/stand' in movements() else other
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
def sling(m, name, parts, points, width, paint, thick=.08, lift=None, bones=W_TRUNK):
    """One long strap round him. points: (degrees round him, height) where it lies on the outermost of `parts`; (x, y, z): where it lies next to this place, as over a shoulder or into a bag. lift: how much higher at each of them, over what else hangs there."""
    found = [min((p.near(V(*q)) for p in parts), key=lambda r: np.linalg.norm(r[0] - V(*q))) if len(q) > 2 else round_him(parts, *q) for q in points]; at = np.linspace(0, len(points) - 1, 2 * len(points) - 1); k = np.arange(len(points)) * 1.
    p, n = (curve(k, np.array([f[j] for f in found]), at) for j in (0, 1)); n = unit(n); p = p + n * (0 if lift is None else np.interp(at, k, lift))[:, None]; t = unit(np.gradient(p, axis=0)); v = unit(np.cross(n, t)) * width / 2
    return m.add(name, np.array([[q - w - a * .05, q - w * .96 + a * thick, q + a * (thick + .025), q + w * .96 + a * thick, q + w - a * .05] for q, w, a in zip(p, v, n)]), bones, paint, loop=False, fine=.9, inside=(0, 0, 10.5))
def repaint(part, more):
    """More paint on a part that is there already."""
    old = part.paint; part.paint = lambda c: (old(c), more(c)); return part
def with_look(m, part, **look):
    """This part alone has these colours."""
    old = part.paint
    def paint(c): keep = dict(m.look); m.look.update(look); old(c); m.look.update(keep)
    part.paint = paint; return part

def calm_face(m, *names, skin=None):
    """The cheeks of these heads without the dark smears that the ledges beside the nose and below the eyes leave on them."""
    def calm(c):
        S = (m.look['skin'] if skin is None else skin) * .95; y, z = np.abs(c.y), c.z; on = band(.20, .74, y, .07) * band(12.92, 13.20, z + .05 * np.cos(y * 4), .05) * (c.x > .1); bare = on * (1 - step(.16, .34, np.linalg.norm(c.col - S, axis=-1))); c.H *= 1 - .85 * on; c.col = mix(c.col, S, .75 * bare); c.open = np.maximum(c.open, .75 * on)
    for n in names: repaint(m.part(n), calm)

# ---------------------------------------------------------------- the coat
def W_COAT(P):
    """Above the belt as the trunk. Below it the front of each half goes with the leg on its side; the back hangs from the hips as one bell and swings not as far as the legs, so it neither wraps a thigh nor is stretched between two raised knees."""
    front = step(-.9, .9, X(P)); d = step(8.3, 6.3, Z(P)) * (.60 + .36 * front); s = step(-1.9, 1.9, Y(P)) * (1 - front) + step(-.45, .45, Y(P)) * front; k = .58 * step(5.3, 4.0, Z(P)) * front; w = {b: x * (1 - d) for b, x in W_SPINE(P).items()}
    w.update(leg_l=d * s * (1 - k), leg_r=d * (1 - s) * (1 - k), shin_l=d * s * k, shin_r=d * (1 - s) * k); return w
def coat(m, to=3.95, colour=None, girth=1., open_=1.):
    """A long coat, open in front, from the arms down to `to`. Its shoulders are the trunk's, which has to have its colour; the sleeves are `sleeves`. Two halves that part where the legs do. `m.worn` is its surface, for what lies on it."""
    C = m.look['cloth'] if colour is None else colour; R = []
    #       z      cx   front back  half width, how far open to each side
    rows = [(11.02, -.10, 1.05, .98, 1.42, .46), (10.62, -.10, 1.24, 1.15, 1.56, .42), (9.90, -.07, 1.26, 1.14, 1.58, .33), (9.10, -.05, 1.13, 1.10, 1.56, .22), (8.50, -.02, 1.14, 1.25, 1.68, .17), (7.70, 0, 1.18, 1.42, 1.86, .15), (6.70, 0, 1.22, 1.50, 1.94, .17), (5.60, 0, 1.24, 1.56, 1.98, .21), (4.70, 0, 1.28, 1.64, 2.03, .26)]
    rows += [(to + .03, 0, 1.30, 1.70, 2.08, .30), (to, 0, 1.24, 1.64, 2.02, .30)]; n = 19
    for i, (z, cx, f, b, w, o) in enumerate(rows):
        a0 = math.degrees(math.asin(min(.9, o * open_ / w))) + 2; a = np.linspace(a0, 360 - a0, n); P = ring((cx, 0, z), f * girth, b * girth, w * girth, w * girth, 2.2, a); low = step(8.4, 5.5, z); t = np.radians(a)
        P[:, :2] *= (1 + .040 * low * np.cos(t * 7 + .7) + .012 * np.cos(t * 4 + i * 1.3))[:, None]; P[:, 2] += .05 * low * np.cos(t * 3 + 1) * (i > 7)
        for j, e in ((0, 1), (-1, -1)): P[j] = P[j] * V(1, 1, 1) + V(-.12, .05 * e, 0)          # the edge turns in, so that the cloth has a thickness
        R.append(P)
    def paint(c):
        c.lay(c.all, camo(c, *C, size=.5, seed=17, k=.6)); down = step(8.6, 6.2, c.z); t = c.v * 2 * np.pi; c.H += .055 * down * (np.sin(t * 7 + .7 + .5 * np.sin(c.z * 1.1)) + .5 * np.sin(t * 11 + 2)); drape(c, .035, .9, (1, 1, .35), 17)
        folds(c, c.p.lu * c.row(3), .5, 7, .05, .14, .8, (-.4, .4), seed=19); e = np.minimum(c.t, c.p.lv - c.t); seam(c, e - .30, .03, .02, .10); seam(c, c.p.lu - c.s - .30, .03, .02, .10)
        c.col = c.col * (1 - .05 * step(9.4, 4.8, c.z) - .10 * step(5.0, 3.7, c.z + .9 * (cloud(c.P, 1.1, 5, 2) - .5)))[..., None] * mix(np.ones(3), V(1.0, .96, .88), step(5.8, 3.8, c.z))          # worn, and the dust of the road
        for s in (1, -1):          # a pocket with its flap on each side
            q = np.abs(c.y * s - 1.30) + 9 * (c.y * s < 0) + 9 * (c.x < 0); c.lay(band(6.95, 7.25, c.z + .06 * (c.y * s - 1.3), .02) * (1 - step(.40, .43, q)), c.col * 1.05, rise=.03)
    m.worn = Part('worn', np.array([ring((cx, 0, z), f * girth + .01, b * girth, w * girth, w * girth, 2.2, sides(22, 45, 68, 90, 112, 135, 158)) for z, cx, f, b, w, o in rows]), W_COAT, None)          # the coat as if it were closed: whatever lies on it bridges the gap
    return m.add('coat', np.array(R), W_COAT, paint, loop=False, inside=(0, 0, 8), fine=.95)
def lapels(m, parts, colour):
    """The broad turned-over edges of an open coat, from the neck to the breast."""
    def paint(c): c.lay(c.all, colour, .9); drape(c, .02, 1.1, (1, 1, .6), 23); seam(c, edge_of(c) - .09, .025)
    for s, name in ((1, 'lapel'), (-1, 'lapel2')): lay_on(m, name, parts, [(s * y, z) for y, z in ((.36, 9.35), (.54, 9.95), (.70, 10.6), (.76, 11.2), (.76, 11.7))], (.06, .36, .56, .56, .40), paint, .09)

W_SLEEVE = chain(('chest',), ('shoulder_l', Y, .6, 1.3), ('arm_l', Y, 1.15, 2.1), ('forearm_l', Y, 3.35, 4.85), ('twist_l', Y, 4.9, 5.5), ('hand_l', Y, 5.85, 6.35))
def coat_sleeves(m, name='sleeve', cuff=None):
    """Two wide sleeves of thick cloth. They bend at the elbow over a hand's breadth and not at one place, so that they fold round and do not break. cuff: a band at the wrist in the army's colour."""
    R = [(.90, .46, .45, .5, .5), (1.40, .63, .75, .74, .74), (1.90, .71, .76, .80, .78), (2.40, .76, .76, .81, .79), (2.90, .73, .72, .75, .77), (3.35, .70, .69, .71, .75), (3.75, .69, .68, .68, .76), (4.12, .68, .67, .65, .80), (4.50, .68, .67, .66, .76), (4.90, .67, .67, .68, .70), (5.28, .62, .63, .65, .65), (5.34, .60, .61, .62, .62), (5.90, .57, .58, .58, .58), (5.98, .44, .44, .45, .45)]
    z = lambda y: 11.45 + .05 * step(2.4, 1.4, y); net = limb([((-.05, y, z(y)), *(.95 * q for q in (a, b, l, r)), 2.) for y, a, b, l, r in R], round_(11), ((0, 0, 1), (1, 0, 0)))
    def paint(c):
        m.cloth(c, 5); drape(c, .035, .8, (1, .45, 1)); el = np.interp(4.12, c.P[:, 0, 1], c.s[:, 0]); folds(c, el, .7, 4, .05, .17, .9, (-.35, .35), (.45, 1.0), 2); folds(c, el - 1.3, .6, 3, .035, .18, 1., (-.7, .7), seed=9); folds(c, .5, .4, 3, .03, .15, .9, (-.4, .4), seed=8)
        on = step(c.row(10) - .004, c.row(10) + .004, c.u); c.H *= 1 - .7 * on; on.any() and cuff is not None and c.lay(on, cuff, .9, .04, team=cuff is ARMY)
    return m.add(name, net, W_SLEEVE, paint, both=True)

# ---------------------------------------------------------------- what he has on head and neck
def flat_cap(m, name='cap', colour=None, army=True, tilt=8.):
    """A flat cap: a wide soft crown that is pulled ahead over a short stiff peak. tilt: how far he has pushed it back, so that one sees his eyes from above."""
    C = m.look['cloth'] if colour is None else colour; a = np.array(m.DOME); t = np.radians(a); cs = np.cos(t); R = []; back = lambda net: (np.array(net) - V(-.6, 0, 13.5)) @ about('y', -tilt).T + V(-.6, 0, 13.5)
    #        z     size  ahead  how much lower in front
    for z, k, f, low in [(13.40, .88, 0, 0), (13.36, .99, 0, 0), (13.60, 1.03, 0, 0), (13.74, 1.12, .05, .06), (13.94, 1.20, .05, .14), (14.14, 1.20, .06, .20), (14.33, 1.08, .05, .22), (14.46, .82, .0, .19), (14.53, .46, -.04, .10), (14.56, .14, -.06, .03), (14.57, 0, -.06, 0)]:
        P = ring((-.05, 0, 0), .99 * k, 1.0 * k, .88 * k, .88 * k, 2.1, a); P[:, 0] += f; P[:, 2] = z + (.14 * np.clip(cs, 0, 1) - .10 * np.clip(-cs, 0, 1)) * (z < 13.7) - low * cs; P[:, :2] *= (1 + .018 * np.cos(t * 5 + z * 4) * (13.8 < z < 14.4))[:, None]; R.append(P)
    net = back(R); mid = net[-1, 0, 0]
    def paint(c):
        c.lay(c.all, ARMY if army else C[0], .9, team=army); n = cloud(c.P, 1.3, 5, 2); c.col = c.col * (.93 + .12 * n)[..., None]; drape(c, .035, 1.5, (1, 1, 1)); top = c.u > c.row(4)
        for q in (np.arange(4) + .5) * np.pi / 4: seam(c, np.where(top, c.y * np.cos(q) - (c.x - mid) * np.sin(q), 9), .035, .02, .08)          # none along the edge of his picture, where it would tear
        knob = np.hypot(c.y, c.x - mid) * top + 9 * (1 - top); flat = 1 - step(.20, .34, knob); c.H *= 1 - flat; c.col = mix(c.col, (ARMY if army else C[0]) * .96, flat); seam(c, knob - .17, .03, 0, .16)          # the button; near the middle the picture is too narrow for folds
        seam(c, c.s - c.p.lu * c.row(5), .04, .02, .08); c.lay(1 - step(c.row(2) - .012, c.row(2) + .004, c.u), C[2], .9, -.01)
    m.add(name, net, HEAD, paint, fine=1.3); a = np.radians(np.linspace(-66, 66, 9)); R = []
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
def satchel(m, at=(-1.20, 0, 10.20), w=2.9, h=3.2, d=1.05, colour=rgb(160, 88, 34)):
    """An old leather bag on his back, its flap over more than half, two straps with buckles. All of it goes with the bone `pack`, its inner side lies at his back."""
    c0 = V(*at); up, right = V(0, 0, 1), V(0, -1, 0); L = m.look; dark = colour * .62
    worn = lambda c: c.lay(c.all, mix(np.broadcast_to(colour, c.P.shape), colour * 1.18, .5 * cloud(c.P, 1.4, 6, 2)), .75)
    def bag(c): worn(c); c.col = c.col * .90; drape(c, .03, 1.1, (1, 1, .7), 9); seam(c, edge_of(c) - .62, .03)
    m.add('satchel', pillow(c0, right, up, (-1, 0, 0), w, h, d, .2, rows=2, cols=2, sink=.05, bulge=.14, wall=.66, top=.94), solid('pack'), bag, loop=False, flat=1.6)
    m.back('satchel-back', c0, right, up, w * .97, h * .97, colour, solid('pack'))
    top = h / 2; prof = np.array([(-.02, top - .02), (.22, top + .10), (d * .72, top + .07), (d + .07, top - .13), (d + .20, top - .55), (d + .17, top - h * .62)]); k = np.array([(0, 1), (-.1, 1), (.4, 1), (1, .5), (1, 0), (1, 0)], float); k = unit(k)
    def flap(c): worn(c); seam(c, edge_of(c) - .10, .025); drape(c, .03, 1.1, (1, 1, 1), 12); [c.lay(band(q - .11, q + .11, (c.P - c0) @ right, .012) * step(.50, .54, c.u), dark, rise=.04) for q in (-.62, .62)]; [c.lay(band(q - .15, q + .15, (c.P - c0) @ right, .012) * band(.78, .87, c.u, .01), rgb(196, 176, 120), .5, .03) for q in (-.62, .62)]
    m.add('flap', np.array([[c0 + up * (pz - nz * e) + V(-1, 0, 0) * (px - nx * e) + right * y * w * .5 * (.97 - .02 * i) for y, e in ((-1.02, .20), (-.95, .04), (0, -.03), (.95, .04), (1.02, .20))] for i, ((px, pz), (nx, nz)) in enumerate(zip(prof, k))]), solid('pack'), flap, loop=False, flat=1.5, inside=c0 + V(-.3, 0, 0))
def iron_bar(m, low=(-2.10, 1.60, 8.35), high=(-2.30, 1.56, 17.0), thick=.19, colour=rgb(34, 42, 38), held=(9.15, 11.05), strap=rgb(112, 70, 36)):
    """The long dark iron of somebody who opens what is locked, bent like a claw above. It stands outside at the side of the satchel, in two loops of leather; held: how high these are."""
    a, b = V(*low), V(*high); t = unit(b - a); back = unit(V(-1, 0, 0) - t * (V(-1, 0, 0) @ t)); path = [a, a + t * .5, a + (b - a) * .35, a + (b - a) * .7, b, b + t * .34 - back * .10, b + t * .55 - back * .36, b + t * .52 - back * .66]
    def iron(c): c.lay(c.all, colour, .55); c.col = c.col * (1 + .22 * step(.1, .95, c.LN @ unit(V(.1, .5, .85))) - .08 * cloud(c.P, 2, 3, 2))[..., None]
    m.add('bar', pipe([tuple(p) for p in path], [(.20, .08), (.18, .14), thick, thick, thick, thick, (.20, .12), (.24, .06)], 7, up=(0, 1, 0), close=(True, True)), solid('pack'), iron, fine=.8); turn_ = np.radians(np.arange(8) * 45.)
    for i, z in enumerate(held):          # each loop goes round the iron and into the side of the bag
        q = a + t * ((z - a[2]) / t[2]); ring_ = lambda r, e: [q + V(0, 0, e) + V(r * math.cos(x), r * math.sin(x) - .22 * max(0, -math.sin(x)), 0) for x in turn_]
        m.add(f'loop{i}', np.array([ring_(thick * .9, -.16), ring_(thick + .10, -.15), ring_(thick + .12, 0), ring_(thick + .10, .15), ring_(thick * .9, .16)]), solid('pack'), lambda c: (c.lay(c.all, strap, .8), seam(c, np.minimum(c.s, c.p.lu - c.s) - .14, .025)), fine=.7, **({} if not i else {'like': 'loop0'}))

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
def goggles_up(m, on, name='goggles', lens=(rgb(62, 60, 42), rgb(206, 198, 150)), frame=rgb(88, 78, 58), band_=rgb(70, 62, 52), army=False, large=1.2):
    """Two round goggles pushed up onto the brow, and their band, which lies close round the head `on`. The sky stands in their glass, so that one sees a pale point on his brow from far away."""
    a = np.linspace(-180, 180, 17)[:-1]; cs = np.cos(np.radians(a)); R = []
    for off, dz in ((-.05, -.16), (.05, -.13), (.055, .13), (-.05, .16)): R.append([(lambda q: q[0] + unit(q[1] * V(1, 1, .3)) * off)(round_him([on], d, 13.84 + .08 * c_ + dz, 240)) for d, c_ in zip(a, cs)])
    m.add(name + '-band', np.array(R), HEAD, lambda c: (c.lay(c.all, ARMY if army else band_, .9, team=army), seam(c, c.p.lu * .5 - c.s, .05, .015)), fine=.9)
    for i, s in enumerate((1, -1)):
        o = V(.76, .33 * s, 14.00); tilt = about('z', 12 * s) @ about('y', -36)
        def cup(c, o=o, tilt=tilt): L = c.L - o; c.lay(c.all, frame, .75); q = (c.u > c.row(4) - .01) * 1.; c.lay(q, mix(np.broadcast_to(lens[0], c.P.shape), lens[1], step(-.26, .20, L @ tilt @ V(0, 0, 1))), .1); g = np.linalg.norm(L - tilt @ V(.2, -.08, .10), axis=-1); c.glow += (q * .4 * (1 - step(.04, .12, g)))[..., None] * V(1, 1, .9)
        m.add(f'{name}{i}', turned([(x, r * large) for x, r in ((-.16, .22), (.10, .245), (.16, .245), (.18, .205), (.14, .19), (.16, 0))], 11, tuple(o), tilt), HEAD, cup, fine=1.5)
    m.add(name + '-bridge', block([-.07, .07], -.08, .08, -.05, .05, .02, at=(.83, 0, 14.02), R=about('y', -36)), HEAD, plain(frame * .9, .7), flat=3, fine=.6)
def rope(m, colour=rgb(224, 210, 170), strands=4, thick=.135):
    """A long rope in loose turns over his left shoulder and under his right arm. Each turn goes all the way round him: on the shoulder they lie close together and are bound, over breast and side they fan out, and one sees his clothes between them. At the right hip two loops hang from it on the bone `bag`, and swing where the movements know that (moves.py, `swings`)."""
    def twist(c, turns=1.): d = (c.s * 2.6 / turns + c.v * 2) % 1 - .5; c.lay(c.all, colour, .9); c.H += .030 * np.sqrt(np.clip(1 - 4 * d * d, 0, 1)); c.col = c.col * (1 - .22 * step(.34, .5, np.abs(d)))[..., None]
    #        from before the shoulder over the breast to his right side and up his back: the topmost turn, and how far from it the lowest one lies
    path = [((1.25, .90, 11.62), (0, -.24, .06)), ((1.5, .78, 11.3), (0, -.20, -.24)), ((1.9, .32, 10.92), (0, -.02, -.80)), ((1.9, -.28, 10.60), (0, .16, -1.04)), ((1.8, -.92, 10.32), (0, .20, -.96)), ((1.1, -1.8, 10.05), (0, 0, -.70)), ((-.1, -2.4, 9.90), (0, 0, -.50)), ((-1.1, -1.9, 10.0), (0, 0, -.44)), ((-1.8, -.85, 10.35), (0, .1, -.44)), ((-1.9, .0, 10.9), (0, .2, -.34)), ((-1.5, .75, 11.5), (0, .22, -.12)), ((-.60, 1.16, 11.9), (0, -.24, 0)), ((.15, 1.16, 12.0), (0, -.26, 0)), ((.95, 1.06, 11.8), (0, -.26, 0)), ((1.25, .90, 11.62), (0, -.24, .06))]
    lift = np.array([.13, .12, .10, .09, .09, .09, .10, .09, .09, .09, .12, .15, .16, .16, .13])
    for i in range(strands):
        k = i / (strands - 1); Q = np.array([m.body.near(V(*p) + V(*d) * k) for p, d in path]); n = unit(Q[:, 1] * V(1, 1, 1) + np.roll(Q[:, 1], 1, 0) * .5 + np.roll(Q[:, 1], -1, 0) * .5); P = Q[:, 0] + n * (lift + .05 * (i % 2) * np.sin(np.arange(len(path)) * 1.7))[:, None]
        m.add(f'rope{i}', pipe(P, [thick] * len(P), 5, up=(.3, .5, 1), close=(False, False)), W_TRUNK, twist, fine=.5, **({} if not i else {'like': 'rope0'}))
    # where the turns are bound together: before the shoulder, and at the hip, where the loops hang
    def bound(name, at, along, wide, high, bones, **k):
        q, n0 = m.body.near(V(*at)); n0 = unit(n0); t0 = unit(V(*along) - n0 * (V(*along) @ n0)); w0 = np.cross(n0, t0); a = np.radians(np.arange(8) * 45.)
        def wound(c): c.lay(c.all, colour * .95, .9); d = c.s % .16 - .08; c.H += .04 * np.sqrt(np.clip(1 - (d / .08) ** 2, 0, 1)); c.col = c.col * (1 - .3 * step(.05, .08, np.abs(d)))[..., None]
        m.add(name, np.array([[q + t0 * s_ + w0 * (wide - .05 * e) * math.cos(x) + n0 * (high * .8 + (high - .05 * e) * math.sin(x)) for x in a] for s_, e in ((-.24, 1), (-.19, 0), (.19, 0), (.24, 1))]), bones(q), wound, fine=.8, **k)
    bound('rope-wound', (1.25, .86, 11.55), (0, .6, -1), .33, .20, lambda q: stuck(W_TRUNK, q)); bound('rope-wound2', (-.02, -2.4, 9.62), (1, 0, .1), .40, .22, lambda q: stuck(W_TRUNK, q), like='rope-wound')
    def hanging(P): t_ = step(9.2, 8.1, Z(P)); return {**{k: x * (1 - t_) for k, x in W_SPINE(P).items()}, 'bag': t_}
    side = m.body.near(V(0, -2.4, 9.4))[0][1]
    for i, (dx, low, wide) in enumerate(((.16, 6.70, .36), (-.24, 7.10, .32))):
        y = side - .06 - .16 * i; loop_ = [(dx - wide * .4, y, 9.5), (dx - wide, y - .22, 8.5), (dx - wide * .95, y - .28, low + .5), (dx - wide * .4, y - .30, low + .06), (dx + wide * .4, y - .28, low + .06), (dx + wide * .95, y - .24, low + .5), (dx + wide, y - .18, 8.5), (dx + wide * .4, y, 9.5)]
        m.add(f'rope-loop{i}', pipe(loop_, [.12] * 8, 5, up=(0, 1, 0), close=(False, False)), hanging, twist, fine=.5, **({} if not i else {'like': 'rope-loop0'}))
def pack_straps(m, paint, width=.27):
    """Two straps from a pack over the shoulders and below the arms back to it."""
    for name, s in (('strap', 1), ('strap2', -1)): lay_on(m, name, [m.body], [(-1.9, .60 * s, 10.9), (-1.6, .72 * s, 11.3), (-1.0, .90 * s, 11.8), (-.1, .98 * s, 12.0), (.9, .92 * s, 11.8), (1.5, .84 * s, 11.3), (1.9, .92 * s, 10.8), (1.7, 1.3 * s, 9.9), (.4, 2.6 * s, 9.45), (-1.0, 2.2 * s, 9.4), (-1.7, 1.2 * s, 9.45), (-1.9, .6 * s, 9.5), (-2, .2 * s, 9.5)], width, paint, .06, fine_=2, aim=True)

def strap_ends(m, paint, parts, ends, width=.29):
    """What is sewn to the bag of the straps that lie on him: from the bag as far as his shoulder and his side they go with the bag, upon the straps themselves. So one sees that it hangs on them, and when it is torn off him they go with it. ends: the way of each, next to his clothes."""
    for i, way in enumerate(ends): lay_on(m, f'end{i}', parts, way, width, paint, .10, solid('pack'), aim=True)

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
    shin = limb([((.05, .8, 3.75), .40, .48, .42, .40, 2.), ((.04, .8, 3.10), .46, .60, .49, .46, 2.), ((.01, .8, 2.45), .42, .58, .47, .45, 2.), ((-.04, .8, 1.80), .34, .42, .36, .35, 2.), ((-.05, .8, 1.25), .31, .37, .33, .32, 2.), ((-.05, .8, .80), .34, .40, .36, .34, 2.)], round_(10), ((1, 0, 0), (0, 1, 0)))
    def leg(c): skin_of(m, c); c.H += .05 * np.exp(-((c.v - .5) / .07) ** 2); c.H += .05 * np.exp(-(((np.abs(c.y - .8)) - .30) / .12) ** 2 - ((c.z - 1.02) / .14) ** 2); c.col = c.col * mix(np.ones(3), V(1.08, 1.04, .94), step(2.6, 1.0, c.z))
    m.add('shin', shin, W_LEG, leg, both=True, fine=.8); R = []
    for x, w, h, s in [(-.82, 0, .30, 0), (-.76, .28, .66, .16), (-.58, .42, 1.00, .16), (-.22, .46, 1.22, .16), (.14, .46, 1.14, .16), (.52, .50, .84, .16), (.94, .58, .58, .15), (1.28, .62, .46, .14), (1.56, .59, .39, .13), (1.76, .44, .32, .12), (1.84, 0, .16, 0)]:
        if not w: R.append([(x, 0, h)] * 10); continue
        R.append([(x, y, z) for y, z in [(-w * .86, 0), (-w, s), (-w * .97, h * .48), (-w * .78, h * .80), (-w * .36, h * .99), (w * .36, h), (w * .78, h * .86), (w * .97, h * .52), (w, s), (w * .86, 0)]])
    P = np.array(R); outer_ = step(.9, 1.8, P[..., 0]) * np.clip(P[..., 1], 0, 1); P[..., 0] -= outer_ * .42; P = P @ about('z', 5).T + V(.16, .78, 0)          # the small toes lie farther back
    def foot(c):
        skin_of(m, c); w = c.y - .78 - np.maximum(c.x - .16, 0) * .087; top = step(.15, .5, c.N[..., 2]); tip = 1.84 - .42 * np.clip(w, 0, 1); toe = step(tip - .62, tip - .50, c.x - .16)
        for q in (-.22, .03, .23, .41): d = np.exp(-((w - q) / .028) ** 2) * toe; c.H -= .07 * d; c.col = c.col * (1 - .30 * d)[..., None]
        for q, r in ((-.41, .10), (-.095, .07), (.13, .06), (.32, .055), (.48, .05)): c.lay(.6 * (1 - step(.75, 1.1, np.hypot((w - q) / r, (c.x - .16 - tip + .16) / .085))) * top, m.look['skin'] * V(1.16, 1.14, 1.16), .5)
        [c.__setattr__('H', c.H + .03 * np.exp(-((w - q) / .05) ** 2) * band(.55, 1.15, c.x, .1) * top) for q in (-.30, -.06, .15)]; c.lay(.55 * (1 - step(.06, .16, c.z)), m.look['skin'] * .62); c.col = c.col * V(1.10, 1.06, .94)
    m.add('foot', P, W_FOOT, foot, both=True, flat=1.5, point=False, fine=1.)

# ---------------------------------------------------------------- what a poor man wears
def thin_cloth(m, army=True, colour=None):
    """The paint of his trousers."""
    def cloth(c): c.lay(c.all, ARMY if army else m.look['cloth'][0] if colour is None else colour[0], .92, team=army); c.col = c.col * (.93 + .12 * cloud(c.P * V(1, 1, .5), .9, 8, 2))[..., None]
    return cloth
def W_TROUSER(P):
    """As the leg, and above it as the trunk over which it lies."""
    t = step(7.9, 8.4, Z(P)); a, b = W_SPINE(P), W_LEG(P); return {k: a.get(k, 0) * t + b.get(k, 0) * (1 - t) for k in {**a, **b}}
def half_of_seat(m, angles, rows=((8.70, .05), (8.40, .07), (8.0, .085), (7.62, .09)), middle=.16):
    """The rings of a trouser leg over his half of the seat: `off` outside of the trunk, but in the middle, where it goes under."""
    G = m.body.at(np.linspace(0, 1, 260), np.linspace(0, 1, 240, endpoint=False)); R = []; a = np.radians(np.asarray(angles, float))
    for z, off in rows:
        i = np.abs(G[..., 2].mean(1) - z).argmin(); q = G[i]; c = V(0, .62); P = []
        for w in a:
            d = V(np.cos(w), np.sin(w)); far = (q[:, :2] - c) @ d; side = np.abs((q[:, :2] - c) @ V(-d[1], d[0])); hit = np.where((far > 0) & (side < .12), far, 0).max(); p = c + d * hit          # where a line from the middle of the thigh comes out of the trunk
            x = p + d * off
            if x[1] < middle: x = c + d * min(hit, (c[1] - .02) / max(-d[1], .05)) * .96          # not over to the other half
            P.append((x[0], x[1], z))
        R.append(P)
    return np.array(R)
def loose_trousers(m, cloth, to=3.0, army=True, wide=.73):
    """Wide trousers of thin cloth that end above the ankle, tied at the waist with a cord. Each half goes up to the waist outside of the trunk and under it only in the middle, so that the one line between them is the seam where trousers have it. Call it after the trunk."""
    R = [(0, 8.05, .74, .86, .68, .60), (0, 7.35, .92, 1.02, .90, .74), (.03, 6.65, .98, 1.00, .96, .78), (.05, 5.95, .96, .96, .94, .77), (.06, 5.30, .91, .92, .90, .76), (.07, 4.75, .88, .84, .86, .75), (.07, 4.25, .85, .80, .83, .74), (.05, 3.80, .82, .84, .82, .74), (.03, 3.42, .82, .87, .83, .75), (.02, to + .04, .83, .91, .84, .76), (.02, to, .77, .85, .78, .70)]
    net = crumple(limb([((x, .8, z), f * wide, b * wide, l * wide, w * (1 + (wide - 1) * step(6.9, 5.6, z)), 2.1) for x, z, f, b, l, w in R], round_(13), ((1, 0, 0), (0, 1, 0))), 2, [(3.2, 5.4, .03), (5.4, 7.2, .02)], 5); t = np.radians(np.array(round_(13))); net[7:, :, :2] = V(0, .8) + (net[7:, :, :2] - V(0, .8)) * (1 + .05 * np.cos(t * 4 + .8))[None, :, None]; seat = limb([((0, .8, 7.28), .88, 1.02, .80, .74, 2.1), ((.02, .8, 6.95), .80, .88, .76, .68, 2.1)], round_(13), ((1, 0, 0), (0, 1, 0))); net = np.concatenate([half_of_seat(m, round_(13)), seat, net[2:]])
    def paint(c):
        cloth(c); drape(c, .05, .8, (1, 1, .35)); z = -c.z; folds(c, -4.2, .7, 6, .06, .18, .8, (-.5, .5), (-.25, .25), 3, z); folds(c, -6.9, .8, 6, .05, .2, 1.0, (-1, 1), None, 5, z); folds(c, -5.5, .7, 4, .04, .2, .9, (-1, 1), None, 11, z); folds(c, -3.3, .4, 4, .05, .17, 1.0, (-.3, .3), None, 8, z)
        seam(c, (c.v - .75) * c.p.lv, .03); seam(c, c.p.lu - c.s - .28, .03, .02); c.col = c.col * mix(np.ones(3), V(.93, .90, .85), step(3.7, 2.7, c.z)); q = np.hypot((c.y - 1.0) / .36, (c.z - 4.55) / .42) ** 4 + 9 * (c.x < .3)
        if army: c.lay((1 - step(.9, 1.1, q)) * .9, ARMY * .86, .9, .02, team=True); seam(c, np.where(c.x > .3, (q - .72) * .2, 9), .02, .01, .12)          # a patch on the left knee
    m.leg = m.add('trouser', net, W_TROUSER, paint, both=True)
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
        y = np.linspace(inner, outer, 4); y = [y[0] - .03, *y, y[-1]]; P = []
        for j, q in enumerate(y): p, n = on((x, max(q, 0), z), way); P.append(p + unit(n + V(0, 0, .6) * (way == 0)) * ((.15 if way == 0 else .11) * off if 0 < j < 5 or (j == 0 and inner < .05) else -.14 if j == 5 else .03 if z and z < 10.9 else -.05))
        if inner < .05: P[1] = (P[0] + P[2]) / 2
        return np.array(P)
    R = [level(z, o, q, 1) for z, o, q in ((to, .70, .09), (to + .03, .70, .16), (8.85, .63, .14), (9.35, .57, .11), (9.85, .55, .10), (10.30, .54, .11), (10.64, .54, .12), (10.90, .545, .13))]          # its side goes up into the armpit, where the ring of the armhole takes over
    R += [above(0, 11.25, .55, 1.26, 1), above(.35, 0, .60, 1.26, 0), above(-.10, 0, .64, 1.24, 0), above(-.50, 0, .56, 1.28, 0), above(0, 11.35, .0, 1.28, -1)]
    R += [level(z, 0, q, -1) for z, q in ((10.90, .13), (10.64, .12), (10.30, .11), (9.85, .10), (9.35, .12), (8.85, .15), (to + .03, .17), (to, .10))]
    q = m.body.net; hid = step(9.0, 9.6, q[..., 2]) * step(11.7, 11.2, q[..., 2]) * np.maximum(step(.1, -.4, q[..., 0]), step(.8, 1.15, np.abs(q[..., 1]))); q[..., :2] *= 1 - .10 * hid[..., None]          # what lies below it is slimmer, and does not come through when he bends
    def paint(c):
        c.lay(c.all, camo(c, *colour, seed=9, k=.5)); drape(c, .018, 1., (1, 1, .6), 31); folds(c, c.p.lu * .13, .6, 3, .022, .16, .8, (-.5, .5), seed=14); folds(c, c.p.lu * .86, .7, 4, .025, .16, .8, (-.5, .5), seed=15); up = step(10.95, 11.2, c.z)
        rim = np.minimum(np.where((c.x > 0) | (c.z > 11.3), c.t, 9), np.where(up > 0, c.p.lv - c.t, 9)); seam(c, rim - .20, .028, .02, .12); seam(c, np.minimum(c.s, c.p.lu - c.s) - .24, .03, .02, .12); seam(c, np.where(c.z > 11, c.x + .12, 9), .03, .02, .10); c.lay(band(8.98, 9.14, c.z, .015) * band(-.30, .30, c.y - 1.02, .02) * (c.x > 0), colour[2], .9, .04)
    def hem(c): c.lay(c.all, camo(c, *colour, seed=9, k=.5)); drape(c, .018, 1., (1, 1, .6), 31); seam(c, c.p.lu - c.s - .20, .03, .02, .12)
    edge = limb([((-.05, y, 11.47), a, b, l, r, 2.) for y, a, b, l, r in ((.86, .60, .62, .70, .70), (1.06, .68, .76, .84, .84), (1.30, .69, .72, .77, .76), (1.44, .66, .66, .71, .70), (1.45, .55, .55, .60, .60))], round_(12), ((0, 0, 1), (1, 0, 0))); m.add('armhole', edge, W_ARM, hem, both=True, fine=.9)          # its edge round the arm, which goes with the arm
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
def sledge(m, bone='weapon', steel=rgb(84, 90, 96), length=(-6.3, 3.1)):
    """The great hammer with which he builds, nearly as long as he is: a shaft in the army's colour along Z, its head above. The left hand has it at -5.2, the right one slides along it (moves.py, `hammer`)."""
    low, high = length; B = solid(bone); on = lambda name, net, paint, **k: m.add(name, net, B, paint, space=bone, **k)
    def shaft(c): c.lay(c.all, ARMY, .7, team=True); c.col = c.col * (.93 + .10 * noise(c.L * V(5, 5, .8), 1.4, 3))[..., None]; c.lay(1 - step(low + .95, low + 1.0, c.c), rgb(66, 54, 46), .9, .03); [seam(c, c.c - low - q, .035, .02, .2) for q in (.3, .55, .8)]; c.lay(step(high - 1.15, high - 1.12, c.c), steel * .8, .5, .02)
    on('handle', pipe([(0, 0, low), (0, 0, low + .9), (0, 0, low + 1.3), (0, 0, 0), (0, 0, high - 1.0), (0, 0, high + .98)], [(.28, .28), (.25, .25), (.225, .24), (.22, .24), (.23, .25), (.24, .26)], 8, up=(0, 1, 0), close=(True, True)), shaft, fine=.7)
    def head(c): c.lay(c.all, steel, .5); light(c, .22); far = np.abs(c.a); c.lay(step(1.34, 1.40, far), steel * 1.55, .35); c.lay(band(.34, .46, far, .02), steel * .7, .6, -.02)
    on('hammerhead', block([-1.6, -1.18, 1.18, 1.6], -1.0, 1.0, -1.0, 1.0, .2, at=(0, 0, high)), head, flat=3)
def supplies(m, bone='other', at=(.75, 0, 1.75), long=1.95, wide=2.35, high=1.60):
    """The large crate with which he brings in money, before his chest and on both lower arms: grey-green boards, edges of wood, a pale lid, round it a band in the army's colour. On `other`: seen only in movements that name it. at: its middle; long, wide, high: half of each."""
    green = rgb(112, 126, 118); pale = rgb(214, 206, 188); wood = rgb(150, 122, 84); only, m.only = m.only, 'other' if bone == 'other' else m.only; x0, y0, z0 = at
    def boards(c):
        x, y, z = c.a - x0, c.b - y0, c.c - z0; top = step(.5, .8, c.LN[..., 2]); side = np.abs(c.LN[..., 1]) > .6; q = np.where(side, x, y); e = np.where(side, long, wide)
        c.lay(c.all, green, .85); c.col = c.col * (.90 + .18 * noise(c.L * V(.7, .7, 5), 1.4, 3))[..., None]; [seam(c, np.where(top < .5, z - k, 9), .035, .03, .25) for k in (-.55, .45)]
        c.lay(band(-.42, .18, z, .02) * (1 - top), ARMY, .8, .03, team=True); c.lay((1 - top) * step(e - .36, e - .33, np.abs(q)), wood, .85, .05)
        c.lay(np.maximum(top, step(high - .34, high - .31, z)), pale, .85, .03); c.col = c.col * (1 - .10 * top * cloud(c.L, .9, 6, 2))[..., None]; [c.lay(top * band(k - .17, k + .17, y, .02), wood * 1.1, .85, .05) for k in (-1.35, 1.35)]; light(c, .06)
    m.add('box', block([-long, long], -wide, wide, -high, high, .10, at=at), solid(bone), boards, space=bone, flat=3, fine=.8)
    m.add('box-front', pillow((x0 + long - .03, y0, z0), (0, 1, 0), (0, 0, 1), (1, 0, 0), 2 * wide - .04, 2 * high - .04, .06, .05, sink=.1), solid(bone), boards, loop=False, space=bone, flat=3, fine=.8); m.only = only
def mine_detector(m, bone='load'):
    """What he goes over the ground with for mines: a flat ring on a long pole, a grip, and before his hands the box that hums."""
    on = lambda name, net, paint, **k: m.add(name, net, solid(bone), paint, space=bone, **k); dark = rgb(74, 76, 80); pale = rgb(206, 200, 176)
    on('pole', pipe([(-.7, 0, .31), (-.4, 0, .32), (2.5, 0, .30), (6.9, 0, .26)], [.16, .16, .15, .14], 6, up=(0, 1, 0), close=(True, True)), lambda c: (c.lay(c.all, ARMY * .96, .7, team=True), c.lay(band(-.9, 1.5, c.a, .03), dark, .7, .02)), fine=.6)
    on('pole-grip', pipe([(-.10, 0, -.50), (0, 0, 0), (.06, 0, .34)], [.15, .13, .12], 6, up=(0, 1, 0), close=(True, False)), plain(dark * .8), fine=.5); on('pole-hold', pipe([(1.05, .05, .30), (1.05, .42, .34), (1.05, .90, .36)], [.09, .09, .11], 5), plain(dark * .8), fine=.5)
    on('hum', block([1.75, 2.75], -.38, .38, .02, .70, .08), lambda c: (c.lay(c.all, dark * 1.2, .7), light(c, .15), c.lay(step(.9, .97, c.LN[..., 2]) * band(-.24, .24, c.b, .02), ARMY, .8, .02, team=True)), flat=3)
    on('plate', turned([(-.10, 0), (-.10, .84), (0, .98), (.10, .84), (.10, 0)], 12, (7.1, 0, .16), about('y', 45)), lambda c: (c.lay(c.all, ARMY, .8, team=True), c.lay(1 - band(.26, .74, c.u, .01), dark, .7), c.lay(1 - band(.13, .87, c.u, .01), pale, .7)), flat=2, fine=.8)
