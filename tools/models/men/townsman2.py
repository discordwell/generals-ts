# A townsman of the east: black hair, a pale blue shirt with a collar, its sleeves rolled up, a belt, grey-blue trousers, brown shoes.
from people_parts import *

REPLACES, CARRIES = 'cinmciv01_skn', 'folk'
CHOICES = {'a': ('head', 'black hair parted on one side', 'older, grey at the temples')}

def make():
    m = Man(skin=rgb(214, 162, 116), hair=rgb(56, 46, 44)); blue = rgb(156, 206, 210); grey = plain_cloth(rgb(78, 92, 128))
    def front(c): y = np.abs(c.y); up = c.u > c.row(7); seam(c, np.where((c.x > 0) & up, y - .12, 9), .025, .02, .10); [c.lay((c.x > 0) * up * (1 - step(.045, .07, np.hypot(c.y, c.z - z))), rgb(232, 232, 222), .6, .03) for z in (9.3, 9.95, 10.6)]; d = np.maximum(np.abs(c.y - .78) - .32, np.abs(c.z - 10.45) - .36) + 9 * (c.x < 0); seam(c, d, .025, .03, .14)
    shirt(m, blue, grey, belt=rgb(60, 44, 36), opening=.85, over=front, girth=.95); collar(m, blue * 1.03); trousers(m, grey, belted=True); shoes(m, rgb(70, 46, 34)); arms(m, blue, hem=3.75, rolled=True, lean=.92, loose=.9); hands(m); neck(m)
    m.only = 'a:1'; somebody(m, 'head1', jaw=.95, cheek=1.2, nose=.85, shaven=.12, mood=.3, apart=1.04); hair(m, 'hair1', rim=(14.04, 13.98, 13.92, 13.56, 13.38, 13.18, 13.08, 13.05), high=.24, parting=.30, sweep=.06, tint=rgb(88, 74, 68), gloss=.07)
    m.only = 'a:2'; somebody(m, 'head2', jaw=1.04, cheek=1.3, nose=.95, full=1.03, age=.7, shaven=.15, apart=1.04); hair(m, 'hair2', rgb(70, 66, 68), rim=(14.06, 14.00, 13.94, 13.58, 13.38, 13.14, 13.02, 12.98), thick=.75, parting=-.30, tint=rgb(132, 128, 128))
    m.only = None; return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('panic', .1, 20), ('panic_2', 1.1, 30)], [('stand', 4.4, 30), ('stand_2', 3, 30), ('stand_3', 4.1, 40), ('cheer', .8, 30)], [('die_back', 9, 30), ('die_front', 9, 60), ('die_spin', 9, -50), ('panic', 1.0, -50)]]
