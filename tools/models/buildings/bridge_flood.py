# The bridge of stone that the flood tears down (docs/buildings.md, "Bridges"): its two ends, the stumps of its piers, and what the water has carried away, which lies upside down further down the river. It stands for the thing that the game puts in the place of `bridge_landmark` when the wave
# reaches it: each piece hangs on a part of the game's that begins where the bridge was and comes to rest here, so it is built where it stood and then laid down (`CARRIED`).
from buildings.bridge_europe_parts import *

REPLACES = dict(whole=['cmfldbrdg_a'])
LEFT_END, RIGHT_END, STUMPS, FIRST = 'BRIDGE_LEFT01', 'MESH13', dict(MESH17=-31., MESH03=29.), 77.          # FIRST: where the right end is torn off
# name: what of the bridge it was (from, to, along which side of it: 0 all of its breadth), how it has turned in the water about X, Y and Z, and how far its middle was carried
CARRIED = dict(MESH01=((-91, -31), 0, (175, 6, 23), (3, -161, -12)), MESH06=((-30, 12), 0, (175, 0, 0), (0, -144, -24)), MESH07=((13, 59), 0, (168, -5, -25), (-9, -127, -23)), MESH12=((59.5, 89), 0, (8, 70, -177), (4, -187, -22)), MESH02=((-34, 33), 1, (19, 0, 0), (0, -342, -38)))
BLOCKS = dict(MESH18=(11, -62, -40, 34, 40, 50), OBJECT01=(-43, -87, -57, 12, 17, 11), MESH10=(-51, -110, -28, 14, 17, 15), MESH15=(-45, -186, -61, 5, 13, 15), MESH04=(112, -183, -62, 5, 12, 15), MESH11=(53, -107, -61, 11, 8, 26))      # what is only a block: its middle, and how large

class Flooded(Europe):
    def wet(s, b, c, paint):
        """The paint of where it stood, and dark with water. What looks down where it lies has the light that it had on the bridge, or it would fly through the air as a black board"""
        keep = c.P, c.N, c.x, c.y, c.z; down = c.N[:, 2] < -.2; c.P, c.N = c.L.copy(), c.LN; c.x, c.y, c.z = c.P.T; paint(c); c.P, c.N, c.x, c.y, c.z = keep; c.col = np.clip(c.col * np.where(down, 1.5, .84)[:, None], 0, 1); c.rough = c.rough - .2; c.lies[:] = -1
    def torn_(s, b, c): s.broken_(b, c); c.lies[:] = -1
    def vault_(s, b, c):
        """The arch from below: long stones in courses across it, lime and damp"""
        rubble(b, c, s.wall * 1.05, c.y, c.x, (6.2, 2.7)); P = c.P; c.col = c.col * (1 + .5 * (cloud(P, .07, 25, 3) - .5))[:, None]; c.lay(.35 * step(.54, .70, cloud(P, .16, 26, 3)), s.ring * 1.1); c.lay(.45 * step(.52, .68, cloud(P, .11, 27, 3)), s.wall * V(.42, .46, .40))
    def face_(s, b, x, out, low, seed, at=None, ys=None):
        """A torn face across the bridge at x, which looks along `out`: teeth of stone from the way down to `low`"""
        g = np.random.default_rng(seed); ys = np.linspace(*(ys or (s.y[0] + .2, s.y[1] - .2)), 8); rows = [[(x + out * (o + (0 if k in (0, 3) else g.uniform(-1.4, 2.2))), y, z + (0 if k in (0, 3) else g.uniform(-1, 1))) for y, o in zip(ys, teeth)] for k, z, teeth in ((0, .1, 0 * ys), (1, -3.5, g.uniform(-1, 3.4, 8)), (2, low * .6, g.uniform(-2, 2.4, 8)), (3, low, 0 * ys))]; return seen(crag(rows, lambda P: P * 0 + V(out, 0, 0)))
    def slab(s, b, x0, x1, side, seed):
        """A piece of the bridge between two places: way, parapets, its sides as deep as the arch is there, the vault below, and both ends torn"""
        y0, y1 = s.y if not side else (sorted((side * 6. + s.mid, s.y[1] if side > 0 else s.y[0]))); piers = -91.5, *STUMPS.values(), 89.; paint = lambda f: lambda c: s.wet(b, c, f); deep = lambda x: -11.4 - 17.6 * max(0., 1 - min(abs(x - p) for p in piers) / 30.) ** 2.2; xs = np.linspace(x0, x1, 7); low = np.array([max(deep(x), -19.) for x in xs])
        b.add([seen(panel(put((0, 0, .1)), [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]))], paint(lambda c: s.sheet(b, c)), fine=.8); b.add([seen(grid(np.array([[(x, y, z) for x, z in zip(xs, low)] for y in (y0, y1)]), np.broadcast_to(V(0, 0, -1.), (2, 7, 3))))], paint(lambda c: s.vault_(b, c)), fine=.6); b.add([s.face_(b, x0, -1, float(low[0]), seed, ys=(y0, y1)), s.face_(b, x1, 1, float(low[-1]), seed + 1, ys=(y0, y1))], paint(lambda c: s.broken_(b, c)), fine=.6)
        for m, y in ((-1, y0), (1, y1)):
            if side and m != side: b.add([seen(grid(np.array([[(x, y, z) for x in (x0, x1)] for z in (float(low.mean()), .1)]), np.broadcast_to(V(0, m, 0.), (2, 2, 3))))], paint(lambda c: s.broken_(b, c)), fine=.6); continue
            b.add([seen(panel(put((0, y, 0), np.stack([V(1, 0, 0), V(0, 0, 1), V(0, -1, 0)], 1)), [(x0, 3.8), *zip(xs, low), (x1, 3.8)], back=m > 0))], paint(lambda c: s.masonry(b, c)), fine=.62)
            inn = y - m * s.WALL; b.add([seen(grid(np.array([[(x, inn, z) for x in (x0, x1)] for z in (.2, 3.8)]), np.broadcast_to(V(0, -m, 0.), (2, 2, 3)))), seen(grid(np.array([[(x, q, 4.) for x in (x0, x1)] for q in (inn - m * .3, y + m * .4)]), np.broadcast_to(V(0, 0, 1.), (2, 2, 3))))], paint(lambda c: s.coping(b, c)), fine=.8)
    def make(s, state='whole'):
        e = s.ends; b = Bridge(lambda c: s.masonry(b, c), e, 'whole', names=s.names); far = 30.2; stone = lambda c: s.torn_(b, c)
        for name, d in ((LEFT_END, 1), (RIGHT_END, -1)):
            b.on(name); first = d > 0; x0, x1 = (e[0], e[1]) if first else (FIRST, e[-1]); foot = e[1] - far if first else e[-2] + far; lo, hi = (x0 + 14.6, x1) if first else (x0, x1 - 14.9); joint = x1 if first else x0
            s.ground(b, x0, x1, first, not first)
            for m, y in ((-1, s.y[0]), (1, s.y[1])):
                stop = joint - d * (5 if m < 0 else 1); s.parapet(b, *sorted((lo if first else hi, stop)), y, m); [s.pilaster(b, x, y, m) for x in e[1] + (np.arange(-8, 16) + .5) * far / 2 if lo + 3 < x < hi - 3 and abs(x - joint) > 7]; z = s.TOP - .5
                bank = x0 if first else x1; near = lo if first else hi; half = s.bank_arch(foot - d * s.HALF, bank + d * s.BANK[0]).tolist(); stub = [(foot + d * s.HALF, s.SPRING), *([(foot + d * 12, -21.), (foot + d * 21, -14.5)] if first else [(foot + d * 9, -24.)]), (joint, -11.8 if first else -22.)]; loop = [(bank, .05), (bank, s.BANK[1]), (bank + d * s.BANK[0], s.BANK[1]), *half, *stub, (joint, .1), (stop, z), (near, z), (near, 1.9), (bank + d * 8, 1.9)]; s.side(b, loop, y, m); s.end(b, bank, near, y, m, d); s.rings(b, x0, x1, foot, y, m, first, not first, (0 if first else 1,))
                b.casts([(min(near, stop), y - m * .4), (max(near, stop), y - m * .4), (max(near, stop), y - m * 2), (min(near, stop), y - m * 2)][::int(-m)], (-1, 4))
            s.under(b, x0, x1, foot, first, not first, (0 if first else 1,)); b.add([s.face_(b, joint, d, -11.8 if first else -22., 5 if first else 8)], stone, fine=.7); b.add([crag([[(joint, y, -11.8 if first else -22.) for y in np.linspace(s.y[0], s.y[1], 7)], [(foot + d * s.HALF, y, s.SPRING) for y in np.linspace(s.y[0], s.y[1], 7)]], lambda P: P * 0 + V(d, 0, -1))], stone, fine=.4)
            b.casts([(min(bank, joint) + 11 * first, s.y[0] + .6), (max(bank, joint) - 11 * (not first), s.y[0] + .6), (max(bank, joint) - 11 * (not first), s.y[1] - .6), (min(bank, joint) + 11 * first, s.y[1] - .6)], (-11, -.6)); b.casts([(foot - 6, s.y[0]), (foot + 6, s.y[0]), (foot + 6, s.y[1]), (foot - 6, s.y[1])], (s.deep, -10))
        for k, (name, x) in enumerate(STUMPS.items()):
            b.on(name); s.pier(b, x, s.SPRING - .5); g = np.random.default_rng(20 + k); w = s.HALF; ys = np.linspace(s.y[0] - .5, s.y[1] + .5, 13); top = s.SPRING + np.where(np.abs(ys - s.mid - (16 if k else -18)) < 15, 9, 2.) * g.uniform(.3, 1.1, 13); b.add([crag([[(x + o + g.uniform(-.9, .9) * (q > 0), y, (s.SPRING - 2) + (h - s.SPRING + 2) * q) for y, h in zip(ys, top)] for o, q in ((-w, 0), (-w * .6, .95), (w * .2, 1), (w * .97, .5), (w, 0))], lambda P, x=x: (P - V(x, 0, s.SPRING - 6)) * V(1, 0, 1))], stone, fine=.6); b.casts([(x - w, s.y[0]), (x + w, s.y[0]), (x + w, s.y[1]), (x - w, s.y[1])], (s.deep, s.SPRING + 1))
        for k, (name, ((x0, x1), side, turn, way)) in enumerate(CARRIED.items()): mid = V((x0 + x1) / 2, s.mid + (22 if side else 0), -8); R = turned(*zip('xyz', turn)); b.on(name, lean=put(mid + way, R) @ put(-mid)); s.slab(b, x0, x1, side, 30 + 3 * k)
        g = np.random.default_rng(4)
        for name, (x, y, z, *size) in BLOCKS.items(): b.on(name); o = np.array([(-.5, -.42), (.2, -.5), (.5, -.2), (.46, .34), (.1, .5), (-.42, .44)]) + g.uniform(-.08, .08, (6, 2)); b.add(solid([np.c_[o * size[:2] * k, np.full(6, h * size[2])] for h, k in ((-.5, .8), (.1, 1.), (.5, .66))], 0), lambda c: (s.block_(b, c), np.multiply(c.col, .74, out=c.col), c.lies.fill(-1)), put((x, y, z), turned(('x', g.uniform(-9, 9)), ('z', g.uniform(-14, 14)))), fine=.5)
        b.on('body'); return b

def make(state): return Flooded(4, ends=(-128.9, -61.3, -.9, 59.3, 126.4), y=(-38.4, 38.6), pave=3.4, names=(LEFT_, SPAN, 'bridge_span01', RIGHT)).make(state)
