# The kinds of our trees. The toolbox is trees_kit.py, and docs/own-models.md says under "Trees" what a file has to have.
#
#   python3 tools/models/things/trees.py FOLDER [NAME ...]        makes them and the pictures of their families, and says what each costs
#   python3 tools/models/things/trees.py --choose NAME [HOW MANY]  looks at so many crowns of this kind from all sides and says which one is best: its number goes into ALL
#
# A family is one picture of 512 points: a function below that paints a Page. A further kind of a family is a line in ALL: its colours, its measures and the number of its crown.
import time
from trees_kit import *
from trees_leafy import LEAF_TREES, broadleaf, crowns, leafy, weepers
from trees_needle import CONIFERS, pines, spruces

def palms():
    """Leaves of two palms, dark green fronds and yellow green fans, of each those in the light above and those in the shade below; dry ones that hang; burnt ones; two trunks"""
    page = Page(); green, gold = dict(colour=(.30, .41, .15), tip=(.64, .69, .31), rib=(.64, .61, .34), folded=(1.14, .78)), dict(colour=(.48, .55, .18), tip=(.88, .88, .38), rib=(.66, .58, .32)); below = lambda look: {k: v if k == 'folded' else tuple(.62 * q for q in v) for k, v in look.items()}
    burnt = dict(pairs=26, loose=.2, torn=.45, colour=(.17, .15, .13), tip=(.25, .21, .17), rib=(.20, .17, .14))
    page.put('green', 0, 0, frond(3, **green)).put('green below', 68, 0, frond(5, **below(green))).put('gold', 136, 0, fan(11, **gold)).put('gold below', 136, 204, fan(13, **below(gold))).put('beard', 136, 408, beard(3)).put('burnt', 340, 0, frond(9, **burnt))
    return page.put('bark', 420, 0, bark(4, 40, 512, (.36, .29, .22), rough=.95, across=True, scale=5), True).put('soot', 472, 0, bark(5, 40, 512, (.17, .15, .13), rough=.5, across=True, scale=5), True)

def palm(page, seed, size=1., leaves='green', high=54.5, long=17.4, upper=6, lower=7, hanging=6, flared=.36):
    """`leaves` are green, gold or burnt. A smaller one is the same in all its parts. Those with fans have few, on long stems and as uneven as they come. `flared`: how far the old fronds stand off below."""
    t = Tree(page); r = np.random.default_rng(seed); top = np.array([-3.6, 0, high]); is_burnt, is_fan = leaves == 'burnt', leaves == 'gold'; wood, above, below = ('soot', leaves, leaves) if is_burnt else ('bark', leaves, leaves + ' below'); ones = lambda p: (1, 1, 1)
    t.tube([(0, 0, -.5), (.2, 0, 3.5), (-.6, 0, high * .5), top - (0, 0, .4)], [1.55, 1.0, .82, .78], wood, 5); t.tube([top - (0, 0, 2.2), top + (0, 0, 1.2)], [1.5, .5], wood, 4, along=(0, .1))
    def light(p): q = p - top + (0, 0, 7); return unit(unit(q) + (0, 0, .55))
    for k, (n, first, last, share, part) in enumerate(((upper, (.80, 1.15), (-.85, -.45), .94, above), (lower, (.10, .45), (-1.25, -.95), .92, below))):
        for j in range(n):
            if is_burnt and r.random() < .42: continue
            a = 2 * math.pi * (j + r.uniform(-.2, .2) * (1.6 if is_fan else 1)) / n + k * .45; reach = long * share * r.uniform(*((.80, 1.22) if is_fan else (.88, 1.06))); begins, ends = (r.uniform(*first) + (.15 if k else r.uniform(-.45, .25)), r.uniform(*last) + r.uniform(.15, .75)) if is_fan else (r.uniform(*first) - .5 * is_burnt, r.uniform(*last) - .35 * is_burnt)
            path = arch(top + (0, 0, .6 - .9 * k), a, reach, begins, ends, 3, r.normal(0, .25)); roll = r.normal(0, .5 if is_fan else .35); side = np.array([-math.sin(a), math.cos(a), 0]) * math.cos(roll) + np.array([0, 0, math.sin(roll)]); broad = np.array([.08, .52, 1, .84])
            t.strip(path, side, broad * 14.5 if is_fan else [4.4, 7.4, 6.8, 3.6], part, light, ones, flip=r.random() < .5, share=broad if is_fan else None)
    for j in range(0 if is_burnt else hanging): a = 2 * math.pi * (j + r.uniform(-.2, .2)) / hanging; d = np.array([math.cos(a), math.sin(a), 0]); off = r.uniform(.8, 1.3) * flared; tall = r.uniform(10, 13.5); t.sheet(top + d * (1 + tall * .5 * off) - (0, 0, 1.2 + tall * .5), d + (0, 0, off), (d[0] * -off, d[1] * -off, 1), 6.2, tall, 'beard', 0, light, ones, flip=j % 2)
    t.P = [p * size for p in t.P]; return t

GOLD = [(1, .82, .28), (1, .70, .25), (1, .92, .30), (1, .62, .23), (1, .84, .28)]      # one for each bough in turn, gold, orange and rust, for near by people know this tree as red as it is golden; the picture has redder and greener leaves among them

class Kind:
    """`make` takes the page, the number of the crown and, for the form for afar, how large its sheets are. `covers`: so many points the game's own covers from where one plays; ours never covers more. `is_bare`: it has no leaves. `says`: what stands in the file beside the mesh"""
    def __init__(self, family, seed, covers, make, middle=(0, 0, 21), light='green', is_bare=False, **says): self.family, self.seed, self.covers, self.make, self.middle, self.light, self.is_bare, self.says = family, seed, covers, make, middle, light, is_bare, says

def tall_palm(seed, covers, size=1., **more): return Kind('trees-palm', seed, covers, lambda page, seed, far=None: palm(page, seed, size, **more), middle=(-3 * size, 0, 32 * size), without=['BRANCHES'])
def fan_palm(seed, covers, size): return tall_palm(seed, covers, size, leaves='gold', upper=5, lower=4, long=17., flared=.42)

FAMILIES = {'trees-leaf': broadleaf, 'trees-crown': crowns, 'trees-hang': weepers, 'trees-fir': spruces, 'trees-palm': palms, 'trees-pine': pines}
ALL = {
    'ptdogwod03': Kind('trees-leaf', 31, 6170, leafy(GOLD, upper=.9, deep=.52), hue=(.03, .06, .08), loose=.5, afar=2.3),
    'ptpalm01': tall_palm(4, 3700), 'ptpalm02': tall_palm(7, 3700), 'ptpalm04': fan_palm(34, 2250, .765), 'ptpalm03': fan_palm(50, 2110, .755),
    'ptpalm01_b': tall_palm(4, 2180, leaves='burnt'), 'ptpalm03_b': tall_palm(4, 1240, size=.755, leaves='burnt'),
}
ALL.update({name: Kind(*words, **says) for name, (words, says) in (CONIFERS | LEAF_TREES).items()})      # the conifers: trees_needle.py; the other leaf trees: trees_leafy.py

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
        if 'without' not in kind.says: page.fit(near.mesh(), kind.middle, *((16, .12) if kind.is_bare else ()))
        far = None if 'without' in kind.says else afar(lambda sheet, k: kind.make(page, kind.seed, sheet, k), near, kind.middle, kind.light, is_matched=name in LEAF_TREES or kind.family == 'trees-leaf'); path = os.path.join(folder, name + '.glb')
        write(path, near.mesh(), far and far.mesh(), page, kind.family + '.webp', **kind.says); print(f'{name}: {os.path.getsize(path)} bytes, {time.time() - begun:.1f} s'); say('near by', near.mesh(), kind, 3.4)
        if far: say('for afar', far.mesh(), kind, 1.5)

if __name__ == '__main__': main(sys.argv[1:])
