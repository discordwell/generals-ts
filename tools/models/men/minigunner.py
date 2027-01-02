# China's Minigunner: the Red Guard's cap and a bright tunic with dark sleeves over brown trousers, a gun of six barrels at the hip, and a belt of cartridges to it from the round drum on his back.
from china_parts import *
import china_finds
from gla_rockets_parts import with_legs
import rank_finds
from rank_finds import from_

REPLACES, CARRIES, WITHOUT = 'nicnsci_skn', 'hip', 'bayonette'          # the game's own bayonet goes: this gun has none
EARNED = {
    'x:1': from_('veteran', 'medal', 'a large medal on a red ribbon round his neck', rank_finds.neck_medal),
    't:1': from_('elite', 'medals', 'two more on his breast', lambda m: rank_finds.medals(m, [(.86, 10.92), (-.86, 10.92)])),
    'u:1': from_('elite', 'ring', 'a golden ring round each sleeve', rank_finds.gold_rings),
    'r:1': from_('heroic', 'heroic', 'golden shoulder boards and the red flower of a hero', rank_finds.honours)}
CHOICES = rank_finds.words(EARNED, {**rank_finds.HEALED, **({'a': ('head', 'a broad face with heavy brows', 'a young one', 'an older one, going grey'), **china_finds.WHAT_HELMET})})
BRINGS = china_finds.brings(CARRIES, hat_=False)
BROWN, DARK = (rgb(194, 126, 18), rgb(212, 142, 32), rgb(160, 101, 11)), (rgb(26, 30, 24), rgb(34, 38, 32), rgb(20, 24, 20))

def make():
    m = Man(**{**china.COLOURS, 'cloth': (rgb(92, 164, 15), rgb(112, 184, 28), rgb(74, 138, 11)), 'web': rgb(70, 50, 34), 'canvas': rgb(70, 54, 38), 'leather': rgb(48, 130, 112), 'lace': rgb(176, 196, 178), 'sole': rgb(44, 72, 68), 'drum': rgb(64, 54, 42)}); L = m.look
    china.tunic(m, 7.25); with_legs(m); m.neck(); m.hands(glove=False); wrists(m); gripping_thumbs(m); tunic, L['cloth'] = L['cloth'], DARK; m.sleeves(army=False); sloping(m); sleeve = m.part('sleeve'); old = sleeve.paint
    def dark(c): keep, L['cloth'] = L['cloth'], DARK; old(c); L['cloth'] = keep
    sleeve.paint = dark; cuffs(m, DARK[1]); L['cloth'] = tunic; china.armband(m, .8, 3.45); breeches(m, BROWN); tucked(m, 7.25); china.puttees(m, rgb(222, 206, 160)); m.boots()
    strap(m, 'strap', [(2, .85, 8.84), (2, .86, 9.4), (2, .88, 10.1), (2, .90, 11.0), (1.4, .88, 11.9), (0, .86, 13), (-1.4, .84, 11.9), (-2, .80, 11.0)], .42, L['web'] * 1.1, both=True); strap(m, 'across', [(2, -.95, 10.5), (2, -.35, 10.46), (2, .35, 10.46), (2, .95, 10.5)], .30, L['web'] * .95)
    drum(m); sewn(m, .86, .50, L['web'] * 1.15); blanket(m, (-1.55, 0, 11.68)); field_cap(m); china_finds.on_his_head(m, 'cap', 'cap-peak', hat_=False); m.ears(); minigun(m)
    china_finds.faces(m, 'minigunner')
    if swings(CARRIES): belt_that_falls(m)
    else: belt_of_rounds(m, CARRIES, ('pack', (-.55, -1.05, -1.1), (0, -1, -.4), (1, 0, 0)), ('weapon', (1.4, -.80, -.55), (-.3, -.35, -1), (1, 0, 0)))
    rank_finds.wear(m, EARNED); rank_finds.healed(m, arm_at=(4.4, 5.05)); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('aim', 0, 30), ('aim', 0, -60), ('fire', .1, -140), ('look_about', 1, 200)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
