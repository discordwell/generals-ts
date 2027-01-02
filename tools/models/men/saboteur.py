# The GLA's saboteur: a black hood with a slit for the eyes, goggles on his brow, dark clothes, sleeves and gaiters in the army's colour, down to the ankle of his dull yellow rubber boots, pale rope round chest and shoulder, a yellow pack. He carries no weapon: he climbs in.
from gla_street_parts import *
import gla_finds as gla
from gla_finds import with_
import rank_finds
from rank_finds import from_

REPLACES, CARRIES = 'uisabotr_skn', carries('sneak')

GREY = (rgb(52, 53, 52), rgb(62, 63, 61), rgb(43, 44, 43)); BLACK = rgb(38, 38, 43); RUBBER = rgb(164, 146, 80)          # of his boots: dull, or they are the brightest thing on the field by night
def legs(m, cloth, stripe=None):
    """Lean trousers, and gaiters in the army's colour from the knee to the ankle: on his feet it looked like slippers."""
    m.trousers(loose=.89, seed=13); gla.dyed(m, ['trouser'], cloth, stripe); net = m.leg.net; low = step(4.05, 3.65, net[..., 2])[..., None]; net[..., :2] = V(0, .8) + (net[..., :2] - V(0, .8)) * (1 - .17 * low)
    def high(c): on = 1 - step(4.62, 4.66, c.z); c.H *= 1 - .6 * on; c.lay(on, ARMY, .8, .03, team=True); c.lay(band(4.40, 4.64, c.z, .015), ARMY * .86, .8, .03, team=True); folds(c, c.p.lu - 1.0, .5, 4, .04, .12, .9, (-.3, .3), seed=21)
    repaint(m.leg, high)
def pack(m, colour):
    m.pack(1.94, 2.75, .96, 10.42, roll=False, army=False, side=False); [with_look(m, m.part(n), canvas=colour, web=colour * .9) for n in ('pack', 'pack-back', 'lid')]
WEARS = dict([('a', ('head', [(1, 'a slit for the eyes', lambda m: balaclava(m, 'mask', BLACK)), (2, 'two holes', lambda m: balaclava(m, 'mask', BLACK, holes=True, mood=.1)), (3, 'a slit, darker skin', lambda m: balaclava(m, 'mask', BLACK, skin=rgb(176, 124, 84))), (4, 'a grey hood', lambda m: balaclava(m, 'mask', rgb(92, 96, 104)))])),
    ('h', ('brow', [(1, 'goggles on his brow', lambda m: goggles_up(m, next(p for p in m.parts if p.name == 'mask-a1'), army=True)), (2, 'a cloth round his brow', gla.headband), (3, 'a woollen hat over the hood', with_(gla.woollen_hat, scarf=False))])),
    ('p', ('trousers', [(1, 'grey trousers', with_(legs, GREY)), (2, 'those of a tracksuit', with_(legs, gla.BLACK, rgb(196, 192, 180))), (3, 'dark green ones', with_(legs, gla.GREEN)), (4, 'jeans', with_(legs, tuple(c * .8 for c in gla.JEANS)))])),
    ('k', ('pack', [(1, 'a yellow pack', with_(pack, rgb(216, 152, 46))), (2, 'an olive one', with_(pack, rgb(112, 124, 72))), (3, 'a pale grey one', with_(pack, rgb(170, 176, 176)))]))])
EARNED = {
    'x:1': from_('veteran', 'insulator', 'a white insulator on each shoulder', lambda m: rank_finds.insulators(m, rank_finds.TWO)),
    't:1': from_('elite', 'insulator', 'four more', lambda m: rank_finds.insulators(m, rank_finds.SIX)),
    'r:1': from_('heroic', 'heroic', 'a string of white insulators round his neck', rank_finds.insulators)}
CHOICES = rank_finds.words(EARNED, {**rank_finds.HEALED, **(gla.words(WEARS))})

def make():
    grey = GREY; dark = (rgb(36, 45, 38), rgb(46, 56, 47), rgb(28, 35, 31)); ochre = rgb(196, 148, 56); black = BLACK
    m = Man(cloth=dark, web=ochre, canvas=rgb(216, 152, 46), vest=rgb(142, 90, 38), leather=rgb(46, 46, 48), sole=rgb(44, 44, 46), glove=rgb(46, 46, 50), palm=rgb(36, 36, 40), skin=rgb(232, 176, 120), hair=rgb(44, 38, 36))
    m.trunk(vest=False, girth=.94, over=lambda c: (c.lay(1 - step(8.60, 8.64, c.z), grey[0]), c.lay((c.u > c.row(14)) * 1., black))); m.hands()
    m.boots(laced=False, length=.91, wide=.85); repaint(m.part('shaft'), lambda c: (c.lay(c.all, RUBBER, .8), c.lay(step(1.20, 1.24, c.z), ARMY * .96, .8, .03, team=True))); repaint(m.part('foot'), lambda c: (c.lay(step(.34, .38, c.z), RUBBER, .8), c.lay(step(.34, .38, c.z) * step(1.30, 1.33, c.x - .25 * (c.z - .6)), RUBBER * .84, .8, .03)))          # none of the army's colour on his feet, where it looks like slippers
    thin_sleeves(m, short=2.65, lean=.90, cuff=ochre * .9); hood_neck(m, black)
    def yoke(c): d = np.where(c.x > -.1, c.z - 11.0 - .16 - .12 * np.abs(c.y) - .5 * step(.95, 1.25, np.abs(c.y)), c.z - 11.45); c.lay(step(-.02, .02, d) * (c.u < c.row(14)) * (1 - step(.92, .96, np.abs(c.y) * (c.x < -.1))), ARMY, .9, .03, team=True)
    repaint(m.body, yoke)
    pack_straps(m, lambda c: (c.lay(c.all, ARMY * .9, .8, team=True), seam(c, edge_of(c) - .05, .03)))
    strap_ends(m, lambda c: (c.lay(c.all, ARMY * .9, .8, team=True), seam(c, edge_of(c) - .05, .03)), [m.body], [[(-1.7, .68 * s, 11.0), (-1.35, .76 * s, 11.5), (-1., .86 * s, 11.75), (-.7, .93 * s, 11.9)] for s in (1, -1)] + [[(-1.8, .8 * s, 9.46), (-1.5, 1.5 * s, 9.42), (-.9, 2.3 * s, 9.4)] for s in (1, -1)], .30)
    m.pouch('hip2', (-.35, 2, 8.2), .75, .95, .34, colour=m.look['vest']); m.pouch('behind', (-2, 0, 8.72), .9, .7, .34, colour=m.look['vest'])
    rope(m)
    gla.dress(m, WEARS); gla.lighter(m, CARRIES, 4700); rank_finds.wear(m, EARNED); rank_finds.healed(m, **rank_finds.HAND, head=None, leg=[p.name for p in m.parts if p.name.startswith('trouser')]); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('look_about', 1, 200), ('cheer', 1, 30), ('wounded', 1, 60), ('hurt', .2, 40)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
