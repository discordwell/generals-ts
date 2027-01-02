# The American pilot: a white flying helmet with a dark visor and a mask, a blue suit with shoulders in the army's colour, and on his back the pack of his parachute. His pistol stays in its holster; with the radio from his belt he calls for help.
from usa_crew_parts import *
import finds
import rank_finds
import usa_ideas
from rank_finds import from_

REPLACES, CARRIES = 'airplt_skn', carries('pilot', 'bare')
def shark(m):
    """A shark's grin painted across the dark visor of his helmet, as pilots do."""
    part = m.part('visor1'); a = np.linspace(-72, 72, 13); mid = 13.50 + .20 * (a / 72) ** 2; half = .225 * (1 - .92 * np.abs(a / 72) ** 2.6); R = []
    for t in (-1, -.35, .35, 1): q, n = finds.surface(part, [V(1.6 * math.cos(math.radians(x)), 1.5 * math.sin(math.radians(x)), z + t * h) for x, z, h in zip(a, mid, half)]); R.append(q + n * .022)
    def grin(c):
        q, h = c.u, np.interp(c.v, c.p.kv, half) * 2; t = np.abs((c.v * 17) % 1 - .5) * 2; y = q * h; c.lay(c.all, rgb(112, 20, 24), .6); tooth = np.maximum(1 - step(-.012, .012, y - .17 * (1 - t) * np.minimum(h / .4, 1)), 1 - step(-.012, .012, (h - y) - .19 * t * np.minimum(h / .4, 1))); c.lay(tooth, rgb(240, 238, 228), .6); c.lay(1 - step(.02, .03, np.minimum(y, h - y)), rgb(206, 44, 40), .6); c.open = .5
    m.add('shark', np.array(R), HEAD, grin, loop=False, fine=1.2, inside=(0, 0, 13.5))

def wheel(m, rim=1.9, thick=.2, black=rgb(34, 35, 38)):
    """The steering wheel of his wreck, which he has not let go of: a rim, three spokes, a button for the horn. In the space of `weapon`, 0 in his right hand (moves_usa_traits.py)."""
    a = np.arange(19) * 2 * np.pi / 18; c = V(0, rim, 0); on = lambda name, net, paint, **k: m.add(name, net, solid('weapon'), paint, space='weapon', **k); b = np.radians(np.arange(6) * 60.)
    def grip(c_): c_.lay(c_.all, black, .6); light(c_, .2); seam(c_, np.abs(c_.s / c_.p.lu * 18 % 1 - .5) * .6 - .02, .03, .02, .2)
    on('wheel', np.array([[c + V(math.sin(y) * thick * .9, -math.cos(t) * (rim + math.cos(y) * thick), math.sin(t) * (rim + math.cos(y) * thick)) for y in b] for t in a]), grip, fine=.8, inside=None)
    for i, t in enumerate((0, math.pi, math.pi * 1.5)): d = V(0, -math.cos(t), math.sin(t)); on(f'spoke{i}', pipe([c + V(.22, 0, 0) + d * .3, c + V(.1, 0, 0) + d * rim], [(.17, .05), (.13, .05)], 4, up=(1, 0, 0), close=(False, False)), plain(rgb(122, 126, 130), .5), fine=.5)
    def horn(c_): c_.lay(c_.all, black * 1.3, .6); light(c_, .15); c_.lay(1 - step(.20, .22, np.hypot(c_.b - rim, c_.c)), rgb(196, 44, 40), .5, .03)
    on('horn', turned([(.34, .0), (.32, .36), (.08, .42), (.02, .30), (.0, 0)], 10, tuple(c)), horn, fine=.9)

TRAITS = {'c': finds.Trait(10, 'shark', "a shark's grin painted on his visor", shark), 'd': finds.Trait(12, 'silk', 'a silk scarf', finds.silk), 'e': finds.Trait(4, 'wheel', 'the steering wheel of his wreck', wheel), 'o': finds.Trait(9, 'notices', 'a watch on his wrist; he notices who looks at him from near by', usa_ideas.watch)}
if usa_ideas.told('landed'): TRAITS['g'] = finds.Trait(3, 'parachute', 'the silk of his parachute under his arm', usa_ideas.parachute_silk)
BRINGS = {'e:1': 'pilot_wheel', 'o:1': 'pilot_notice'}          # he steers on with it, or greets
if usa_ideas.told('landed'): BRINGS = {'g:1': 'pilot_silk', **BRINGS}
EARNED = {
    'x:1': from_('veteran', 'marks', 'broad strokes on his helmet, before and behind', rank_finds.tally_marks),
    't:1': from_('elite', 'marks', 'as many on both sides', lambda m: rank_finds.tally_marks(m, ((128, 13.62), (-128, 13.62)), 'more-marks')),
    'u:1': from_('elite', 'heart', 'a red heart sewn on each sleeve', rank_finds.hearts),
    'r:1': from_('heroic', 'heroic', 'golden wings at his helmet', rank_finds.winged)}
CHOICES = rank_finds.words(EARNED, {**rank_finds.HEALED, **(finds.words(TRAITS, {'a': ('head', 'fair', 'a broad chin, unshaven', 'black'), 'b': ('leg', 'a pad for notes on the thigh', 'a pocket'), 'v': ('visor', 'dark', 'dark', 'amber')}))})

def make():
    m = Man(cloth=(rgb(54, 104, 126), rgb(68, 120, 140), rgb(44, 90, 112)), web=rgb(164, 166, 154), leather=rgb(72, 74, 78), lace=rgb(98, 100, 102), sole=rgb(46, 46, 48), glove=rgb(78, 84, 88), palm=rgb(62, 66, 70), strap=rgb(74, 80, 82), rubber=rgb(60, 64, 66), gun=rgb(74, 76, 78))
    def yoke(c):          # shoulders, sleeves and shins in the army's colour
        on = step(10.36, 10.40, c.z + .06 * np.abs(c.y)) * (c.u < c.row(15)); c.H *= 1 - .5 * on; c.lay(on, ARMY, .9, .015, team=True); c.lay(band(-.045, .045, c.y, .01) * (c.x > 0) * (c.u > c.row(7)) * (1 - on), rgb(150, 156, 156), .6, .015)
    m.trunk(girth=.95, vest=False, over=yoke); m.trousers(loose=.84); slip(m, 'trouser', .86, 2, (0, .8), lambda z: step(6.9, 7.3, z)); m.boots(length=.84, wide=.76); slip(m, 'shaft', .86, 2, (-.04, .8), np.ones_like); m.hands(); m.sleeves(army=False, loose=.86); sleeve = m.part('sleeve'); cloth = sleeve.paint; leg = m.leg.paint
    def arm(c): cloth(c); c.H *= .7; c.lay(1 - step(5.78, 5.82, c.y), ARMY, .9, .015, team=True)
    def shins(c):          # and a pale strip down each thigh, from the strap of the harness to the knee
        leg(c); c.lay((1 - step(-.03, .03, np.abs((c.v - .5) * c.p.lv) - .11 - .06 * (c.z - 4.6))) * (1 - step(-.06, -.02, c.z - loop_at(c.v))), rgb(146, 166, 172), .9, .012); on = 1 - step(4.84, 4.88, c.z); c.H *= 1 - .3 * on; c.lay(on, ARMY, .9, .015, team=True)
    sleeve.paint = arm; m.leg.paint = shins
    harness(m); parachute(m); holster(m); flying_helmet(m); mask(m); radio_pouch(m)
    if CARRIES == 'pilot': radio(m)          # only there is a movement in which he takes it
    for i, (skin, look) in enumerate(((None, dict(beard=.2)), (None, dict(beard=.4, jaw=1.06)), (rgb(128, 86, 62), dict(beard=.1, jaw=.94))), 1): m.only = f'a:{i}'; m.head(f'head{i}', skin=skin, **look); finds.neck(m, f'neck{i}', skin)
    for i, lens in enumerate(((rgb(30, 34, 40), rgb(74, 88, 100)),) * 2 + ((rgb(74, 46, 26), rgb(150, 104, 58)),), 1): m.only = f'v:{i}'; visor(m, f'visor{i}', lens=lens)
    m.part('visor2').like = 'visor1'
    m.only = 'b:1'; board(m)
    m.only = 'b:2'; pocket(m)
    finds.wear(m, TRAITS); rank_finds.wear(m, EARNED); rank_finds.healed(m, **rank_finds.HAND, leg_at=(4.95, 5.35), head=None); smaller(m, .92); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('look_about', 3, 30), ('look_about', 4.6, 60), ('look_about', 5.9, 30), ('shift_weight', 1.3, 30)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
