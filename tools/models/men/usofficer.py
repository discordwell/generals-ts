# The American officer in his dress uniform: a white cap with a dark peak, a dark blue tunic with a thin red line and red boards on its shoulders, grey blue trousers, white belt and gloves, a pistol.
from suits_parts import *
import finds
import rank_finds
from rank_finds import from_

REPLACES, CARRIES = 'aiofcr_skn', 'pistol'
TRAITS = {'c': finds.Trait(9, 'spectacles', 'round spectacles of gold wire', finds.spectacles), 'd': finds.Trait(11, 'chart', 'a rolled map under his belt', finds.chart)}
EARNED = {
    'x:1': from_('veteran', 'neckerchief', 'a cream cloth knotted behind his neck', rank_finds.neckerchief),
    't:1': from_('elite', 'ribbons', 'three rows of ribbons on his breast', lambda m: rank_finds.ribbons(m, 3)),
    'u:1': from_('elite', 'heart', 'a red heart sewn on each sleeve', rank_finds.hearts),
    'r:1': from_('heroic', 'heroic', 'a long broad scarf', rank_finds.silk)}
CHOICES = rank_finds.words(EARNED, {**rank_finds.HEALED, **(finds.words(TRAITS, {'a': ('head', 'an older one', 'a younger one, black')}))})

def make():
    m = Man(**{**SUIT, **dict(cloth=(rgb(3, 9, 40), rgb(5, 12, 46), rgb(2, 7, 33)), gleam=rgb(40, 50, 102), slacks=(rgb(40, 51, 122), rgb(44, 55, 130), rgb(36, 46, 114)), shine=rgb(134, 148, 214), glove=rgb(214, 214, 212), palm=rgb(200, 200, 198), web=rgb(219, 219, 214), hair=rgb(84, 64, 48))}); L = m.look; white, red = rgb(240, 240, 234), rgb(206, 40, 36); dark = rgb(150, 98, 66)
    def edged(c):          # the line down the front, hem and collar, buttons, breast pockets
        front = c.x > 0; c.lay(front * (c.u < c.row(12)) * (1 - step(.085, .115, np.abs(c.y))), red, .9, .02); c.lay(c.rows(0, 1) + (c.u >= c.row(1)) * (1 - step(.20, .24, c.s - c.p.lu * c.row(1))), red, .9, .015); c.lay(step(c.row(11) + .004, c.row(11) + .012, c.u), red, .9, .02)
        d = np.maximum(np.abs(np.abs(c.y) - .78) - .34, np.abs(c.z - 10.72) - .34); c.lay(front * (1 - step(-.02, .02, d)), L['cloth'][1] * 1.05, rise=.03); seam(c, np.where(front & (d < 0), c.z - 10.82 + .1 * np.abs(np.abs(c.y) - .78), 9), .03)
        for q in (11.5, 10.95, 10.4, 9.85, 9.3): c.lay(front * (1 - step(.05, .08, np.hypot(c.y - .19, c.z - q))), L['metal'], .5, .03)
        for s in (-1, 1): c.lay(front * (1 - step(.04, .065, np.hypot(c.y - s * .78, c.z - 10.72))), L['metal'], .5, .03)
        bright(c)
    jacket(m, closed=True, over=edged); belt(m, white, (8.53, 8.90))
    def cuffs(c): c.lay(band(5.00, 5.14, c.y, .012) + band(5.34, 5.48, c.y, .012), red, .9, .015); bright(c)
    arms(m, L['cloth'][1], cuffs); shoulder_boards(m, red, L['cloth'][0]); slacks(m, light=.8, wide=30); shoes(m); hands(m, glove=True); dress_cap(m)
    m.only = 'a:1'; neck(m); face(m, 'head1', skull=True, bald=True, shaven=.25, jaw=1.06, mood=.2); under_cap(m, 'hair1'); low_ears(m, 'ear1')
    m.only = 'a:2'; neck(m, 'neck2', dark); face(m, 'head2', rgb(46, 40, 38), skull=True, bald=True, shaven=.12, jaw=.96, mood=.3, skin=dark); under_cap(m, 'hair2', rgb(52, 46, 44)); low_ears(m, 'ear2', dark)
    m.only = None; pistol(m); finds.wear(m, TRAITS); rank_finds.wear(m, EARNED); rank_finds.healed(m); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('aim', 0, 30), ('fire', .1, -40), ('reload', .8, 30), ('look_about', 1, 200)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
