# The GLA's rebel: whatever he wears, a cloth in the army's colour round head or neck, two broad yellow straps before and behind and a long old rifle of pale bare steel. By these one knows him, and no two of them look the same.
from body import *
from weapons import kalashnikov, longer
import finds, gla_finds as gla
from gla_finds import with_
import rank_finds
from rank_finds import from_

REPLACES, CARRIES = 'uirgrd_skn, uirgrd_f_skn', 'rifle'
WEARS = {
    's': ('shirt', [(1, 'a long black shirt, a waistcoat', gla.shirt_and_waistcoat), (2, 'a shirt that was white, a waistcoat', gla.white_shirt), (3, 'a waistcoat on bare skin', gla.on_bare_skin), (4, 'an undershirt over a pullover', gla.undershirt_of_his), (5, 'the top of a tracksuit', gla.tracksuit_top), (6, 'an old olive jacket', gla.army_jacket), (7, 'a football shirt', gla.his_football_shirt), (8, 'a dark shirt with thin stripes, a waistcoat', with_(gla.shirt_and_waistcoat, rgb(34, 36, 46), rgb(128, 138, 152)))]),
    'a': ('face', [(1, 'a full beard', gla.full_beard), (2, 'an older one, a grey beard', with_(gla.full_beard, rgb(118, 110, 104), gla.GREY)), (3, 'a moustache', gla.moustache), (4, 'young, curls', gla.curls), (5, 'bald, a grey moustache', gla.bald), (6, 'a beard of some days', gla.stubble), (7, 'young and smooth', gla.smooth), (8, 'long hair', gla.long_hair)]),
    'h': ('hat', [(1, 'a cloth wound round his head', gla.turban), ('2/8', 'the cloth over mouth and nose', gla.turban_over_face), (3, 'a checked cloth tied behind', gla.checked_cloth), (4, 'an old olive cap, a shawl', gla.olive_cap), (5, 'a grey woollen hat, a shawl', gla.grey_woollen), ('6/10', 'nothing on his head but a band, a shawl', gla.bare_headed), (8, 'a woollen hat', gla.woollen_hat), ('7/30', "a welder's mask pushed up", gla.welders_mask)]),
    'p': ('trousers', [(1, 'yellow cloth wound round his shins', gla.bound_shins), (2, 'jeans', gla.jeans), (3, 'those of a tracksuit', gla.tracksuit_trousers), (4, 'dark green ones, laced below the knee', gla.laced_legs), (5, 'those of his pyjamas', gla.striped_trousers)]),
    'f': ('feet', [(1, 'boots', gla.suede_boots), (2, 'sandals', gla.dusty_sandals), (3, 'trainers', gla.trainers), (4, 'slippers', gla.slippers), ('5/10', 'bare feet', gla.dusty_feet), ('6/25', 'white socks in sandals', gla.socks_in_sandals)]),
    'e': ('glasses', [('1/14', 'sunglasses', gla.sunglasses)]), 'g': ('bag', [('1/7', 'a bag over his shoulder', gla.shoulder_bag)]), 'k': ('beads', [('1/10', 'a string of beads round the stock', gla.beads_on_rifle)]),
}
EARNED = {
    'x:1': from_('veteran', 'belt', 'a second belt of cartridges, polished', rank_finds.bright_belt),
    't:1': from_('elite', 'pins', 'the rings of his grenades on a chain round his neck', rank_finds.pins),
    'u:1': from_('elite', 'arm-rounds', 'cartridges round both arms', rank_finds.arm_rounds),
    'r:1': from_('heroic', 'heroic', 'a helmet of the other side and a hub cap as guards on his shoulders', rank_finds.guards)}
CHOICES = rank_finds.words(EARNED, {**rank_finds.HEALED, **(gla.words(WEARS))})

BRINGS = {f"f:{str(n).split('/')[0]}": 'rifle_upright' for n, *_ in WEARS['f'][1]}          # whatever he has on his feet, he stands upright

# The owner, 2027-01-01: the army's colour a little stronger from the usual camera than on the game's man.
def make():
    m = Man(cloth=(rgb(34, 33, 38), rgb(48, 46, 50), rgb(26, 25, 30)), skin=rgb(186, 130, 88), hair=rgb(66, 52, 42), wood=rgb(112, 122, 130), gun=rgb(136, 150, 162), scarf=(rgb(178, 168, 142), rgb(200, 192, 168), rgb(96, 88, 78)))
    gla.bare_hands(m); kalashnikov(m); longer(m, 1.7, 2.); gla.dress(m, WEARS); gla.straps(m); gla.sash(m); m.pouch('side', (-.05, 2, 9.0), .8, .9, .34, colour=rgb(140, 120, 84)); gla.lighter(m, CARRIES, 3380); rank_finds.wear(m, EARNED); rank_finds.healed(m, arm='palm', arm_at=(6.25, 6.8), arm_bones=solid('hand_l'), leg=[p.name for p in m.parts if p.name.startswith('trouser')]); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('aim', 0, 30), ('fire', .1, -40), ('load', 1.2, 30), ('look_about', 1, 200)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
