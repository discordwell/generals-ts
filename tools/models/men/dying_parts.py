# What all have in common whom the game puts in the place of a man who burns or dies of poison: one soldier's body in plain clothes with few triangles, since many are seen at once and only for seconds, and over all that he is what he dies of: charred cloth that still glows at its seams, or a wet coat in the colour of that poison.
import kit, stage
from body import *
from gla_heroes_parts import sticks_before, sticks_behind, wrists

# make.py shows everybody walking, and these men have no walk: then they do what they do.
_pose = stage.Moves.pose
stage.Moves.pose = lambda s, name, t: _pose(s, name if name in s.all else name.split('/')[0] + '/stand', t)

# ---------------------------------------------------------------- fewer corners
def over(m, more, *names):
    """Paints more over these parts, or over all of them, when their own paint is done: more(c, name)."""
    for p in m.parts:
        if names and p.name not in names: continue
        def paint(c, old=p.paint, name=p.name): old(c); more(c, name)
        p.paint = paint
def lean(m, name, rows, cols=None):
    """A part with fewer corners. rows: so many are left, those without which its outline changes most; cols: which columns are left. The picture stays as it was, and its paint still counts all rows."""
    p = m.part(name); ku, kv, N = p.ku, p.kv, p.net; keep = list(range(len(N)))
    def lost(i): a, b, d = keep[i - 1], keep[i], keep[i + 1]; t = (ku[b] - ku[a]) / (ku[d] - ku[a]); return np.linalg.norm(N[b] - N[a] * (1 - t) - N[d] * t, axis=1).mean()
    while len(keep) > rows: del keep[1 + int(np.argmin([lost(i) for i in range(1, len(keep) - 1)]))]
    cols = list(range(N.shape[1])) if cols is None else cols; p.net, p.ku, p.kv = N[keep][:, cols], ku[keep], p.kv[cols]; old = p.paint; now = p.kv
    def paint(c): c.row = lambda i: ku[i]; c.rows = lambda i, j, soft=.006: band(ku[i], ku[j] if j < len(ku) else 2, c.u, soft); p.kv = kv; old(c); p.kv = now
    p.paint = paint; return p

HEADS = {'a': ('head', 'short hair', 'close-cropped, with a short beard')}          # CHOICES of all of them
def W_COAT(P):
    """The jacket goes with his back, and its hem with the thigh on its side as the trousers do below it: so no leg comes out above it, however he kneels or lies."""
    low = step(8.0, 6.7, Z(P)); left = step(-.7, .7, Y(P)); out = {k: x * (1 - low) for k, x in W_SPINE(P).items()}; out['leg_l'] = low * left; out['leg_r'] = low * (1 - left); return out
def body(rag=.16, wet=False, **look):
    """He has nothing with him but his clothes: a jacket that hangs over his trousers, and boots. rag: how ragged his hair is at its edge; wet: it hangs in strands."""
    kit.SIZE = 512; m = Man(**look); m.trunk(vest=False, shoulders=.14, belt=False); m.trousers(loose=1.06); m.boots(laced=False); m.neck(); m.sleeves(army=False, loose=1.1); m.hands(glove=False); wrists(m)
    FACE, FOOT = [0, 1, 3, 4, 6, 7, 8, 9, 10, 12, 13, 15], [0, 2, 3, 4, 5, 6, 7, 9]; N = m.part('sleeve').net; N[..., 2] -= .17 * step(2.3, 1.5, N[..., 1]) * step(11.2, 12.2, N[..., 2])          # his shoulders slope into the sleeves
    N[1:-1] = (N[:-2] + 2 * N[1:-1] + N[2:]) / 4          # an elbow without a sharp crease
    N = m.part('trouser').net; c = N.mean(1, keepdims=True); N[:] = c + (N - c) * (1 - .10 * step(6.7, 7.2, c[..., 2:])) * V(1, 1, 0) + (N - c) * V(0, 0, 1)          # slimmer where the jacket hangs over them
    p = m.body; N = p.net; N[12] = (N[11] + N[13]) / 2          # no ledge round his chest, where others have a plate, and none at the waist, where they have a belt
    for i in (5, 6, 7): N[i] = N[4] + (N[8] - N[4]) * (i - 4) / 4
    for i, (z, f, b, w) in enumerate([(7.20, .45, .55, 1.0), (6.90, 1.10, 1.18, 1.74), (7.46, 1.07, 1.17, 1.70)]): N[i] = ring((0, 0, z), f, b, w, w, 2.3, COLS)
    p.__init__(p.name, N, W_COAT, p.paint, fine=p.fine)
    lean(m, 'trunk', 12, [0, 2, 4, 5, 7, 9, 11, 13, 14, 16]); lean(m, 'trouser', 9, [0, 2, 3, 5, 6, 8, 9, 11]); lean(m, 'sleeve', 10, [0, 2, 3, 5, 6, 8, 9]); lean(m, 'shaft', 3, [0, 2, 3, 5, 7, 8]); lean(m, 'foot', 6, FOOT)
    lean(m, 'palm', 6, [0, 1, 3, 5, 7, 8, 10, 12]); lean(m, 'index', 4, [0, 2, 3, 5]); lean(m, 'thumb', 4, [0, 2, 3, 5])
    m.ears(); N = m.part('earlobe').net; q = N.reshape(-1, 3).mean(0); N[:2] = q + (N[:2] - q) * V(.62, 1, 1); N[-2:] = q + (N[-2:] - q) * V(.80, 1, 1)
    for name, thick, more in (('head1', .10, dict(eyes=True, beard=.2)), ('head2', .08, dict(eyes=False, beard=1.1, jaw=1.06))): m.only = 'a:' + name[-1]; m.head(name, skull=True, mood=2.2, **more); hair(m, name, thick, rag); gasps(m, name, more['eyes'])
    m.only = None; wet and locks(m, 'head1'); [lean(m, n, 13, FACE) for n in ('head1', 'head2')]; return m
def hairline(P, rag):
    """Above 0 where his hair grows, in units from its edge: higher over the brow than at the temples, in tufts by `rag`."""
    return P[..., 2] - 13.80 + .95 * step(.30, -.45, P[..., 0]) + rag * 2 * (noise(P * V(4, 4, 2), 1, 3) - .5)
def hair(m, name, thick, rag):
    """Hair that stands off his head and ends in an edge at brow, temples and nape."""
    p = m.part(name); N = p.net; on = step(-.10, .10, hairline(N, rag)) * (N[..., 2] > 12.7); d = unit(N - V(-.1, 0, 13.4)); N += d * ((thick + rag * .5 * (noise(N * V(3, 3, 3), 1, 6) - .4)) * on)[..., None]
    p.__init__(name, N, p.bones, p.paint, fine=p.fine, only=p.only)
    def paint(c, old=p.paint):
        old(c); L = m.look; up = step(-.10, .10, hairline(c.P, rag)) * (c.z > 12.7); c.lay(step(.0, .4, 1 - up) * step(13.5, 13.7, c.z), L['skin'], .7); a = np.arctan2(c.y, c.x) * 2.6; way = np.stack([np.cos(a), np.sin(a), .22 * c.z], -1); strand = noise(way * 2.2, 1, 8) * .6 + noise(way * 4.6, 1, 9) * .4          # combed by nobody, from the crown down
        c.lay(up, L['hair'] * (.72 + .75 * step(.40, .66, strand))[..., None], .9); c.H += .05 * up * (strand - .5); edge = np.exp(-((hairline(c.P, rag) + .10) / .09) ** 2) * (c.z > 12.6); c.col = c.col * (1 - .28 * edge)[..., None]
    p.paint = paint
def gasps(m, name, eyes):
    """He cannot breathe: his mouth stands open, his brow is drawn up over the nose; his eyes are wide (eyes), or he screws them up."""
    p = m.part(name); N = p.net; z = N[..., 2].copy(); a = np.abs(np.degrees(np.arctan2(N[..., 1], N[..., 0] + .02))); low = step(12.79, 12.73, z); N[..., 2] -= .15 * low; N[..., 0] -= .03 * low * step(60, 20, a); i = int(np.abs(z.mean(1) - 12.80).argmin()); N[i, :, 0] -= .26 * step(24, 12, a[i]) + .05 * step(40, 24, a[i]); N[i, :, 2] -= .07; N[i + 1, :, 2] -= .05
    p.__init__(name, N, p.bones, p.paint, fine=p.fine, only=p.only)
    def paint(c, old=p.paint):
        old(c); S = m.look['skin']; f, y = step(.05, .35, c.x), np.abs(c.y); r = np.hypot(y / .20, (c.z - 12.695) / .125); c.lay(f * band(12.50, 12.95, c.z, .03) * (1 - step(.30, .42, y)), S * .98, .7); c.H *= 1 - f * band(12.50, 12.95, c.z, .03); c.lay(f * .7 * np.exp(-((r - 1.22) / .20) ** 2), S * V(.84, .62, .58)); c.lay((1 - step(.84, 1.08, r)) * f, S * V(.17, .11, .11), .7)
        c.col = c.col * (1 - .40 * f * (np.exp(-((y - .07) / .028) ** 2) * band(13.44, 13.62, c.z, .03) + .7 * np.exp(-((c.z - 13.66 - .06 * np.cos(y * 9)) / .022) ** 2) * (y < .42)))[..., None]; c.H += .05 * f * np.exp(-((y - .14) / .07) ** 2 - ((c.z - 13.52) / .06) ** 2)
        if not eyes: c.col = c.col * (1 - .62 * f * band(.12, .50, y, .03) * np.maximum(np.exp(-((c.z - 13.32 + .10 * (y - .30)) / .026) ** 2), .55 * np.exp(-((c.z - 13.25 + .30 * (y - .34)) / .020) ** 2) * (y > .26)))[..., None]; c.H += .03 * f * np.exp(-((c.z - 13.37) / .05) ** 2 - ((y - .30) / .16) ** 2)
    p.paint = paint
#        from where, lowest point, how far it stands off at its tip
LOCKS = [(-44, 13.62, .05), (-14, 13.50, .09), (22, 13.66, .05), (52, 13.46, .06), (80, 13.02, .02), (-80, 12.96, .02), (114, 12.78, .03), (-116, 12.84, .03), (146, 12.44, .05), (179, 12.34, .08), (-149, 12.48, .05)]
def locks(m, name):
    """Wet strands that hang from the crown over brow, temples and nape; each ends in a point."""
    p = m.part(name); u, v = np.linspace(0, 1, 150), np.linspace(0, 1, 150, endpoint=False); G = p.at(u, v).reshape(-1, 3); th, c0 = np.degrees(np.arctan2(G[:, 1], G[:, 0] + .1)), V(-.1, 0, 13.3)
    def on(a, z): return G[(((th - a + 180) % 360 - 180) ** 2 / 400 + (G[:, 2] - z) ** 2 * 4).argmin()]
    for i, (a, low, off) in enumerate(LOCKS):
        N = []
        for t, w in ((0, 5), (.55, 12), (1, 1)): z = 14.24 + (low - 14.24) * t; N.append([(lambda q, k: q + unit(q - c0) * k)(on(a + e * w + 5 * t * (-1) ** i, z), (.02, .08, .02)[e + 1] * min(1, 3 * t) - .06 * (t == 0) + off * t ** 2) for e in (-1, 0, 1)])
        def paint(c): L = m.look['hair']; c.lay(c.all, L, .9); mid = np.exp(-((c.v - .5) / .20) ** 2); c.col = L * (.70 + .95 * mid * step(.05, .6, c.u))[..., None]; c.open = .5
        m.add(f'lock{i}', np.array(N), HEAD, paint, loop=False, fine=1.5, inside=(-.1, 0, 13.3), like='lock0' if i else None)
def torn(m):
    """Hem, cuffs and trouser legs hang in rags."""
    for name, i, k in (('sleeve', 1, .34), ('trouser', 2, -.42)): N = m.part(name).net; N[-2:, ::2, i] += k
    N = m.part('trunk').net; low = int(N[..., 2].mean(1).argmin()); N[low, ::2, 2] -= .22; N[low, 1::2, 2] += .12

# ---------------------------------------------------------------- poison
# Each poison has its own colour, as in the game: green, blue, violet. It is a sign that one reads from afar: get out of there. So it is as bright as the game's own, by night more than by day (the owner's film, 2027-01-02: half way there
# nobody found them): SHINES says how much of his own colour shines by night, and how much of that by day. Mouth, eyes and folds stay dark in it, so one still sees a man in his clothes.
SHINES = dict(green=(.20, .25), blue=(.35, .25), violet=(.35, .25))
#             in the folds        the coat itself     where light falls    where it lies thick
POISON = dict(green=(rgb(14, 66, 0), rgb(56, 142, 6), rgb(88, 184, 12), rgb(172, 222, 48)), blue=(rgb(6, 34, 140), rgb(12, 116, 208), rgb(38, 176, 246), rgb(132, 220, 252)), violet=(rgb(80, 0, 108), rgb(150, 14, 178), rgb(188, 30, 214), rgb(224, 108, 236)))
FORM, LIGHT = dict(green=.6, blue=.6, violet=.6), .5          # FORM: how much darker than the rest are his legs and what is turned away from the light. LIGHT: how much of its own colour it keeps in the shade
PACK = ('pack', 'pack-back', 'wall', 'loop', 'box')
def poisoned(m, colour):
    """A soft wet coat over all of him, in the colour of that poison: what was light below it is light, what was dark is dark. It lies thickest on head and shoulders and runs down from there over everything."""
    ramp, form = np.array(POISON[colour]), FORM[colour]
    def coat(c, name):
        head, hair_, pack, arm, y = name[:4] in ('head', 'earl'), name[:4] == 'lock', name in PACK, name in ('sleeve', 'palm', 'index', 'thumb'), np.abs(c.y)
        v = np.clip(c.col @ V(.3, .59, .11), 0, 1); up = (c.z - 13.2) / 1.2 if head else c.N[..., 2] * (.5 if arm else 1); high = step(6.5, 13.5, c.z); Q = c.P[..., [0, 2, 1]] if arm else c.P          # what runs down runs along a sleeve
        pool = step(.47 - .09 * high, .64 - .09 * high, cloud(c.P * V(1, 1, .42), .62, 41, 2) + .10 * up); crown = step(13.2, 14.3, c.z) * head; n = .62 * noise(Q * V(1, 1, .16), 1.55, 77) + .38 * noise(Q * V(1, 1, .22), 3.1, 78); light_, dark_ = step(.52, .66, n), step(.46, .30, n)          # it has run down over everything in streaks, over hem, trousers and boots: so nobody takes it for the colour of his clothes
        away = {'trouser': .7 * step(-.1, -.9, c.N[..., 1]), 'sleeve': .55 + .8 * step(.1, -.8, c.N[..., 2]) + .4 * step(3.4, 5.4, c.y), 'trunk': .25 + step(.55, .95, np.abs(c.N[..., 1])) * band(7.6, 11.5, c.z, .5), 'neck': .8}.get(name, 0.)
        k = (.06 + .74 * v if head else .20 + .44 * v) + .16 * pool + (.34 * light_ - .36 * dark_) * (.35 if head else 1) + .12 * step(-.1, .9, up) + (.16 + .03 * form) * crown + .08 * form * step(11.3, 12.1, c.z) * step(.3, .8, c.N[..., 2]) * (name in ('trunk', 'sleeve')) - .13 * form * away
        if name == 'trouser': k = k + .11 + .07 * step(5.2, 3.4, c.z) + .14 * light_          # as light as the jacket above, for it is one coat
        if name == 'trunk': k = k - .10 * dark_ * step(10.5, 8, c.z)
        if hair_: k = .24 + 1.15 * v
        if pack: rim = np.maximum(step(1.30, 1.44, y), step(13.40, 13.52, c.z)) * (name == 'pack'); k = .10 + .26 * v + .12 * pool + .62 * rim + .16 * light_ * (1 - rim)          # a step darker than he is, its edges light: so box, head and arms are three things from above
        if name[:5] == 'strap': k = .04 + .10 * pool
        if name == 'wire': k = .66
        c.col = np.stack([np.interp(k, [.10, .42, .74, 1.10], ramp[:, i]) for i in range(3)], -1); c.H = (.45 if head else .26) * c.H + .05 * pool + .04 * light_; c.rough = np.full_like(c.rough, .45); c.team[:] = 0; c.open = .75          # it fills the folds, and light goes through it
        if head: c.col = c.col * (.30 + .70 * step(.04, .24, v))[..., None]          # mouth and eyes stay dark
        if not head and min(c.h, c.w) > 24: c.col = kit.blur(c.col, 1.3)          # wet and soft, and a smaller picture
        bright = np.clip(c.col @ V(.3, .59, .11), 0, 1); c.glow = c.col * (LIGHT * (1 - np.minimum(kit.DEPTH[0] + kit.DEPTH[1] * bright, 1)))[..., None]          # kit.depth makes dark cloth darker; a poison keeps its colour
    over(m, coat); return m
W_PACK = chain(('hips',), ('spine', Z, 8.2, 9.3), ('pack', Z, 9.4, 10.7))          # a pack of cloth: its lower half bends with his back
def worn(m, first):
    """The pack lies on him, whatever he does: it bends with his back, and its side wall goes on into his jacket, so that no light comes between them. first: the number of its first part."""
    for p in m.parts[first:]:
        if p.name == 'wire': continue          # he has another one
        p.net[..., 0] += .20; p.bones = W_PACK if p.name in ('pack', 'pack-back') else stuck(W_PACK, p.net.reshape(-1, 3).mean(0))
    N = m.part('pack-back').net; N[1, 1, 0] -= .25; low, high = N[..., 2].min(), N[..., 2].max() - .5; w = N[..., 1].max() - .03; at = lambda z: float(np.interp(z, N[:, 0, 2], N[:, 0, 0]))
    R = [(-w, low + .04), (0, low + .04), (w, low + .04), (w, 10.0), (w, 10.9), (w * .96, 11.7), (w * .8, high - .9), (0, high - .9), (-w * .8, high - .9), (-w * .96, 11.7), (-w, 10.9), (-w, 10.0)]
    def on_him(y, z): z = min(z, 11.5); q = m.body.near(V(-2.2, y * .84, z))[0]; return q + V(.20, 0, 0)
    both = lambda P: {k: np.where(P[:, 0] < -.97, W_PACK(P).get(k, 0.), W_COAT(P).get(k, 0.)) for k in ('hips', 'spine', 'pack', 'chest', 'neck', 'leg_l', 'leg_r')}
    m.add('wall', np.array([[(min(at(z) - .03, -1.0), y, z) for y, z in R], [on_him(y, z) for y, z in R]]), both, plain(V(.2, .2, .2)), flat=3, fine=.5)
def shoulder_straps(m, y=.96, width=.36):
    """From the block before his chest over each shoulder into the pack: they lie on jacket and sleeve, whichever is higher."""
    G = np.concatenate([p.at(np.linspace(0, 1, 90), np.linspace(0, 1, 90, endpoint=False)).reshape(-1, 3) for p in (m.body, m.part('sleeve'))]); c = V(-.05, y, 11.0); a = np.radians([-14, 14, 42, 66, 90, 114, 138, 160]); N = []
    for q in a:
        row = []
        for e in (-1, 0, 1): g = G[np.abs(G[:, 1] - y - e * width / 2) < .09] - c; w = np.arctan2(g[:, 2], g[:, 0]); r = np.hypot(g[:, 0], g[:, 2])[np.abs(w - q) < .12].max() + (.07 if e == 0 else .02); row.append(c + V(r * math.cos(q), e * width / 2, r * math.sin(q)))
        N.append(row)
    N[-1] = [p + V(-.35, 0, -.1) for p in N[-1]]; N[0] = [p + V(-.02, 0, -.25) for p in N[0]]
    def on(P): t, k = .45 * step(11.3, 12.0, Z(P)), step(-1.05, -1.40, X(P)); return {'chest': (1 - t) * (1 - k), 'shoulder_l': t * (1 - k), 'pack': k}          # what is sewn to the pack goes with it
    m.add('strap', np.array(N), on, plain(V(.2, .2, .2)), loop=False, both=True, fine=.8, inside=(0, y, 11))
    mid = np.array(N)[:, 1]; out = unit(mid - c) * V(1, 0, 1); x = np.linspace(0, 1, len(mid)); way = mid + out * .07 + np.outer(.11 * np.sin(np.pi * x), V(0, 1, 0)); way[0] += V(.20, 0, .06); way[1] += out[1] * .08          # the wire from the pack to the block lies on his left strap in one easy bend, goes with it, and hangs free only for the last hand's breadth
    m.add('wire', pipe(way[::-1], [.055] * len(way), 3, up=(0, 1, 0)), on, plain(V(.2, .2, .2)), fine=.5)
def gas_man(colour, pack=False):
    """Who dies of poison. colour: a word of POISON; pack: with the explosives of a terrorist."""
    grey = lambda x: V(x, x, x); m = body(wet=True, cloth=(grey(.56),) * 3, web=grey(.26), leather=grey(.44), sole=grey(.14), skin=grey(.80), hair=grey(.24))
    if pack:
        sticks_before(m); first = len(m.parts); sticks_behind(m, low=9.15, lean=.05, roof=1.05); worn(m, first)
        m.parts = [p for p in m.parts if p.name not in ('wire', 'fuse', 'socket', 'plug', 'pad', 'strap', 'strap2', 'strap-back', 'strap2-back')]; shoulder_straps(m)
        m.parts = [p for p in m.parts if p.name != 'box']; m.part('head2').like = 'head1'          # his box is a faint patch below the coat, and both heads share one picture: he has to stay a small file
        for i in range(4): lean(m, f'front{i}', 4, [0, 2, 3, 5]); lean(m, f'back{i}', 4, [0, 2, 3, 5])
    return poisoned(m, colour)

# ---------------------------------------------------------------- fire
def seams(c, name):
    """How far each point is from the nearest seam or edge of his clothes."""
    y, z = np.abs(c.y), c.z
    if name == 'trunk': return np.minimum.reduce([np.where(c.x > 0, y, 9), np.abs(z - 9.1), np.abs(c.s - c.p.lu * c.row(2)), np.abs(z - 12.2) + .12])
    if name == 'sleeve': return np.minimum.reduce([np.abs(c.y - 1.5) + .08, c.p.lu - c.s - .15, np.where(c.x < -.1, np.abs(c.z - 11.45), 9)])
    if name == 'trouser': return np.minimum(np.abs((c.v - .75) * c.p.lv), np.abs(c.p.lu - c.s - .15))
    if name == 'foot': return np.abs(z - .34) + .12
    return np.full(c.u.shape, 9.)
RAG = .34
def charred(m):
    """Cloth burnt to dull black, grey with ash where it lies above, a little brown where the fire has not come to yet. Only its seams, its edges and the rims of the burnt patches still glow, in thin broken lines; his boots at sole and toe."""
    def burnt(c, name):
        v = np.clip(c.col @ V(.3, .59, .11), 0, 1); bare = name[:4] in ('head', 'neck', 'palm', 'inde', 'thum', 'earl'); seam_ = seams(c, name); up = c.N[..., 2] * (.7 if name == 'sleeve' else 1); boot = name in ('foot', 'shaft'); n = cloud(c.P, .5, 51, 2) + .16 * step(.1, .8, seam_) - .16
        left = step(.52, .64, n) * (not bare) * (not boot); col = mix(np.broadcast_to(rgb(42, 38, 41), c.P.shape), rgb(113, 66, 44), .8 * left); col = mix(col, rgb(138, 134, 136), .60 * (1 - left) * step(.42, .64, cloud(c.P, 1.5, 23, 2)) * step(-.1, .8, up)); col = mix(col, rgb(40, 35, 33), .8 * boot)
        y = np.abs(c.y); smear = step(.40, .66, cloud(c.P * V(1, 1, .7), 2.3, 62, 2)); soot = .18 + .52 * smear + .25 * step(.35, .75, y) if name[:4] in ('head', 'earl') else .50 + .30 * smear if name == 'neck' else .55 + .45 * np.maximum(smear, step(6.7, 7.4, c.y)); skin = mix(np.broadcast_to(rgb(206, 146, 110), c.P.shape), rgb(66, 50, 42), np.clip(soot, 0, .92))          # no wound: soot, as on the cloth, thickest on his fingers
        face = np.clip(v / .62, .25, 1.25) if name[:4] == 'head' else .5 + .9 * v; c.col = (skin if bare else col) * np.broadcast_to(face, v.shape)[..., None]; c.H = .8 * c.H + .04 * left; c.rough = np.ones_like(c.rough); c.team[:] = 0
        sparks = step(.46, .62, noise(c.P, 2.4, 88)) * step(.38, .52, noise(c.P, .9, 89)); line = np.maximum(np.exp(-(seam_ / .070) ** 2), .9 * np.exp(-((n - .52) / .015) ** 2) * (not bare) * (not boot)) * sparks; halo = np.maximum(np.exp(-(seam_ / .17) ** 2), .7 * np.exp(-((n - .52) / .042) ** 2) * (not bare) * (not boot)) * sparks
        c.glow += line[..., None] * rgb(255, 150, 52) + halo[..., None] * rgb(140, 40, 8); c.open = max(c.open, .25)
        if boot: toe = step(1.35, 1.85, c.x) * (name == 'foot'); edge = np.exp(-((c.z - .10) / .16) ** 2) + .55 * toe * np.exp(-((c.z - .42) / .22) ** 2); live = .45 + .55 * step(.38, .62, cloud(c.P, 1.5, 33, 2)); live = live * (1 - step(.4, .8, -c.N[..., 2]) * (1 - step(.52, .66, noise(c.P, 2.2, 35)))); c.glow += (edge * live)[..., None] * rgb(246, 104, 26)          # it came up from the ground: there he still burns
        if name == 'trouser': c.glow += (np.exp(-((c.p.lu - c.s) / .22) ** 2) * (.25 + .75 * step(.40, .62, cloud(c.P, 1.6, 34, 2))))[..., None] * rgb(236, 92, 20)
        if name[:4] == 'head':          # his hair is singed: black tufts, ash on their tips, and where the fire has eaten into it an edge that still glows
            d = hairline(c.P, RAG); up = step(-.06, .06, d) * (c.z > 12.7); tuft = cloud(c.P * V(1, 1, .5), 3.4, 15, 2); c.lay(up, mix(np.broadcast_to(rgb(36, 32, 35), c.P.shape), rgb(112, 110, 116), .55 * step(.50, .70, tuft) * step(14.34, 14.05, c.z)), .95); c.H += up * .10 * (tuft - .5)
            live = step(.50, .64, noise(c.P, 2.4, 27)) * (c.z > 12.9); c.glow += (np.exp(-((d - .04) / .035) ** 2) * live)[..., None] * rgb(226, 104, 30) + (up * step(.70, .80, noise(c.P * V(1, 1, .5), 5.5, 91)) * step(14.44, 14.20, c.z))[..., None] * rgb(130, 50, 12)
    over(m, burnt); return m
def burning_man(): m = body(RAG); torn(m); return charred(m)
