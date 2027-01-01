# What China's missile silo has beside the parts of its other buildings, for others too: parts that slide and turn, roofs of boards whose ends say that they open, yellow and black, the missile.
#
# shown                        parts that lie elsewhere in the file than where one sees them: painted and shaded as they stand, then laid to their place
# casts_on                     the simple body that throws the shadow of such a part, and goes with it
# prism, column                simple closed bodies for that: a long house, something round
# LONG, Ridge, boards_on       a roof with two slopes along Y; its boards, its eaves, and a wide edge of yellow and black where it opens
# burst                        the paint of a roof that has holes
# purlins                      what of its beams one sees through its holes
# warned, danger               paint: slanting stripes, yellow and black, on any two ways; the sign for radiation on a wall, a roof or the ground
# red_star                     a large red star on a wall
# lamp                         a round red warning lamp on a foot; it shines by night
# stripe, crest                the army's colour along a ridge
# steeper, snowed              snow on roofs that lean only a little: soft, with streaks where it has slid down
# skyward                      what stands upright takes the light as if it looked up a little
# trampled                     a fence of boards after a blast: mats that lean on the wall behind it, lie over the edge of the yard, are gone
# missile, warhead             pale green below with a red star, white above with red rings and a white tip; a ring and fins in the army's colour
# girder                       a beam of steel bars, square or flat, along Z
from buildings import kit as toolbox
from buildings import command_china_parts as china
from buildings.warfactory_china_parts import *

YELLOW, COAL, OLIVE, LACQUER, WHITE_ = rgb(240, 192, 40), rgb(44, 42, 42), rgb(112, 130, 76), rgb(190, 38, 28), rgb(246, 242, 228)


# ---------------------------------------------------------------- parts that move
def shown(b, **rest):
    """rest: {part: (way, M)}. Build each part where it is best seen. While light and shade are worked out it stands `way` from there, so that it throws no shade on what it slides away from, nor the other way round; in the file it lies moved by the matrix M. b.from_below = True: nothing is left out of what nobody sees from above, for a thing that flies."""
    b.rest = rest
plain_light = toolbox.light
def light(b, c, a):
    if hasattr(c, 'home'): c.P = c.home
    return plain_light(b, c, a)
plain_finish = toolbox.finish
def finish(b, grey=False):
    rest = getattr(b, 'rest', None)
    if not rest: return plain_finish(b, grey)
    way = lambda p: V(*rest[p.part][0]) if p.part in rest else V(0, 0, 0)
    def move_all(k):
        for p in b.pieces: p.places = [put(way(p) * k) @ M for M in p.places]
    def apart_(p, paint, w):
        def skin(c): paint(c); c.home = c.P; c.P = c.P + w
        p.paint = skin
    move_all(1); getattr(b, 'from_below', False) or tank.drop_hidden(b, toolbox.Sky(b)); sky = toolbox.Sky(b); move_all(-1); pages, out = [[] for _ in range(b.pages)], []; room = lambda p: sum(np.prod(np.ptp(sh.flat[sh.tri].reshape(-1, 2), axis=0) * p.fine + 1.2) for sh in p.sheets)
    for p in b.pieces: p.sheets = [new for sh in p.sheets for new in (shorter(sh) if p.part == 'body' else [sh])]; apart_(p, p.paint, way(p))
    for p in sorted(b.pieces, key=room, reverse=True): min(pages, key=lambda q: sum(map(room, q))).append(p)
    for b.pieces in pages: tank.pack(b, 0); pictures = toolbox.page(b, sky, grey); out.append((tank.meshes(b), pictures))
    b.pieces = [p for q in pages for p in q]
    for parts, _ in out:
        for part, rows in parts.items():
            if part in rest: M = rest[part][1]; rows[0], rows[1] = v_lean(M, rows[0]), rows[1] @ M[:3, :3].T
    return out
def casts_on(b, part, place, body):
    """As `casts`, for a part that moves: body is a closed piece (`solid`), built where the part is built. place: where the game's bone lies in the file."""
    b.cast_on = getattr(b, 'cast_on', []) + [(part, place, body)]
plain_write = toolbox.write
def write(path, b, made, name, extras):
    """A body that is called shadow hangs on a joint with the name of the game's part, at its place."""
    plain_write(path, b, made, name, extras)
    if not getattr(b, 'cast_on', ()): return
    with open(path, 'rb') as f: q = f.read()
    n = struct.unpack('<I', q[12:16])[0]; J, B = json.loads(q[20:20 + n]), bytearray(q[28 + n:]); lay = lambda P: np.c_[P[:, 0], P[:, 2], -P[:, 1]]
    def give(a, kind, number, **k): a = a.tobytes(); J['bufferViews'].append(dict(buffer=0, byteOffset=len(B), byteLength=len(a))); B.extend(a); B.extend(bytes(-len(B) % 4)); J['accessors'].append(dict(bufferView=len(J['bufferViews']) - 1, componentType=number, type=kind, **k)); return len(J['accessors']) - 1
    for i, (part, place, body) in enumerate(b.cast_on):
        M = b.rest[part][1] if part in getattr(b, 'rest', {}) else np.eye(4); at = lay(v_lean(M, np.concatenate([s.at for s in body])) - V(*place)).astype('<f4'); no = lay(np.concatenate([s.normal for s in body]) @ M[:3, :3].T).astype('<f4'); first = np.cumsum([0] + [len(s.at) for s in body]); tri = np.concatenate([s.tri + k for s, k in zip(body, first)]).astype('<u2').ravel()
        J['meshes'].append(dict(name='shadow', primitives=[dict(attributes=dict(POSITION=give(at, 'VEC3', 5126, count=len(at), min=at.min(0).tolist(), max=at.max(0).tolist()), NORMAL=give(no, 'VEC3', 5126, count=len(no)), TEXCOORD_0=give(at[:, :2] * np.float32(0), 'VEC2', 5126, count=len(at))), indices=give(tri, 'SCALAR', 5123, count=len(tri)), material=0)]))
        joint = len(J['nodes']); J['nodes'] += [dict(name=part, translation=lay(V(*place)[None])[0].tolist(), children=[joint + 1]), dict(name=f'shadow.{i + 1:03}', mesh=len(J['meshes']) - 1)]; J['scenes'][0]['nodes'].append(joint); J['skins'].append(dict(joints=[joint]))
    J['buffers'][0]['byteLength'] = len(B); text = json.dumps(J, separators=(',', ':')).encode(); text += b' ' * (-len(text) % 4)
    with open(path, 'wb') as f: f.write(struct.pack('<4sII', b'glTF', 2, len(text) + len(B) + 28) + struct.pack('<I4s', len(text), b'JSON') + text + struct.pack('<I4s', len(B), b'BIN\0') + bytes(B))
toolbox.light, toolbox.finish, toolbox.write = light, finish, write
def prism(y, half, low, top, middle, floor=-1.):
    """From y[0] to y[1], `half` to both sides of x = middle, its eaves at the height low."""
    return solid([[(middle - half, v, floor), (middle + half, v, floor), (middle + half, v, low), (middle, v, top), (middle - half, v, low)] for v in y], 0)
def column(M, levels, n=8):
    """Along the X of M; levels: (how far, radius)."""
    a = np.arange(n) * 2 * np.pi / n; return solid([v_lean(M, np.c_[np.full(n, float(h)), r * np.cos(a), r * np.sin(a)]) for h, r in levels], 0)


# ---------------------------------------------------------------- yellow and black
def warned(c, on, u, pitch=3.6, k=1.):
    """Slanting stripes. u: the way across them."""
    s = step(.44, .56, np.abs((u / pitch) % 1 - .5) * 2); c.lay(k * on * s, YELLOW, .7); c.lay(k * on * (1 - s), COAL, .7)
def danger(c, u, v, r, on=1., worn=.16, seed=7):
    """The sign for radiation, black blades on yellow, v upwards, painted long ago on what is there already: its boards and stones show through, and snow lies on it as beside it. worn: how much of it has gone."""
    q, a = np.hypot(u, v), np.degrees(np.arctan2(v, u)) % 120; blade = band(.27 * r, .78 * r, q, .04 * r) * step(33, 28, np.abs(a - 90)); below = c.col.copy(); grain = (below @ V(.3, .59, .11)); grain = np.clip(grain / max(np.median(grain), .01), .3, 1.25)[:, None]; old = on * (1 - worn * (.35 + 1.3 * step(.38, .66, cloud(c.P * V(1, .35, 1), .55, seed, 3)))); dull = rgb(226, 182, 48)
    c.lies -= .12 * on * step(r + .1, r - .1, q); c.lay(old * step(r + .1, r - .1, q), np.clip(dull * grain, 0, 1), .8); c.lay(old * np.maximum(np.maximum(blade, step(.19 * r, .13 * r, q)), band(.87 * r, r + .05, q, .1)), np.clip(rgb(52, 47, 43) * grain, 0, 1), .8)
def steeper(b, since, z=.915):
    """Roofs that lean only a little keep their snow in hard patches, as what is level does: the wind takes it from there (enhance_lain.rs). So their normals lean a little further down the slope, and `lies` of their paint alone says how much is there."""
    for p in b.pieces[since:]:
        R = p.places[0][:3, :3]
        for sh in p.sheets: n = np.asarray(sh.normal, float) @ R.T; flat = np.linalg.norm(n[:, :2], axis=1); k = (n[:, 2] > z) & (flat > .04); n[k] = np.c_[n[k, :2] / flat[k, None] * math.sqrt(1 - z * z), np.full(k.sum(), z)]; sh.normal = n @ R
def snowed(paint, pitch, much=1.22, least=.62, seed=2):
    """A roof of boards, `pitch` wide, under snow that has slid off some of them in streaks: soft and white, and one still sees of what the roof is. On a desert the same is a film of sand, so much of it stays thin."""
    def coat(c):
        held = c.lies.copy(); paint(c); k = np.floor(c.t / pitch); own = men.noise(np.c_[k, k * 0, k * 0] * 1., 1.7, seed + 7); run = cloud(np.c_[c.t * .9, c.s * .09, c.t * 0 + seed], .8, seed, 3); gap = np.abs(c.t / pitch - np.round(c.t / pitch)) * pitch
        c.lies = held - 1 + least + (much - least) * step(.35, .54, .62 * run + .38 * own) - .45 * step(.42, .14, gap)
    return coat
def red_star(b, at, out, r, paint=rgb(186, 34, 26)):
    """at: its middle on the wall, which looks towards `out`, (x, y)."""
    o = np.array([(k * math.cos(t), k * math.sin(t)) for i in range(10) for t, k in [(np.pi / 2 + i * np.pi / 5, r if i % 2 == 0 else r * .44)]]); M = china.on_wall(at, out)
    b.add([panel(M @ put((0, 0, .22)), o), rim(M @ put((0, 0, .22)), o, .3)], lambda c: (c.lay(c.all, paint, .75), blotch(c, 1.1, .84, .3, 6), c.lay(.3 * step(.55, .75, cloud(c.P, .5, 9, 2)), rgb(120, 52, 40)), np.subtract(c.lies, 1, out=c.lies)), fine=1.3)
def lamp(b, at, r=.9, foot=True, colour=V(1., .16, .1)):
    """Red, a little larger than life, on a dark foot; it looks up."""
    x, y, z = at; foot and b.round([(0, r * 1.15), (r * .5, r * 1.15), (r * .5, 0)], put(at, UP), BLACK_, 8, w=.08, fine=.6)
    b.round([(0, r * .92), (r * .8, r * .92), (r * 1.35, r * .62), (r * 1.55, 0)], put((x, y, z + r * .5), UP), lambda c: (c.lay(c.all, rgb(222, 44, 30), .35), c.lay(step(.2, .7, c.LN[:, 0]) * .5, rgb(255, 150, 120)), np.add(c.glow, colour, out=c.glow), np.subtract(c.lies, 1, out=c.lies)), 8, w=0, fine=.9)


# ---------------------------------------------------------------- a long roof along Y
LONG = lambda x: put((x, 0, 0), turned(('z', 90)))                       # X of what is built runs along Y then, its left looks back
Ridge = china.Gable                                                      # Ridge((from, to), 0, (half its width, height of its eaves), height of its ridge, ..)
def boards_on(b, o, paint, edge, n=9, rows=5, wide=(1.5, 1.5), warn=(False, False), high=.5, sides=(1, -1), **k):
    """Boards on both slopes, a board along the eaves, and one over each end, `wide`, which has stripes where the roof opens (warn)."""
    span = o.x[1] - o.x[0]
    for s in sides:
        u, v = np.linspace(0, 1, n), np.linspace(0, 1, rows); b.add(sheet_up(o.at(s, u[None], v[:, None])), o.slope(s, paint), **k)
        low = [o.at(s, u, q, h) for q, h in ((-.012, -1.), (-.02, .3), (.06, .45), (.065, .1))]; b.add([grid(np.stack([p, q]), np.broadcast_to(w, (2, n, 3))) for p, q, w in zip(low, low[1:], (V(0, s, 0), V(0, 0, 1.), V(0, -s, 0)))], edge, fine=.7)
        for e, out in ((0, -1), (1, 1)):
            def coat(c, e=e, out=out): b.painter(edge)(c); warn[e] and warned(c, c.all, np.abs(c.L[:, 1] - o.y) * 1.05 + out * c.L[:, 0], 4.4)
            line = [o.at(s, e + out * d / span, v, h) for d, h in ((.25, -1.3), (.3, high), (-wide[e], high + .05), (-wide[e] - .1, .05))]; b.add([grid(np.stack([p, q]), np.broadcast_to(w, (2, rows, 3))) for p, q, w in zip(line, line[1:], (V(out, 0, 0), V(0, 0, 1.), V(-out, 0, 0)))], coat, fine=.8)
def stripe(c):
    """The army's colour along a ridge: paler than `army` and nearly free of sand, or it is olive on a desert where the original's shines."""
    army(c); c.col = c.col * V(1.4, 1.34, 1.28); c.lies -= .6
def crest(b, o, paint=stripe, half=1.15, high=.75, n=1, past=(0, 0)):
    """The beam on the ridge, in n pieces that follow it where it has given way."""
    x = np.linspace(o.x[0] - past[0], o.x[1] + past[1], n + 1); at = lambda q: (q, o.y, o.at(1, np.clip((q - o.x[0]) / (o.x[1] - o.x[0]), 0, 1), 1, -.35)[2])
    for a, e in zip(x, x[1:]): b.bar(at(a), at(e), [(-half - .25, 0), (half + .25, 0), (half, high + .35), (-half, high + .35)], paint, w=.15)
def burst(paint, holes, pale=rgb(206, 168, 122)):
    """Round holes (x, y, z, radius) that `pierce` has torn into a roof: here and there a splintered edge of fresh wood, and all round it soot."""
    def coat(c):
        paint(c)
        for *q, r in holes: d = np.linalg.norm(c.P - V(*q), axis=1) / r + .5 * (cloud(c.P, .35, 7, 2) - .5); k = .86 * step(1.95, 1.25, d); ash = step(.5, .66, cloud(c.P, .3, 21, 3)); c.lay(k, mix(np.broadcast_to(SOOT * 1.2, c.col.shape), rgb(132, 126, 120), .75 * ash)); c.bare = np.maximum(c.bare, .55 * k * ash); c.team = c.team * (1 - .5 * k); m = band(.74, 1.1, d, .06) * step(.42, .6, cloud(c.P, .5, 12, 2)); c.lay(.8 * m, pale); c.team = c.team * (1 - m); c.bare = np.maximum(c.bare, .6 * m)
    return coat if holes else paint
def purlins(b, o, holes, r=.32, gap=3.2, deep=.7, paint=None, seed=3, left=.6):
    """holes: (x, y, radius) in the roof's own place. left: how many of its beams still reach across."""
    g = np.random.default_rng(seed); bars = []; span = o.x[1] - o.x[0]
    for s in (1, -1):
        v = np.linspace(0, 1, 25)
        for x in np.arange(o.x[0] + gap / 2, o.x[1], gap):
            p = o.at(s, (x - o.x[0]) / span, v, -deep); k = [i for i, q in enumerate(p) if any(np.hypot(q[0] - hx, q[1] - hy) < hr * 1.05 for hx, hy, hr in holes)]
            if not k: continue
            a, e = p[max(k[0] - 2, 0)], p[min(k[-1] + 2, 24)]
            if g.uniform() > left: a, e = (a, e) if g.uniform() < .5 else (e, a); e = a + (e - a) * g.uniform(.25, .6) - V(0, 0, g.uniform(.3, 1.6))
            bars.append((a, e))
    bars and sticks(b, bars, r, paint if paint is not None else lacquer(rgb(104, 70, 50)), 4)


# ---------------------------------------------------------------- a fence after a blast
def trampled(b, path, high=9.8, z=1.1, gap=9., away=4., seed=1, bare=.16, most=2.4, flat=.45):
    """A fence of boards, torn and pressed down: at each post it has another height and leans another way, on what stands `away` behind it (to the left of the path) or over the edge of the yard, no further than `most`; so between two posts it hangs as a slanting, creased mat. bare: how many mats are gone; flat: how many posts lie nearly on the ground."""
    g = np.random.default_rng(seed); p = flatly(path); ends = []; PALE_, OLD = rgb(250, 220, 156) * 1.12, rgb(150, 118, 78) * 1.1
    def mat_(c): n = np.floor(c.a / .95); k = men.noise(np.c_[n, n * 0, n * 0] * 1., 1.3, seed); c.lay(c.all, mix(PALE_, OLD, step(.15, .9, k)), .9); joints(c, (.95, c.a, 0), dark=.5, wide=.2); blotch(c, 1.1, .8, .2, seed); ash = cloud(c.P, .16, seed + 4, 3); c.lay(.9 * step(.57, .65, ash), SOOT); c.bare = c.all * .65; c.lies -= .5 * step(.45, .6, ash); c.edge = c.edge * 0 + 9
    for a, e in zip(p, p[1:]):
        n = max(2, round(math.dist(a, e) / gap)); d = unit(e - a); inn = V(-d[1], d[0]); wide = math.dist(a, e) / n; M = np.eye(4); M[:3, :3] = np.stack([V(*d, 0), V(*inn, 0), V(0, 0, 1)], 1)
        up = np.where(g.uniform(0, 1, n + 1) < flat, g.uniform(.08, .3, n + 1), g.uniform(.5, 1., n + 1)); way = np.where(g.uniform(0, 1, n + 1) < .72, 1, -1); lean = np.clip(way * np.sqrt(1 - up ** 2) * high * .8, -most, away)
        for i in range(n + 1): q = a + d * wide * i; ends += [((*q, 0), (*(q + inn * lean[i]), z + high * up[i] + .5))] if up[i] > .4 else []
        for i in range(n):
            if g.uniform() < bare: continue
            cols, rows = 6, 4; u = np.linspace(0, 1, cols); t = np.linspace(0, 1, rows)[:, None]; sag = np.sin(u * np.pi) * g.uniform(.04, .22); tall = np.clip((up[i] + (up[i + 1] - up[i]) * u - sag) * g.uniform(.86, 1.08, cols), .06, 1.02); over = lean[i] + (lean[i + 1] - lean[i]) * u
            net = np.stack([np.broadcast_to(u * wide, (rows, cols)) + t * g.uniform(-.5, .5, cols), over * t ** .8 + g.uniform(-.34, .34, (rows, cols)) * (t > 0), high * tall * t + np.maximum(.1, .7 * (1 - tall)) * np.sin(t * np.pi) + g.uniform(-.25, .25, (rows, cols)) * (t > 0)], -1); net[..., 2] = np.maximum(net[..., 2], .1 * t); net[..., 2] -= .8 * (net[..., 1] < -1.3) * t
            M[:3, 3] = (*(a + d * wide * i), z); no = men.normals(net, False); b.add([grid(net + no * .1 * s, no * s) for s in (1, -1)], mat_, M.copy(), fine=1.15)
    sticks(b, ends, .45, WOOD * .55, 4)


# ---------------------------------------------------------------- steel
def girder(b, x, y, z, wide, bay=5., r=.34, paint=None, faces=(0, 1, 2, 3)):
    """Four legs about x, y from z[0] to z[1], wide = (along X, along Y), with crossed bars between them. faces: which of its sides have any (right, ahead, left, behind)."""
    w, d = wide[0] / 2, wide[1] / 2; q = [(x - w, y - d), (x + w, y - d), (x + w, y + d), (x - w, y + d)]; n = max(1, round((z[1] - z[0]) / bay)); h = np.linspace(*z, n + 1); paint = paint if paint is not None else steel(rgb(92, 100, 84), .3)
    sticks(b, [((*p, z[0]), (*p, z[1])) for p in q], r, paint, 4); sticks(b, [c for f in faces for a, e in [(q[f], q[(f + 1) % 4])] for i in range(n) for c in (((*(a if (i + f) % 2 else e), h[i]), (*(e if (i + f) % 2 else a), h[i + 1])),)], r * .72, paint, 3)
    sticks(b, [((*q[f], k), (*q[(f + 1) % 4], k)) for f in faces for k in h], r * .8, paint, 3)


# ---------------------------------------------------------------- the missile
def skyward(b, since, k=.6, up=(0, 0, 1.)):
    """All pieces from number `since` on (len(b.pieces) before they were made). What stands upright is dark in the sun of a match, since half of its light comes from above, and no paint is brighter than white: so its normals lean towards `up`."""
    for p in b.pieces[since:]:
        for sh in p.sheets: sh.normal = unit(np.asarray(sh.normal, float) + p.places[0][:3, :3].T @ V(*up) * k)
def missile(b, at, high=66.5, r=4.2, burnt=False, fins=(23, 157, -90), sky=.7):
    """It stands on its tail at `at`. burnt: after a fire, its tip black. fins: where it has any, in degrees; behind it, towards Y, is the arm that lifts it. sky: as k of `skyward`."""
    k, M, since = high / 66.5, put(at, UP), len(b.pieces); scar = lambda c, h: (c.lay(.85 * step(44, 60, h + 9 * (cloud(c.P, .3, 5, 3) - .5)), SOOT), c.lay(.7 * step(.5, .68, cloud(c.P, .16, 9, 3)), SOOT)) if burnt else None
    def skin(c):
        h, q = c.a / k, np.arctan2(c.c, c.b); c.lay(c.all, rgb(196, 200, 150), .55); blotch(c, 1.05, .93, .16, 4); c.lay(step(30.9, 31.1, h), rgb(255, 248, 222) * 1.12, .5)
        for lo, hi, colour in ((0, 4.8, rgb(112, 112, 104)), (18.9, 19.3, rgb(96, 100, 74)), (30.6, 31.3, rgb(84, 80, 70)), (44.6, 48.6, rgb(226, 48, 34)), (51.6, 52, rgb(120, 112, 100)), (56.6, 59.4, rgb(226, 48, 34))): c.lay(band(lo, hi, h, .07), colour, .5)
        for a in (-np.pi / 2, np.pi / 2): d = (q - a + np.pi) % (2 * np.pi) - np.pi; c.lay(step(.1, -.1, star(d * r, h - 25.2, 3.5)), rgb(214, 40, 28))
        c.glow = c.glow + V(1., .9, .68) * (.3 * np.exp(-((h - 16) / 26) ** 2))[:, None]      # by night lamps in the hall shine on it from below
        c.lies -= 1; c.lay(step(r * .72, r * .68, np.hypot(c.b, c.c)) * (h < 1.5), DARK * .6); scar(c, h)
    def flag_(c): army(c); c.col = c.col * V(1.6, 1.48, 1.36); c.lies -= 1; burnt and c.lay(.6 * step(.52, .66, cloud(c.P, .25, 9, 3)), SOOT)
    p = [(1.6, 0), (1.3, r * .7), (0, r * .74), (0, r * .88), (4.8, r * .94), (4.8, r), (31.2, r), (39, r * .82), (41.8, r * .64), (59., r * .64), (59.4, r * .69), (60.2, r * .68), (62.8, r * .46), (65, r * .2), (66.2, r * .07), (66.5, 0)]
    b.round([(h * k, q) for h, q in p], M, skin, 18, w=.16, fine=1.15); skyward(b, since, sky); since = len(b.pieces)
    b.round([(38.8 * k, r * .8), (38.8 * k, r * .88), (40.1 * k, r * .87), (41.6 * k, r * .68), (41.6 * k, r * .6)], M, flag_, 18, w=.1)
    for a in fins: b.add(solid([np.c_[o[:, 0], np.full(len(o), y), o[:, 1]] for o in [np.array([(r * .9, .6), (r * 2.13, -.05), (r * 2.13, 10.3 * k), (r * .97, 18. * k)])] for y in (-.38, .38)], .12), flag_, put(at, turned(('z', a))))
    skyward(b, since, 2.3 * sky, (.2, .6, 1))                             # the army's colour shines also where it stands in the shade: towards the sun of the game's maps
def warhead(b, at, r=2.25, high=18.4, burnt=False, lean=None, paint=OLIVE):
    """A short one that stands ready in the yard: the same colours."""
    def skin(c):
        h = c.a * 18.4 / high; c.lay(c.all, paint, .55); blotch(c, 1.07, .92, .3, 4); c.lay(step(9.6, 9.8, h), WHITE_ * 1.05, .5); [c.lay(band(lo, hi, h, .08), q, .5) for lo, hi, q in ((0, 2., COAL * 1.3), (5.4, 6.4, YELLOW), (8.6, 9.8, COAL * 1.2), (11.2, 12.5, LACQUER))]; c.lies += .95 * step(.3, .5, c.N[:, 2]) * step(9.4, 9.7, h)
        if burnt: c.lay(.9 * step(.4, .62, cloud(c.P, .2, 9, 3) + .03 * (h - 8)), SOOT)
    since = len(b.pieces); b.round([(0, 0), (0, r), (9.4, r), (9.7, r * .88), (12.6, r * .84), (15.6, r * .5), (17.6, r * .16), (18.4, 0)] if high == 18.4 else [(h * high / 18.4, q) for h, q in ((0, 0), (0, r), (9.4, r), (9.7, r * .88), (12.6, r * .84), (15.6, r * .5), (17.6, r * .16), (18.4, 0))], put(at, UP) if lean is None else lean, skin, 12, w=.12); lean is None and skyward(b, since, .45)
