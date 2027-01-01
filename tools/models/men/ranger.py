# The American ranger: lower arms bare, a plate before his chest in the army's colour, a short rifle with a sight.
from body import *
from weapons import carbine

REPLACES, CARRIES = 'airngr_skn, airngr_f_skn', 'rifle'
CHOICES = {'a': ('head', 'dark glasses and night vision', 'an open face', 'an open face, darker, night vision with one tube'), 'b': ('gear', 'a radio on his back', 'a small bag for water')}

def make():
    m = Man(cloth=(rgb(48, 92, 122), rgb(74, 120, 142), rgb(36, 72, 100)), cover=(rgb(170, 168, 148), rgb(190, 187, 168), rgb(132, 136, 118)), vest=rgb(96, 82, 60), web=rgb(80, 66, 48), strap=rgb(104, 104, 82), leather=rgb(178, 171, 140), lace=rgb(140, 134, 110), sole=rgb(64, 60, 50))
    m.trunk(army=True); m.braces(army=True); m.trousers(); m.boots(); m.cargo(); m.neck(); m.sleeves(until=3.75); m.hands(); L = m.look; brown = rgb(84, 64, 48)
    m.pouch('mag', (1, 0, 9.62), .62, .92, .34, colour=brown); m.pouch('mags', (1, .68, 9.60), .62, .92, .34, both=True, colour=brown); m.pouch('side', (-.05, 2, 9.75), .85, .90, .34, both=True, colour=brown); m.pouch('belt', (-.5, 1.6, 8.6), .72, .80, .34, flap=.45); m.pouch('canteen', (-.9, -1.3, 8.5), .8, 1.0, .42, flap=.3)
    m.helmet(); dark = rgb(128, 86, 62)
    m.only = 'a:1'; m.head('head1', eyes=False, beard=.4); m.goggles('goggles1'); m.night_vision('nv1', 2); m.forearms(3.4, 'forearm1')
    m.only = 'a:2'; m.head('head2', beard=.3, jaw=1.08, mood=-.3); m.night_vision('nv2', 0); m.forearms(3.4, 'forearm2')
    m.only = 'a:3'; m.head('head3', beard=.15, jaw=1.02, skin=dark); m.night_vision('nv3', 1); m.forearms(3.4, 'forearm3', dark)
    def flat(c): c.lay(c.all, L['canvas'] * .92); drape(c, .03, 1.1, (1, 1, .6), 12); [c.lay(band(q - .07, q + .07, c.y, .015), L['web'], rise=.03) for q in (-.4, .4)]
    m.only = 'b:1'; B = solid('pack'); m.add('radio', pillow((-1.2, 0, 10.5), (0, -1, 0), (0, 0, 1), (-1, 0, 0), 1.1, 1.3, .6, .12, wall=.7), B, flat, loop=False, flat=2.5); m.add('aerial', pipe([(-1.5, .42, 11.0), (-1.55, .44, 12.2), (-1.7, .46, 13.4)], [.05, .035, .025], 4), B, plain(L['gun'] * .8, .7), fine=.4)
    m.only = 'b:2'; m.add('water', pillow((-1.2, 0, 10.55), (0, -1, 0), (0, 0, 1), (-1, 0, 0), 1.1, 1.9, .42, .2, rows=2, bulge=.1, wall=.5), B, flat, loop=False, flat=1.6)
    m.only = None; carbine(m); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('aim', 0, 30), ('fire', .1, -40), ('load', 1.2, 30), ('helmet', 1, 30)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
