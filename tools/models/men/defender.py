# The American missile defender.
from body import *
from weapons import Javelin
import finds
import rank_finds
import usa_ideas
from rank_finds import from_

REPLACES, CARRIES = 'nithnt_skn', 'tube'          # the game's model in whose place he stands; which movements are his
def sat_on(m):
    """A flat place on the crown of his helmet, rubbed smooth: he sits on it whenever nothing happens (`brings`)."""
    def rubbed(c): d = np.hypot(c.v - .5, c.u - .5) * 2; c.lay(c.all, m.look['cover'][2] * .92, .55); c.lay(1 - step(.35, .75, d + .25 * cloud(c.P, 3., 4, 2)), m.look['cover'][1] * 1.06, .4); [seam(c, (c.P - V(0, 0, 14)) @ unit(V(math.cos(a), math.sin(a), 0)) - q, .02, .01, .16) for a, q in ((.4, .1), (1.9, -.15), (2.7, .2))]
    m.add('sat-on', finds.patch(m.part('helmet'), (-.1, 0, 15.2), 1.0, .9, 4, 4, lambda x, y: .016, up=(1, 0, 0)), solid('hat'), rubbed, loop=False, fine=.9, inside=(0, 0, 13))

TRAITS = {
    'c': finds.Trait(10, 'cushion', 'a sofa cushion on his shoulder, for the tube', finds.cushion), 'd': finds.Trait(13, 'toothbrush', 'a toothbrush under the band of his helmet', finds.toothbrush, 'i:1'), 'i': finds.Trait(30, 'head', 'a soft hat', finds.soft_hat),
    'k': finds.Trait(2, 'goggles', 'dark goggles before his eyes', lambda m: m.goggles()), 'n': finds.Trait(8, 'sits', 'sits down on his helmet when nothing happens', sat_on, 'i:1'), 'o': finds.Trait(5, 'notices', 'a watch on his wrist; he notices who looks at him from near by', usa_ideas.watch)}
if usa_ideas.told('housed'): TRAITS['j'] = finds.Trait(5, 'pie', 'a pie for the road', usa_ideas.pie)
BRINGS = {'n:1': 'tube_seat', 'o:1': 'tube_notice'}
BY_NIGHT = {'l:1': 'tube_night', 'l:3': 'tube_night'}          # as a Ranger
EARNED = {
    'x:1': from_('veteran', 'blossom', 'a white blossom on his left shoulder; on the right one his launcher lies', lambda m: rank_finds.lei(m, (9,))),
    't:1': from_('elite', 'blossom', 'three more, none where his launcher lies', lambda m: rank_finds.lei(m, (1, 7, 11))),
    'u:1': from_('elite', 'heart', 'a red heart sewn on each sleeve', rank_finds.hearts),
    'r:1': from_('heroic', 'heroic', 'a garland of white blossoms, but for the place where his launcher lies', lambda m: rank_finds.lei(m, (0, 6, 8, 10)))}
CHOICES = rank_finds.words(EARNED, {**rank_finds.HEALED, **(finds.words(TRAITS, {'a': ('face', 'fair, unshaven', 'black, a grey moustache', 'brown, a broad chin'), 'i': ('head', 'a helmet'), 'l': ('night vision', 'two tubes', 'the bracket alone', 'one tube')}))})
# skin, hair, and the numbers of his head; every thing of his sits right on each
FACES = ((rgb(212, 160, 122), rgb(112, 82, 54), dict(beard=.6, jaw=.94, skull=True)), (rgb(112, 74, 54), rgb(104, 98, 92), dict(beard=.1, jaw=1.06, mood=.35, lip=True, skull=True)), (rgb(192, 136, 96), rgb(52, 42, 38), dict(beard=.35, jaw=1.08, mood=-.3, skull=True)))

def make():
    m = Man(vest=rgb(76, 70, 50), web=rgb(64, 58, 42), cloth=(rgb(84, 126, 46), rgb(108, 148, 64), rgb(64, 102, 36)), cover=(rgb(186, 186, 158), rgb(210, 206, 184), rgb(146, 150, 122)), tube=rgb(38, 43, 36), gleam=rgb(138, 147, 128), iron=rgb(42, 46, 42), case=rgb(74, 80, 70), rubber=rgb(34, 36, 34), leather=rgb(190, 184, 154), lace=rgb(140, 134, 110), sole=rgb(64, 60, 50)); m.trunk(); m.braces()
    m.trousers(colour=(rgb(88, 142, 44), rgb(112, 164, 64), rgb(68, 116, 34))); m.knees(); m.boots(); m.cargo(); m.sleeves(); m.hands()
    V_ = m.look['vest']
    m.pouch('mag', (1, 0, 10.05), .70, 1.10, .34); m.pouch('mags', (1, .74, 10.03), .70, 1.10, .34, both=True); m.pouch('chest', (1, 0, 11.08), 1.25, .50, .16, flap=.5, tab=False)
    m.pouch('side', (-.05, 2, 9.9), .95, .95, .34, both=True); m.pouch('belt', (-.6, 1.6, 8.7), .72, .80, .34, flap=.45)
    m.pack(); m.bag(); m.only = 'i:1'; m.helmet()
    for i, (skin, hair, look) in enumerate(FACES, 1): m.only = f'a:{i}'; finds.face(m, f'head{i}', skin, hair, **look); m.ears(f'earlobe{i}', skin); finds.neck(m, f'neck{i}', skin)
    for i, tubes in enumerate((2, 0, 1), 1): m.only = f'l:{i}'; m.night_vision(f'nv{i}', tubes)
    m.needs = {'l': 'i:1'}; m.only = None; Javelin(m); finds.wear(m, TRAITS)
    for p in m.parts:          # the helmet and what is on it can be taken off
        if p.only and p.only[:2] in ('i:', 'l:', 'd:') and p.only != 'i:2/30' and 'nv' not in p.bones(np.zeros((1, 3))): p.bones = solid('hat')
    rank_finds.wear(m, EARNED); rank_finds.healed(m, head=dict(front=(.70, 13.50), tall=.22)); return m

MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('aim', 0, 30), ('fire', .1, -40), ('load', 1.5, 30), ('load', 3, 30)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
