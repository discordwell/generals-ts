# China's Red Guard: a soft cap, a neckcloth, his shoulders and the blanket rolled broad across his pack in the army's colour, a bright green tunic with dark sleeves, darker trousers, magazines in canvas before his chest, pale blue-grey boots, a long pale rifle with a long bayonet.
import china
from body import *
from weapons import kalashnikov, longer
import china_finds
import rank_finds
from rank_finds import from_

REPLACES, CARRIES, WITHOUT = 'nicnsc_skn, nicnsc_f_skn', 'bayonet', 'bayonette'          # the game's own bayonet goes: this man has one
EARNED = {
    'x:1': from_('veteran', 'medal', 'a large medal on a red ribbon round his neck', rank_finds.neck_medal),
    't:1': from_('elite', 'medals', 'two more on his breast', lambda m: rank_finds.medals(m, [(.86, 10.92), (-.86, 10.92)])),
    'u:1': from_('elite', 'ring', 'a golden ring round each sleeve', rank_finds.gold_rings),
    'r:1': from_('heroic', 'heroic', 'golden shoulder boards and the red flower of a hero', rank_finds.honours)}
CHOICES = rank_finds.words(EARNED, {**rank_finds.HEALED, **({'a': ('head', 'a young one', 'a broad face, tanned', 'an older one with a moustache'), **china_finds.WHAT})})
BRINGS = china_finds.brings(CARRIES)

def broad(m, wide=1.34, thick=1.16):
    """The blanket lies from shoulder to shoulder."""
    N = m.part('blanket').net; c = N.mean(1, keepdims=True); N[:] = c + (N - c) * V(thick, 1, thick); N[..., 1] *= wide

def dark_legs(m, k=.55):
    """Trousers of the tunic's cloth, darker: on sand and snow his legs are found by that."""
    old = m.leg.paint
    def paint(c): old(c); c.col = c.col * k
    m.leg.paint = paint

# The owner, 2027-01-01: the army's colour a little stronger from the usual camera than on the game's man.
def make():
    m = Man(**{**china.COLOURS, 'leather': rgb(150, 172, 185), 'lace': rgb(102, 123, 136), 'sole': rgb(40, 48, 54), 'cloth': (rgb(118, 156, 36), rgb(140, 176, 54), rgb(94, 130, 28)), 'vest': rgb(62, 56, 42), 'web': rgb(50, 42, 32), 'canvas': rgb(60, 50, 36), 'gun': rgb(94, 114, 120), 'wood': rgb(52, 36, 28)}); L = m.look; china.tunic(m, cloth=L['cloth']); m.trousers(loose=.96); dark_legs(m); m.neck(); m.hands(glove=False); m.sleeves(army=False); china.puttees(m, rgb(208, 212, 196), top=2.86); m.boots(length=.94, wide=.92)
    for i, y in enumerate((-.62, 0, .62)): m.pouch(f'mag{i}', (1, y, 9.72), .56, 1.25, .34, colour=L['vest'], flap=.38)
    china.straps(m)
    m.pack(1.9, 1.9, .95, 10.35, roll=False, army=True, side=False, above='army'); broad(m); m.pouch('belt', (-.5, 1.6, 8.75), .62, .8, .3); m.pouch('canteen', (-.9, -1.3, 8.6), .8, 1.0, .42, flap=.3, colour=china.GREEN[0] * .9)
    sleeve = m.part('sleeve'); old = sleeve.paint          # sleeves of dark cloth: on him dark lies beside light, so that one finds him
    def dark(c): old(c); c.col = mix(c.col, rgb(24, 26, 29), 1 - c.team)
    sleeve.paint = dark; china.armband(m, .9, 4.1); m.scarf(army=True)
    m.cap(); china_finds.on_his_head(m, 'cap', 'cap-peak'); m.ears(); china_finds.faces(m, 'redguard'); china_finds.hairline(m, 'head1', 'head2', 'head3'); china_finds.mended_elbow(m); china_finds.with_goose(m); kalashnikov(m, bayonet=True); longer(m, .9, blade=1.35, broad=1.9); rank_finds.wear(m, EARNED); rank_finds.healed(m, arm='palm', arm_at=(6.25, 6.8), arm_bones=solid('hand_l')); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('aim', 0, 30), ('fire', .1, -40), ('load', 1.2, 30), ('look_about', 1, 200)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
