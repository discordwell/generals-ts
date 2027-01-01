# The GLA's soldier with the anti-aircraft missile: a wide tube of bright steel that grows into a long square box with two dark mouths, black clothes with steel blue on chest and shins, a brown back, head cloth, gloves and boots in the army's colour, two more missiles in a bag on his back.
from gla_rockets_parts import *

REPLACES, CARRIES = 'uismsd_skn', 'stinger'
CHOICES = {'a': ('head', 'a dark cloth over his face', 'a full beard', 'dark glasses, a short beard')}

def make():
    m = Man(cloth=(rgb(28, 28, 36), rgb(38, 38, 48), rgb(22, 22, 29)), web=rgb(82, 66, 49), vest=rgb(104, 126, 162), canvas=rgb(92, 62, 40), leather=rgb(120, 88, 58), lace=rgb(90, 72, 54), sole=rgb(50, 46, 42), skin=rgb(182, 130, 92), hair=rgb(74, 58, 46), iron=rgb(58, 59, 62), glove=ARMY, palm=ARMY * .84, scarf=(rgb(40, 40, 49), rgb(52, 52, 62), rgb(32, 32, 39)), tube=rgb(118, 124, 132))
    L = m.look; dark = L['cloth']
    def waistcoat(c):          # brown leather behind, steel blue cloth before, open over the dark shirt; below it a sash in the army's colour
        on = c.rows(7, 15, .004) * (1 - (c.x > 0) * step(-.03, .03, .30 + (c.z - 9.1) * .10 - np.abs(c.y))); before = step(.02, .10, c.x); c.H *= 1 - .3 * on; c.lay(on, mix(np.broadcast_to(L['canvas'], c.P.shape), L['vest'] * .92, before) * (.94 + .14 * cloud(c.P, .9, 8, 2))[..., None], .85, .05); seam(c, np.where(on > .5, c.x - .06, 9), .04, .02, .16); c.lay(c.rows(5, 7, .003), ARMY, .9, .03, team=True); drape(c, .03, 1.0, (1, 1, .5), 31)
    m.trunk(vest=False, over=waistcoat); m.skirt(to=6.9, flare=1.14, hem='army', top=8.58); with_legs(m); m.neck(); m.hands()
    m.trousers(loose=1.04, seed=13, bloused=False); wound_shins(m, top=3.3, colour=rgb(112, 150, 210))
    m.boots(length=.98, wide=.98, laced=False)
    for p in map(m.part, ('shaft', 'foot', 'palm', 'index', 'thumb')):          # boots and gloves in the army's colour, all but soles and straps
        def army(c, old=p.paint): keep, L['leather'] = L['leather'], ARMY; old(c); L['leather'] = keep; c.team = step(.45, .60, c.col.mean(-1))
        p.paint = army
    quiver(m, L['canvas'] * .85); m.pouch('side', (-.05, 2, 8.75), .8, .9, .34, colour=L['web'], both=True)
    m.wrap(army=True, low=.42, tail=False); calm(m, 'wrap', .7); tail(m)
    m.sleeves(until=4.95, army=False, loose=1.04); bands(m.forearms(4.3))
    m.scarf(face=True); m.part('scarf-face').only = 'a:1'          # one scarf for all, drawn up over the face by one of them
    m.only = 'a:1'; m.head('head1', skull=True, beard=.3)
    m.only = 'a:2'; m.head('head2', skull=True, full=1., mood=-.3); m.ears('ears2')
    m.only = 'a:3'; m.head('head3', skull=True, eyes=False, beard=.9, jaw=1.06); m.goggles('goggles3'); m.ears('ears3')
    m.only = None; missile_launcher(m); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('aim', 0, 30), ('fire', .1, -40), ('reload', .6, 30), ('reload', 1.0, 60)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
