# The GLA's soldier with the anti-aircraft missile: a wide tube of dark metal that grows into a long square box, black clothes with light grey on chest and shins, head cloth, bands and boots in the army's colour, more missiles in a bag behind his hip.
from gla_rockets_parts import *

REPLACES, CARRIES = 'uismsd_skn', 'stinger'
CHOICES = {'a': ('head', 'a dark cloth over his face', 'a full beard', 'dark glasses, a short beard')}

def make():
    m = Man(cloth=(rgb(36, 36, 42), rgb(48, 48, 55), rgb(28, 28, 34)), web=rgb(92, 76, 56), vest=rgb(156, 166, 178), canvas=rgb(116, 80, 46), leather=rgb(120, 88, 58), lace=rgb(90, 72, 54), sole=rgb(50, 46, 42), skin=rgb(182, 130, 92), hair=rgb(74, 58, 46), iron=rgb(58, 59, 62), scarf=(rgb(50, 50, 57), rgb(64, 64, 72), rgb(40, 40, 46)), tube=rgb(82, 83, 86))
    L = m.look; dark = L['cloth']
    def waistcoat(c):          # brown leather behind, light grey cloth before, open over the dark shirt; below it a sash in the army's colour
        on = c.rows(7, 15, .004) * (1 - (c.x > 0) * step(-.03, .03, .30 + (c.z - 9.1) * .10 - np.abs(c.y))); before = step(.02, .10, c.x); c.H *= 1 - .3 * on; c.lay(on, mix(np.broadcast_to(L['canvas'], c.P.shape), L['vest'] * .92, before) * (.94 + .14 * cloud(c.P, .9, 8, 2))[..., None], .85, .05); seam(c, np.where(on > .5, c.x - .06, 9), .04, .02, .16); c.lay(c.rows(5, 7, .003), ARMY, .9, .03, team=True); drape(c, .03, 1.0, (1, 1, .5), 31)
    m.trunk(vest=False, over=waistcoat); m.skirt(to=6.9, flare=1.14, hem='army', top=8.58); with_legs(m); m.neck(); m.hands(glove=False)
    m.cloth = lambda c, seed=7, **k: c.lay(c.all, camo(c, rgb(42, 43, 50), rgb(54, 55, 62), rgb(34, 35, 41), seed=seed)); m.trousers(loose=1.04, seed=13, bloused=False); wound_shins(m, top=3.5, colour=rgb(164, 174, 186)); del m.cloth
    m.boots(length=.98, wide=.98, laced=False)
    for p in (m.part('shaft'), m.part('foot')):
        def army(c, old=p.paint): keep, L['leather'] = L['leather'], ARMY; old(c); L['leather'] = keep; c.team = step(.45, .60, c.col.mean(-1))          # all but the sole
        p.paint = army
    missile_bag(m, L['canvas'] * .8); m.pouch('side', (-.05, 2, 8.75), .8, .9, .34, colour=L['web'], both=True)
    m.wrap(army=True, low=.42); calm(m, 'wrap', .7); tail = m.part('wrap-tail').net; tail[1] += V(.20, 0, 0); tail[2] += V(.05, 0, 0)          # it comes out from below the cloth
    bands(m.sleeves(until=4.95, army=False, loose=1.04), 2.0, 2.84); bands(m.forearms(4.3))
    m.scarf(face=True); m.part('scarf-face').only = 'a:1'          # one scarf for all, drawn up over the face by one of them
    m.only = 'a:1'; m.head('head1', skull=True, beard=.3)
    m.only = 'a:2'; m.head('head2', skull=True, full=1., mood=-.3); m.ears('ears2')
    m.only = 'a:3'; m.head('head3', skull=True, eyes=False, beard=.9, jaw=1.06); m.goggles('goggles3'); m.ears('ears3')
    m.only = None; missile_launcher(m); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('aim', 0, 30), ('fire', .1, -40), ('reload', .6, 30), ('reload', 1.0, 60)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
