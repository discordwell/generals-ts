# What Jarmen Kell, the terrorist and the toxin rebel have that others have not: a turban, cloth over head and nape, a long beard, a cloak with a shawl and its loose ends, lean sleeves, sticks of explosive in block and pack, a gas mask, canisters with pipes, a tube that throws poison, an old rifle with brass. Functions that take the man, as in body.py.
from body import *
from weapons import gunmetal

def over(m, name, more):
    """Paints something over what a part has already."""
    p = m.part(name); before = p.paint
    def paint(c): before(c); more(c)
    p.paint = paint; return p
def dyed(m, name, colours):
    """A part out of cloth of its own colours (base, light, dark), not those of all his cloth."""
    p = m.part(name); old = p.paint
    def paint(c): keep, m.look['cloth'] = m.look['cloth'], colours; old(c); m.look['cloth'] = keep
    p.paint = paint; return p
def sided(f):
    """Weights said for his left side, for a piece that lies over both."""
    def w(P):
        left = Y(P) > 0; out = {}
        for k, x in f(P * V(1, 0, 1) + V(0, 1, 0) * np.abs(P)).items():
            x = np.broadcast_to(x, len(P))
            if k.endswith('_l'): out[k] = out.get(k, 0) + x * left; out[k[:-2] + '_r'] = out.get(k[:-2] + '_r', 0) + x * ~left
            else: out[k] = out.get(k, 0) + x
        return out
    return w

# ---------------------------------------------------------------- on his head
def turban(m, colour, name='turban', seed=3, size=1.):
    """A long cloth wound round the head in three turns, one aslant over the other, in their middle the round crown; close over the brow, so that an eye gets behind a telescope."""
    a = np.array(m.DOME); cs, sn = np.cos(np.radians(a)), np.sin(np.radians(a)); R = []
    #     z     wide  tilt to a side, higher before
    for z, k, t, f in [(13.62, .84, 0, .08), (13.49, 1.00, .07, .14), (13.58, 1.15, .14, .17), (13.80, 1.19, .16, .17), (13.97, 1.10, .02, .14), (14.05, 1.19, -.18, .13), (14.27, 1.15, -.17, .08), (14.42, .98, -.08, .05), (14.43, .80, -.02, .04), (14.58, .74, 0, .02), (14.74, .50, 0, 0), (14.80, .22, 0, 0), (14.81, 0, 0, 0)]:
        P = ring((-.10, 0, 0), .88 * k * size, 1.08 * k * size, .95 * k * size, .95 * k * size, 2.1, m.DOME); P[:, 2] = z + t * sn + f * cs - .07 * np.clip(-cs, 0, 1) * (z < 13.9); R.append(P)
    def paint(c):
        t = c.v * 2 * np.pi; c.lay(c.all, colour[0], .95); c.col = mix(c.col, colour[1], .6 * cloud(c.P * V(1, 1, 2), 1.0, seed, 2)); i = np.interp(c.u, c.p.ku, np.arange(len(c.p.ku)))
        for k in range(7): w = .10 * np.sin(t * (1 if k % 2 else -1) + k); d = (i - 1.6 - k * .98 - w * 4) * .15; c.H += .030 * (np.exp(-((d - .05) / .055) ** 2) - .8 * np.exp(-((d + .02) / .035) ** 2)); c.col = c.col * (1 - .10 * np.exp(-((d + .02) / .03) ** 2))[..., None]
        for q in (4, 8): c.col = c.col * (1 - .38 * np.exp(-((i - q) / .5) ** 2))[..., None]
    return m.add(name, np.array(R), HEAD, paint, fine=1.3)
def nape(m, colour, name='nape', front=52, tucked=True, wide=1., seed=4):
    """The cloth that falls from the head over ears and nape; front: how far round it leaves the face open. tucked: it goes into what lies round the neck, else it lies on the shoulders."""
    a = np.radians(np.r_[np.linspace(front, 150, 6), 180, 360 - np.linspace(front, 150, 6)[::-1]]); cs, sn = np.cos(a), np.sin(a); R = []
    for i, (z, f, b, w, wave) in enumerate([(13.75, .88, .98, .88, 0), (13.35, .98, 1.05, .93, .01), (12.95, .96, 1.04, .94, .02)] + ([(12.60, .84, .92, .84, .02), (12.25, .66, .76, .70, .02)] if tucked else [(12.45, .92, 1.12, 1.0, .03), (11.9, .94, 1.28, 1.16, .04)])):
        k = 1 + wave * np.cos(a * 7 + .6 * i); R.append(np.stack([-.06 + np.where(cs > 0, f, b) * cs * k, w * wide * sn * k, z + .06 * cs - .14 * (i == 4 and not tucked) * np.abs(sn)], 1))
    def paint(c):
        c.lay(c.all, colour[0], .95); c.col = mix(c.col, colour[1], .6 * cloud(c.P, 1.1, seed, 2)); c.H += .05 * step(.1, .7, c.u) * np.sin(c.v * 38 + 1.1 * np.sin(c.s * 2)); drape(c, .04, .9, (1, 1, .4), seed); c.open = .1
    return m.add(name, np.array(R), chain(('chest',), ('neck', Z, 11.8, 12.4), ('head', Z, 12.3, 12.95)), paint, loop=False, fine=1.1, inside=(0, 0, 12.9))

def head_cloth(m, colour, name='headcloth', seed=5, top=14.72):
    """One plain cloth laid over the head, open before the face, that falls in long folds over nape and shoulders."""
    a = np.array([-180, -152, -126, -102, -80, -58, -43, -20, 0, 20, 43, 58, 80, 102, 126, 152]); s_ = np.abs(a); q = np.radians(a); cs, sn = np.cos(q), np.sin(q); R = []
    rim = np.interp(s_, [0, 20, 43, 58, 80, 102, 126, 152, 180], [13.68, 13.64, 13.34, 12.62, 12.16, 12.02, 11.84, 11.62, 11.56]); wave = lambda z: 1 + .05 * step(13.2, 12.0, z) * np.cos(q * 8)
    for t, tuck in [(.02, .90), (0, 1.), (.15, 1.), (.30, 1.), (.45, 1.), (.60, 1.), (.74, 1.), (.86, 1.), (.95, 1.), (1., 1.)]:
        z = rim + (top - rim) * t; side = np.interp(z, [11.6, 12.0, 12.3, 12.7, 13.1, 13.5, 13.9, 14.2, 14.45, 14.62, 14.7, 14.72], [1.62, 1.48, 1.30, 1.10, 1.04, 1.05, 1.04, .97, .78, .50, .26, 0]); back = np.interp(z, [11.5, 12.2, 12.7, 13.3, 13.9, 14.2, 14.45, 14.62, 14.7, 14.72], [1.14, 1.10, 1.04, 1.03, 1.02, .97, .78, .50, .26, 0])
        front = np.minimum(side, 1.10); k = tuck * wave(z) * (t < 1); R.append(np.stack([-.07 + np.where(cs > 0, front, 1.06 * back) * cs * k, .92 * side * sn * k, z + .04 * (1 - t) * (s_ < 50)], 1))
    def paint(c):
        c.lay(c.all, colour[0], .95); c.col = mix(c.col, colour[1], .6 * cloud(c.P * V(1, 1, .6), .8, seed, 2)); t = c.v * 2 * np.pi; low = step(13.9, 12.4, c.z); c.H += .10 * low * np.cos(t * 8 + .5 * np.sin(c.z * 1.1)) * step(.25, .8, 1 - np.cos(t)); c.col = c.col * (1 - .10 * low * step(.2, 1, -np.cos(t * 8 + .5 * np.sin(c.z * 1.1))))[..., None]; drape(c, .03, .7, (1, 1, .5), seed); seam(c, c.s - c.p.lu * c.row(1) - .14, .03, .025, .12); c.open = .1
    return m.add(name, np.array(R), sided(chain(('chest',), ('neck', Z, 11.9, 12.5), ('head', Z, 12.4, 13.1))), paint, fine=1.1)
def long_beard(m, colour, name='beard', long=1.):
    """A full beard to the collar with a moustache over the mouth, in strands."""
    face = np.array([(.57, 0), (.50, .28), (.45, .43), (.31, .58), (.04, .69)]); out = unit(face * V(1, .8)); R = []
    for off, wide, z in [(-.05, 1., (12.96, 12.95, 13.00, 13.08, 13.30)), (.08, 1., (12.90, 12.89, 12.92, 12.98, 13.14)), (.14, 1., (12.74, 12.74, 12.76, 12.80, 12.90)), (.18, .93, (12.52, 12.52, 12.54, 12.58, 12.66)), (.18, .78, (12.28, 12.29, 12.33, 12.40, 12.48)), (.12, .52, (12.06, 12.09, 12.18, 12.29, 12.40)), (-.18, .36, (12.14, 12.16, 12.22, 12.32, 12.42))]:
        half = np.c_[(face + out * off) * V(1, wide), 12.9 + (np.array(z) - 12.9) * (long if off > .1 or off < -.1 else 1)]; R.append(np.r_[half[::-1], half[1:] * V(1, -1, 1)])
    def paint(c):
        y = np.abs(c.y); a = np.arctan2(c.y, c.x + .25); hair = .5 + .5 * np.sin(a * 46 + 5 * noise(c.P * V(1, 1, 1.2), 2.2, 5) + 2 * np.sin(c.z * 5)); n = cloud(c.P * V(2, 2, .8), 1.6, 9, 2); c.lay(c.all, colour, .95); c.col = c.col * (.82 + .06 * hair + .38 * n)[..., None]; c.H += .009 * hair; c.open = .35
        lip = 12.845 - .30 * y ** 1.6; d = c.z - lip; on = (c.x > .2) * (1 - step(.34, .46, y)); c.H += .05 * on * step(0, .05, d); c.col = c.col * (1 - .45 * on * np.exp(-((d + .015) / .022) ** 2) * (1 - step(.18, .34, y)) - .12 * on * np.exp(-((d + .05) / .05) ** 2))[..., None]; c.col = c.col * (1 - .10 * on * step(.03, .0, y) * step(0, .03, d))[..., None]
    return m.add(name, np.array(R), HEAD, paint, loop=False, fine=1.7, inside=(-.3, 0, 12.7))

# ---------------------------------------------------------------- over his shoulders
def sheet_of(paths, n, start=None, part=1.):
    """A net out of paths that run down a cloth side by side, n points on each at even distances. start: how far along each begins, since what is above is hidden; part: how much of each."""
    N = []
    for i, p in enumerate(paths): p = np.array(p, float); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; q = np.linspace(0 if start is None else start[i], s[-1] * part, n); N.append(np.stack([np.interp(q, s, p[:, k]) for k in range(3)], 1))
    return np.array(N).transpose(1, 0, 2)
def W_OVER(P):
    """What lies over chest and shoulders: on the arm it goes as the sleeve below it does, else with the spine."""
    a = step(.9, 1.9, Y(P) + .7 * (Z(P) - 11.6)) * step(-1.5, -.9, X(P)); out = {k: x * (1 - a) for k, x in W_SPINE(P).items()}
    for k, x in W_ARM(P).items(): out[k] = out.get(k, 0) + x * a
    return out
def W_CLOAK(P):
    """Over the shoulders as `W_OVER`; below the hips each half goes with its leg."""
    d = .85 * step(8.1, 6.2, Z(P)); s = step(-.7, .7, Y(P)); out = {k: x * (1 - d) for k, x in sided(W_OVER)(P).items()}; out['leg_l'] = out.get('leg_l', 0) + d * s; out['leg_r'] = out.get('leg_r', 0) + d * (1 - s); return out
def outward(N, inside, loop):
    """The direction away from him at each point of a net."""
    n = normals(N, loop); return n * np.sign((n * (N - V(*inside))).sum(-1).mean())
def cloak(m, colour, to=5.6, name='cloak', seed=12, below=(.16, .12, .02)):
    """below: how much closer its first rows lie, where a shawl covers it. Over shoulders and back: before him open, on the arms to above the elbow, behind it gets narrower down to `to`. colour: above, below, and a lighter one in large clouds."""
    half = [[(.36, .46, 12.20), (.58, .96, 11.98), (.72, 1.46, 11.76), (.78, 2.08, 11.62)],
            [(.18, .54, 12.28), (.34, 1.10, 12.18), (.42, 1.74, 11.97), (.42, 2.56, 11.94)],
            [(-.08, .58, 12.32), (-.06, 1.15, 12.40), (-.06, 1.85, 12.36), (-.06, 2.85, 12.20)],
            [(-.30, .54, 12.32), (-.54, 1.08, 12.20), (-.76, 1.72, 11.96), (-.92, 2.60, 11.60)],
            [(-.44, .46, 12.32), (-.86, .96, 12.06), (-1.18, 1.50, 11.50), (-1.30, 1.98, 10.70), (-1.34, 2.08, 9.70)],
            [(-.52, .34, 12.32), (-1.02, .72, 12.00), (-1.32, 1.16, 11.30), (-1.40, 1.66, 9.9), (-1.48, 1.90, 8.4), (-1.62, 1.92, to + 1.0)],
            [(-.56, .18, 12.32), (-1.12, .38, 11.96), (-1.38, .62, 11.20), (-1.44, .88, 9.6), (-1.56, 1.00, 7.8), (-1.76, 1.06, to + .22)],
            [(-.58, .0, 12.32), (-1.16, 0, 11.94), (-1.40, 0, 11.15), (-1.46, 0, 9.6), (-1.60, 0, 7.8), (-1.78, 0, to)]]
    s = [.85, .95, 1.05, .95, .9, .95, 1.0, 1.05]; N = sheet_of(half + [[(x, -y, z) for x, y, z in p] for p in half[-2::-1]], 8, s + s[-2::-1]); u = np.linspace(0, 1, 8)[:, None]; N[:3] -= outward(N, (-.1, 0, 10.5), False)[:3] * V(*below)[:, None, None]; j = np.arange(15)[None]; N[..., 0] += .07 * u * np.cos(j * np.pi) * (np.abs(j - 7) < 4)
    def paint(c):
        c.lay(c.all, colour[0], .95); c.col = mix(c.col, colour[1], step(10.6, 7.6, c.z)); c.col = mix(c.col, colour[2], .35 * step(.35, .75, cloud(c.P, .9, seed, 2))); c.H += .06 * step(.1, .8, c.u) * np.sin(c.v * 46 + 1.4 * np.sin(c.s * 1.1)); drape(c, .05, .8, (1, 1, .4), seed); d = c.p.lu - c.s; seam(c, d - .16, .035, .03, .12)
    return m.add(name, N, W_CLOAK, paint, loop=False, fine=.95, inside=(0, 0, 10.5))
def shawl(m, name='shawl', colour=None, seed=8, long=.52, cols=20):
    """A cloth round the neck and over both shoulders, its point before him, its hem turned in; without a colour it has the army's."""
    half = [[(-.84, 0, 12.66), (-1.16, 0, 12.24), (-1.42, 0, 11.70), (-1.56, 0, 10.85)], [(-.76, .34, 12.66), (-1.10, .56, 12.26), (-1.36, .76, 11.72), (-1.50, .98, 10.95)], [(-.50, .64, 12.66), (-.86, 1.02, 12.42), (-1.16, 1.46, 12.02), (-1.34, 1.86, 11.25)], [(-.10, .78, 12.64), (-.10, 1.22, 12.58), (-.14, 1.76, 12.56), (-.20, 2.34, 12.46)],
            [(.28, .66, 12.52), (.56, 1.08, 12.36), (.84, 1.56, 12.12), (1.02, 2.02, 11.70)], [(.50, .42, 12.36), (.90, .70, 12.02), (1.16, .98, 11.58), (1.30, 1.22, 11.00)], [(.60, .18, 12.30), (1.0, .30, 11.90), (1.26, .40, 11.30), (1.36, .46, 10.55)], [(.62, 0, 12.28), (1.04, 0, 11.84), (1.32, 0, 11.18), (1.42, 0, 10.30)]]
    N = sheet_of(half + [[(x, -y, z) for x, y, z in p] for p in half[-2:0:-1]], 5, part=long); k = knots(N.transpose(1, 0, 2), True)[0]; N = curve(k, N.transpose(1, 0, 2), np.arange(cols) / cols, True).transpose(1, 0, 2); n = outward(N, (-.06, 0, 11.2), True); u = np.linspace(0, 1, 5)[:, None, None]
    t = np.arange(cols) / cols * 2 * np.pi; N = N + n * (.04 + .05 * u + .05 * u * np.cos(t * 5 + 1.)[None, :, None]); top = N[0]
    N = np.concatenate([[top * V(.84, .84, 1) - V(0, 0, .10), top * V(.92, .92, 1) + V(0, 0, .05), top * V(1.06, 1.06, 1)], N[1:], N[-1:] - n[-1:] * .05 + unit(N[-1:] - N[-2:-1]) * .05, N[-1:] - n[-1:] * .15 - unit(N[-1:] - N[-2:-1]) * .06])
    def paint(c):
        c.lay(c.all, ARMY if colour is None else colour[0], .95, team=colour is None); t = c.v * 2 * np.pi; c.H += .03 * step(.2, .9, c.u) * np.sin(t * 8 + 1.2 * np.sin(c.s * 2.)); folds(c, c.p.lu * .40, .7, 9, .038, .18, 1.7, (-.35, .35), seed=seed); drape(c, .03, .8, (1, 1, 1), seed); seam(c, c.s - c.p.lu * c.row(6) + .17, .03, .025, .10)
    return m.add(name, N, sided(W_OVER), paint, fine=1.05)
def scarf_ends(m, name='scarf-end', colour=None, paths=([(-.96, .30, 12.60), (-1.40, .44, 12.14), (-1.60, .62, 11.3), (-1.72, .80, 10.3), (-1.88, .92, 9.3), (-2.20, 1.06, 8.5)], [(-.96, .16, 12.60), (-1.42, .14, 12.08), (-1.62, .10, 11.4), (-1.84, .06, 10.8)]), wide=(.16, .25, .29, .31, .34, .36)):
    """The loose ends of the shawl, which hang down over his back and stand off a little below."""
    for i, path in enumerate(paths):
        n = len(path); N = pipe(path, [(w, .05) for w in wide[:n - 1] + wide[-1:]], 6, up=(-1, 0, 0), close=(False, False)); N[..., 0] += .05 * np.cos((N[..., 1] - N[..., 1].mean(1, keepdims=True)) * 7 + np.arange(n)[:, None]); N[-1, :, 2] += .5 * (N[-1, :, 1] - N[-1, :, 1].mean())
        def paint(c): c.lay(c.all, ARMY if colour is None else colour, .95, team=colour is None); c.H += .03 * np.sin(c.t * 9 + .8 * np.sin(c.s * 1.5)); drape(c, .03, .9, (1, 1, .5), 6); seam(c, c.p.lu - c.s - .16, .03, .025, .12)
        m.add(f'{name}{i}', N, W_CLOAK, paint, fine=.95)

# ---------------------------------------------------------------- arms and legs
def sleeves_to(m, until, flare=.05, below=None, thin=.40, **k):
    """Sleeves that end wide and open at `until`. below: up to there something lies over them, and they are thinner."""
    p = m.sleeves(until=until, army=False, **k); net = p.net[:-5]; c = net.mean(1, keepdims=True); y = c[..., 1:2]; end = lambda dy, r: net[-1:] + (net[-1:] - c[-1:]) * r + V(0, dy, 0)
    if below: net = c + (net - c) * (1 - thin * step(below + .4, below - .2, y) * step(1.0, 1.4, y))
    p.__init__(p.name, np.concatenate([net, end(.20, flare), end(.26, flare - .08), end(.10, flare - .22)]), p.bones, p.paint, both=True, fine=p.fine, only=p.only); return p
def slimmer(p, arm=.86, shoulder=.90, calm=.7):
    """A sleeve that lies close on a lean arm, without rings that stand out. calm: how much of the folds in its outline goes."""
    net = p.net; c = net.mean(1, keepdims=True); d = net - c; y = c[..., 1:2]; r = d.copy(); r[1:-1] = (d[:-2] + 2 * d[1:-1] + d[2:]) / 4; r[:2] = d[:2]; r[-2:] = d[-2:]; on = step(1.2, 1.7, y); net = c + (d + (r - d) * calm * on) * (1 - (1 - shoulder) * on * step(3.2, 2.4, y) - (1 - arm) * step(2.4, 3.2, y) * step(5.75, 5.35, y))
    p.__init__(p.name, net, p.bones, p.paint, both=True, fine=p.fine, only=p.only); return p
def wrists(m, k=.74):
    """Without gloves the hand begins thinner, so that it stays inside a long sleeve."""
    N = m.part('palm').net; c = N[:2].mean(1, keepdims=True); N[:2] = c + (N[:2] - c) * k
def bracers(arm, leather, cloth):
    """On bare lower arms: leather from below the elbow, strips of pale cloth wound round the wrist."""
    bare = arm.paint
    def paint(c):
        bare(c); on = band(4.40, 5.96, c.y, .02); c.H *= 1 - on; c.lay(band(4.40, 5.30, c.y, .02), leather, .85, .05); [c.lay(band(q - .05, q + .05, c.y, .015), leather * .72, .8, .02) for q in (4.62, 5.06)]
        c.lay(band(5.22, 5.96, c.y, .02), cloth, .95, .06); d = (c.y + c.v * .24) % .24; w = band(5.22, 5.96, c.y, .02); c.H += w * .03 * step(0, .06, d); c.col = c.col * (1 - w * .14 * np.exp(-(d / .03) ** 2))[..., None]
    arm.paint = paint
def wound_legs(m, z0, z1, colour=None, slope=.5, thick=.05, width=.5, down=1.):
    """Strips of cloth wound round the legs between two heights; without a colour they have the army's. down: how much of their brightness is left at the ankle."""
    def more(c): on = band(z0, z1, c.z, .03); c.H *= 1 - on; c.lay(on, (ARMY if colour is None else colour) * (1 - (1 - down) * step(z1 - .4, z0 + .2, c.z))[..., None], .95, thick, team=colour is None); d = (c.z + c.v * slope + .04 * np.sin(c.v * 12)) % width; c.H += on * .03 * step(0, .12, d) * (1 - .8 * step(.12, width, d)); c.col = c.col * (1 - on * .06 * np.exp(-(d / .05) ** 2))[..., None]
    return over(m, 'trouser', more)

def army_boots(m, sole=.26, top=0, k=.92):
    """Boots in the army's colour above their soles, up over the ankle when what is on the legs begins higher (`top`)."""
    for n in ('shaft', 'foot'): over(m, n, lambda c: c.lay(step(sole - .02, sole + .02, c.z), ARMY * k, .85, team=True))
    if top: over(m, 'trouser', lambda c: c.lay(1 - step(top - .03, top + .03, c.z), ARMY * k, .85, .03, team=True))

# ---------------------------------------------------------------- explosive
PAPER, WIRE, UPRIGHT = rgb(188, 82, 62), rgb(64, 60, 56), about('y', -90)
def stick(m, name, at, bones, R=UPRIGHT, r=.155, h=.60, cols=6, like=None):
    """One stick, its middle at `at`: a roll of red paper with pale ends."""
    def paint(c): d = c.p.lu - c.s; c.lay(c.all, PAPER, .8); c.col = c.col * (.90 + .16 * cloud(c.P, 2., 3, 2))[..., None]; c.lay(1 - step(.10, .13, np.minimum(d, c.s)), rgb(206, 176, 132), .85); c.lay(band(r + .20, r + .32, d, .015), PAPER * .62, .85)
    return m.add(name, turned([(-h, 0), (-h + .01, r), (h - .05, r), (h, r * .72), (h + .02, 0)], cols, tuple(at), R), bones, paint, fine=.8, **({'like': like} if like else {}))
def sticks_before(m, colour=rgb(196, 44, 36), z=9.92, w=2.30, h=1.66, d=.86, n=4):
    """A red block before his chest with black straps round it and a plain pale label, out of which thick sticks look, wired to each other."""
    L = m.look; c0 = V(m.body.near(V(1, 0, z))[0][0] - .02, 0, z); B = stuck(W_TRUNK, c0); top = z + h / 2; black = rgb(44, 42, 42)
    def block_(c):
        c.lay(c.all, colour, .9); drape(c, .02, 1.1, (1, 1, .6), 8); face = step(.5, .8, c.LN[..., 0]); [c.lay(band(q - .11, q + .11, c.z, .015), black, .9, .035) for q in (z - .58, z + .50)]
        e = np.maximum(np.abs(c.y) - .46, np.abs(c.z - z + .04) - .30); c.lay((1 - step(-.02, .02, e)) * face, rgb(224, 214, 190), .9, .03); seam(c, np.where(face > .5, e + .07, 9), .02, .0, .12)
    m.add('bag-front', pillow(c0, (0, 1, 0), (0, 0, 1), (1, 0, 0), w, h, d, .13, cols=2, sink=.25, bulge=.05, wall=.80), B, block_, loop=False, flat=2.5); ends = []
    for i in range(n): k = i - (n - 1) / 2; R = about('x', -3 * k) @ UPRIGHT; at = V(c0[0] + .44, k * .50, top - .06 + .08 * (i % 2)); stick(m, f'front{i}', at, B, R, r=.215, h=.56, cols=7, like='front0' if i else None); ends.append(at + R @ V(.56, 0, 0))
    path = [p + V(.02, 0, q) for a, b in zip(ends, ends[1:] + [None]) for p, q in ([(a, .0), ((a + b) / 2, .18)] if b is not None else [(a, .0)])]; m.add('fuse', pipe(path, [.045] * len(path), 4), B, plain(WIRE), fine=.4)
    for k, y in (('strap', 1), ('strap2', -1)): m.over_chest(k, [(y * .90, 10.5), (y * .96, 11.0), (y * 1.0, 11.6), (y * 1.0, 11.9)], .28, plain(L['web']), back_=[(y * .90, 10.4), (y * 1.0, 11.2), (y * 1.02, 11.85)])
def sticks_behind(m, low=8.95, high=13.6, w=3.05, d=.74, roof=1.22, lean=.125):
    """A tall pack on his back in the army's colour, its broad top striped yellow and black as the game has it: below four long sticks under a strap, above them a grey box, from which a wire goes over his shoulder to the block before him. roof: how deep it is at the top; lean: how far it stands off there for each unit of height, so that his head has room."""
    B = solid('pack'); x = -1.28; first = len(m.parts); h = high - low; z = (low + high) / 2; YELLOW, BLACK = rgb(236, 198, 44), rgb(42, 40, 38); wide = high - .66
    def stripes(c, on): c.lay(on, YELLOW, .9, .02); c.lay(on * step(-.15, .15, np.sin((c.y + .9 * (c.z + c.x)) * 4.9)), BLACK, .9)
    def body(c): c.lay(c.all, ARMY, .9, team=True); drape(c, .03, 1., (1, 1, .6), 12); q = c.z; face = (c.LN[..., 0] < -.5) * 1.; e = np.maximum(np.abs(c.y) - 1.18, np.abs(q - low - 1.36) - 1.08); c.lay((1 - step(-.03, .03, e)) * face, rgb(58, 54, 50), rise=-.04); stripes(c, step(wide - .02, wide + .02, q))
    side = [(low, 0), (low, .10), (low + .10, d), (low + .7, d), (wide - .55, d), (wide, roof - .06), (wide + .06, roof), (high - .10, roof), (high, roof - .10), (high, 0)]; N = []          # its outline from the side, from below before him round behind and up again before him
    for q, depth in side: N.append([(x + .02, -w / 2 + .06, q), (x - max(depth - .02, .0), -w / 2, q), (x - depth, -w / 2 + .12, q), (x - depth, 0, q), (x - depth, w / 2 - .12, q), (x - max(depth - .02, .0), w / 2, q), (x + .02, w / 2 - .06, q)])
    m.add('pack', np.array(N), B, body, loop=False, flat=2.5, inside=(x - .4, 0, z))
    def front(c): c.lay(c.all, rgb(64, 60, 54), .9); stripes(c, step(wide - .02, wide + .02, c.z))
    m.add('pack-back', np.array([[(x + .02, y * (w / 2 - .06), q) for y in (-1, 0, 1)] for q in (low, wide, high)]), B, front, loop=False, flat=3, fine=.7, inside=(x - .4, 0, z))
    for i in range(4): stick(m, f'back{i}', (x - d - .08, (i - 1.5) * .56, low + 1.36), B, r=.235, h=.95, cols=7, like='back0' if i else None)
    def strap(c): c.lay(c.all, rgb(104, 128, 78), .9); seam(c, edge_of(c) - .05, .02, .02, .12)
    m.add('loop', np.array([[(x - d - .02 - (.33 if 0 < k < 4 else 0), (-1.12, -1.02, 0, 1.02, 1.12)[k], low + 1.38 + s_) for k in range(5)] for s_ in (-.13, .13)]), B, strap, loop=False, flat=3, fine=.6, inside=(x, 0, low + 1.2))
    def box(c): c.lay(c.all, rgb(158, 160, 158), .75); seam(c, edge_of(c) - .20, .03, .02, .10); [c.lay(1 - step(.07, .095, np.hypot(c.y - y, c.z - low - 3.05)), rgb(84, 84, 82), .7, .02) for y in (-.62, .62)]
    m.add('box', pillow((x - d + .04, 0, low + 3.05), (0, -1, 0), (0, 0, 1), (-1, 0, 0), 1.96, .86, .16, .06, sink=.05), B, box, loop=False, flat=3)
    for p in m.parts[first:]: p.net[..., 0] -= lean * (p.net[..., 2] - low)
    o = lambda q: -lean * (q - low); path = [(x - .10 + o(low + 3.3), w / 2 - .05, low + 3.3), (x + .06 + o(low + 3.35), w / 2 + .10, low + 3.35), (-1.05, 1.50, 12.24), (-.45, 1.48, 12.38), (.20, 1.46, 12.26), (.72, 1.36, 11.86), (1.12, 1.16, 11.20), (1.40, .98, 10.60)]; m.add('wire', pipe(path, [.065] * len(path), 5), chain(('pack',), ('chest', X, -1.5, -.9)), plain(WIRE), fine=.5)
def trigger(m):
    """What he holds in his right hand: a grip with a button under the thumb, its wire going up into the sleeve."""
    def grip(c): c.lay(c.all, rgb(70, 72, 70), .75); light(c, .15); c.lay((c.u > c.row(4)) * 1., rgb(176, 52, 40), .6)
    m.add('trigger', turned([(-.52, 0), (-.52, .15), (.44, .18), (.50, .15), (.52, .10), (.66, .09), (.68, 0)], 8, (-.08, -6.98, 11.06)), solid('hand_r'), grip, flat=2)          # on the hand itself: with empty hands `weapon` lies somewhere else
    path = [(-.56, -6.98, 11.06), (-.66, -6.84, 11.07), (-.52, -6.60, 11.12), (-.34, -6.30, 11.18), (-.22, -5.95, 11.20), (-.2, -5.6, 11.3)]; m.add('trigger-wire', pipe(path, [.045] * len(path), 5), chain(('hand_r',), ('forearm_r', Y, -6.3, -5.9)), plain(WIRE), fine=.4)

# ---------------------------------------------------------------- poison
def leggings(m, colour, z0=1.2, z1=4.35):
    """Smooth rubber up to the knee, with a strap below it and one at the ankle."""
    def more(c): on = band(z0, z1, c.z, .03); c.H *= 1 - .6 * on; c.lay(on, colour, .7, .05); [seam(c, np.where(on > .5, c.z - q, 9), .05, .03, .22) for q in (z1 - .34, z0 + .50)]
    return over(m, 'trouser', more)
def army_gloves(m):
    """His gloves in the army's colour."""
    for n in ('palm', 'index', 'thumb'):
        p = m.part(n); keep = m.look['glove'], m.look['palm']; old = p.paint
        def paint(c, old=old): c.col[:] = 1; old(c); c.col = np.broadcast_to(ARMY * .95, c.P.shape) * np.clip(c.col.mean(-1, keepdims=True) / max(c.col.mean(), .01), .7, 1.1); c.team = c.all.copy()
        p.paint = paint
def tighter(m, name, k=.84, up=.10):
    """A cloth round the head sits closer over his brow, so that one sees from above what is before his eyes."""
    N = m.part(name).net; ahead = step(.1, .9, N[..., 0]); N[..., 0] *= 1 - (1 - k) * ahead; N[..., 2] += up * ahead * (N[..., 2] < 14.1)
def gas_mask(m, name='mask', rubber=rgb(66, 66, 70), pane=rgb(206, 218, 216)):
    """A rubber mask over his whole head below the cloth, with two large round pale panes."""
    a = np.radians([-180, -148, -116, -88, -62, -38, -14, 14, 38, 62, 88, 116, 148]); R = []; cs, sn = np.cos(a), np.sin(a)
    for z, f, w, k in [(12.30, .40, .52, .60), (12.40, .62, .66, .74), (12.60, .80, .78, .86), (12.84, .86, .82, .92), (13.06, .78, .84, .94), (13.32, .74, .85, .94), (13.58, .74, .85, .92), (13.78, .60, .76, .84)]: R.append(np.stack([-.02 + np.where(cs > 0, f, k) * np.sign(cs) * np.abs(cs) ** .75, w * sn, z + .10 * (z < 12.7) * (1 - cs) * (cs > 0)], 1))
    def paint(c): c.lay(c.all, rubber, .6); light(c, .25); c.H += .04 * np.exp(-((c.z - 12.98 + .10 * (c.y / .6) ** 2) / .05) ** 2) * step(.1, .4, c.x); [seam(c, np.where(c.x < .25, c.z - q, 9), .05, .03, .12) for q in (12.74, 13.28)]
    m.add(name, np.array(R), HEAD, paint, fine=1.1)
    def eye(c): d = np.clip((c.u - c.row(3)) / (1 - c.row(3)), 0, 1); c.lay(c.all, rubber * .8, .5); on = (c.u > c.row(3) - .003) * 1.; c.lay(on, mix(np.broadcast_to(pane, c.P.shape), pane * .74, d * step(.3, -1, c.z * 0 + np.sin(c.v * 2 * np.pi))), .2)
    for s, side in ((1, 'l'), (-1, 'r')): m.add(f'{name}-pane-{side}', turned([(-.12, .30), (.10, .32), (.14, .285), (.11, .255), (.16, .15), (.17, 0)], 10, (.70, s * .335, 13.30), about('z', s * 20) @ about('y', -16)), HEAD, eye, flat=2, fine=1.5, **({'like': f'{name}-pane-l'} if s < 0 else {}))
def filters(m, name, kind):
    """What a mask breathes through: 1 before the mouth, 2 on the left cheek, 3 a small one on each."""
    def paint(c): c.lay(c.all, rgb(136, 142, 138), .6); light(c, .2); c.lay((c.u > c.row(3) - .003) * 1., rgb(66, 68, 66), .8)
    for i, (r, at, R) in enumerate({1: [(.27, (.78, 0, 12.66), about('y', 22))], 2: [(.27, (.62, .42, 12.64), about('z', 48) @ about('y', 20))], 3: [(.21, (.56, s * .50, 12.66), about('z', s * 62) @ about('y', 16)) for s in (1, -1)]}[kind]): m.add(f'{name}{i}', turned([(-.10, r * .75), (.08, r * .75), (.10, r), (.35, r), (.39, r * .84), (.36, 0)], 8, at, R), HEAD, paint, flat=2, fine=1.1, **({'like': f'{name}0'} if i else {}))
def canisters(m, z=11.0, r=.79, h=1.62, apart=.82, white=rgb(232, 226, 204), dark=rgb(56, 56, 54)):
    """Two large canisters side by side on his back in the army's colour between dark hoops, with pale lids; from each a pipe stands over its shoulder and goes into a white box before his chest with a tap, from which he fills the bottle of his weapon."""
    L = m.look; B = solid('pack'); x = -1.16 - r; at = (x, apart, z); up = about('y', -90); steel = rgb(150, 164, 170)
    def shell(c):
        q = c.z - z; c.lay(c.all, ARMY, .7, team=True); c.lay(step(h - .10, h - .06, q), white, .6); c.lay(1 - step(-h + .06, -h + .10, q), dark, .7)
        for k in (-h + .12, -.35, .55, h - .08): c.lay(band(k - .06, k + .06, q, .012), dark, .7, .05)
        c.lay((1 - step(.40, .44, np.hypot(c.x - x, c.y - apart))) * (q > h), dark * 1.3, .6, -.03)
    m.add('canister', turned([(-h - .06, 0), (-h - .04, r * .7), (-h + .06, r * .98), (-h + .16, r), (h - .10, r), (h + .04, r * .97), (h + .14, r * .78), (h + .15, 0)], 10, at, up), B, shell, both=True)
    m.add('frame', np.array([[(-1.10, y, q) for y in (-1.1, 1.1)] + [(-1.36, y, q) for y in (1.1, -1.1)] for q in (z - 1.2, z + 1.1)]), B, plain(dark), flat=3, fine=.4)
    def hose(c): c.lay(c.all, steel * .84, .6); c.H += .010 * np.sin(c.s * 24); c.lay(1 - step(.12, .16, c.s) + step(c.p.lu - .16, c.p.lu - .12, c.s), dark, .6)
    top = z + h; path = [(x, apart, top + .08), (x - .02, apart + .02, top + .44), (x + .22, apart + .12, top + .74), (x + .66, apart + .28, top + .74), (-.66, 1.18, 12.86), (-.10, 1.22, 12.52), (.52, 1.18, 12.20), (1.02, 1.04, 11.50), (1.26, .80, 10.92), (1.38, .42, 10.70)]
    m.add('hose', pipe(path, [.15] * len(path), 5, up=(0, 1, 0)), chain(('pack',), ('chest', X, -1.5, -.6)), hose, fine=.7, both=True); c0 = V(m.body.near(V(1, 0, 10.45))[0][0] - .02, 0, 10.45); on = stuck(W_TRUNK, c0)
    def box(c): c.lay(c.all, white, .7); seam(c, edge_of(c) - .22, .03, .02, .12); q = np.hypot(c.y, c.z - 10.52); c.lay(1 - step(.15, .18, q), dark, .6, .02); c.lay(1 - step(.09, .11, q), rgb(206, 200, 180), .5)
    def metal(c): c.lay(c.all, steel, .5); light(c, .2)
    m.add('mixer', pillow(c0, (0, 1, 0), (0, 0, 1), (1, 0, 0), .98, .86, .32, .08, sink=.2), on, box, loop=False, flat=3); m.add('tap', turned([(-.20, 0), (-.20, .09), (.06, .10), (.10, .17), (.20, .17), (.22, 0)], 7, (c0[0] + .16, 0, 9.92), up), on, metal, flat=2, fine=.7)
def poison_gun(m, long=6.8):
    """What throws his poison: a long thick tube of blue steel with a wider mouth, a grip, a stock of bent tube, and below it the bottle, which is the `load`."""
    L = m.look; on = lambda name, net, paint, **k: m.add(name, net, solid('weapon'), paint, space='weapon', **k); steel = gunmetal(m); black = rgb(50, 54, 58); at = (0, 0, .58); seat('muzzle', 'weapon', (long, 0, .58)); seat('load', 'weapon', (1.0, 0, .2))
    def tube(c): steel(c); [c.lay(band(q - .07, q + .07, c.a, .015), black, .6, .03) for q in (1.85, 3.62)]; c.lay((c.u > c.row(9) - .004) * 1., black * .6, .9)
    on('tube', turned([(-.86, 0), (-.84, .24), (-.70, .34), (1.55, .34), (1.70, .29), (3.50, .29), (3.66, .36), (long - .62, .36), (long - .48, .44), (long, .44), (long - .02, .32), (long - .35, 0)], 10, at), tube, flat=2)
    def dark_(c): c.lay(c.all, black, .75); light(c, .14)
    on('grip', pipe([(.10, 0, .36), (.03, 0, .10), (-.05, 0, -.24), (-.14, 0, -.58)], [(.15, .22), (.13, .18), (.13, .18), (.15, .20)], 7, up=(0, 1, 0)), dark_, fine=.7); on('guard', pipe([(.16, 0, .28), (.22, 0, -.02), (.50, 0, -.06), (.66, 0, .28)], [.05] * 4, 4, up=(0, 1, 0), close=(False, False)), steel, fine=.4)
    on('stock', pipe([(-.70, 0, .58), (-1.5, 0, .54), (-2.3, 0, .40)], [(.13, .15)] * 3, 6, up=(0, 1, 0)), dark_, fine=.6); on('butt', block([-2.66, -2.30], -.19, .19, -.22, .76, .07), dark_, flat=2, fine=.7)
    on('sight', block([.55, 1.25], -.09, .09, .86, 1.16, .04), dark_, flat=3, fine=.6)
    def bottle(c): c.lay(c.all, rgb(222, 212, 62), .5); light(c, .2); c.lay((c.u < c.row(2)) * 1., black, .7)
    m.add('bottle', turned([(-.10, .12), (.12, .12), (.16, .17), (.30, .25), (1.02, .25), (1.12, .18), (1.13, 0)], 8, (.02, 0, 0), about('y', 78)), solid('load'), bottle, space='load', flat=2, fine=.9)

# ---------------------------------------------------------------- what he holds
def old_rifle(m, cloth=rgb(206, 200, 182), stout=(1, 1.5, 1.2)):
    """A hunter's rifle of a hundred years, longer than any other: dark wood to near its mouth, held by bands of brass, a plate of brass at the butt, a long telescope of brass, a bolt with a round knob, pale cloth wound round the stock. stout: as in 2003 it is thicker than life, or nobody sees it from above."""
    L = m.look; BRASS = rgb(206, 160, 74); on = lambda name, net, paint, **k: m.add(name, (np.asarray(net, float) - V(0, 0, .55)) * V(*stout) + V(0, 0, .55), solid('weapon'), paint, space='weapon', **k); seat('muzzle', 'weapon', (8.6, 0, .60)); seat('load', 'weapon', (1.0, 0, .2)); steel = gunmetal(m)
    def brass(c): c.lay(c.all, BRASS, .45); light(c, .26)
    def wood(c): c.lay(c.all, L['wood'], .7); c.col = c.col * (.88 + .22 * noise(c.L * V(.9, 5, 5), 1.6, 3))[..., None]; light(c, .16)
    #     x     middle z  half height  half width
    S = [(-2.74, .12, .48, .13), (-2.4, .18, .45, .16), (-1.85, .30, .36, .16), (-1.3, .42, .27, .15), (-.75, .48, .23, .15), (-.2, .46, .20, .16), (.4, .44, .20, .18), (1.9, .44, .20, .18), (2.3, .44, .19, .20), (4.2, .46, .19, .20), (5.9, .49, .16, .17)]
    def stock(c): wood(c); [c.lay(band(q - .09, q + .09, c.a, .015), BRASS, .45, .03) for q in (2.55, 4.15)]; c.lay(step(5.62, 5.66, c.a), BRASS, .45, .03); c.lay(1 - step(-2.66, -2.62, c.a), BRASS, .45, .02); e = np.hypot((c.a - 1.15) / .62, (c.c - .44) / .15); c.lay((1 - step(.9, 1., e)) * step(.5, .8, np.abs(c.LN[..., 1])), BRASS, .45, .02)
    on('stock', pipe([(x, 0, z) for x, z, h, w in S], [(w, h) for x, z, h, w in S], 8, up=(0, 1, 0), close=(True, True), turn=22.5)[:, :, :], stock, fine=.95)
    on('grip', pipe([(.06, 0, .36), (.0, 0, .08), (-.10, 0, -.24), (-.20, 0, -.50)], [(.13, .22), (.12, .17), (.12, .17), (.13, .18)], 6, up=(0, 1, 0)), wood, fine=.6)
    on('guard', pipe([(.16, 0, .28), (.24, 0, -.02), (.54, 0, -.05), (.72, 0, .28)], [.05] * 4, 4, up=(0, 1, 0), close=(False, False)), brass, fine=.4)
    on('action', turned([(-.62, 0), (-.60, .13), (-.2, .15), (1.9, .17), (2.0, .12)], 8, (0, 0, .68), start=-67.5), steel, flat=2, fine=.7)
    on('bolt', pipe([(.14, -.10, .70), (.10, -.28, .66), (.05, -.42, .60)], [.05, .05, .10], 6), steel, fine=.4)
    m.add('magazine', block([-.30, .30], -.11, .11, -.24, .12, .05), solid('load'), steel, space='load', flat=3, fine=.5)
    def barrel(c): steel(c); c.lay(band(7.72, 7.92, c.a, .015), BRASS, .45)
    m.add('barrel', turned([(1.95, .21), (4.5, .20), (8.0, .17), (8.04, .25), (8.55, .25), (8.60, .15), (8.5, 0)], 8, (0, 0, .66)), solid('weapon'), barrel, space='weapon', flat=2, fine=.6); on('bead', block([7.66, 7.84], -.04, .04, .72, 1.0, .02), steel, flat=3, fine=.4)
    def scope(c): brass(c); c.lay((c.u < c.row(3) - .01) * 1. + (c.u > c.row(8) - .02) * 1., L['gun'] * .9, .6); [c.lay(band(q - .06, q + .06, c.a, .012), BRASS * .74, .5, .02) for q in (.35, 1.25, 1.95)]; glass(c, (c.u > c.row(9) - .004) * 1., 0, 1.32, .24, rgb(26, 46, 56), rgb(70, 120, 132), .4); c.lay((c.u < c.row(1) - .004) * 1., rgb(40, 48, 50), .3)
    m.add('scope', turned([(-.22, 0), (-.34, .23), (-.06, .24), (.0, .165), (1.24, .165), (1.26, .195), (2.0, .195), (2.3, .28), (3.06, .29), (3.0, .21), (3.0, 0)], 10, (0, 0, 1.32)), solid('weapon'), scope, space='weapon', flat=2, fine=.95)          # round, and so far ahead that his brow stays clear of it when the shot throws it back
    for i, x in enumerate((.36, 1.75)): on(f'mount{i}', pipe([(x, 0, .70), (x, 0, 1.12)], [(.08, .12)] * 2, 4, up=(0, 1, 0), turn=45, close=(False, False)), brass, fine=.3)
    if cloth is not None:
        def wound(c): c.lay(c.all, cloth, .95); d = (c.a * 2.1 + c.v + .12 * np.sin(c.a * 5)) % 1; c.H += .05 * step(0, .25, d) * (1 - step(.7, 1, d)); c.col = c.col * (1 - .12 * np.exp(-(np.minimum(d, 1 - d) / .09) ** 2))[..., None]
        on('rag', pipe([(-2.28, 0, .21), (-2.18, 0, .23), (-1.72, 0, .33), (-1.32, 0, .41), (-1.22, 0, .42)], [(.15, .40), (.23, .48), (.22, .39), (.21, .34), (.14, .26)], 8, up=(0, 1, 0), turn=22.5), wound, fine=.8)
