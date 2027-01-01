# China's Red Guard: a soft cap with a band in the army's colour, a green tunic, magazines in canvas before his chest, a blanket rolled across his pack, a rifle with its bayonet.
from body import *
from weapons import kalashnikov

REPLACES, CARRIES, WITHOUT = 'nicnsc_skn, nicnsc_f_skn', 'rifle', 'bayonette'          # the game's own bayonet goes: this man has one
CHOICES = {'a': ('head', 'a narrow face', 'a broad face', 'an older one')}

def make():
    m = Man(cloth=(rgb(108, 124, 68), rgb(126, 138, 82), rgb(92, 108, 60)), canvas=rgb(122, 100, 72), vest=rgb(150, 132, 92), web=rgb(108, 86, 58), leather=rgb(78, 84, 84), lace=rgb(120, 124, 118), sole=rgb(50, 50, 48), skin=rgb(218, 168, 124), hair=rgb(58, 52, 50), wood=rgb(158, 100, 58))
    L = m.look; green = L['cloth']
    def front(c):          # buttons, breast pockets
        on = (c.x > 0) * (c.u > c.row(7)); [c.lay(on * (1 - step(.05, .08, np.hypot(c.y, c.z - z))), rgb(190, 170, 110), .6, .03) for z in (9.5, 10.1, 10.7, 11.3)]
        d = np.maximum(np.abs(np.abs(c.y) - .62) - .32, np.abs(c.z - 10.95) - .30); c.lay(on * (1 - step(-.02, .02, d)), green[0] * .94, rise=.03)
    m.trunk(vest=False, over=front); m.skirt(to=6.75, flare=1.08); m.trousers(loose=.96); m.neck(); m.hands(glove=False); m.sleeves(army=False)
    # puttees: cloth wound round the lower leg
    old = m.leg.paint
    def wound(c): old(c); on = 1 - step(3.45, 3.50, c.z); c.H *= 1 - on; c.lay(on, rgb(104, 118, 128)); d = (c.z + c.v * .30) % .30; c.H += on * .03 * step(.0, .05, d); c.col = c.col * (1 - on * .16 * np.exp(-(d / .03) ** 2))[..., None]
    m.leg.paint = wound; m.boots()
    # the army's colour: armband, collar, the band of his cap, the blanket
    sleeve = m.part('sleeve'); cloth = sleeve.paint
    def armband(c): cloth(c); on = band(2.15, 3.30, c.y, .02); c.H *= 1 - .6 * on; c.lay(on, ARMY, .9, .02, team=True)
    sleeve.paint = armband; trunk = m.part('trunk'); tunic = trunk.paint
    def collar(c): tunic(c); c.lay(c.rows(15, 18, .004) * (c.x > .1) * band(.10, .48, np.abs(c.y), .03), ARMY, .9, .02, team=True)
    trunk.paint = collar
    for i, y in enumerate((-.62, 0, .62)): m.pouch(f'mag{i}', (1, y, 9.72), .56, 1.25, .34, colour=L['vest'], flap=.38)
    m.over_chest('strap', [(.75, 10.25), (.85, 10.9), (.85, 11.6), (.8, 11.95)], .26, plain(L['vest'] * .9), back_=[(-.5, 9.4), (.1, 10.3), (.6, 11.2), (.8, 11.8)]); m.over_chest('strap2', [(-.75, 10.25), (-.85, 10.9), (-.85, 11.6), (-.8, 11.95)], .26, plain(L['vest'] * .9))
    m.pack(1.9, 1.9, .95, 10.35, roll=False, army=False, side=False, above='army'); m.pouch('belt', (-.5, 1.6, 8.75), .62, .8, .3); m.pouch('canteen', (-.9, -1.3, 8.6), .8, 1.0, .42, flap=.3, colour=green[0] * .9)
    m.cap(); m.ears()
    for i, k in enumerate((dict(beard=.1, jaw=.92, mood=-.2), dict(beard=.15, jaw=1.14, mood=.1), dict(beard=.5, jaw=1.0, mood=-.4))): m.only = f'a:{i + 1}'; m.head(f'head{i + 1}', skull=True, **k)
    m.only = None; kalashnikov(m, bayonet=True); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('run', .1, 20), ('run', .3, -60)], [('aim', 0, 30), ('fire', .1, -40), ('load', 1.2, 30), ('look_about', 1, 200)], [('die_back', 9, 30), ('die_front', 9, 60), ('hang', 0, 30), ('free_fall', 0, 30)]]
