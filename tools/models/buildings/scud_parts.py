# What the SCUD storm has beside the toolbox and the GLA's common parts (gla_parts.py): pieces that stand nine times and go with nine different parts of the game's model, and pieces that lie under the ground until the game brings them up.
#
#   each      one piece with one picture at many places, and each place goes with a part of its own
#   buried    the same for what is hidden at rest (a lid in the earth): it is painted as if it lay in the open, and put into its place afterwards
#   rocket_sign   the sign of the SCUD storm, daubed by hand: on the roof of its tower and on its flag
from types import SimpleNamespace
from buildings.gla_parts import *
from vehicles import kit as tank
from copy import copy                      # after the others: one of them brings the module of that name

def rocket_sign(u, v, seed=1):
    """A slim rocket, nose up (v), that breaks out of a ring: painted by hand with a broad brush, so the ring is open and of unlike width, the paint has gaps and runs down here and there. 17.4 units high and 14 wide, its middle at 0. Out: how much paint is at each place, that of the rocket and that of the ring."""
    at = np.stack([u, v, 0 * u], 1); u, v = u + .55 * (cloud(at, .55, seed, 2) - .5), v + .55 * (cloud(at, .55, seed + 1, 2) - .5); q = np.abs(u)
    wide = np.where(v > 2.2, 1.75 * np.sqrt(np.clip(1 - (np.maximum(v - 2.2, 0) / 6.6) ** 1.5, 0, 1)), 1.75 - .3 * step(-3, -6, v)); body = np.maximum(q - wide, np.maximum(-5.9 - v, v - 8.8))
    fins = np.maximum(np.maximum(v - np.interp(q, (1.4, 4.6), (-1.6, -6.4)), np.interp(q, (1.4, 4.6), (-4.9, -8.2)) - v) * .62, q - 4.6); far = np.minimum(body, fins); rocket = step(.13, -.13, far) * (1 - .85 * step(.62, .46, np.hypot(u, v - 2.2))) * (1 - .85 * (q > .9) * np.exp(-((body - .16) / .2) ** 2) * (v < -1.4))
    flame = np.max([step(.1, -.1, np.maximum(np.abs(u - x) - .34, np.maximum(-8.7 + .8 * abs(x) - v, v + 6.5))) for x in (-1.1, 0, 1.1)], 0); a = np.degrees(np.arctan2(v, u)); r = np.hypot(u, v + .3); thick = .34 + .44 * (.5 + .5 * np.sin(np.radians(a * 1.5 + 70))) + .25 * (cloud(at, .7, seed + 2, 2) - .5)
    ring = step(.14, -.14, np.abs(r - 5.9) - thick) * step(.7, 1.05, far) * (1 - step(7, 3, np.abs(a + 24))); runs = np.max([step(.1, -.05, np.maximum(np.abs(u - x) - .15 * (1 + (top - v) / 9), np.maximum(top - long - v, v - top))) for x, top, long in ((-5.55, -1.2, 2.9), (-3.9, -7, 1.4), (4.1, -7, 1.9), (5.7, .2, 2.1), (.7, -5.6, 1.2))], 0)
    dry = step(.34, .46, cloud(np.c_[u * 1.5, v * .28, 0 * u], 1., seed + 3, 3)) * step(.30, .40, cloud(at, 1.2, seed + 4, 2)); return np.clip(np.maximum(rocket * (.72 + .28 * dry), flame * (.18 + .82 * dry)) + .8 * runs * (v < -5), 0, 1), np.clip(ring * (.18 + .82 * dry) + .8 * runs * (v > -5), 0, 1)


FAR = put((0, 0, -400.))                                                 # where buried things lie while they are painted


class Many(tank.Piece):
    """A piece whose places belong to different parts. then: where each of them stands in the end, if that is not where it was painted."""
    parts, then = (), None
def each(b, sheets, paint, parts, places, fine=1., alike=False):
    """parts: the game's names, one for each place. What no fire reaches shares one picture; alike: all of them do, also where it has burnt."""
    at = np.concatenate([s.at for s in sheets]); far = lambda M, q: (np.linalg.norm(at @ M[:3, :3].T + M[:3, 3] - V(*q[:3]), axis=1).min() / q[3]); burnt = [any(far(M, q) < 1.05 for q in b.soot) for M in places]; left, black = ([i for i, on in enumerate(burnt) if on == k] for k in (False, True))
    for group in [left + black] if alike else [left] + [[i] for i in black]:
        if group: p = Many('many', False, [Sheet(s.at, s.normal, s.flat, s.tri, s.edge) for s in sheets], [places[i] for i in group], b.painter(paint), fine); p.parts = [parts[i] for i in group]; b.pieces.append(p)
def buried(b, sheets, paint, parts, places, fine=1.):
    p = Many('many', False, sheets, [FAR], b.painter(paint), fine); p.parts, p.then = parts, places; b.pieces.append(p)

meshes_, write_ = tank.meshes, toolbox.write
def meshes(b):
    """Each place under the name of its part. b.twins, for each picture: which parts have the same shape, and where each of them stands"""
    flat, own, plain = [], {}, {p.part for p in b.pieces if not isinstance(p, Many)}
    for i, p in enumerate(b.pieces):
        if not isinstance(p, Many): flat.append(p); continue
        for part, M in zip(p.parts, p.then or p.places): q = copy(p); q.part, q.places = part, [M]; flat.append(q); own.setdefault(part, []).append((i, M))
    alike = {}
    for part, pieces in own.items():
        if part not in plain and part != 'body': F = pieces[0][1]; back = np.linalg.inv(F); alike.setdefault(tuple((i, *np.round(back @ M, 2).ravel() + 0.) for i, M in pieces), []).append((part, F))
    if not hasattr(b, 'twins'): b.twins = []
    b.twins.append([q for q in alike.values() if len(q) > 1]); return meshes_(SimpleNamespace(pieces=flat, tracks=b.tracks))
tank.meshes = meshes

def stands(M):
    """A place as glTF writes it: a way, and a turn as a quaternion"""
    R = M[:3, :3]; k = np.argmax([R[0, 0], R[1, 1], R[2, 2], np.trace(R)]); i, j = (k + 1) % 3, (k + 2) % 3; q = np.zeros(4)
    if k == 3: q[:] = R[2, 1] - R[1, 2], R[0, 2] - R[2, 0], R[1, 0] - R[0, 1], 1 + np.trace(R)
    else: q[k], q[i], q[j], q[3] = 1 - np.trace(R) + 2 * R[k, k], R[i, k] + R[k, i], R[j, k] + R[k, j], R[j, i] - R[i, j]
    return dict(translation=M[:3, 3].round(5).tolist(), rotation=(q / np.linalg.norm(q)).round(7).tolist())
def write(path, b, made, name, extras):
    """What stands nine times lies in the file once, with nine places: a third less to fetch."""
    less, turn = [], np.array([(1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1)], float)
    for (parts, pictures), twins in zip(made, b.twins):
        parts = dict(parts)
        for (first, F), *others in twins: back = np.linalg.inv(F); at, no, uv, tri = parts[first]; parts[first] = at @ back[:3, :3].T + back[:3, 3], no @ back[:3, :3].T, uv, tri; [parts.pop(part) for part, _ in others]
        less.append((parts, pictures))
    write_(path, b, less, name, extras); file = open(path, 'rb').read(); long = struct.unpack('<I', file[12:16])[0]; J, rest = json.loads(file[20:20 + long]), file[20 + long:]; nodes = J['nodes']
    for page, twins in enumerate(b.twins):
        for (first, F), *others in twins:
            node = next(n for n in nodes if n['name'] == first and 'mesh' in n and J['meshes'][n['mesh']]['primitives'][0]['material'] == page); node.update(stands(turn @ F @ turn.T))
            for part, M in others: nodes.append(dict(name=part, mesh=node['mesh'], **stands(turn @ M @ turn.T))); J['scenes'][0]['nodes'].append(len(nodes) - 1)
    text = json.dumps(J, separators=(',', ':')).encode(); text += b' ' * (-len(text) % 4)
    with open(path, 'wb') as f: f.write(struct.pack('<4sII', b'glTF', 2, 20 + len(text) + len(rest)) + struct.pack('<I4s', len(text), b'JSON') + text + rest)
toolbox.write = write

class Sky(toolbox.Sky):
    """Buried things throw no shade on the others and see a free sky themselves."""
    def __init__(s, b): super().__init__(SimpleNamespace(pieces=[p for p in b.pieces if not getattr(p, 'then', None)], tracks=b.tracks, ring=b.ring))
    def of(s, at, normal, turns, *a, **k):
        free = at[:, 2] < -200; out = np.ones(len(at)); out[free] = .78 + .22 * normal[free, 2]
        if (~free).any(): out[~free] = super().of(at[~free], normal[~free], turns, *a, **k)
        return out
toolbox.Sky = Sky

drop_ = tank.drop_hidden
def drop_hidden(b, sky):
    """What rises and turns is seen from below too, so nothing of it goes."""
    many = [p for p in b.pieces if isinstance(p, Many)]; b.pieces = [p for p in b.pieces if not isinstance(p, Many)]; drop_(b, sky); b.pieces += many
tank.drop_hidden = drop_hidden

webp_ = men.webp
def webp(a, quality): return webp_(a, min(quality, 85))                  # two large pictures of gravel and rust: 700 KB at most, in the ruin too
men.webp = webp
