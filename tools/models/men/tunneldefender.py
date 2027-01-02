# The GLA's tunnel defender: something pale on his head, clothes of a strong warm yellow with large dark spots, black at knees, hips and elbows (no lemon: an army's gold has to stand off from them), a mantle and a hem in the army's colour, broad cuffs of it above his hands and torn strips of it round his shins, dark brown boots, one thick dark green launcher with a large pointed rocket, and a brown pack with three more of them, out of which he takes the next.
from gla_rockets_parts import *
import gla_finds as gla
from gla_finds import with_
import rank_finds
from rank_finds import from_

REPLACES, CARRIES, WITHOUT = 'uitunf_skn', 'rpg', 'warhead'          # the game's own rocket goes: this man has one
PALE = (rgb(200, 206, 204), rgb(214, 219, 216), rgb(150, 156, 156)); BROWN = rgb(44, 33, 27); YELLOW = rgb(236, 192, 30)

def spotted(ground, dark=BROWN, cover=.42, seed=3):
    def cloth(c, *_, **__): c.lay(c.all, spots(c, ground, dark, .80, seed, cover=cover))
    return cloth
def out_of(m, part, cloth):
    """This part is painted with this in place of his cloth."""
    old = part.paint
    def paint(c): keep, m.cloth = m.cloth, cloth; old(c); m.cloth = keep
    part.paint = paint
def jacket(m, ground):
    """Trunk, and a skirt with a broad hem in the army's colour, both with large dark spots."""
    cloth = spotted(ground); m.trunk(vest=False); m.skirt(to=6.7, flare=1.16, hem='army', top=8.58); with_legs(m); skirt = m.part('skirt'); hem = skirt.paint
    def coat(c): hem(c); c.col = mix(c.col, spots(c, ground, BROWN, .80, 3, cover=.42), 1 - np.clip(c.team, 0, 1)); c.lay(step(-.02, .02, c.s - c.p.lu * c.row(3) + .74), ARMY, .9, .02, team=True)
    skirt.paint = coat; t = m.part('trunk'); t.__init__(t.name, np.delete(t.net, (13, 16, 17), 0), t.bones, t.paint, fine=t.fine); out_of(m, t, cloth)          # what of his collar nobody sees below the mantle goes
def thin_below_mantle(m, p, below=.76):
    """The upper arm in its sleeve, as `under` of gla_rockets_parts.py has it."""
    net = np.delete(p.net, (1, 2), 0); y = net[..., 1].mean(1); k = 1 + (below - 1) * step(3.0, 2.4, y) * step(1.0, 1.4, y); c = net.mean(1, keepdims=True); p.__init__(p.name, c + (net - c) * k[:, None, None], p.bones, p.paint, both=True, fine=p.fine, only=p.only)
def legs(m, cloth, stripe=None):
    """Trousers of this cloth, black round the hips, and torn strips in the army's colour round his shins that end above his boots: cloth of the army's colour down to the sole is a slipper from above."""
    m.trousers(loose=1.06, seed=13, bloused=False); old = m.leg.paint; m.leg.paint = lambda c: (old(c), cloth(c)); stripe is not None and gla.repaint(m.leg, lambda c: [c.lay(band(q - .022, q + .022, np.abs(c.v - .75), .006), stripe, .9) for q in (.035, .11)]); wound_shins(m, top=5.1); strips = m.leg.paint
    def paint(c): strips(c); wave = .16 * np.sin(c.v * 12.6 + 1); c.lay(band(6.55, 7.6, c.z - wave, .04) * step(.1, .3, np.abs(c.v - .5)), BROWN, .95); c.lay(1 - step(2.12, 2.18, c.z + .1 * np.sin(c.v * 12.6)), m.look['leather'], .9)
    m.leg.paint = paint
def wound_cloth(m, face=False):
    m.wrap(army=False, tail=False, high=14.66, wide=1.03); calm(m, 'wrap'); fall(m); m.scarf()
    if face: m.scarf('veil', face=True); m.parts = [p for p in m.parts if p.name != 'veil']
# Dark trousers with some yellow: in the evening sun of a desert all yellow is orange, and the men of a blue army were taken for red ones.
WEARS = dict([gla.faces(), ('h', ('hat', [(1, 'a pale cloth wound round his head', wound_cloth), (2, 'the same over mouth and nose', with_(wound_cloth, True)), (3, 'a pale cloth tied behind', with_(gla.tied_behind, PALE)), (4, 'an old cap', with_(gla.old_cap, PALE, close=.87)), (5, 'a woollen hat', with_(gla.woollen_hat, PALE))])),
    ('s', ('jacket', [(1, 'yellow with dark spots', with_(jacket, YELLOW)), (2, 'sand with dark spots', with_(jacket, rgb(222, 200, 140))), (3, 'washed blue with dark spots', with_(jacket, rgb(150, 176, 200)))])),
    ('p', ('trousers', [(1, 'dark trousers with yellow spots', with_(legs, spotted(rgb(46, 52, 64), YELLOW * .96, .34, 7))), (2, 'jeans', with_(legs, lambda c: c.lay(c.all, camo(c, *gla.JEANS, seed=7), .9))), (3, 'those of a tracksuit', with_(legs, lambda c: c.lay(c.all, gla.BLACK[0], .9), rgb(222, 216, 200))), (4, 'green ones', with_(legs, lambda c: c.lay(c.all, camo(c, *gla.GREEN, seed=7), .9)))]))])
EARNED = {
    'x:1': from_('veteran', 'pins', 'the rings of his grenades on a chain round his neck', lambda m: rank_finds.pins(m, low=1.0, k=.72, o=.34, off=.46)),
    't:1': from_('elite', 'belt', 'a second belt of cartridges, polished', lambda m: rank_finds.bright_belt(m, before=.74, behind=.40)),
    'u:1': from_('elite', 'arm-rounds', 'cartridges round both arms', rank_finds.arm_rounds),
    'r:1': from_('heroic', 'heroic', 'a helmet of the other side and a hub cap as guards on his shoulders', lambda m: rank_finds.guards(m, True, at=(-.10, -2.34, 11.78), r=1.25))}
CHOICES = rank_finds.words(EARNED, {**rank_finds.HEALED, **(gla.words(WEARS))})

def make(back=rocket_pack):
    m = Man(cloth=(YELLOW, rgb(244, 206, 60), BROWN), web=rgb(70, 52, 37), vest=rgb(90, 66, 44), canvas=rgb(106, 78, 52), leather=rgb(150, 150, 146), lace=rgb(90, 72, 54), sole=rgb(50, 46, 44), skin=rgb(186, 134, 94), hair=rgb(60, 48, 40), wood=rgb(104, 70, 44), scarf=PALE, tube=rgb(28, 45, 24), rocket=rgb(206, 48, 38))
    L = m.look; gla.dress(m, {k: WEARS[k] for k in 's'}); m.boots(length=.92, wide=.90, laced=False); m.neck(); m.hands(glove=False); mantle(m, long=1.35); pack_straps(m, L['web'])
    m.pouch('belt', (.6, 1.5, 8.75), .74, .86, .34, both=True); m.pouch('front', (1, 0, 8.72), .60, .62, .26, tab=False)
    m.sleeves(until=4.95, army=False, loose=1.04); sleeve = m.part('sleeve')
    def elbows(c): c.lay(c.all, ARMY, .9, team=True); c.lay(band(3.1, 4.15, c.y + .12 * np.sin(c.v * 12.6), .04), BROWN, .95)
    sleeve.paint = elbows; thin_below_mantle(m, sleeve); bands(m.forearms(4.3), 4.4, 5.86)
    back(m, 'army') if back is rocket_pack else back(m); rocket_launcher(m); gla.dress(m, {k: w for k, w in WEARS.items() if k != 's'})
    for p in m.parts:
        if p.name.startswith('scarf') and 'face' not in p.name: p.__init__(p.name, p.net[:-2], p.bones, p.paint, fine=p.fine, only=p.only)
    gla.lighter(m, CARRIES, 4700); rank_finds.wear(m, EARNED); rank_finds.healed(m, **rank_finds.HAND, leg=[p.name for p in m.parts if p.name.startswith('trouser')]); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('aim', 0, 30), ('fire', .1, -40), ('load', 1.2, 30), ('load', 1.7, 200)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
