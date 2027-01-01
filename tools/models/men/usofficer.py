# The American officer in his dress uniform: a white cap with a dark peak, a dark blue tunic with a thin red line, white belt and gloves, a pistol.
from suits_parts import *

REPLACES, CARRIES = 'aiofcr_skn', 'pistol'
CHOICES = {'a': ('head', 'an older one', 'a younger one, darker')}

def make():
    m = Man(**{**SUIT, **dict(cloth=(rgb(25, 32, 68), rgb(31, 37, 76), rgb(22, 28, 61)), gleam=rgb(75, 87, 147), slacks=(rgb(29, 35, 70), rgb(34, 40, 78), rgb(26, 32, 64)), shine=rgb(100, 111, 168), glove=rgb(230, 230, 226), palm=rgb(219, 219, 214), web=rgb(219, 219, 214), hair=rgb(123, 102, 85))}); L = m.look; white, red = rgb(240, 240, 234), rgb(206, 40, 36); dark = rgb(160, 110, 80)
    def edged(c):          # the line down the front, hem and collar, buttons, breast pockets
        front = c.x > 0; c.lay(front * (c.u < c.row(12)) * (1 - step(.085, .115, np.abs(c.y))), red, .9, .02); c.lay(c.rows(0, 1) + (c.u >= c.row(1)) * (1 - step(.20, .24, c.s - c.p.lu * c.row(1))), red, .9, .015); c.lay(step(c.row(11) + .004, c.row(11) + .012, c.u), red, .9, .02)
        d = np.maximum(np.abs(np.abs(c.y) - .78) - .34, np.abs(c.z - 10.72) - .34); c.lay(front * (1 - step(-.02, .02, d)), L['cloth'][1] * 1.05, rise=.03); seam(c, np.where(front & (d < 0), c.z - 10.82 + .1 * np.abs(np.abs(c.y) - .78), 9), .03)
        for q in (11.5, 10.95, 10.4, 9.85, 9.3): c.lay(front * (1 - step(.05, .08, np.hypot(c.y - .19, c.z - q))), L['metal'], .5, .03)
        for s in (-1, 1): c.lay(front * (1 - step(.04, .065, np.hypot(c.y - s * .78, c.z - 10.72))), L['metal'], .5, .03)
        bright(c)
    jacket(m, closed=True, over=edged); belt(m, white, (8.53, 8.90))
    def cuffs(c): c.lay(band(5.00, 5.14, c.y, .012) + band(5.34, 5.48, c.y, .012), red, .9, .015); bright(c)
    arms(m, L['cloth'][1], cuffs); shoulder_boards(m, edge=red); slacks(m); shoes(m); hands(m, glove=True); dress_cap(m)
    m.only = 'a:1'; neck(m); face(m, 'head1', skull=True, shaven=.25, jaw=1.06, mood=.2); m.ears('ear1')
    m.only = 'a:2'; neck(m, 'neck2', dark); face(m, 'head2', rgb(46, 40, 38), skull=True, shaven=.12, jaw=.96, mood=.3, skin=dark); m.ears('ear2', dark)
    m.only = None; pistol(m); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('aim', 0, 30), ('fire', .1, -40), ('reload', .8, 30), ('look_about', 1, 200)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
