# The American ranger: a vest in the army's colour, one calm field before and behind from the belt to the shoulders, lower arms bare, a grey helmet, a short rifle with a sight.
from body import *
from weapons import carbine
import finds
import rank_finds
import usa_ideas
from rank_finds import from_

REPLACES, CARRIES = 'airngr_skn, airngr_f_skn', 'shoulder'
SHADED = 'rifle'          # his shade is traced with the rifle before him: he runs and fights so, and on his shoulder it would leave a dark stripe there
TRAITS = {
    'c': finds.Trait(12, 'ace', 'the ace of spades taped to his helmet', finds.ace, 'i:1'), 'd': finds.Trait(14, 'photograph', 'a photograph under the band of his helmet', finds.photograph, 'i:1'), 'e': finds.Trait(13, 'shades', 'sunglasses pushed up at the back of his helmet', finds.pushed_up, 'i:1'),
    'f': (finds.Trait(12, 'belt', 'a tin mug', finds.mug), finds.Trait(10, 'belt', "a pitcher's old glove", finds.glove)), 'g': finds.Trait(10, 'sleeves', 'one pushed up to the shoulder, one let down below the elbow', finds.unlike_sleeves), 'h': finds.Trait(11, 'book', 'a paperback in the pocket on his thigh', finds.paperback),
    'i': finds.Trait(25, 'head', 'a soft hat', finds.soft_hat), 'j': finds.Trait(30, 'bear', 'a small stuffed bear strapped to his pack', finds.bear), 'k': finds.Trait(3, 'goggles', 'dark goggles before his eyes', lambda m: m.goggles()), 'm': finds.Trait(25, 'socks', 'two socks that are not a pair, hung at his belt to dry', finds.socks),
    'n': finds.Trait(9, 'footbag', 'a small ball that he keeps in the air with boot and knee while he waits', usa_ideas.little_ball), 'o': finds.Trait(8, 'notices', 'a watch on his wrist; he notices who looks at him from near by', usa_ideas.watch)}
if usa_ideas.told('housed'): TRAITS['j'] = (TRAITS['j'], finds.Trait(5, 'bear', 'a pie for the road', usa_ideas.pie))          # both lie on his pack
BRINGS = {'f:2': 'shoulder_pitch', 'n:1': 'shoulder_ball', 'o:1': 'shoulder_notice'}          # who has the glove throws like a pitcher
BY_NIGHT = {'l:1': 'shoulder_night', 'l:3': 'shoulder_night'}          # who has tubes on his helmet folds them down (moves_night.py): models/traits.json5 says so, and who goes without
EARNED = {
    'x:1': from_('veteran', 'neckerchief', 'a cream cloth knotted behind his neck', rank_finds.neckerchief),
    't:1': from_('elite', 'strokes', 'five broad strokes on his vest', rank_finds.strokes),
    'u:1': from_('elite', 'heart', 'a red heart sewn on each sleeve', rank_finds.hearts),
    'r:1': from_('heroic', 'heroic', 'a long broad scarf', rank_finds.silk, 1 / 2),
    'r:2': from_('heroic', 'heroic', 'a sunflower', rank_finds.sunflower, 1 / 2)}
CHOICES = rank_finds.words(EARNED, {**rank_finds.HEALED, **(finds.words(TRAITS, {'a': ('face', 'fair, a shadow of a beard', 'older, a broad chin', 'black', 'brown, a moustache', 'young, red hair'), 'b': ('gear', 'a radio on his back', 'a small bag for water'), 'g': ('sleeves', 'rolled up to the elbow'), 'i': ('head', 'a helmet'), 'l': ('night vision', 'two tubes', 'the bracket alone', 'one tube')}))})

# skin, hair, and the numbers of his head; every thing of his sits right on each
FACES = ((rgb(212, 160, 122), rgb(92, 72, 52), dict(beard=.4)), (rgb(206, 150, 112), rgb(112, 100, 88), dict(beard=.3, jaw=1.08, mood=-.3)), (rgb(128, 86, 62), rgb(40, 34, 32), dict(beard=.15, jaw=1.02)), (rgb(184, 126, 86), rgb(44, 36, 34), dict(beard=.3, jaw=.97, mood=.2, lip=True)), (rgb(218, 164, 130), rgb(168, 92, 48), dict(beard=.05, jaw=.93, mood=.35)))

def cuffs(m):
    """Pale linings where his sleeves are rolled up, and a pale edge above his boots, as the game's man has them."""
    PALE = rgb(226, 222, 202); sleeve = m.part('sleeve'); rolled = sleeve.paint; leg = m.leg; cloth = leg.paint
    def arm(c): rolled(c); c.col = c.col * .72; on = step(3.38, 3.42, c.y); c.H *= 1 - .4 * on; c.lay(on, PALE, .9, .02)
    def shin(c): cloth(c); c.lay(1 - step(2.58, 2.62, c.z), PALE, .9, .02)
    sleeve.paint = arm; leg.paint = shin
CLEAR = np.minimum(ARMY * 1.12, 1)          # the army's colour as light as it goes
def calm_vest(m):
    """His vest is one piece of cloth in the army's colour, before and behind: no straps and no pockets on it, only folds, a seam down each side and a dark hem."""
    p = m.body; old = p.paint; m.braces(army=True); b = m.part('braces')
    def vest(c):
        old(c); on = step(-.03, .03, np.minimum(c.s - c.p.lu * c.row(9) - .12, c.p.lu * c.row(14) - c.s)); c.H *= 1 - on; c.lay(on, CLEAR, .9, .04, team=True); drape(c, .04, .8, (1, 1, .6), 9)
        folds(c, c.p.lu * c.row(10), .5, 6, .04, .18, .9, (-.4, .4), seed=8); seam(c, np.where(on > .5, c.x + .05, 9), .04, .03, .16); c.open = .6 * on          # no shade of arms and straps on it: from above a dark blue is black
    def cloth(c): c.lay(c.all, CLEAR, .9, team=True); c.open = .6
    p.paint, b.paint = vest, cloth
def make():
    m = Man(cloth=(rgb(12, 80, 116), rgb(40, 112, 146), rgb(6, 62, 94)), cover=(rgb(122, 126, 126), rgb(139, 142, 140), rgb(98, 103, 102)), vest=rgb(50, 48, 52), web=rgb(40, 38, 42), canvas=rgb(46, 42, 42), strap=rgb(52, 50, 50), gun=rgb(34, 37, 42), leather=rgb(100, 40, 28), lace=rgb(208, 196, 164), sole=rgb(58, 40, 34))
    m.trunk(girth=.95); calm_vest(m); m.trousers(loose=.93); m.boots(length=.93, wide=.92); m.cargo(); m.only = 'g:1'; m.sleeves(until=3.75, loose=.90); m.only = None; m.hands(); cuffs(m); L = m.look; brown = rgb(58, 38, 32)
    m.pouch('mag', (1, 0, 9.14), .56, .70, .34, colour=brown); m.pouch('mags', (1, .64, 9.12), .56, .70, .34, both=True, colour=brown); m.pouch('side', (-.05, 2, 9.14), .80, .68, .34, both=True, colour=brown)          # low, so that his chest is one field of the army's colour
    m.only = 'i:1'; m.helmet(wide=1.12, front=1.21, back=1.33, top=14.56)
    for i, (skin, hair, look) in enumerate(FACES, 1): m.only = f'a:{i}'; finds.face(m, f'head{i}', skin, hair, **look); m.ears(f'earlobe{i}', skin); finds.neck(m, f'neck{i}', skin); finds.bare_arms(m, f'forearm{i}', skin)
    for i, tubes in enumerate((2, 0, 1), 1): m.only = f'l:{i}'; m.night_vision(f'nv{i}', tubes)
    m.needs = {'l': 'i:1'}
    def flat(c): c.lay(c.all, CLEAR, .9, team=True); c.open = .6; drape(c, .03, 1.1, (1, 1, .6), 12); seam(c, edge_of(c) - .14, .03, .03, .12)          # what lies on his back is of the vest's cloth: no dark patch in it
    m.only = 'b:1'; B = solid('pack'); m.add('radio', pillow((-1.2, 0, 10.5), (0, -1, 0), (0, 0, 1), (-1, 0, 0), 1.1, 1.3, .6, .12, wall=.7), B, flat, loop=False, flat=2.5); m.add('aerial', pipe([(-1.5, .42, 11.0), (-1.55, .44, 12.2), (-1.7, .46, 13.4)], [.05, .035, .025], 4), B, plain(L['gun'] * .8, .7), fine=.4)
    m.only = 'b:2'; m.add('water', pillow((-1.2, 0, 10.55), (0, -1, 0), (0, 0, 1), (-1, 0, 0), 1.1, 1.9, .42, .2, rows=2, bulge=.1, wall=.5), B, flat, loop=False, flat=1.6)
    m.only = None; carbine(m); finds.wear(m, TRAITS); rank_finds.wear(m, EARNED); rank_finds.healed(m, arm='forearm1', arm_at=(4.65, 5.3), head=dict(front=(.70, 13.50), tall=.22)); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('aim', 0, 30), ('fire', .1, -40), ('load', 1.2, 30), ('helmet', 1, 30)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
