# Who rides the combat bike: one of our soldiers (tools/models/men) as he sits on it. The game draws him as a model of his own beside the bike, and moves him itself: he stands with one foot down, he rides, he leans into a bend.
# So he has the bones of the game's rider, and no movement of ours. His body is that of our man, who stands with his arms out as the game's does at rest, made to the other one's measure, his hands closed round the grips, and without the faces that nobody sees while he rides. Shade is that of the man as he sits on our bike.
#
# A rider is a file of some lines (bike_terrorist.py) with REPLACES and `make = ride(...)`; make.py makes him like a vehicle.
import copy, math
import numpy as np
import kit as men, rig
from kit import ARMY, V, about, inv, move, place, rgb, step, unit
from vehicles import kit
from vehicles.bike_parts import MID

FINER, SKETCH = .07, 512          # how far a surface may move when points are taken out of it, in units; points of the picture of roughness


# ---------------------------------------------------------------- how he sits
def seated():
    """{bone: matrix} of our skeleton on the bike: for shade, for what is hidden, and for how fine he has to be."""
    m = rig.Move(.1, False, {'hips.place': (-1.35, MID, 10.75), 'hips.turn': (0, 20, 0), 'back.turn': (0, 26, 0), 'look.turn': (0, 6, 0), 'foot_l.place': (-1.7, 2.3 + MID, 5.0), 'foot_r.place': (-1.7, -2.3 + MID, 5.0), 'foot_l.turn': (12, 4, 0), 'foot_r.turn': (-12, 4, 0), 'knee_l.out': 12, 'knee_r.out': 12,
                             'fist_l': .95, 'fist_r': .95, 'index_l': .95, 'index_r': .95, 'elbow_l': (-.3, .9, -.35), 'elbow_r': (-.3, -.9, -.35)})
    for s, k in ((1, 'l'), (-1, 'r')): m.hold(f'hand_{k}', rig.Hold('ground', (5.2, 3.95 * s + MID, 11.85), (1, .15 * s, -.25), (0, -s, .05)))
    m.solve(); return {b: place(p[0], R[0]) for b, (p, R) in m.W.items()}
def looks(pose):
    """The same pose, and his head as the game turns it while he rides: further back, to each side into a bend, and down. What one sees in any of them is there."""
    def head(down, side): q = dict(pose); q['head'] = pose['head'] @ place((0, 0, 0), about('z', side) @ about('y', down)); return q
    return [pose, head(-16, 0), head(-8, 32), head(-8, -32), head(26, 0)]
def closed(up=0):
    """At rest, but with his fingers round something, and his head so many degrees further back."""
    pose = {b: M.copy() for b, M in men.REST.items()}; pose['head'] = pose['head'] @ place((0, 0, 0), about('y', -up))
    for s, k in ((1, 'l'), (-1, 'r')):
        for b, a in (('fist', 74), ('index', 72)): pose[f'{b}_{k}'][:3, :3] = about('x', -a * s); pose[f'{b}2_{k}'] = pose[f'{b}_{k}'] @ inv(men.REST[f'{b}_{k}']) @ men.REST[f'{b}2_{k}'] @ place((0, 0, 0), about('x', -82 * s))
        pose[f'thumb_{k}'][:3, :3] = about('x', -40 * s) @ about('z', 12 * s)
    return pose


# ---------------------------------------------------------------- his measure
NEXT = {'hips': 'spine', 'spine': 'chest', 'chest': 'neck', 'neck': 'head', 'shoulder': 'arm', 'arm': 'forearm', 'forearm': 'hand', 'leg': 'shin', 'shin': 'foot', 'foot': 'toes'}
ON = {'hips': None, 'spine': 'hips', 'chest': 'spine', 'neck': 'chest', 'head': 'neck', 'shoulder': 'chest', 'arm': 'shoulder', 'forearm': 'arm', 'hand': 'forearm', 'leg': 'hips', 'shin': 'leg', 'foot': 'shin', 'toes': 'foot'}
NAMED = {'hips': 'PELVIS', 'spine': 'SPINE', 'chest': 'SPINE1', 'neck': 'NECK', 'head': 'HEAD', 'shoulder': 'CLAVIC', 'arm': 'UPPERA', 'forearm': 'FOREAR', 'hand': 'HAND', 'leg': 'THIGH', 'shin': 'CALF', 'foot': 'FOOT', 'toes': 'TOE0'}
WITH = {'twist': 'forearm', 'thumb': 'hand', 'index': 'hand', 'index2': 'hand', 'fist': 'hand', 'fist2': 'hand', 'pack': 'chest', 'bag': 'hips', 'sway': 'chest', 'sway2': 'chest', 'sway3': 'chest', 'root': 'hips', 'weapon': 'chest', 'load': 'chest', 'muzzle': 'chest', 'other': 'chest', 'strap': 'chest', 'strap2': 'chest', 'strap3': 'chest', 'spin': 'chest'}
def measure(**other):
    """Where his joints lie while he stands with his arms out, those of the left side, as the one whose place he takes has them, to a twentieth of a unit. The usual man; `other` names what another has."""
    return {**dict(hips=(-.35, 0, 7.95), spine=(-.35, 0, 8.75), chest=(-.45, 0, 10.05), neck=(-.25, 0, 11.65), head=(-.3, 0, 12.3), shoulder=(-.25, .45, 11.65), arm=(-.25, 1.65, 11.4), forearm=(-.25, 4.3, 11.15), hand=(.2, 6.35, 11.0), leg=(-.35, .7, 7.95), shin=(-.15, .8, 4.2), foot=(-.45, .9, .75), toes=(.7, .95, -.05)), **other}


LEAN = dict(shin=(-.15, .75, 4.2), foot=(-.25, .75, .75), toes=(.9, .85, -.05))          # the legs of most of them
HIGH = dict(chest=(-.45, 0, 10.4), neck=(-.6, 0, 12.0), head=(-.35, 0, 12.6), shoulder=(-.6, .45, 12.0), arm=(-.55, 1.65, 11.75), forearm=(-.35, 4.1, 11.5), forearm_r=(-.4, 4.3, 11.5), hand=(.15, 6.15, 11.35), **LEAN)          # a rebel's and a tunnel defender's
SHORT = dict(chest=(-.65, 0, 10.4), neck=(-.8, 0, 11.95), head=(-.8, 0, 12.6), shoulder=(-.8, .35, 11.95), arm=(-.65, 1.6, 12.0), forearm=(-.45, 3.35, 11.8), hand=(.2, 5.1, 11.65), shin=(-.35, .75, 4.2), foot=(-.75, .75, .75), toes=(.4, .85, -.05))          # short arms, a worker's
def across(at, to, thick=1., under=False):
    """A weapon that hangs flat on his back: where its grip is, and to where its barrel points from there. His head lies far back in his neck while he rides, so the barrel has to go past beside it. thick: so much thicker than in his hands, for who is known by it from afar. under: its upper side with the telescope looks down, away from his head."""
    x = unit(V(*to)); y = unit(V(-1, 0, 0) + x * x[0]) * (-1 if under else 1); return place(at, np.stack([x, y * thick, np.cross(x, y) * thick], 1))
def lower(man, names, by):
    """What he has on his back sits elsewhere here: his head lies far back in his neck, where these parts end on foot."""
    for p in man.parts:
        if p.name.startswith(names): p.places = [(away, place(by) @ at, side) for away, at, side in p.places]
def shoes(man, colour, team=False):
    """Dark shoes of one colour above their soles, up over the ankle. On foot dust makes them pale; here they stand on the pegs, where nothing else is pale."""
    for n in ('shaft', 'foot'):
        def paint(c, old=man.part(n).paint): old(c); on = step(.24, .30, c.z) * step(1.95, 1.75, c.z); c.lay(on, colour * (.9 + .2 * men.cloud(c.P, 1.4, 9, 2))[..., None], .95, team=team); c.H *= 1 - .6 * on
        man.part(n).paint = paint


def brought(man, cover=(), name='brought'):
    """What only some who ride have (the owner's ideas, 2 January 2027), each by a letter of its own. `c:1/6`: shaggy white mittens, the sheepskin on the handlebars, in which their arms vanish to the elbow: on the bike they would stand beside the fists in a bend, since the game's riders do not follow the fork. `k:1/7`: a big round crash helmet in
    the army's colour with one broad white stripe, its strap done up under the chin; cover: what he wears on his head else, which everybody else has (`k:2`)."""
    WOOL, LINING, STRAP = rgb(240, 236, 224), rgb(66, 54, 44), rgb(58, 46, 38); g = np.random.default_rng(21); a = np.arange(12) * np.pi / 6; on = men.chain(('forearm_l', None), ('hand_l', men.Y, 5.0, 6.0))
    way = np.array([(7.85, .1, .1), (7.6, .85, .75), (7.0, 1.36, 1.2), (6.1, 1.54, 1.38), (5.1, 1.42, 1.28), (4.6, 1.26, 1.14)]); rings = lambda rows: np.array([np.c_[-.05 + w * np.cos(a), np.full(12, y), 11.45 + h * np.sin(a)] for y, w, h in rows])
    def wool(c): q = men.cloud(c.P, 1.5, 5, 2); c.lay(c.all, WOOL, 1.); c.col = c.col * (.66 + .6 * q)[..., None]; c.lay(.4 * step(.42, .28, q), rgb(190, 170, 136))
    def lock(c): c.lay(c.all, WOOL * 1.04, 1.); c.col = c.col * (.86 + .2 * step(0, .7, c.u))[..., None]; c.lay(.25 * step(.3, .0, c.u), rgb(190, 170, 136))
    made = [man.add('mitten', rings(way), on, wool, both=True, fine=.8), man.add('mitten-cuff', rings([(4.66, 1.2, 1.08), (4.62, 1.38, 1.24), (4.1, 1.36, 1.22), (4.0, 1.18, 1.05), (4.3, 1.0, .9), (5.0, .5, .45)]), on, lambda c: (c.lay(c.all, LINING * .5), c.lay(c.rows(0, 3, .002), ARMY, .9, team=True)), both=True, fine=.7)]
    for i in range(52):          # shaggy locks, each a narrow ridge that grows out of it and points back to his elbow
        y, t, k = np.interp((i + g.uniform(.1, .9)) / 52, [0, 1], [7.7, 4.75]), i * 2.4 + g.uniform(-.3, .3), g.uniform(.8, 1.2); at = lambda y, t, up=0.: V(-.05 + (np.interp(y, way[::-1, 0], way[::-1, 1]) + up) * math.cos(t), y, 11.45 + (np.interp(y, way[::-1, 0], way[::-1, 2]) + up) * math.sin(t)); tip = at(max(y - .95 * k, 4.3), t + g.uniform(-.15, .15), .42 * k)
        made.append(man.add(f'mitten-lock{i}', np.array([[at(y, t - .32 * k, -.06), at(y + .3, t, .12), at(y, t + .32 * k, -.06)], [tip] * 3]), on, lock, both=True, loop=False, inside=(-.05, y, 11.45), **({'like': 'mitten-lock0'} if i else {'fine': 1.2})))
    for p in made: p.rare = 'c:1/6'
    if not cover: return
    m, r = V(-.12, 0, 13.5), 1.42; t = np.radians(men.round_(18)); front = np.abs((t + np.pi) % (2 * np.pi) - np.pi); ends = np.radians(np.interp(np.degrees(front), [0, 40, 62, 80, 180], [66, 70, 112, 126, 128])); net = []
    for k, q in ((0, 1), (.2, 1), (.42, 1), (.64, 1), (.84, 1), (1, 1), (1.01, .88), (.9, .84)): f = ends * k; net.append(m + np.c_[r * q * 1.06 * np.sin(f) * np.cos(t), r * q * np.sin(f) * np.sin(t), r * q * 1.02 * np.cos(f)])
    def shell(c):
        c.lay(c.all, ARMY, .35, team=True); d = np.abs(c.y); c.lay(step(.40, .36, d), rgb(238, 236, 228), .35); c.col = c.col * (1 - .35 * np.exp(-((d - .41) / .03) ** 2))[..., None]; rim = step(c.row(5) - .05, c.row(5) - .035, c.u); c.lay(rim, rgb(226, 222, 212), .5); c.lay(step(c.row(5) - .002, c.row(5) + .002, c.u), LINING)
    for q in (man.add('helmet', np.array(net), men.solid('head'), shell, fine=1.1), man.add('helmet-strap', men.pipe([(.1, 1.16, 13.1), (.24, 1.0, 12.55), (.42, .55, 12.2), (.46, 0, 12.1), (.42, -.55, 12.2), (.24, -1.0, 12.55), (.1, -1.16, 13.1)], [(.1, .13)] * 7, 4), men.solid('head'), lambda c: c.lay(c.all, STRAP, .7), fine=.7),
              man.add('helmet-peak', peak(m, r), men.solid('head'), lambda c: c.lay(c.all, rgb(50, 46, 42), .5), loop=False)): q.rare = 'k:1/7'
    for q in man.parts:
        if q.name.startswith(tuple(cover)) and q.only and q.only.endswith(':1'): q.rare = 'k:2'
def peak(m, r):
    """The short dark peak over his brow."""
    a = np.radians(np.linspace(-52, 52, 7)); at = lambda reach, drop: m + np.c_[(r * .96 + reach * np.cos(a * 1.4)) * np.cos(a), (r * .96 + reach * .4) * np.sin(a), np.full(7, r * .36 - drop) - .1 * np.sin(a) ** 2]; return np.array([at(-.06, 0), at(.3, .06), at(.55, .2), at(.5, .27), at(-.06, .1)])


class Rider:
    """who: the module of our man. bones: what the names of the game's bones begin with. off: parts he has not got here. slung: what he shoots with hangs on his back, a matrix in the space of the man at rest. without: parts of the game's that go. few: a skeleton without elbows, knees, spine and neck. fix: f(man), what is other about him here than on foot.
    grasp: so far his fists, the left and the right one, lie from where his hands end, and are turned there about z and then y, so that the handlebar goes through them. up: his head is so many degrees further back than the game's, whose face is a flat one that is seen from everywhere. pose, below: for whoever does not ride: how he stands most of the time, and the triangles of what stands beside him (`gunner.py` of the small things). whole: he turns over in the air, so no face of him goes."""
    def __init__(s, who, bones, size, off=(), slung=None, without=(), few=False, fix=None, grasp=((0, 0, 0, 0, 0),) * 2, up=0, pose=None, below=None, cover=None, whole=False):
        man = who.make(); fix and fix(man); cover is None or brought(man, cover); s.bones, s.size, s.without, s.few, s.grasp, s.up, s.parts = bones, size, list(without), few, dict(zip((1, -1), grasp)), up, []
        for p in man.parts:
            held = p.space in ('weapon', 'load')
            if p.name.startswith(tuple(off)) or p.space == 'other' or p.only and not p.only.endswith(':1') or held and slung is None: continue
            if held: p.places = [(p.places[0][0], slung @ inv(men.REST['weapon']) @ men.REST[p.space], '_l')]; p.bones = men.solid('chest')
            s.parts.append(p)
        s.pose, s.below, s.whole = pose or seated(), below, whole; s.pose['head'] = s.pose['head'] @ place((0, 0, 0), about('y', -up))

    def sits(s, p, P):
        """Places of a part, given in its own space, where he sits; and for each the turn that his bones have made."""
        W = p.bones(P); rest = p.places[0][1]; M = sum(np.broadcast_to(w, len(P))[:, None, None] * (s.pose[b] @ inv(men.REST[b]))[None] for b, w in W.items()) / sum(np.broadcast_to(w, len(P)) for w in W.values())[:, None, None]; M = M @ rest
        return np.einsum('vij,vj->vi', M[:, :3, :3], P) + M[:, :3, 3], M[:, :3, :3]
    def thinner(s, p):
        """The same part with fewer rows and columns: those go without which it looks the same, standing and sitting."""
        net = p.net; r, c = net.shape[:2]; Q = np.concatenate([net, s.sits(p, net.reshape(-1, 3))[0].reshape(net.shape)], -1); rows, cols = list(range(r)), list(range(c)); most = FINER / (1.6 if p.name.startswith('head') else 1)
        def off(Q, k, keep, loop):
            """Of a grid, how far its rows lie from straight lines between those that are kept."""
            n = len(k); worst = 0
            for a, b in zip(keep, keep[1:] + ([keep[0] + n] if loop else [])):
                i = np.arange(a + 1, b)
                if not len(i): continue
                kk = np.r_[k, k + 1] if loop else k; t = ((kk[i] - kk[a]) / (kk[b] - kk[a]))[:, None, None]; line = Q[a] + (Q[b % n] - Q[a]) * t; d = Q[i % n] - line; worst = max(worst, np.linalg.norm(d[..., :3], axis=-1).max(), np.linalg.norm(d[..., 3:], axis=-1).max())
            return worst
        for grid_, k, keep, loop in ((Q, p.ku, rows, False), (Q.swapaxes(0, 1), p.kv, cols, p.loop)):
            least = 4 if loop else 2
            while len(keep) > least:
                tries = [(off(grid_, k, [q for q in keep if q != x], loop), x) for x in (keep[1:] if loop else keep[1:-1])]
                if not tries or min(tries)[0] > most: break
                keep.remove(min(tries)[1])
        q = copy.copy(p); q.net, q.ku, q.kv = net[np.ix_(rows, cols)], p.ku[rows], p.kv[cols]; q.at = p.at; return q


class Light:
    """How much of the sky a place on him sees where he sits, with our bike below him."""
    SCALE, ROOM = 22., 620
    def __init__(s, soup): s.soup, s.mid = soup, V(0, MID, 9)
    def of(s, at, normal, n=90, low=-.25, near=.06, reach=2.2):
        light, all_, R = np.zeros(len(at)), np.zeros(len(at)), s.ROOM; at = at + normal * near * .5
        for d in kit.sights(n, low):
            x = unit(np.cross((0, 0, 1), d)); y = np.cross(d, x); lay = lambda q: np.stack([((q - s.mid) @ x) * s.SCALE + R / 2, ((q - s.mid) @ y) * s.SCALE + R / 2, 1 + (q @ d) / 1000], -1); depth = kit.draw(lay(s.soup), R, R)[2]; on = np.nonzero(normal @ d > .03)[0]; q = lay(at[on]); i = np.clip(q[:, :2], 0, R - 1).astype(int)
            over = (depth[i[:, 1] * R + i[:, 0]] - q[:, 2]) * 1000 - near; cos = normal[on] @ d; light[on] += cos * np.where(over > 0, 1 - np.exp(-np.maximum(over, 0) / reach), 1); all_[on] += cos
        return np.where(all_ > 0, light / np.maximum(all_, 1e-9), 0)


def rare(p): return getattr(p, 'rare', '')
def body(s):
    """{letter: his mesh where he stands at rest to the game's measure}, '' for what everybody has; and where he sits (`sitting`, by the same letters). What one sees of a piece with any choice beside it is there."""
    b = np.array([(i, j, 4 - i - j) for i in range(5) for j in range(5 - i)]) / 4 * .9 + 1 / 30; see = lambda A, tri: np.einsum('sk,tkj->tsj', b, A[tri]).reshape(-1, 3); keys = list(dict.fromkeys(['', *map(rare, s.parts)])); M = {k: men.Mesh([s.thinner(p) for p in s.parts if rare(p) == k]) for k in keys}
    s.under = s.below
    if s.under is None: from vehicles import bike; under = bike.make(load=''); s.under = np.concatenate([(sh.at @ m[:3, :3].T + m[:3, 3])[sh.tri] for p in under.pieces for sh in p.sheets for m in p.places])
    usual = [k for k in keys if '/' not in k]; s.worn = {k: [k, *(q for q in usual if not q or q[0] != k[:1])] if '/' in k else usual for k in keys}; seen = {k: np.full(len(m.tri), s.whole) for k, m in M.items()}
    for pose in looks(s.pose):
        at = {k: m.posed(pose) for k, m in M.items()}
        for worn in {tuple(w): w for w in s.worn.values()}.values():
            light_ = Light(np.concatenate([at[k][0][M[k].tri] for k in worn]))
            for k in worn: sits, turned = at[k]; tri = M[k].tri; T = sits[tri]; flat = unit(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])); flat *= np.sign((flat * turned[tri].sum(1)).sum(1))[:, None]; seen[k] |= light_.of(see(sits, tri), np.repeat(flat, len(b), 0), 120, -.45, .02, np.inf).reshape(len(T), -1).max(1) > 0
    s.sitting = {}
    for k, m in M.items():
        sits, _ = m.posed(s.pose); m.tri = m.tri[seen[k]]; use, tri = np.unique(m.tri, return_inverse=True); m.tri = tri.reshape(-1, 3); m.co, m.normal, m.uv, m.weight, m.runs = m.co[use], m.normal[use], m.uv[use], m.weight[use], [(0, 0)]; s.sitting[k] = sits[use][m.tri]; m.co, m.normal = m.posed(closed(s.up)); M[k] = fitted(s, m)
    return M

TILT = {1: (38, 26), -1: (62, 40)}          # left, right: below the knee, above the ankle
def tilted(P, N, a, b, by):
    """A shin without a knee. What is between thigh and foot is shared by both, and both are turned far away from the way in which the shin goes while he sits: its rings would lie along it, and it would be a ribbon. So they lie aslant at rest, by so many degrees at each end, and across it when he rides."""
    d = b - a; t = np.clip((P - a) @ d / (d @ d), 0, 1); k = np.radians(np.interp(t, [0, .2, .85, 1], [by[0] * .5, by[0], by[1], by[1] * .5])); c, s = np.cos(k)[:, None], np.sin(k)[:, None]; turn = lambda v: v * c + np.cross((0, 1, 0), v) * s + V(0, 1, 0) * v[:, 1:2] * (1 - c); axis = a + t[:, None] * d
    return axis + turn(P - axis), turn(N)

def fitted(s, M):
    """Ours made to the measure of the one whose place he takes, and hung on his bones."""
    bare = lambda n: n.rsplit('_', 1)[0] if n[-2:] in ('_l', '_r') else n; side = lambda n: {'_l': 1, '_r': -1}.get(n[-2:], 1); J = lambda b, e: V(*s.size[b + '_r'] if e < 0 and b + '_r' in s.size else s.size[b]) * V(1, e, 1); own = lambda b, e: men.REST[b + {1: '_l', -1: '_r'}[e] if b + '_l' in men.REST else b][:3, 3]; H = lambda b, e: J(b, e) + (V(*s.grasp[e][:3]) if b == 'hand' else 0)
    new, turned, along_, hung = np.zeros_like(M.co), np.zeros_like(M.co), np.zeros_like(M.co), {}
    for i, n in enumerate(men.NAMES):
        w = M.weight[:, i:i + 1]
        if not w.any(): continue
        b, e = bare(n), side(n); b = WITH.get(b, b); a, A = own(b, e), H(b, e); to, look = M.co + A - a, M.normal
        if b in NEXT: d = own(NEXT[b], e) - a; t = np.clip((M.co - a) @ d / (d @ d), -.25, 1.25); to = to + t[:, None] * (H(NEXT[b], e) - A - d)
        if b == 'hand' and any(s.grasp[e][3:]): R = about('z', s.grasp[e][3]) @ about('y', s.grasp[e][4]); to, look = (to - A) @ R.T + A, look @ R.T
        along_ += w * to
        if b == 'shin' and s.few: to, look = tilted(to, look, A, H('foot', e), TILT[e])
        new += w * to; turned += w * look; hung[b, e if b + '_l' in men.REST else 0] = hung.get((b, e if b + '_l' in men.REST else 0), 0) + w[:, 0]
    M.co, M.normal = new, unit(turned)
    if s.few:          # no elbow, knee, spine and neck: what lies between two joints is shared by both
        for (b, e), w in list(hung.items()):
            lo, hi, a, z = {'forearm': ('arm', 'hand', 'forearm', 'hand'), 'shin': ('leg', 'foot', 'shin', 'foot'), 'spine': ('hips', 'chest', 'spine', 'chest'), 'neck': ('chest', 'head', 'neck', 'head'), 'shoulder': ('chest', 'chest', 'arm', 'arm'), 'toes': ('foot', 'foot', 'foot', 'foot')}.get(b, (None,) * 4)
            if lo is None: continue
            d = J(z, e) - J(a, e); t = np.clip((along_ - J(a, e)) @ d / max(d @ d, 1e-9), 0, 1); del hung[b, e]
            for q, k in ((lo, 1 - t), (hi, t)): key = (q, e if q + '_l' in men.REST else 0); hung[key] = hung.get(key, 0) + w * k
    there = s.there = getattr(s, 'there', None) or [(b, e) for b in NAMED for e in ((1, -1) if b + '_l' in men.REST else (0,)) if (b, e) in hung or not s.few]; name = lambda b, e: f"{s.bones} {'L ' if e > 0 else 'R ' if e < 0 else ''}{NAMED[b]}" if not (s.few and b == 'hips') else s.bones
    def above(b, e):
        q = ON[b]
        while q and (q, e if q + '_l' in men.REST else 0) not in there: q = ON[q]
        return name(q, e if q + '_l' in men.REST else 0) if q else 'ROOTTRANSFORM'
    s.names = ['ROOTTRANSFORM'] + [name(*q) for q in there]; s.parent = {'ROOTTRANSFORM': None, **{name(*q): above(*q) for q in there}}; s.rest = {'ROOTTRANSFORM': np.eye(4), **{name(b, e): place(J(b, e or 1)) for b, e in there}}
    M.weight = np.stack([np.zeros(len(M.co))] + [hung.get(q, np.zeros(len(M.co))) for q in there], 1); M.weight /= M.weight.sum(1, keepdims=True); return M


# ---------------------------------------------------------------- what make.py asks for
def ride(who, bones, size, **k):
    """`make` of a rider's file. He is painted, shaded and written by the men's toolbox and not by that of the vehicles."""
    def make(hurt=False):
        r = Rider(who, bones, size, **k); kit.finish, kit.meshes, kit.extras, kit.write = (lambda v, grey=False: finish(r, grey)), (lambda v: {f'{k} body'.strip(): [m.co, m.normal, m.uv, m.tri] for k, m in r.mesh.items()}), (lambda v, replaces: dict(replaces=replaces, **({'without': r.without} if r.without else {}))), (lambda *a: write(r, *a[:6])); return r
    return make
def finish(s, grey=False):
    men.pack_rects(s.parts); s.mesh, cs, out, shade = body(s), [], [], []
    for p in s.parts:
        if not p.like: c = men.Canvas(p, p.rect[2], p.rect[3]); p.paint(c); cs.append(c)
    for c in cs:          # the shade is worked out for each third point
        i, j = (np.unique(np.r_[np.arange(0, n, 3), n - 1]) for n in (c.h, c.w)); P, N = (q[np.ix_(i, j)].reshape(-1, 3) for q in (c.L, c.LN)); at, R = s.sits(c.p, P); out.append((i, j, at, unit(np.einsum('vij,vj->vi', R, N))))
    skies = {}; a = []
    for c, (_, _, at, no) in zip(cs, out): worn = tuple(s.worn[rare(c.p)]); skies[worn] = skies.get(worn) or Light(np.concatenate([*(s.sitting[k] for k in worn), s.under])); a.append(skies[worn].of(at, no))
    for c, (i, j, *_), q in zip(cs, out, a): q = np.stack([np.interp(np.arange(c.w), j, row) for row in q.reshape(len(i), len(j))]); q = np.stack([np.interp(np.arange(c.h), i, col) for col in q.T], 1); shade.append(men.blur(np.where(q < .05, .35, q), 1.5))
    men.occlusion = lambda cs: shade; C, T, R = men.finish(cs, s.pose); R = R.reshape(SKETCH, 2, SKETCH, 2).mean((1, 3)); return np.dstack([C * 0 + .55, T * 0] if grey else [C, T]), np.dstack([0 * R, R, 0 * R, 0 * R + 1])
def write(s, path, parts, picture, facts, name, extras): men.NAMES, men.PARENT, men.REST = s.names, s.parent, s.rest; men.write_glb(path, {f'{k} body'.strip(): m for k, m in s.mesh.items()}, picture, facts[..., 1], name, extras)
