# China's officer: a high cap with a flat, wide top and a black visor, its band in the army's colour; a long green coat down to his high boots with two rows of buttons, drawn in by a belt with a bright buckle, whose tails fly behind him when he runs; a strap across, a pistol.
from china_parts import *
import china_finds, china_more
import rank_finds
from rank_finds import from_

REPLACES, CARRIES, SHADED = 'niofcr_skn', 'pistol_leads', 'pistol'          # he stands straight, one hand behind his back (moves_china_more.py)
EARNED = {
    'x:1': from_('veteran', 'medal', 'a large medal on a red ribbon round his neck', rank_finds.neck_medal),
    't:1': from_('elite', 'medals', 'two more on his breast', lambda m: rank_finds.medals(m, [(.86, 10.92), (-.86, 10.92)])),
    'u:1': from_('elite', 'ring', 'a golden ring round each sleeve', rank_finds.gold_rings),
    'r:1': from_('heroic', 'heroic', 'golden shoulder boards and the red flower of a hero', rank_finds.honours)}
CHOICES = rank_finds.words(EARNED, {**rank_finds.HEALED, **({'a': ('head', 'an older one with a grey moustache', 'a broad face, tanned', 'a long thin face')})})
RED, GOLD = rgb(190, 46, 28), rgb(236, 190, 76)          # one narrow band on each sleeve, the same for every army, as the game has it
COAT = (rgb(34, 102, 5), rgb(46, 122, 11), rgb(24, 80, 3)); BROWN = rgb(112, 74, 44)

def make():
    m = Man(**{**china.COLOURS, 'cloth': COAT, 'gun': rgb(40, 42, 46), 'web': BROWN * .62, 'glove': rgb(54, 40, 30), 'palm': rgb(52, 38, 28)}); L = m.look
    double_row(m, COAT, GOLD * .9); m.neck(); m.hands(); m.sleeves(army=False, loose=.90); sloping(m); cuffs(m, COAT[2], .95, .92); rank(m, RED, GOLD); breeches(m, (COAT[2] * .62, COAT[2] * .74, COAT[2] * .5), .90); high_boots(m); china_more.waist(m); greatcoat(m, 'pistol', COAT, to=4.35); leaner(m, .94, 'coat', 'coat2'); shoulder_boards(m, COAT[2], GOLD); buckle(m)
    strap(m, 'cross', [(2, -1.15, 9.1), (2, -.55, 10.1), (2, .35, 11.1), (1.2, .85, 11.9), (0, .86, 13), (-1.3, .70, 11.9), (-2, .1, 10.9), (-2, -.9, 9.1)], .26, BROWN)
    m.pouch('holster', (.35, -1.6, 8.35), .72, 1.15, .36, colour=BROWN * .9, flap=.5); china_more.high_cap(m, COAT[1]); m.ears()
    china_finds.faces(m, 'chinaofficer'); china_finds.hairline(m, 'head1', 'head2', 'head3'); pistol(m); rank_finds.wear(m, EARNED); rank_finds.healed(m, leg=None); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('aim', 0, 30), ('fire', .1, -40), ('reload', 1.2, 30), ('look_about', 1, 200)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
