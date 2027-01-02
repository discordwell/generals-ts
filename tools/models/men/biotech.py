# The American who cleans poison away: a closed orange suit with a hood and a large clear pane, trouser legs over pale yellow rubber boots, rubber gloves, a tank on his back with the danger sign on it, and from it a hose to the long silver lance that he sprays with.
from usa_crew_parts import *
import finds
import rank_finds

REPLACES, CARRIES = 'aitech_skn', carries('spray', 'hip')
TRAITS = {'c': finds.Trait(11, 'tape', 'silver tape over two tears in his suit', finds.taped), 'd': finds.Trait(25, 'duck', 'a small rubber duck on his harness', finds.duck)}
CHOICES = {**rank_finds.HEALED, **(finds.words(TRAITS, {'a': ('head', 'a man', 'another, unshaven, with a broad chin', 'a woman, black')}))}

def make():
    m = Man(cloth=(rgb(222, 122, 30), rgb(232, 138, 44), rgb(204, 106, 24)), web=rgb(198, 106, 30), pad=rgb(222, 122, 32), leather=rgb(64, 68, 68), sole=rgb(44, 46, 46), glove=rgb(62, 68, 68), palm=rgb(50, 55, 55), rubber=rgb(58, 62, 62), strap=rgb(70, 74, 74))
    L = m.look
    def yoke(c):          # a pale belt, shoulders in the army's colour, a covered zip
        c.lay(c.rows(5, 7, .003), rgb(200, 198, 186)); on = step(10.94, 10.98, c.z + .10 * np.abs(c.y)) * (c.u < c.row(15)); c.H *= 1 - .5 * on; c.lay(band(-.17, .17, c.y, .012) * (c.x > 0) * (c.u > c.row(7)), L['cloth'][2], rise=.03); c.lay(on, ARMY, .9, .015, team=True)
    m.trunk(girth=1.05, vest=False, over=yoke); m.trousers(loose=1.14, bloused=False, colour=(rgb(190, 76, 20), rgb(204, 92, 28), rgb(168, 60, 16))); L['leather'] = rgb(212, 190, 98); m.boots(laced=False, wide=1.06); m.neck(); m.hands(); m.sleeves(army=False, loose=1.16); gauntlets(m); m.knees(); sleeve = m.part('sleeve'); cloth = sleeve.paint
    def arm(c): cloth(c); on = 1 - step(3.30, 3.36, c.y); c.H *= 1 - .4 * on; c.lay(on, ARMY, .9, .015, team=True)
    sleeve.paint = arm
    harness(m, colour=L['rubber'] * 1.1, thighs=False, apart=.72); tank(m); hood(m); Sprayer(m); (cord if CARRIES == 'spray' else hose)(m)
    m.only = 'a:1'; pane(m, 'pane1', beard=.2)
    m.only = 'a:2'; pane(m, 'pane2', beard=.4, jaw=1.06)
    m.only = 'a:3'; pane(m, 'pane3', beard=0., jaw=.90, skin=rgb(140, 96, 70))
    finds.wear(m, TRAITS); rank_finds.healed(m, **rank_finds.HAND, head=None); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('aim', 0, 30), ('fire', 1.1, 30), ('fire', 3.3, 30), ('look_about', 3.6, 30)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
