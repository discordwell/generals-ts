# The Angry Mob's woman: a cloth over long hair, a blouse with short sleeves, open at the neck, a band round her waist, a skirt in folds down to her ankles with a broad band in the army's colour and a dark hem. A stone or a bottle with a burning rag, and a rifle once the mob is armed. What is new on every one of them stands in WEARS (mob_finds.py).
from mob_finds import *
import lotus_parts as she, women_parts as her
import rank_finds, gla_ideas as ideas
REPLACES, CARRIES = 'uimob02_skn', 'angry_throw'
BRINGS = {'armed': 'angry_rifle', 'g:1': 'angry_throw_aloft', 'g:2': 'angry_throw_aloft', 'g:3': 'angry_throw_aloft'}          # the upgrade that arms the mob; a thing in her left hand
wine = (rgb(128, 10, 50), rgb(146, 22, 64), rgb(102, 4, 38)); ochre = (rgb(170, 88, 14), rgb(188, 104, 24), rgb(140, 70, 8)); green = (rgb(4, 112, 62), rgb(18, 132, 80), rgb(0, 90, 48)); violet = rgb(88, 52, 84); BAND = 2.45, 5.6          # of her skirt, by far broader than the hem below it: three bands of one breadth would be a flag
def blouse(m, colour, edge=violet, over=None):
    def paint(c): over and over(c); c.lay(.55 * np.exp(-((c.z - 10.25) / .42) ** 2) * (c.x > 0), edge); neck_line(c, m.look['skin'], 11.20, .62, edge=edge)
    her.figure(m, skirted=True, top=colour, below=ochre, collar=0, belt=False, buttons=False, waist=.84, hips=.98, chest=1.14, shoulders=.92, over=paint); waistband(m, edge * .8)
    with dressed(m, cloth=colour): arms(m, hem=3.2, lean=.72, loose=1.12, shoulder=.78, over=lambda c: (over and over(c, c.y < 3.1), c.lay(band(3.01, 3.22, c.y, .02), edge, .9, .03)))
def sprigs(colour, large=.20):
    """Small flowers in rows."""
    def paint(c, where=1.): q = np.where(np.abs(c.LN[..., 0]) > .5, c.y, c.x) if c.p.name[:5] != 'sleev' else c.v * 3.; u, v = (q / .42 + .5 * (np.floor(c.s / .42) % 2)) % 1 - .5, (c.s / .42) % 1 - .5; c.lay(.9 * where * (1 - step(large - .04, large + .04, np.hypot(u, v))), colour)
    return paint
def skirt(m, colour, hem, over=None):
    skirt_of(m, colour, to=1.15, band_=BAND, hem=hem); p = m.part('skirt')
    if over is not None: repaint(p, lambda c: over(c, (c.z > BAND[1] + .05) | (c.z < BAND[0] - .9)))
    def within(c): c.lay(c.all, colour[0] * .95, .95); c.lay(band(*BAND, c.z, .03), ARMY * .96, .95, team=True); c.lay(step(BAND[0] + .05, BAND[0] - .05, c.z), hem, .95); c.open = .6          # one sees the band from within too
    inside(m, p, within, upto=7.9, off=.05)
def rows_across(colour): return lambda c, where: c.lay(.95 * where * (np.abs((c.z % .62) - .31) < .09), colour)
def hoops_(colour): return lambda c, where=1.: [c.lay(.9 * where * (1 - step(w - .012, w + .012, np.abs(((c.z if c.p.name[:5] != 'sleev' else c.y) + at) % .68 - .34))), colour) for at, w in ((.2, .125), (.54, .05))]          # a broad one and a narrow one by turns
def flowers(c, where):
    u, v = c.v * 7, c.s / 1.25; d = np.hypot((u + .5 * (np.floor(v) % 2)) % 1 - .5, v % 1 - .5); t = np.arctan2(v % 1 - .5, (u + .5 * (np.floor(v) % 2)) % 1 - .5); petal = .32 + .07 * np.cos(5 * t); c.lay(.92 * where * (1 - step(petal - .03, petal + .03, d)), rgb(172, 84, 120)); c.lay(where * (1 - step(.10, .13, d)), rgb(200, 168, 120))
def ribbon(m):
    """Her hair is open, and a narrow strip of the army's cloth keeps it from her brow."""
    gla.headband(m); p = m.part('band'); p.net = V(-.06, 0, 13.74) + (p.net - V(-.06, 0, 13.74)) * V(.90, .87, .60) + V(.02, 0, .10)
def her_hat(m): n = {p.name for p in m.parts}; gla.straw_hat(m); [larger(m, p.name, 1.14) for p in m.parts if p.name not in n]
def hair_and_face(hair, **k): return lambda m: her_face(m, hair, **k)
def her_face(m, colour, mouth=True, **k):
    with dressed(m, hair=colour): long_hair(m); she.head(m, 'head', **k); mouth and shout(m, 'head', 12.86, .13, .09)
def her_cloth(colour):
    def put(m):
        with dressed(m, scarf=colour): tied_cloth(m, size=1.27, front=13.76)
    return put
def in_the_armys(part, sprig=LINEN[0]):
    """Her cloth, dyed in the army's colour: its folds stay, and what was printed on it is pale."""
    return repaint(part, lambda c: (setattr(c, 'col', ARMY * np.clip(c.col.mean(-1, keepdims=True) / c.col.mean(), .72, 1.1)), setattr(c, 'team', 0 * c.team + 1), c.lay(.9 * (1 - step(.055, .085, np.hypot((c.t / .5 + .5 * (np.floor(c.s / .5) % 2)) % 1 - .5, (c.s / .5) % 1 - .5) * .5)), sprig)))
def dyed_cloth(m):
    """A cloth in the army's colour tied behind, with small pale flowers."""
    was = list(m.parts); her_cloth(LINEN)(m); [in_the_armys(p) for p in m.parts if p not in was]
def below_her_chin(m):
    """The same over her head and shoulders and tied below the chin, as the grandmothers have it."""
    was = list(m.parts); she.kerchief(m, cloth=LINEN, front=13.80, tied='chin', drop=.5); larger(m, 'kerchief', 1.17); [in_the_armys(p) for p in m.parts if p not in was]
WEARS = {
    's': ('blouse', [(1, 'a wine-coloured blouse', with_(blouse, wine)), (2, 'a dark blue one with small pale flowers', with_(blouse, INK, edge=rgb(150, 92, 52), over=sprigs(LINEN[0], .17))), (3, 'a plum-coloured one', with_(blouse, three(rgb(120, 34, 92)), edge=LINEN[0])), (4, 'a dull ochre one', with_(blouse, three(rgb(150, 92, 40)), edge=rgb(70, 48, 36))), (5, 'a brown one with pale hoops', with_(blouse, three(rgb(112, 62, 36)), edge=rgb(70, 40, 24), over=hoops_(rgb(186, 112, 58))))]),
    'p': ('skirt', [(1, 'an ochre skirt', with_(skirt, ochre, rgb(70, 16, 42))), (2, 'a rust-brown one with dark lines', with_(skirt, three(rgb(168, 84, 34)), rgb(40, 28, 30), rows_across(rgb(52, 34, 34)))), (3, 'a brick-coloured one', with_(skirt, three(rgb(146, 64, 38)), rgb(52, 36, 28))), (4, 'an olive one with large flowers', with_(skirt, OLIVE, rgb(62, 44, 32), flowers))]),
    'a': ('face', [(1, 'she shouts', hair_and_face(rgb(20, 15, 16), mood=-.7, jaw=1.03, cheek=1.04)), (2, 'an older one, grey hair', hair_and_face(rgb(150, 144, 138), mood=-.8, age=1., jaw=1.03, cheek=1.04, mouth=False)), (3, 'brown hair', hair_and_face(rgb(88, 54, 32), mood=-.6, jaw=1.03, cheek=1.04))]),
    'h': ('cloth', [(1, 'a green cloth tied behind, a shawl', with_shawl(her_cloth(green))), (2, "one in the army's colour", dyed_cloth), (3, 'one tied below the chin', below_her_chin), (4, 'a brown one, a shawl', with_shawl(her_cloth(BROWN))), (5, 'a band in her open hair, a shawl', with_shawl(ribbon)), (6, 'a hat of straw', her_hat)]),
    'f': ('feet', [(1, 'sandals', lambda m: her_sandals(m)), (2, 'canvas shoes', lambda m: street_shoes(m, rgb(218, 200, 164), rgb(222, 218, 205), lace=rgb(120, 104, 90), size=.92, dirt=.25))]),
    'b': ('throws', [(1, 'a stone', stone), (2, 'a bottle', bottle)]),
    'g': ('thing', [('1/4', 'a pan', pan), ('2/8', 'a broom', broom), ('3/25', 'a net of oranges', ideas.from_the_market(oranges))]),
}
CHOICES = {**rank_finds.HEALED, **(words(WEARS))}
def her_sandals(m): n = len(m.parts); her.sandals(m, strap=rgb(226, 184, 128)); m.parts = [p for p in m.parts if p.name != 'ankle']

def make():
    m = Man(cloth=wine, scarf=green, skin=rgb(208, 150, 108), hair=rgb(20, 15, 16)); her_neck(m); her.her_hands(m); her.bare_legs(m, top=7.35); under_her_skirt(m)
    put_on(m, WEARS, (CARRIES, 4100, dict(skirt=7.))); seat('muzzle', 'weapon', (2.35, 0, .50)); rank_finds.healed(m, **rank_finds.HAND, leg=None, head=None); return m
MOVES = [[('stand', 3, 30), ('stand_2', .6, 60), ('walk', .3, 60), ('run', .1, 20)], [('ready', .75, 30), ('strike', .07, -40), ('strike', .35, 30), ('strike', 1.1, 30)], [('die_back', 9, 30), ('die_front', 9, 60), ('hurt', .15, 30), ('die_spin', 9, 30)]]
