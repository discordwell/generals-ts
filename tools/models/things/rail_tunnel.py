# The tunnel into which a railway goes: a portal of hewn stone between two leaning pillars, and the rough walls behind it that stand against a hill (works.py).
from things.works import *

STONES = [rgb(92, 97, 104), rgb(80, 85, 93), rgb(104, 107, 110), rgb(88, 90, 92), rgb(70, 75, 84)]
def rough(f):
    """Quarry stones of all sizes, moss between them low down."""
    who = f.masonry(2.7, 4.6, [q * 1.08 for q in STONES], rgb(26, 28, 32), 1, .28, .26, .16, .2); f.lay(.4 * (who > .86), rgb(128, 126, 120)); f.lay(.35 * f.spots(.2, 9, 3, edge=.7), rgb(56, 60, 62)); f.lay(.45 * f.spots(.16, 6, 8, edge=.6) * step(50, 20, f.y), rgb(70, 78, 56)); f.runs(rgb(48, 51, 54), .45, 22, 7, 4, None, 1.1)
def hewn(f):
    """Square blocks with pale mortar; soot and damp low down."""
    f.masonry(3.9, 6.6, [q * .96 for q in STONES[:4]], rgb(142, 144, 146), 2, .22, .06, .1, .12, .75); f.lay(.45 * step(34, 18, f.y + 3 * f.fog(5, 5)), rgb(58, 62, 66)); f.runs(rgb(56, 58, 62), .4, 18, 4, 5, None, .7)
def front(f):
    """The wall over the mouth: a ring of wedge stones with a pale keystone, and a cornice above."""
    f.masonry(3.4, 6, [q * .94 for q in STONES[:4]], rgb(136, 138, 138), 3, .2, .06, .1, .12, .7); x, y = f.x - 14.95, f.y + 8.5; r, a = np.hypot(x, y * 1.02), np.degrees(np.arctan2(x, y)); ring = step(19.9, 19.7, r); n = np.floor((a + 90.0) / 9.); g = np.random.default_rng(3); tone = g.uniform(.9, 1.14, 40)[np.clip(n.astype(int), 0, 39)]
    f.col = mix(f.col, np.array(rgb(122, 125, 128)) * (tone * (1 + .08 * f.fog(1.5, 9)))[..., None], ring); f.lay(.8 * ring * step(.2, .1, np.abs((a + 90.0) % 9. - .1) * r * .0175), rgb(44, 46, 50)); f.times(.55, step(.5, .1, np.abs(r - 20.1))); key = step(2., 1.85, np.abs(x) * (1 - .01 * (y - 20))) * step(21.9, 21.7, r); f.lay(key, rgb(146, 148, 148)); f.seam(np.where(r < 21.9, np.abs(x) - 2.05, 9), .14, .5, 1)
    f.lay(f.box(-1, f.high - 2.4, f.wide + 1, f.high + 1, .1), rgb(126, 129, 132)); f.seam(f.y - f.high + 2.5, .18, .45, 1.2); f.times(.72, step(2.2, 0, f.high - 2.5 - f.y) * (f.y < f.high - 2.5)); f.runs(rgb(40, 42, 44), .5, 12, 5, 5, f.high - 2.6, .6); f.lay(.6 * step(9, 0, r - 20) * step(6, 1, np.abs(x)) * (r > 20), rgb(40, 41, 43))
def capstone(f): f.tone(rgb(112, 115, 118), .1, 5); f.rim(.35, 1.2); f.lay(.45 * f.spots(.2, 3, 4), rgb(84, 90, 84)); f.seam(f.x - f.wide / 2, .14, .55, 1.1)
def inside(f):
    """What one sees in the mouth: rings of stone that go on into the dark."""
    x, y = np.abs(f.x - f.wide / 2) / (f.wide / 2), f.y / f.high; d = np.maximum(x, np.abs(y - .42) / .58); k = np.clip((d - .42) / .58, 0, 1); f.col = np.array(rgb(70, 72, 76)) * (k ** 1.6)[..., None]; ring = np.log(np.maximum(d, .05)) * 7; f.times(.6, step(.14, .04, np.abs(ring % 1 - .5)))
def brow(f): f.masonry(3.4, 3, [q * .8 for q in STONES], rgb(40, 42, 46), 5, .2, .1)

PAGE = Page('rail-tunnel', 512, dict(rough=(63.6, 73.6, 4, rough, dict(up=.0)), lid=(63.6, 52, 3.5, rough, dict(up=.6)), hewn=(15, 77, 5.2, hewn), front=(29.9, 23, 5.6, front), capstone=(15, 7.4, 6, capstone, dict(up=.7)), inside=(32, 54.5, 2, inside), brow=(20, 9, 6, brow)))

def portal():
    w = Work(PAGE, ['BOX02', 'PLANE01']); foot, y0, y1 = -24.7, -16., 13.9; A = [(-57.1, 24.1, 21.2, 39.6, 23.6, 21.), (-18.3, 27.9, 24.3, 45.7, 27.5, 23.1), (7.3, 27.7, 27., 48.7, 27.3, 26.)]          # along it: half its width at the foot and above on one side, its height, and the same on the other
    for (xa, a0, a1, ha, c0, c1), (xb, b0, b1, hb, d0, d1) in zip(A, A[1:]):
        u = (xa + 57.1, xb + 57.1 - .9 * (xb > 0))
        w.quad([(xa, -a0, foot), (xb, -b0, foot), (xb, -b1, hb), (xa, -a1, ha)], 'rough', u, (0, (ha + hb) / 2 - foot)); w.quad([(xb, d0, foot), (xa, c0, foot), (xa, c1, ha), (xb, d1, hb)], 'rough', u, (0, (ha + hb) / 2 - foot), flip=True); w.quad([(xa, -a1, ha), (xb, -b1, hb), (xb, d1, hb), (xa, c1, ha)], 'lid', u)
    a = A[0]; w.quad([(-57.1, a[4], foot), (-57.1, -a[1], foot), (-57.1, -a[2], a[3]), (-57.1, a[5], a[3])], 'rough', (0, 47.7), (0, 64.3))
    for o0, o1, i in ((-29.9, -27.3, y0), (28.6, 26.1, y1)):                            # the pillars: battered in front and outside, upright beside the mouth
        s = np.sign(i - o0); F = [(19.9, o0, foot), (19.9, i, foot), (14.2, i, 49.6), (14.2, o1, 49.6)]; w.quad(F if s > 0 else [F[1], F[0], F[3], F[2]], 'hewn', (0, abs(i - o0)), (0, 75))
        S = [(7.3, o0, foot), (19.9, o0, foot), (14.2, o1, 49.6), (7.3, o1, 49.6)]; w.quad(S if s > 0 else [S[1], S[0], S[3], S[2]], 'hewn', (0, 12.6), (0, 75)); I = [(19.9, i, foot), (7.3, i, foot), (7.3, i, 49.6), (14.2, i, 49.6)]; w.quad(I if s > 0 else [I[1], I[0], I[3], I[2]], 'hewn', (0, 12.6), (0, 75))
        B = [(7.3, i, 47), (7.3, o1, 47), (7.3, o1, 49.6), (7.3, i, 49.6)]; w.quad(B if s > 0 else [B[1], B[0], B[3], B[2]], 'hewn', (0, 11), (0, 2.6)); w.box((8.2, abs(i - o1) + .9, 2.8), (10.6, (o1 + i) / 2, 49.6), ('capstone', 'capstone', 'capstone'), lid=.35)
    arch = [(y0, 25.8), (-12.6, 29.3), (-5.8, 31.6), (3.3, 31.6), (10.1, 29.3), (y1, 25.8)]; w.poly([(7.3, y1, 48.7), (7.3, y0, 48.7)] + [(7.3, *q) for q in arch], 'front')
    w.quad([(-1.2, -16.6, foot), (-1.2, 15.4, foot), (-1.2, 15.4, 29.9), (-1.2, -16.6, 29.9)], 'inside'); mouth = [(y0, foot)] + arch + [(y1, foot)]
    for (a, c), (b, d) in zip(mouth, mouth[1:]): up = abs(d - c) > 20; w.quad([(7.3, a, c), (-1.2, a, c), (-1.2, b, d), (7.3, b, d)], 'rough' if up else 'brow', (0, 8.5), (0, 50) if up else (0, 7.2), round_=40)
    return w

ALL = {'cbtraintnl': portal}
