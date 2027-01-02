# The old green and white ferry that takes cars over a river: the same at both ends, a deck for cars open at both, a saloon of windows above, a gallery with a railing on each side, and on the roof a funnel, the wheelhouse, a mast (works.py).
from things.works import *

GREEN, WHITE_, BROWN, RED, PANE = rgb(112, 146, 52), rgb(214, 212, 208), rgb(140, 88, 50), rgb(158, 66, 40), rgb(38, 50, 62)
LIT = rgb(255, 196, 110)
def window(f, x0, y0, x1, y1, frame=.32, lit=1.):
    f.times(.72, f.box(x0 - frame - .2, y0 - frame - .25, x1 + frame + .2, y1 + frame, .2)); f.lay(f.box(x0 - frame, y0 - frame, x1 + frame, y1 + frame, .08), rgb(232, 230, 222)); pane = f.box(x0, y0, x1, y1, .08); f.lay(pane, PANE); f.lay(.5 * pane * step(.35, -.25, (f.x - x0) / (x1 - x0) - (f.y - y0) / (y1 - y0) + .35), rgb(104, 128, 146)); f.lay(.5 * pane * step(.7, .1, f.y - y0), rgb(20, 24, 30)); f.rough = np.where(pane > .5, .35, f.rough); f.glow += lit * pane[..., None] * np.array(LIT) * (.75 + .25 * f.fog(1.5, 3))[..., None]
def hull(f):
    """From the middle of the ship to its end: red below the water, a pale line, dark green, and the wooden rail on which she lies against a quay."""
    f.tone(rgb(48, 84, 48), .1, 7, (.5, 1)); f.lay(step(6.4, 6.1, f.y + .15 * f.fog(4, 3)), RED); f.lay(step(.3, .16, np.abs(f.y - 6.4)), rgb(206, 200, 180)); f.lay(.4 * f.spots(.2, 5, 4, edge=.6, stretch=(.5, 1)) * (f.y < 6.2), rgb(104, 50, 38)); f.lay(.5 * step(9.5, 6.5, f.y + f.fog(3, 6)) * (f.y > 6.6), rgb(38, 60, 42)); f.runs(rgb(116, 78, 50), .5, 6, 7, 3, f.high - 2.2, .35); f.seam(f.y - 11, .1, .7); f.grid(every_x=12, wide=.1, dark=.75)
    rail = f.y > f.high - 2.1; q = Field(f.wide, f.high, f.k, 9, 0, .9, 0); q.boards(1.05, BROWN, ends=14, tone=.2, grain=.18); f.col = np.where(rail[..., None], q.col, f.col); f.times(1.25, step(f.high - .5, f.high - .15, f.y)); f.seam(f.y - f.high + 2.1, .16, .45, 1)
def side(f):
    """The wall round the cars: green panels, a pale ribbed door in the middle, benches before it."""
    f.tone(GREEN * .84, .08, 8); f.lay(.4 * step(8, 1, f.y + 2 * f.fog(5, 3)), rgb(70, 92, 40)); f.times(.62, step(f.high - 3.4, f.high - .4, f.y))
    for x0, x1 in ((10.5, 24.5), (26.5, 42.5), (44.5, 61)): d = np.maximum(np.abs(f.x - (x0 + x1) / 2) - (x1 - x0) / 2, np.abs(f.y - 16.3) - 7.3); f.times(.82, step(.2, -2.2, d)); f.times(1.25, np.exp(-((d - .35) / .22) ** 2)); f.times(.6, np.exp(-((d + .15) / .2) ** 2))
    f.lay(f.box(-1, .6, 9, f.high - .8, .1), rgb(156, 182, 92)); f.times(.66, f.box(-1, 1, 9, f.high - 1) * step(.25, .4, np.abs((f.x / 2.2 + .25) % 1 - .5))); f.times(.6, np.exp(-((f.x - 9.1) / .22) ** 2)); f.lay(f.box(10.5, 1.2, 40, 6.6, .1), rgb(140, 168, 76)); f.times(.62, f.box(11.6, 2.2, 38.9, 5.4, .15)); f.times(.6, f.box(10.3, .2, 40.4, 1.2, .3)); f.runs(rgb(126, 84, 48), .45, 7, 9, 5, f.high - 1, .3)
def saloon(f):
    """Above it, from where the gallery ends: windows in white walls, a green band at the foot with a row of lifebuoys."""
    f.tone(WHITE_, .05, 7); f.times(.8, step(f.high - 1.6, f.high - .2, f.y)); f.runs(rgb(150, 132, 108), .35, 9, 5, 3, 6, .4); f.lay(step(2.6, 2.4, f.y), GREEN); f.times(.7, step(.7, 0, f.y)); f.seam(f.y - 2.6, .14, .6)
    for x in (1.1, 5.7, 10.3, 16.4, 21.3, 26.2, 31.1, 40.4): window(f, x, 6.3, x + 3.9 + .5 * (x > 30), 14.2)
    for i in range(5): r = np.hypot(f.x - 3.6 - 5.6 * i, f.y - 2.7); f.times(.6, step(3.1, 2.2, np.hypot(f.x - 3.7 - 5.6 * i, f.y - 2.3))); f.lay(step(2.5, 2.35, r) * step(1.3, 1.45, r), rgb(226, 222, 212)); f.lay(step(1.45, 1.3, r), rgb(40, 52, 34)); f.lay(step(2.5, 2.35, r) * step(1.3, 1.45, r) * step(.14, .08, np.abs(np.abs(f.x - 3.6 - 5.6 * i) - np.abs(f.y - 2.7)) / 1.6), rgb(190, 80, 56))
def gallery(f):
    """The wall behind the gallery, in the shade of the roof: a wide white door and windows beside it."""
    f.tone(rgb(176, 176, 176), .05, 6); f.times(.66, step(f.high - 6, f.high, f.y)); f.lay(f.box(-1, 0, 6.5, f.high, .1), rgb(206, 200, 190)); f.times(.75, np.exp(-((f.x % 2.1 - 1) / .2) ** 2) * (f.x < 6.4)); f.times(.6, np.exp(-((f.x - 6.7) / .3) ** 2))
    for x in (8.6, 15.2, 21.8): window(f, x, 3, x + 5.4, 7.6, lit=.9); window(f, x, 9.1, x + 5.4, 13.4, lit=.9)
def railing(f): f.tone(rgb(222, 220, 212), .05, 5); f.times(.85, step(.9, .2, f.y)); d = np.maximum(np.abs(f.x % 7 - 3.5) - 3.1, np.abs(f.y - 3) - 2.05); f.hole = step(.1, -.1, d); f.times(1.15, step(f.high - .5, f.high - .2, f.y))
def top(f):
    """A quarter of the roof, its middle at the lower left: white plates, seams, a hatch, soot round the funnel."""
    f.tone(rgb(206, 203, 203), .05, 10); [f.seam(f.x - x, .18, .68, 1.06) for x in (15, 41)]; f.seam(f.y - 11, .1, .8); f.lay(.35 * f.spots(.16, 8, 4, edge=.9), rgb(156, 150, 148)); f.lay(.5 * step(13, 4, np.hypot(f.x - 2, f.y)), rgb(110, 106, 104)); d = np.maximum(np.abs(f.x - 6) - 3.6, np.abs(f.y - 18) - 2.4); f.seam(d, .16, .55, 1.1); f.runs(rgb(150, 116, 84), .3, 5, 9, 6, 20, .5)
def hatch(f): f.tone(rgb(190, 190, 188), .05, 4); f.rim(.5, 1.18); d = np.maximum(np.abs(f.x - f.wide / 2) - f.wide / 2 + 1.7, np.abs(f.y - f.high / 2) - f.high / 2 + 1.7); f.lay(.8 * step(.1, -.1, d), rgb(110, 124, 134)); f.seam(d, .16, .5, 1.15); f.lay(.8 * step(.35, .2, np.minimum(np.abs(f.x - f.wide / 2), np.abs(f.y - f.high / 2))) * (d < 0), rgb(186, 186, 182)); f.glow += .5 * step(.1, -.3, d)[..., None] * np.array(LIT)
def white(f): f.tone(rgb(200, 200, 198), .05, 3); f.times(1.1, step(f.high - .4, f.high, f.y)); f.lay(.4 * f.spots(.1, 1.5, 3), rgb(150, 120, 92))
def green(f): f.tone(rgb(122, 158, 58), .07, 6); f.rim(.4, 1.18); f.seam(np.maximum(np.abs(f.x - f.wide / 2) - f.wide / 2 + 1.3, np.abs(f.y - f.high / 2) - f.high / 2 + 1.3), .16, .7, 1.1)
def funnel(f): f.tone(rgb(206, 204, 200), .05, 3); [f.lay(f.box(-1, a, f.wide + 1, b, .1), rgb(34, 34, 36)) for a, b in ((1.5, 3.4), (6.8, 11.6))]; f.times(1.12, step(12.2, 12.6, f.y)); f.lay(.45 * f.spots(.2, 3, 5, stretch=(1, .4)), rgb(118, 104, 94))
def black(f): f.tone(rgb(20, 20, 21), .1, 2)
def bridge(f):
    """A wall of the wheelhouse: windows all along it, green below."""
    f.tone(WHITE_, .04, 5); f.lay(step(3.1, 2.9, f.y), GREEN); f.times(.7, step(1, 0, f.y)); f.times(.75, step(f.high - 1, f.high, f.y)); n = int(f.wide // 6); g = f.wide / n; [window(f, g * i + .9, 5.2, g * (i + 1) - .9, 9.4, .28) for i in range(n)]
def planks(f): f.boards(1.5, BROWN, along='y', tone=.24, grain=.16, ends=18); f.lay(.35 * f.spots(.25, 5, 4, edge=.7), rgb(92, 62, 42))
def hold(f): """In the shade where the cars stand."""; f.tone(rgb(56, 72, 34), .1, 8); f.grid(every_x=8, wide=.25, dark=.6); f.times(.45, step(.45, .9, 1 - f.x / f.wide))
def lamp(f): f.tone(rgb(196, 200, 200), .05, 1); f.rim(.15, 1.1); f.lay(f.disc(1.5, 1.5, 1.05), rgb(246, 226, 160)); f.glow += f.disc(1.5, 1.5, 1.1)[..., None] * np.array(rgb(255, 226, 160))

PAGE = Page('ferry', 512, dict(hull=(77, 18.2, 4, hull), side=(70, 26, 4.2, side), saloon=(52, 18, 7, saloon), gallery=(28, 16.5, 5.5, gallery), railing=(28, 6, 7, railing), top=(71, 24.6, 4.4, top, dict(up=.6)), hatch=(10.6, 8.6, 7, hatch, dict(up=.4)), white=(12, 2, 6, white), green=(21, 15.2, 5, green, dict(up=.6)), funnel=(26, 13.3, 4.5, funnel), black=(4, 4, 4, black), bridge=(20.6, 11.4, 6, bridge), planks=(30, 25, 4, planks, dict(up=.5)), hold=(66, 26, 1.6, hold), lamp=(3, 3, 9, lamp)), glows=True)

def around(w, low, high, tile, v=None, u0=0., open_=0):
    """A wall round the ship, out of a quarter of it: places (x, y, z) from its middle to its end, below and above. The field begins in the middle, or at the place `open_`."""
    u = np.r_[0, np.cumsum(np.linalg.norm(np.diff(V(*low)[:, :2], axis=0), axis=1))]; u = u - u[open_] + u0
    for sx in (1, -1):
        for sy in (1, -1):
            m = V(sx, -sy, 1)
            for i in range(open_, len(low) - 1):
                P = [V(*q) * m for q in (low[i], low[i + 1], high[i + 1], high[i])]; uu = (u[i], u[i + 1])
                if sx * sy < 0: P, uu = [P[1], P[0], P[3], P[2]], uu[::-1]
                w.quad(P, tile, uu, v, round_=8)
def floor(w, line, tile, inner=0., off=(0, 0)):
    """What lies between that line and the middle of the ship, seen from above: each of its places at its own place of the field."""
    for sx in (1, -1):
        for sy in (1, -1):
            for a, b in zip(line, line[1:]):
                q = [V(*a), V(*b), V(b[0], inner, b[2]), V(a[0], inner, a[2])]; q = [p for i, p in enumerate(q) if i < 3 or np.linalg.norm(p - q[0]) > .01]; q = [p for i, p in enumerate(q) if i != 2 or np.linalg.norm(p - q[1]) > .01]; uv = w.uv(tile, [(p[0] - off[0], p[1] - off[1]) for p in q]); P = np.array(q) * V(sx, sy, 1); t = [(0, i + 1, i) if sx * sy > 0 else (0, i, i + 1) for i in range(1, len(q) - 1)]; w.take(P[t], uv[t], 10)

def ferry():
    w = Work(PAGE, ['CVFERRY01', 'RAILINGS01'], holes=True); deck = [(0, 24.6, -.6), (14.5, 24.6, -.4), (44, 21.6, .9), (73.4, 13.3, 4), (73.4, 0, 4)]; keel = [(0, 20, -14), (14.5, 20, -14), (40, 17.4, -13.2), (64, 10, -11.2), (64, 0, -11.2)]
    around(w, keel, deck, 'hull', None); floor(w, [(46, 21, 1.2), deck[3]], 'planks', off=(44, 0))
    low, up = [(0, 23.4, -.6), (14.5, 23.4, -.4), (43.5, 20.4, .8), (66.5, 13.6, 3.2), (66.5, 11.5, 3.2)], [(0, 23.4, 26), (14.5, 23.4, 26), (43.5, 20.4, 26), (66.5, 13.6, 26), (66.5, 11.5, 26)]; around(w, low, up, 'side')
    for sx in (1, -1):
        for sy in (1, -1): P = [(66.5 * sx, 11.5 * sy, 2.6), (0, 11.5 * sy, -.6), (0, 11.5 * sy, 26), (66.5 * sx, 11.5 * sy, 26)]; w.quad(P if sx * sy > 0 else [P[1], P[0], P[3], P[2]], 'hold', (66, 0) if sx * sy > 0 else (0, 66))
        w.quad([(0, -11.5 * sx, .2), (66.5 * sx, -11.5 * sx, 3), (66.5 * sx, 11.5 * sx, 3), (0, 11.5 * sx, .2)], 'hold', (0, 66))
    foot, head = [(0, 24.6, 26), (14.5, 24.6, 26), (28, 23.1, 26), (43, 21.4, 26.4), (63.5, 12, 27), (70.8, 0, 27)], [(0, 24.2, 44), (14.5, 24.2, 44), (28, 22.2, 44), (42, 19.2, 44), (59.5, 10.6, 44), (66.2, 0, 44)]; around(w, foot, head, 'saloon', None, 0., 2)
    # the gallery: its floor stands out a little, its back wall lies under the roof
    for s in (1, -1):
        m = V(s, s, 1); q = lambda *P: [V(*p) * m for p in P]
        for a in (1, -1): P = q((0, -17, 26), (22 * a, -17, 26), (22 * a, -17, 42.5), (0, -17, 42.5)); w.quad(P if a > 0 else [P[1], P[0], P[3], P[2]], 'gallery', (0, 22) if a > 0 else (22, 0)); P = q((22 * a, -17, 26), (28 * a, -23.1, 26), (28 * a, -22.2, 44), (22 * a, -17, 44)); w.quad(P if a > 0 else [P[1], P[0], P[3], P[2]], 'white')
        w.quad(q((-22.5, -24.9, 26), (22.5, -24.9, 26), (22, -17, 26), (-22, -17, 26)), 'hold', (20, 50), (0, 8))
        for a in (1, -1): P = q((0, -24.9, 23), (22.5 * a, -24.6, 23), (22.5 * a, -24.6, 29), (0, -24.9, 29)); w.quad(P if a > 0 else [P[1], P[0], P[3], P[2]], 'railing', (0, 22.5) if a > 0 else (22.5, 0), back=True)
        w.quad(q((-28, -22.3, 42.5), (-14.5, -24.3, 42.5), (-14.5, -24.3, 44), (-28, -22.3, 44)), 'white'); w.quad(q((-14.5, -24.3, 42.5), (14.5, -24.3, 42.5), (14.5, -24.3, 44), (-14.5, -24.3, 44)), 'white'); w.quad(q((14.5, -24.3, 42.5), (28, -22.3, 42.5), (28, -22.3, 44), (14.5, -24.3, 44)), 'white')
    floor(w, head, 'top', off=(0, 0))
    for x in (-31, 30.5):
        for y in (-14, 14): w.box((10.4, 8.4, 3.6), (x, y, 43.6), ('hatch', 'white', 'white'), turned(('x', -6 * np.sign(y))), lid=.3)
    w.box((20.4, 4, 5), (-16.2, 0, 44), ('green', 'green', 'green')); w.tube((1, 0, 44), (1, 0, 58.2), [(0, 6.6, 0), (.86, 6.6, .9), (.9, 7, .93), (1, 7, 1), (1, 5.9, .93), (.9, 5.6, .6)], 10, 'funnel', (None, 'black'), 18, oval=.72)
    w.box((18.4, 13.4, 11.4), (39.2, 0, 44), ('green', 'bridge', 'bridge')); w.box((20.6, 15, .8), (39.2, 0, 55.4), 'green')
    w.bar((-46, 0, 44), (-46, 0, 71.6), 1, 1, 'white', sides='tbyY'); [w.bar((-37.8, 5.4 * s, 44), (-45.7, .4 * s, 60.5), .8, .8, 'white', sides='tyY') for s in (1, -1)]; w.bar((-46, -4.5, 65), (-46, 4.5, 65), .5, .6, 'white', sides='tbyY'); w.box((3, 3.4, 4.4), (-47.6, 0, 59), ('white', 'lamp', 'white')); w.box((3, 3.4, 4.6), (50.2, 0, 55.2), ('white', 'lamp', 'white')); return w

ALL = {'cvferry': ferry}
