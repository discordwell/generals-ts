# The GLA's worker: a cloth in the army's colour over head and neck, an open waistcoat over bare brown skin, wide trousers in the army's colour, bare feet. He builds with a hammer as long as he is, and brings in money in a large crate.
from gla_street_parts import *

REPLACES, CARRIES = 'uiwrkr_skn', 'worker'
CHOICES = {'a': ('head', 'a moustache and a beard of some days', 'an older one, a grey beard', 'young')}

SHIRT = (rgb(244, 220, 150), rgb(250, 232, 178), rgb(218, 190, 118))          # as the sun on white cloth: white itself is lost on snow, and deeper yellow is orange in a desert's evening, so that one takes a blue army's worker for a red one
def make():
    m = Man(skin=rgb(228, 142, 70), hair=rgb(48, 38, 34))
    cloth = thin_cloth(m); bare_trunk(m, cloth); waist_cord(m)
    def bands(c): leather = rgb(70, 58, 50); c.lay(band(5.30, 5.85, c.y, .015), leather, .8, .05); [seam(c, c.y - q, .03, .02, .12) for q in (5.40, 5.75)]; c.lay(band(2.62, 2.84, c.y, .015), leather, .8, .04)
    waistcoat(m, bare_arms(m, paint=bands, lean=.82), SHIRT); bare_hands(m); loose_trousers(m, cloth); bare_feet(m, .92); kerchief(m)
    m.only = 'a:1'; m.head('head1', skull=True, full=.35, beard=.9, mood=-.1)
    m.only = 'a:2'; m.head('head2', skull=True, full=.5, beard=.5, jaw=1.04, mood=.2); with_look(m, m.part('head2'), hair=rgb(112, 104, 98))
    m.only = 'a:3'; m.head('head3', skull=True, beard=.45, jaw=.93, skin=rgb(198, 120, 60))
    m.only = None; calm_face(m, 'head1', 'head2'); calm_face(m, 'head3', skin=rgb(198, 120, 60)); sledge(m); supplies(m); 'load' in movements()['worker/stand'] and mine_detector(m); return m          # one of the three is seen at a time, and none while he walks with empty hands: the movements say which, and as long as they do not know the detector he has none
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('hammer', 0, 30), ('hammer', .45, 60), ('aim', .6, 30), ('carry', .3, 30)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
