# The GLA's worker: a cloth in the army's colour over head and neck, an open waistcoat over bare brown skin, wide trousers in the army's colour, bare feet, a heavy hammer.
from gla_street_parts import *

REPLACES, CARRIES = 'uiwrkr_skn', 'worker'
CHOICES = {'a': ('head', 'a moustache and a beard of some days', 'an older one, a grey beard', 'young')}

def make():
    m = Man(skin=rgb(178, 114, 62), hair=rgb(48, 38, 34))
    cloth = thin_cloth(m); bare_trunk(m, cloth); waist_cord(m)
    def bands(c): leather = rgb(70, 58, 50); c.lay(band(5.30, 5.85, c.y, .015), leather, .8, .05); [seam(c, c.y - q, .03, .02, .12) for q in (5.40, 5.75)]; c.lay(band(2.62, 2.84, c.y, .015), leather, .8, .04)
    waistcoat(m, bare_arms(m, paint=bands)); bare_hands(m); loose_trousers(m, cloth); bare_feet(m); kerchief(m)
    m.only = 'a:1'; m.head('head1', skull=True, full=.35, beard=.9, mood=-.1)
    m.only = 'a:2'; m.head('head2', skull=True, full=.5, beard=.5, jaw=1.04, mood=.2); with_look(m, m.part('head2'), hair=rgb(112, 104, 98))
    m.only = 'a:3'; m.head('head3', skull=True, beard=.45, jaw=.93, skin=rgb(160, 100, 54))
    m.only = None; supplies(m)
    if shown_in('worker/stand', 'load'): hammer(m, 'weapon', out=0); mine_detector(m)          # one of the three is seen at a time
    else: hammer(m)          # movements that know nothing of his tools: the hammer stays in his hand
    return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('hammer', 0, 30), ('hammer', .45, 60), ('aim', .6, 30), ('carry', .3, 30)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
