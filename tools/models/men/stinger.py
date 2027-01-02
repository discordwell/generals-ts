# The GLA's soldier with the anti-aircraft missile: a wide tube of bright steel that grows into a long square box with two dark mouths, black clothes with steel blue on the chest, a brown back, head cloth, gloves and the cloth round his shins in the army's colour, boots of pale suede, two more missiles in a bag on his back.
from gla_rockets_parts import *
import gla_finds as gla
from gla_finds import with_
import rank_finds

REPLACES, CARRIES = 'uismsd_skn', 'stinger'

DARK = (rgb(28, 28, 36), rgb(38, 38, 48), rgb(22, 22, 29)); STEEL = rgb(104, 126, 162)
def waistcoat(m, colour):
    """Leather behind, cloth before, open over the dark shirt; below it a sash in the army's colour."""
    def cloth(c):
        on = c.rows(7, 15, .004) * (1 - (c.x > 0) * step(-.03, .03, .30 + (c.z - 9.1) * .10 - np.abs(c.y))); before = step(.02, .10, c.x); c.H *= 1 - .3 * on; c.lay(on, mix(np.broadcast_to(m.look['canvas'], c.P.shape), colour * .92, before) * (.94 + .14 * cloud(c.P, .9, 8, 2))[..., None], .85, .05); seam(c, np.where(on > .5, c.x - .06, 9), .04, .02, .16); c.lay(c.rows(5, 7, .003), ARMY, .9, .03, team=True); drape(c, .03, 1.0, (1, 1, .5), 31)
    m.trunk(vest=False, over=cloth)
def legs(m, cloth): m.trousers(loose=1.04, seed=13, bloused=False); gla.dyed(m, ['trouser'], cloth); wound_shins(m, top=4.9); gla.repaint(m.leg, lambda c: c.lay(1 - step(1.20, 1.24, c.z), m.look['leather'], .9))          # strips in the army's colour from the knee to the ankle, where his boots begin
def wound(m, face=False):
    """The cloth of the army's colour wound round his head, low behind, and a dark one round his neck."""
    m.wrap(army=True, low=.42, tail=False); calm(m, 'wrap', .7); tail(m); face or gla.small_scarf(m, m.look['scarf'])
    if face: m.scarf(face=True)
on_neck = lambda make, **k: lambda m: make(m, scarf=m.look['scarf'], **k)
WEARS = dict([('s', ('waistcoat', [(1, 'a waistcoat of steel blue', with_(waistcoat, STEEL)), (2, 'one the colour of sand', with_(waistcoat, rgb(178, 166, 130))), (3, 'an olive one', with_(waistcoat, rgb(112, 124, 72)))])), gla.faces(),
    ('h', ('hat', [(1, 'a cloth wound round his head', wound), (2, 'a dark cloth over his face', with_(wound, True)), (3, 'a cloth tied behind', on_neck(gla.tied_behind)), (4, 'a woollen hat', on_neck(gla.woollen_hat)), (5, 'a checked cloth tied behind', lambda m: (gla.checked_cloth(m, scarf=False), gla.small_scarf(m, m.look['scarf'])))          # no cap: its peak lies in the sight when he shoots
        ])),
    ('p', ('trousers', [(1, 'black trousers', with_(legs, DARK)), (2, 'jeans', with_(legs, gla.JEANS)), (3, 'olive ones', with_(legs, gla.OLIVE)), (4, 'grey ones', with_(legs, gla.GREYISH))]))])
CHOICES = {**rank_finds.HEALED, **(gla.words(WEARS))}

def make():
    m = Man(cloth=(rgb(28, 28, 36), rgb(38, 38, 48), rgb(22, 22, 29)), web=rgb(82, 66, 49), vest=rgb(104, 126, 162), canvas=rgb(92, 62, 40), leather=rgb(186, 168, 134), lace=rgb(90, 72, 54), sole=rgb(50, 46, 42), skin=rgb(182, 130, 92), hair=rgb(74, 58, 46), iron=rgb(58, 59, 62), glove=ARMY, palm=ARMY * .84, scarf=(rgb(40, 40, 49), rgb(52, 52, 62), rgb(32, 32, 39)), tube=rgb(118, 124, 132))
    L = m.look; dark = L['cloth']
    gla.dress(m, {'s': WEARS['s']}); m.skirt(to=6.9, flare=1.14, hem='army', top=8.58); with_legs(m); m.neck(); m.hands()
    m.boots(length=.98, wide=.98, laced=False)
    for p in map(m.part, ('palm', 'index', 'thumb')):          # gloves in the army's colour, all but their straps; none of it on his feet, where it looks like slippers
        def army(c, old=p.paint): keep, L['leather'] = L['leather'], ARMY; old(c); L['leather'] = keep; c.team = step(.45, .60, c.col.mean(-1))
        p.paint = army
    quiver(m, L['canvas'] * .85); m.pouch('side', (-.05, 2, 8.75), .8, .9, .34, colour=L['web'], both=True)
    m.sleeves(until=4.95, army=False, loose=1.04); bands(m.forearms(4.3))
    missile_launcher(m); gla.dress(m, {k: w for k, w in WEARS.items() if k != 's'}); gla.lighter(m, CARRIES, 4900); rank_finds.healed(m, arm=None, head=None, leg=[p.name for p in m.parts if p.name.startswith('trouser')]); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('aim', 0, 30), ('fire', .1, -40), ('reload', .6, 30), ('reload', 1.0, 60)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
