# The GLA's saboteur: a black hood with a slit for the eyes, goggles on his brow, dark clothes, sleeves and high boots in the army's colour, pale rope round chest and shoulder, a yellow pack. He carries no weapon: he climbs in.
from gla_street_parts import *

REPLACES, CARRIES = 'uisabotr_skn', carries('sneak')
CHOICES = {'a': ('head', 'a slit for the eyes', 'two holes', 'a slit, darker skin')}

def make():
    grey = (rgb(52, 53, 52), rgb(62, 63, 61), rgb(43, 44, 43)); dark = (rgb(36, 45, 38), rgb(46, 56, 47), rgb(28, 35, 31)); ochre = rgb(196, 148, 56); black = rgb(38, 38, 43)
    m = Man(cloth=dark, web=ochre, canvas=rgb(216, 152, 46), vest=rgb(142, 90, 38), leather=rgb(46, 46, 48), sole=rgb(44, 44, 46), glove=rgb(46, 46, 50), palm=rgb(36, 36, 40), skin=rgb(232, 176, 120), hair=rgb(44, 38, 36))
    m.trunk(vest=False, girth=.94, over=lambda c: (c.lay(1 - step(8.60, 8.64, c.z), grey[0]), c.lay((c.u > c.row(14)) * 1., black))); m.hands()
    with_look(m, m.trousers(loose=.89, seed=13), cloth=grey); net = m.leg.net; low = step(4.05, 3.65, net[..., 2])[..., None]; net[..., :2] = V(0, .8) + (net[..., :2] - V(0, .8)) * (1 - .17 * low)
    def high(c): on = 1 - step(3.72, 3.76, c.z); c.H *= 1 - .6 * on; c.lay(on, ARMY, .8, .03, team=True); c.lay(band(3.50, 3.74, c.z, .015), ARMY * .86, .8, .03, team=True); folds(c, c.p.lu - 1.0, .5, 4, .04, .12, .9, (-.3, .3), seed=21)
    repaint(m.leg, high); m.boots(laced=False, length=.91, wide=.85); repaint(m.part('shaft'), lambda c: c.lay(c.all, ARMY * .96, .8, team=True)); repaint(m.part('foot'), lambda c: (c.lay(step(.34, .38, c.z), ARMY * .92, .8, team=True), c.lay(step(.34, .38, c.z) * step(1.30, 1.33, c.x - .25 * (c.z - .6)), ARMY * .78, .8, .03, team=True)))
    thin_sleeves(m, short=2.65, lean=.90, cuff=ochre * .9); hood_neck(m, black)
    def yoke(c): d = np.where(c.x > -.1, c.z - 11.0 - .16 - .12 * np.abs(c.y) - .5 * step(.95, 1.25, np.abs(c.y)), c.z - 11.45); c.lay(step(-.02, .02, d) * (c.u < c.row(14)) * (1 - step(.92, .96, np.abs(c.y) * (c.x < -.1))), ARMY, .9, .03, team=True)
    repaint(m.body, yoke)
    pack_straps(m, lambda c: (c.lay(c.all, ARMY * .9, .8, team=True), seam(c, edge_of(c) - .05, .03)))
    strap_ends(m, lambda c: (c.lay(c.all, ARMY * .9, .8, team=True), seam(c, edge_of(c) - .05, .03)), [m.body], [[(-1.7, .68 * s, 11.0), (-1.35, .76 * s, 11.5), (-1., .86 * s, 11.75), (-.7, .93 * s, 11.9)] for s in (1, -1)] + [[(-1.8, .8 * s, 9.46), (-1.5, 1.5 * s, 9.42), (-.9, 2.3 * s, 9.4)] for s in (1, -1)], .30)
    m.pack(1.94, 2.75, .96, 10.42, roll=False, army=False, side=False); m.pouch('hip2', (-.35, 2, 8.2), .75, .95, .34, colour=m.look['vest']); m.pouch('behind', (-2, 0, 8.72), .9, .7, .34, colour=m.look['vest'])
    rope(m)
    m.only = 'a:1'; balaclava(m, 'mask1', black)
    m.only = 'a:2'; balaclava(m, 'mask2', black, holes=True, mood=.1)
    m.only = 'a:3'; balaclava(m, 'mask3', black, skin=rgb(176, 124, 84))
    m.only = None; goggles_up(m, m.part('mask1'), army=True); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('look_about', 1, 200), ('cheer', 1, 30), ('wounded', 1, 60), ('hurt', .2, 40)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
