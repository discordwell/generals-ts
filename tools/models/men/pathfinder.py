# The American pathfinder: a sniper in a suit of rags from his hood to his calves, and a very long rifle with a scope, cloth in the army's colour wound round it.
from usa_field_parts import *
import finds
import rank_finds
import usa_ideas
from rank_finds import from_

REPLACES, CARRIES = 'aipfdr_skn', 'sniper'
TRAITS = {
    'b': finds.Trait(3, 'veil', 'a cloth over mouth and nose', lambda m: veil(m, 'veil', rgb(118, 116, 72))), 'c': finds.Trait(11, 'feather', 'the feather of a hawk in his hood', finds.feather), 'd': finds.Trait(13, 'daisies', 'two daisies in his hood', finds.daisies), 'e': finds.Trait(5, 'bird', 'a small pale bird takes his hood for a bush', usa_ideas.little_bird)}
BRINGS = {'e:1': 'sniper_bird'}          # it comes, sits on him and flies on (moves_usa_more.py)
EARNED = {
    'x:1': from_('veteran', 'feather', 'a white feather of an owl on each shoulder', lambda m: rank_finds.owl_feathers(m, rank_finds.TWO)),
    't:1': from_('elite', 'feather', 'four more', lambda m: rank_finds.owl_feathers(m, rank_finds.SIX)),
    'r:1': from_('heroic', 'heroic', 'a collar of white feathers', rank_finds.owl_feathers)}
CHOICES = rank_finds.words(EARNED, {**rank_finds.HEALED, **(finds.words(TRAITS, {'a': ('face', 'patches of green and brown on it', 'brown, unshaven', 'black, two strokes of green on each cheek')}))})

def make():
    m = Man(cloth=(rgb(92, 102, 60), rgb(108, 116, 70), rgb(76, 88, 52)), leather=rgb(66, 58, 38), lace=rgb(92, 84, 54), sole=rgb(44, 40, 34), iron=rgb(42, 45, 38), web=rgb(92, 88, 62)); L = m.look
    coarse(m, cols=6); m.boots(laced=False); m.hands(); army_gloves(m); holding(m, ((.18, 6.22, 11.33), (.28, 6.47, 11.36), (.44, 6.67, 11.36), (.64, 6.81, 11.38), (.84, 6.91, 11.43))); ghillie(m)
    def smears(c):          # large soft patches of green and brown, on one side otherwise than on the other; eyes and mouth stay free
        y, z = np.abs(c.y), c.z; on = step(-.15, .2, c.x) * (1 - .9 * np.exp(-((y - .30) / .17) ** 4 - ((z - 13.33) / .07) ** 2) - .7 * np.exp(-(y / .24) ** 4 - ((z - 12.81) / .06) ** 2))
        for seed, C in ((23, (96, 108, 66)), (37, (112, 92, 62))): c.col = mix(c.col, rgb(*C), .55 * on * step(.47, .60, cloud(c.P * V(1, 1, .9), 1.25, seed, 2)))
    m.only = 'a:1'; m.head('head1', beard=.3); over(m, 'head1', smears).fine *= 1.35          # the calm things get more of the picture, the rags less: so the file stays below 300 KB
    m.only = 'a:2'; finds.face(m, 'head2', rgb(190, 134, 94), rgb(62, 48, 40), beard=.6, jaw=1.06, mood=-.2)
    def strokes(c):          # two fingers dipped in green and drawn down across each cheek
        y, z = np.abs(c.y), c.z; [c.lay(.8 * band(-.035, .035, (y - q) + (z - 13.05) * .35, .012) * band(12.86, 13.22, z, .03) * (c.x > .1), rgb(86, 116, 58), .9) for q in (.36, .50)]
    m.only = 'a:3'; finds.face(m, 'head3', rgb(118, 80, 58), rgb(40, 34, 32), beard=.25, jaw=.97, mood=.1); over(m, 'head3', strokes)
    for i, skin in ((1, None), (2, rgb(190, 134, 94)), (3, rgb(118, 80, 58))): m.only = f'a:{i}'; finds.neck(m, f'neck{i}', skin)
    m.only = None; usa_ideas.ragged(m); sniper(m); finds.wear(m, TRAITS); rank_finds.wear(m, EARNED); rank_finds.healed(m, arm=None, leg=None); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('aim', 0, 30), ('fire', .1, -40), ('look_about', 1, 200), ('shift_weight', 3.3, 30)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
