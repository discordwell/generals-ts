# The American missile defender.
from body import *
from weapons import Javelin
import stage

REPLACES, CARRIES = 'nithnt_skn', 'tube'          # the game's model in whose place he stands; which movements are his
CHOICES = {'a': ('head', 'dark glasses and two tubes of night vision', 'an open face and the bracket alone', 'dark glasses and one tube')}

def make():
    m = Man(); m.trunk(); m.braces(); m.trousers(); m.knees(); m.boots(); m.cargo(); m.neck(); m.sleeves(); m.hands()
    V_ = m.look['vest']
    m.pouch('mag', (1, 0, 10.05), .70, 1.10, .34); m.pouch('mags', (1, .74, 10.03), .70, 1.10, .34, both=True); m.pouch('chest', (1, 0, 11.08), 1.25, .50, .16, flap=.5, tab=False)
    m.pouch('side', (-.05, 2, 9.9), .95, .95, .34, both=True); m.pouch('belt', (-.6, 1.6, 8.7), .72, .80, .34, flap=.45)
    m.pack(); m.bag(); m.helmet()
    m.only = 'a:1'; m.head('head1', eyes=False); m.goggles('goggles1'); m.night_vision('nv1', 2)
    m.only = 'a:2'; m.head('head2', eyes=True, beard=.3, jaw=1.08, mood=-.3); m.night_vision('nv2', 0)
    m.only = 'a:3'; m.head('head3', eyes=False, beard=.75, jaw=.94); m.goggles('goggles3'); m.night_vision('nv3', 1)
    m.only = None; Javelin(m); return m

# He aims: the tube on his right shoulder, the eye at the eyepiece
WEAPON = place((2.45, -.95, 11.55), about('y', -1))
LEFT = Javelin.LEFT
def standing(): return stage.stand(WEAPON, LEFT, chest=-14, lean=3)
# Where the launcher lies in the space of the game's own, so that both tubes have one axis
THEIRS = place((5.5, .95, -1.1))
VIEWS = [('sta', 0, 20), ('sta', 0, 200), ('sta', 0, 110), ('ata', 50, 110), ('rna', 8, 60), ('rna', 16, 60), ('ida', 150, 20), ('dta', 100, 20)]
MOVES = [[('tube/stand', 0, 30), ('tube/walk', .3, 60), ('tube/run', .1, 20), ('tube/run', .3, -60)], [('tube/aim', 0, 30), ('tube/fire', .1, -40), ('tube/load', 1.5, 30), ('tube/load', 3, 30)], [('tube/die_back', 9, 30), ('tube/die_front', 9, 60), ('tube/hang', 0, 30), ('tube/free_fall', 0, 30)]]
