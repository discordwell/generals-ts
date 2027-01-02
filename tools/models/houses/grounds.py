# The grounds on which the German houses stand: a lawn inside a brown paved way with a pale kerb, hedges, beds of flowers in low stone walls, a terrace of slabs. They have no damaged form in the game.
from houses.german_parts import *

LAWN, LEAF, PAVING, KERB, SLATE_, ROCK = rgb(56, 78, 32), rgb(60, 88, 36), rgb(84, 66, 54), rgb(98, 88, 80), rgb(96, 104, 102), rgb(140, 142, 148)
# way: the paved ring, (outer, inner) as x0, x1, y0, y1; lawn: its field; hedges, low ones, beds of yellow flowers: x0, x1, y0, y1; walls: planters as paths; slabs, steps: a terrace, a way of rough stones; roses: whether its planter blooms pink
GROUNDS = {
    'cbtownhs01bib': dict(way=((-30.4, 37.8, -28.5, 27), (-25.5, 32.9, -23.6, 21.8)), lawn=(-25.5, 32.9, -23.6, 21.8), hedges=[(-25.8, -22.9, -23, 21.2)], beds=[(14.7, 17.7, -22.9, -16.7), (6.1, 9.1, -22.9, -16.7)], roses=[[(23, -12.4), (30.6, -12.4), (30.6, .6), (23, .6)]], slabs=(-22.4, -.2, -23.5, -12.9), steps=[(10, 13.8, -23.5, -14.1), (9.9, 13.2, 14.8, 22)]),
    'cbtownhs02bib': dict(way=((-30.4, 37.8, -28.5, 27), (-25.5, 32.9, -23.6, 21.8)), lawn=(-25.5, 32.9, -23.6, 21.8), hedges=[(-21, 29.2, 16.6, 19.6)], low=[(26.3, 29.2, -22.9, -16.7), (18.6, 21.6, -22.9, -16.7)], walls=[[(-22.7, -14.8), (-22.7, -22.8), (-9.7, -22.8), (-9.7, -14.8)], [(-3.5, -14.8), (-3.5, -22.8), (9.5, -22.8), (9.5, -14.8)]], steps=[(-8.5, -4.7, -23.5, -14.1), (22.3, 25.5, -23.6, -16.3)]),
    'cbgctage01bib': dict(lawn=(-59, 48.4, -50.9, 39.5), flat=.3, hedges=[(-46.5, -43.5, -11.4, 32.9), (-43.5, .7, 30, 32.9)], beds=[(-56.8, -53.9, 26.1, 32.2), (-4, -1, -50.4, -44.3), (-4, -1, -43.3, -37.2), (-26.3, -23.4, -43.3, -37.2), (-34, -31, -43.3, -37.2)], roses=[[(-35.1, -37.1), (-35.1, -44.8), (-22.1, -44.8), (-22.1, -37.1)]], slabs=(-.2, 39.5, -50.9, -25.5), steps=[(39.4, 48.4, -30.2, -26.6)], path=[(-52.7, 39.5), (-52.7, -19), (-51.6, -24.4), (-48.6, -28.6), (-44, -31), (-36.4, -31.4), (-36.4, -27.8), (-43, -27.4), (-46.4, -25.6), (-48.4, -22.6), (-49, -18), (-49, 39.5)]),
    'cbgpub02bib': dict(way=((-20.8, 36.7, -25.1, 27), (-20.4, 28., -15.4, 16.6)), low=[(28.4, 31.3, y, y + 6.1) for y in (12.3, 2.6, -8.4, -18.1)], walls=[[(-6.1, -11.9), (-6.1, -19.8), (6.9, -19.8), (6.9, -11.9)]])}

def thin(c, much, seed=8):
    """Snow on a garden that is swept and trodden: the game has none of it on these grounds, and one sees the green, the bricks and the flowers from above. much: of the little that lies there, in soft patches, more towards hedges and walls."""
    c.lies -= step(.55, .92, c.N[:, 2]); c.lies += much * step(.46, .72, cloud(c.P, .13, seed, 3)) * step(.3, .6, c.N[:, 2])
def lawn(c):
    """Grass and not green paint: tufts that stand close, dark between them, single dry and light blades, worn places where the soil comes through. The grain is as coarse as that of the ground beside it."""
    c.lay(c.all, LAWN, .95); n = cloud(c.P, .16, 3, 2); c.col = mix(mix(c.col, LAWN * V(1.24, 1.16, 1.1), .8 * step(.5, .72, n)), LAWN * .78, .8 * step(.5, .3, n))
    tuft, blade, dry = cloud(c.P, .9, 5, 2), cloud(c.P * V(1, .6, 1), 2.6, 11, 2), cloud(c.P * V(.55, 1, 1), 2.3, 23, 2)
    c.col = c.col * (.50 + .44 * step(.25, .75, tuft) + .62 * step(.28, .74, blade))[:, None]; c.col = mix(c.col, rgb(118, 122, 58), .55 * step(.64, .80, dry)); c.col = mix(c.col, rgb(70, 62, 40), .5 * step(.62, .78, cloud(c.P, .3, 31, 3)) * step(.4, .6, blade)); thin(c, .30)
def paving(c):
    """Bricks laid in a cross pattern, each a little other, a pale kerb along the edge"""
    s = 1.7; i, j = np.floor(c.a / s), np.floor(c.b / s); lying_ = (i - j) % 4 < 2; u, v = np.where(lying_, np.floor((c.a / s + (j % 4)) / 2), i), np.where(lying_, j, np.floor((c.b / s - (i % 4)) / 2 + 7)); tone = dice(u, v, 3 + lying_ * 5); c.lay(c.all, PAVING, .9); c.col = c.col * (.80 + .36 * tone)[:, None]; c.lay(.5 * (tone > .9), rgb(160, 146, 126)); e = np.minimum(np.abs((c.a / s + .5) % 1 - .5) * (np.where(lying_, 9., 1)), np.abs((c.b / s + .5) % 1 - .5) * np.where(lying_, 1, 9.)) * s; c.col = c.col * (1 - .32 * np.exp(-(e / .16) ** 2))[:, None]; c.lay(step(.7, .5, c.edge) * (np.abs(c.LN[:, 2]) > .5), KERB); c.lay((np.abs(c.LN[:, 2]) < .5) * 1., KERB * .9); thin(c, .16, 12)
def leaves(flowers=None, seed=3):
    """A hedge: tufts of leaves with light on top and dark gaps between them; flowers: their colour"""
    def paint(c):
        c.lay(c.all, LEAF, .95); n, tuft = cloud(c.P, 1.5, seed, 2), cloud(c.P, .55, seed + 9, 2); c.col = c.col * (.34 + .80 * n + .52 * tuft)[:, None] * (.80 + .34 * step(-.2, .9, c.N[:, 2]))[:, None]; c.col = c.col * (1 - .5 * step(.42, .30, n))[:, None]; c.lay(.4 * step(.62, .76, n), rgb(112, 132, 60)); flowers is not None and c.lay(step(.47, .55, cloud(c.P, 1.3, seed + 4, 2)) * step(.0, .4, c.N[:, 2]), flowers); thin(c, .34 if flowers is None else .12, seed + 20)
    return paint

def make(house, state='whole'):
    g = GROUNDS[house]; b = House(house, 'whole', lawn, weather=('',), dusty=0., deep=.5); b.keep = []; b.points = 1024; b.replaces = [house]; b.lift = 0; top = g.get('flat', .9); rect = lambda q: box(*q); stone_ = fieldstone(ROCK, 1.9, 3); rock = lambda c, u, v: (stone_(c, u, v), thin(c, .2, 15))
    if 'way' in g:
        (x0, x1, y0, y1), (i0, i1, j0, j1) = g['way']
        b.add([panel(put((0, 0, top)), rect(g['way'][0]), [rect(g['way'][1])] if x0 != i0 else []), rim(put((0, 0, top)), rect(g['way'][0]), 3.)], paving, fine=1.)
        'lawn' not in g and b.add([rim(put((0, 0, top)), rect(g['way'][1]), 1.5, False)], KERB * .9, fine=.6)
    if 'lawn' in g: b.add([panel(put((0, 0, top)), rect(g['lawn']))] + ([rim(put((0, 0, top)), rect(g['lawn']), 3.)] if 'way' not in g else []), lawn, fine=.8)
    lay = lambda plan, z, paint, **k: b.stack(plan, [(top - .3, 0), (top + z, 0)], paint, w=.1, **k)
    for x0, x1, y0, y1 in g.get('steps', ()): lay(box(x0, x1, y0, y1), .14, lambda c: rock(c, c.a, c.b))
    'path' in g and lay(g['path'][::-1] if turning(flatly(g['path'])) < 0 else g['path'], .14, lambda c: rock(c, c.a, c.b), fine=.8)
    if 'slabs' in g: cut = ashlar(SLATE_, (4.6, 3.4), 7, .16, .34, .22); lay(rect(g['slabs']), .16, lambda c: (cut(c, c.a, c.b), c.lay(.3 * step(.5, .65, cloud(c.P, .2, 6, 2)), rgb(120, 110, 90)), thin(c, .2, 17)), fine=.9)
    for kind, high, paint in (('hedges', 4.7, leaves()), ('low', 2.1, leaves(seed=7)), ('beds', 2.1, leaves(rgb(224, 184, 48), 9))):
        for i, (x0, x1, y0, y1) in enumerate(g.get(kind, ())):                # a soft long cushion, a little uneven
            along_y = y1 - y0 > x1 - x0; long, wide = (y1 - y0, x1 - x0) if along_y else (x1 - x0, y1 - y0); tall = kind == 'hedges'; n = max(4, int(long / (1.5 if tall else 1.3))); r = np.random.default_rng(i + 3); ring = ((-1, .97, -.1), (-1, 1.02, .36), (-1, .98, .74), (-1, .5, .98), (0, 0, 1.03), (1, .5, .98), (1, .98, .74), (1, 1.02, .36), (1, .97, -.1)); rows = []
            for t in np.linspace(0, 1, n + 1): end = .8 if t in (0, 1) else 1; tuft = lambda z: r.uniform(-1, 1) * (.16 if z > .1 else 0); rows.append([(t * long - long / 2 + (r.uniform(-.3, .3) if 0 < t < 1 else 0), s * wide / 2 * end * w * (1 + tuft(z)), z * high * (end if z > .1 else 1) * (1 + .7 * tuft(z))) for s, w, z in ring])
            net = np.array(rows); M = put(((x0 + x1) / 2, (y0 + y1) / 2, top), turned(('z', 90 if along_y else 0))); b.add(soft(net), paint, M, fine=1.2); b.add([face(net[0] if k_ else net[-1][::-1], V(-1. if k_ else 1., 0, 0)) for k_ in (1, 0)], paint, M, fine=1.)
    for path, bloom in [(q, rgb(224, 184, 48)) for q in g.get('walls', ())] + [(q, rgb(206, 120, 128)) for q in g.get('roses', ())]:
        for a, e in zip(path, path[1:]):
            d = unit(V(*e) - V(*a)); M = along((*(V(*a) - d * .6), top), (*(V(*e) + d * .6), top)); long = math.dist(a, e) + 1.2; b.box((0, long), (-.75, .75), (-.4, 2.5), lambda c: rock(c, c.a, c.c), at=[M], w=.15, fine=1.); b.hull([(.1, 2.4), (long - .1, 2.4), (long - .4, 3.5), (.4, 3.5)], .6, leaves(bloom, 13), w=.3, at=M, fine=1.2)
    b.casts(box(0, .1, 0, .1), (-1, -.5)); [b.casts(box(x0 + .3, x1 - .3, y0 + .3, y1 - .3), (0, top + 4.2)) for x0, x1, y0, y1 in g.get('hedges', ())]; return b
