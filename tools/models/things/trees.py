# The kinds of our trees. The toolbox is trees_kit.py, and docs/own-models.md says under "Trees" what a file has to have.
#
#   python3 tools/models/things/trees.py FOLDER [NAME ...]        makes them and the pictures of their families, and says what each costs
#   python3 tools/models/things/trees.py --choose NAME [HOW MANY]  looks at so many crowns of this kind from all sides and says which one is best: its number goes into ALL
#
# A family is one picture of 512 points: a function below that paints a Page. A further kind of a family is a line in ALL: its colours, its measures and the number of its crown.
import time
from trees_kit import *

def broadleaf():
    fork = dict(forks=3, size=.062, gap=.036, ragged=.22)
    return Page().put('a', 0, 0, leafy_bough(3, **fork)).put('b', 256, 0, leafy_bough(8, bare=.28, **fork)).put('c', 0, 256, leafy_bough(12, bare=.24, **{**fork, 'forks': 4})).put('bark', 448, 256, bark(1, 64, 256, (.66, .59, .51)), True)

def leafy(colours, wide=17., high=16.6, middle=(0, 0, 23.8), count=50, **more):
    """A leaf tree: an airy egg of boughs round a trunk that one sees all the way up. `wide` and `high` are half of its crown's breadth and height."""
    def make(page, seed, far=None, turn=0):
        t = Tree(page); k, top = wide / 17, middle[2] + high * .78; shape = {**dict(rise=(-.18, .66), plump=.96), **more, **(dict(plump=far, spin=turn, far_out=.08, ragged=.04, between=0, astray=.2) if far else {})}; boughs(t, seed, round(count * .32) if far else count, middle, wide, high, colours, 'abc', **shape)
        t.tube([(0, 0, -.5), (.2, 0, top)] if far else [(0, 0, -.5), (.1, 0, 4 * k), (.2, 0, top)], [1.1 * k, .22 * k] if far else [1.25 * k, .85 * k, .22 * k], 'bark', 3 if far else 4, [(.85,) * 3, (.95,) * 3, (.55,) * 3][-2 if far else 0:]); return t
    return make

def conifers():
    page = Page()
    for row, snow in ((0, 0), (256, .62)): name = 's' if snow else ''; page.put('a' + name, 0, row, bough(3, pairs=11, snow=snow)).put('b' + name, 192, row, bough(8, pairs=11, needles=1700, snow=snow)).put('top' + name, 384, row, bough(5, 64, 256, needles=420, long=.30, pairs=14, snow=snow)).put('bark' + name, 464, row, bark(2, 48, 256, (.46, .37, .31)), True)
    return page

def pine(page, seed, high=46.5, wide=14.9, colour=(.92, 1.06, .44), snow='', is_far=False, **more):
    t = Tree(page); conifer(t, seed, high, wide, colour, ['a' + snow, 'b' + snow], 'top' + snow, **{**(dict(tiers=7, most=7, deep=.40, dim=.94, hue=.012, lift=1.0, warm=(1, 1, 1)) if snow else {}), **(dict(tiers=5, most=4, least=2, plump=.95, slim=1.0, droop=(.62, .58), peak=(23, 9.5)) if is_far else {}), **more})
    t.tube([(0, 0, -.5), (0, 0, 12)] if is_far else [(0, 0, -.5), (0, 0, 3), (0, 0, 20)], [1.1, .7] if is_far else [1.35, .95, .5], 'bark' + snow, 3 if is_far else 4, [(.9,) * 3, (.45,) * 3] if is_far else [(.85,) * 3, (.8,) * 3, (.4,) * 3])
    return t

def palms():
    """Leaves of two palms, dark green fronds and yellow green fans, of each those in the light above and those in the shade below; dry and burnt ones; two trunks"""
    page = Page(); green, gold = dict(colour=(.24, .34, .11), tip=(.54, .58, .22), rib=(.58, .55, .28)), dict(colour=(.40, .41, .12), tip=(.70, .66, .24), rib=(.60, .52, .27)); below = lambda look: {k: tuple(.55 * q for q in v) for k, v in look.items()}
    dry = dict(pairs=24, torn=.25, loose=.25, lean=1.15, colour=(.40, .28, .16), tip=(.58, .44, .27), rib=(.36, .25, .15)); burnt = dict(pairs=26, loose=.2, torn=.45, colour=(.17, .15, .13), tip=(.25, .21, .17), rib=(.20, .17, .14))
    for i, (name, field) in enumerate((('green', frond(3, **green)), ('green below', frond(5, **below(green))), ('gold', fan(11, **gold)), ('gold below', fan(13, **below(gold))), ('dry', frond(7, **dry)), ('burnt', frond(9, **burnt)))): page.put(name, 68 * i, 0, field)
    return page.put('bark', 420, 0, bark(4, 40, 512, (.36, .29, .22), rough=.95, across=True, scale=5), True).put('soot', 472, 0, bark(5, 40, 512, (.17, .15, .13), rough=.5, across=True, scale=5), True)

def palm(page, seed, size=1., leaves='green', high=54.5, long=17.4, upper=6, lower=7, hanging=6):
    """`leaves` are green, gold or burnt. A smaller one is the same in all its parts."""
    t = Tree(page); r = np.random.default_rng(seed); top = np.array([-3.6, 0, high]); is_burnt = leaves == 'burnt'; wood, above, below = ('soot', leaves, leaves) if is_burnt else ('bark', leaves, leaves + ' below'); ones = lambda p: (1, 1, 1)
    t.tube([(0, 0, -.5), (.2, 0, 3.5), (-.6, 0, high * .5), top - (0, 0, .4)], [1.55, 1.0, .82, .78], wood, 5); t.tube([top - (0, 0, 2.2), top + (0, 0, 1.2)], [1.5, .5], wood, 4, along=(0, .1))
    def light(p): q = p - top + (0, 0, 7); return unit(unit(q) + (0, 0, .55))
    for k, (n, first, last, share, part) in enumerate(((upper, (.80, 1.15), (-.85, -.45), .94, above), (lower, (.10, .45), (-1.25, -.95), .92, below))):
        for j in range(n):
            if is_burnt and r.random() < .42: continue
            a = 2 * math.pi * (j + r.uniform(-.2, .2)) / n + k * .45; path = arch(top + (0, 0, .6 - .9 * k), a, long * share * r.uniform(.88, 1.06), r.uniform(*first) - .5 * is_burnt, r.uniform(*last) - .35 * is_burnt, 3, r.normal(0, .25)); roll = r.normal(0, .35); side = np.array([-math.sin(a), math.cos(a), 0]) * math.cos(roll) + np.array([0, 0, math.sin(roll)]); t.strip(path, side, [2.0, 7.0, 12.0, 10.0] if leaves == 'gold' else [4.4, 7.4, 6.8, 3.6], part, light, ones, flip=r.random() < .5)
    for j in range(0 if is_burnt else hanging): a = 2 * math.pi * (j + r.uniform(-.25, .25)) / hanging; d = np.array([math.cos(a), math.sin(a), 0]); m = top + d * 2.9 - (0, 0, 5.0); t.sheet(m, d + (0, 0, .25), (d[0] * -.25, d[1] * -.25, -1), 5.4, r.uniform(9, 11.5), 'dry', 0, light, ones)
    t.P = [p * size for p in t.P]; return t

GOLD = [(1, .90, .31), (1, .86, .29), (.97, .92, .32)]      # one for each bough in turn; the picture has redder and greener leaves among them

class Kind:
    """`make` takes the page, the number of the crown and, for the form for afar, how large its sheets are. `covers`: so many points the game's own covers from where one plays; ours never covers more. `says`: what stands in the file beside the mesh"""
    def __init__(self, family, seed, covers, make, middle=(0, 0, 21), light='green', **says): self.family, self.seed, self.covers, self.make, self.middle, self.light, self.says = family, seed, covers, make, middle, light, says

def fir(**more): return lambda page, seed, far=None, turn=0: pine(page, seed, **more, **(dict(plump=far, turn=turn, is_far=True) if far else {}))

def tall_palm(seed, covers, size=1., **more): return Kind('trees-palm', seed, covers, lambda page, seed, far=None: palm(page, seed, size, **more), middle=(-3 * size, 0, 32 * size), without=['BRANCHES'])

FAMILIES = {'trees-leaf': broadleaf, 'trees-fir': conifers, 'trees-palm': palms}
ALL = {
    'ptdogwod03': Kind('trees-leaf', 31, 6170, leafy(GOLD), hue=(.03, .06, .08), loose=.5, afar=2.3),
    'ptpine01_hi': Kind('trees-fir', 3, 5140, fir(), middle=(0, 0, 23), replaces=['ptpine01_hi', 'ptpine01'], hue=(.10, .06, .10), loose=.5),
    'ptpine01_s': Kind('trees-fir', 11, 3640, fir(high=43.3, wide=13.6, snow='s', colour=(1, 1, 1)), middle=(0, 0, 23), light='snow', hue=(.02, .02, .02), loose=.4),
    'ptpalm01': tall_palm(4, 3700), 'ptpalm02': tall_palm(7, 3700), 'ptpalm04': tall_palm(4, 2250, size=.765, leaves='gold'), 'ptpalm03': tall_palm(7, 2110, size=.73, leaves='gold'),
    'ptpalm01_b': tall_palm(4, 2180, leaves='burnt'), 'ptpalm03_b': tall_palm(4, 1240, size=.755, leaves='burnt'),
}

def say(what, mesh, kind, scale):
    a = looks.covers(mesh, middle=kind.middle, scale=scale, far=looks.FAR * 3.4 / scale); print(f'   {what}: {len(mesh["T"])} triangles; from where one plays it covers {a[:, 0].mean():.0f} points, {a[:, 0].max():.0f} at most, and the card works out {(a[:, 1] / a[:, 0]).mean():.2f} times as many; colour {looks.tone(mesh, middle=kind.middle, light=kind.light).round().astype(int)}')

def main(words):
    if words[0] == '--choose':
        kind = ALL[words[1]]; page = FAMILIES[kind.family](); score, seed, covered, drawn, gap = best(lambda seed: kind.make(page, seed), range(int(words[2]) if len(words) > 2 else 40), kind.covers * .985, kind.middle); print(f'{words[1]}: crown {seed}, covers {covered:.0f} of {kind.covers} points, {drawn:.2f} times as many worked out, largest gap {gap:.3f}'); return
    folder, names = words[0], words[1:] or list(ALL); pages = {}; os.makedirs(folder, exist_ok=True)
    for name in names:
        begun, kind = time.time(), ALL[name]
        if kind.family not in pages: pages[kind.family] = FAMILIES[kind.family](); save(pages[kind.family], os.path.join(folder, kind.family + '.webp'))
        page = pages[kind.family]; near = kind.make(page, kind.seed); page.fitted = None
        if 'without' not in kind.says: page.fit(near.mesh(), kind.middle)
        far = None if 'without' in kind.says else afar(lambda sheet, k: kind.make(page, kind.seed, sheet, k), near, kind.middle, kind.light); path = os.path.join(folder, name + '.glb')
        write(path, near.mesh(), far and far.mesh(), page, kind.family + '.webp', **kind.says); print(f'{name}: {os.path.getsize(path)} bytes, {time.time() - begun:.1f} s'); say('near by', near.mesh(), kind, 3.4)
        if far: say('for afar', far.mesh(), kind, 1.5)

if __name__ == '__main__': main(sys.argv[1:])
