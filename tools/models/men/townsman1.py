# A townsman in America: dark fair hair down to his shoulders, a white shirt with short sleeves that hangs over his blue jeans, dark shoes.
from people_parts import *

REPLACES, CARRIES = 'ciaman01_skn', 'folk'
CHOICES = {'a': ('head', 'long fair hair, a short beard', 'older, sandy hair to the neck and a moustache')}

def make():
    m = Man(skin=rgb(214, 158, 112), hair=rgb(150, 108, 52), eye=rgb(84, 112, 128)); white = rgb(240, 226, 196); jeans = denim(rgb(8, 58, 112))
    def rib(c): d = c.s - c.p.lu * c.p.ku[-3]; c.lay(band(-.12, .2, d, .015), white * .93, rise=.02)
    trousers(m, jeans, below=7.45); shirt(m, white, jeans, hem=7.45, over=rib); shoes(m, rgb(34, 28, 26)); arms(m, white, hem=2.95); hands(m); neck(m)
    m.only = 'a:1'; somebody(m, 'head1', jaw=1.08, nose=1.1, shaven=.3, mood=.2, beard=.5, moustache=.55, grey=rgb(140, 98, 50)); long_hair(m, 'mane1', tint=rgb(220, 178, 98))
    m.only = 'a:2'; grey = rgb(150, 118, 76); somebody(m, 'head2', hair=grey, jaw=1.1, full=1.03, nose=1.15, age=.6, moustache=.9, shaven=.3, mood=.1); long_hair(m, 'mane2', grey, low=11.9, brow=14.05, seed=3, parting=-.1, tint=rgb(168, 140, 104))
    m.only = None; return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('panic', .1, 20), ('panic_2', 1.1, 30)], [('stand', 4.4, 30), ('stand_2', 3, 30), ('stand_3', 4.1, 40), ('cheer', .8, 30)], [('die_back', 9, 30), ('die_front', 9, 60), ('die_spin', 9, -50), ('panic', 1.0, -50)]]
