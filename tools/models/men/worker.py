# The GLA's worker: a cloth in the army's colour over head and neck, an open waistcoat over bare brown skin, wide trousers in the army's colour, bare feet. He builds with a hammer as long as he is, and brings in money in a large crate. By these two one knows him, whatever he wears: no two of them wear the same.
from gla_street_parts import *
import gla_finds as gla
from gla_finds import with_
import rank_finds

REPLACES, CARRIES = 'uiwrkr_skn', 'worker'
SHIRT = (rgb(244, 220, 150), rgb(250, 232, 178), rgb(218, 190, 118))          # as the sun on white cloth: white itself is lost on snow, and deeper yellow is orange in a desert's evening, so that one takes a blue army's worker for a red one
FADED = (rgb(150, 164, 172), rgb(176, 188, 192), rgb(122, 138, 150))          # blue once
WEARS = {
    's': ('shirt', [(1, 'an open waistcoat', with_(gla.open_waistcoat, SHIRT)), (2, 'an old undershirt', gla.worker_undershirt), (3, 'a football shirt', gla.football_shirt), (4, 'an open waistcoat, blue once', with_(gla.open_waistcoat, FADED))]),
    'a': ('face', [(1, 'a full beard', gla.full_beard), (2, 'an older one, a grey beard', with_(gla.full_beard, rgb(118, 110, 104), gla.GREY)), (3, 'a moustache', gla.moustache), (4, 'young, curls', gla.curls), (5, 'bald, a grey moustache', gla.bald), (6, 'a beard of some days', gla.stubble), (7, 'young and smooth', gla.smooth)]),
    'h': ('hat', [(1, 'a cloth over head and neck', gla.tied_behind), (2, 'a hat of straw', gla.straw_hat), (3, 'an old cap', gla.old_cap), (4, 'nothing on his head, a shawl', gla.bare_headed)]),
    'p': ('trousers', [(1, 'wide trousers', gla.wide_trousers), ('2/6', 'short shorts and long socks', gla.short_shorts), (3, 'one leg rolled up', gla.one_leg_up)]),
    'f': ('feet', [(1, 'bare feet', gla.bare), (2, 'sandals', gla.sandals), (3, 'slippers', gla.slippers), ('4/25', 'one sandal', gla.one_shoe)]),
}
CHOICES = {**rank_finds.HEALED, **(gla.words(WEARS))}

def make():
    m = Man(skin=rgb(228, 142, 70), hair=rgb(48, 38, 34)); bare_hands(m); sledge(m); supplies(m); 'load' in movements()['worker/stand'] and mine_detector(m)          # one of the three is seen at a time, and none while he walks with empty hands: the movements say which
    gla.dress(m, WEARS); gla.lighter(m, CARRIES, 4300); rank_finds.healed(m, **rank_finds.HAND, leg=None); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('hammer', 0, 30), ('hammer', .45, 60), ('aim', .6, 30), ('carry', .3, 30)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
