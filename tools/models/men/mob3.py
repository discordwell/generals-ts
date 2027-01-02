# The Angry Mob's second man with a pistol: a thick cloth in the army's colour wound round his head, an ochre shirt with a collar and short sleeves, open over a grey undershirt, whose fronts fly when he runs, bare arms, dark blue trousers with the dust of the street on them; the ends of his sleeves are in the army's colour, his slippers of pale leather. He has a moustache and shouts. An old revolver, and a rifle once the mob is armed.
from mob_parts import *

REPLACES, CARRIES = 'uimob03_skn', 'angry'
BRINGS = {'armed': 'angry_rifle'}          # the upgrade that arms the mob
CHOICES = {'a': ('head', 'a moustache', 'young, a beard of some days')}

def make():
    ochre = (rgb(152, 80, 2), rgb(169, 95, 9), rgb(125, 63, 0)); blue = (rgb(18, 44, 104), rgb(28, 56, 122), rgb(10, 32, 80)); vest = (rgb(104, 116, 128), rgb(120, 133, 145), rgb(85, 96, 108))
    m = Man(cloth=ochre, skin=rgb(206, 148, 102), hair=rgb(44, 34, 28), gun=rgb(54, 56, 62))
    def scoop(c): x, y, z = on_faces(c); d = blur(z - np.where(x > 0, 11.05 + 1.5 * y * y, 11.9), 1.2); free = step(-.04, .04, d); c.H *= 1 - step(-.30, -.05, d); c.col = c.col * (1 - .16 * band(-.15, -.05, d, .035))[..., None]; c.col = mix(c.col, flesh(c, m.look['skin']), free)
    bare_hands(m); shirt(m, to=7.3, lean=.90, broad=.96, flare=1.02, buttons=False, collar=0, colour=vest, over=scoop); open_ = open_jacket(m, ochre, to=5.7, gap=30, off=.10, wide=.16, collar=.34, pocket=False, name='shirt'); N = m.body.net; back = step(.5, -.1, N[..., 0]); close = .25 * step(8.9, 8.2, N[..., 2]); N[..., 0] *= 1 - close * back; N[..., 1] *= 1 - close; N[..., 2] += np.maximum(8.25 - N[..., 2], 0) * .9 * back          # under the open shirt it is close, and behind it is short
    arms(m, hem=2.95, lean=.86, over=lambda c: band_on(c, 2.16, 2.93, tilt=0, rise=.02), onto=[open_], begin=.98); trousers(m, blue, to=1.0, wide=.72, dust=rgb(104, 82, 56)); street_shoes(m, rgb(186, 152, 104), sole=rgb(110, 88, 60), lace=None, dirt=.4)
    m.wrap(army=True, high=14.62, wide=.97, tail=False); rounder(m.part('wrap')); loose_end(m); calmer(m.part('wrap'))
    m.only = 'a:1'; face(m, 'head1', shaven=.35, mood=-.8); moustache(m, 'head1'); shout(m, 'head1')
    m.only = 'a:2'; face(m, 'head2', shaven=.6, jaw=.95, mood=-.9, skin=rgb(216, 160, 114))
    m.only = None; old_pistol(m, 2.3, revolver=True); lighter(m, CARRIES, 3150, keep=dict(shirt=1.5, wrap=2.4)); rifle(m); lined(m, open_, ochre[2] * .55, upto=9.); lined(m, m.body, blue[2] * .5); return m
MOVES = [[('stand', 3, 30), ('stand_2', .6, 60), ('walk', .3, 60), ('run', .1, 20)], [('aim', 0, 30), ('fire', .04, -40), ('reload', 1.2, 30), ('stand_3', 1.5, 30)], [('die_back', 9, 30), ('die_front', 9, 60), ('hurt', .15, 30), ('die_spin', 9, 30)]]
