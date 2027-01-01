# The woman among the partisans: long dark hair that hangs loose, a waistcoat in the army's colour that ends below the belt in pleats, grey sleeves, a red-brown skirt with a deep pleat before her, dark stockings and shoes, long gloves of yellow leather, an old rifle painted green.
from partisans_parts import *
from weapons import kalashnikov

REPLACES, CARRIES, WITHOUT = 'uiprtsn3_skn', 'level', 'muzzlefx01'          # she never shoots: no flash
CHOICES = {'a': ('head', 'a pale face', 'a darker one')}
PALE, BROWN, YELLOW = (rgb(136, 141, 152), rgb(158, 163, 173), rgb(112, 117, 129)), (rgb(86, 35, 27), rgb(112, 50, 38), rgb(66, 26, 21)), rgb(188, 142, 56)

def make():
    m = Man(cloth=(rgb(48, 40, 38), rgb(62, 52, 49), rgb(38, 32, 30)), leather=rgb(40, 29, 24), sole=rgb(60, 52, 48), skin=rgb(222, 168, 130), hair=rgb(76, 49, 35), web=rgb(150, 116, 62), gun=rgb(28, 32, 33), wood=rgb(28, 42, 36)); L = m.look; dark = L['cloth']
    def waistcoat(c):          # its neck is open to a point, with the shirt below it; laced before her; darker at her sides and below the breast, folds where it is drawn in
        y, front = np.abs(c.y), c.x > 0; c.H *= .6; c.lay(c.all, ARMY, .9, team=True); t = c.v * 2 * np.pi; low = step(10.5, 9.9, c.z)
        pull = np.sin(t * 9 + .7 * np.sin(c.z * 2)) * step(10.6, 9.4, c.z); back = (~front) * np.exp(-((y - .52 - .10 * (c.z - 9)) / .07) ** 2); c.H += .05 * pull - .05 * back; dusk = .14 + .22 * step(.75, 1.25, y) + .20 * front * np.exp(-((c.z - 10.02) / .28) ** 2) * step(.05, .4, y) + .16 * step(.1, -1, pull) * low + .30 * back - .14 * front * np.exp(-((c.z - 10.72) / .35) ** 2 - ((y - .55) / .35) ** 2) - .12 * (~front) * np.exp(-((c.z - 11.0) / .5) ** 2 - ((y - .7) / .4) ** 2)
        c.col = c.col * (1 - np.clip(dusk, 0, .6))[..., None]; neck = front * step(-.02, .02, c.z - 11.15 - y * 1.15); c.lay(neck, PALE[0], .9, -.02); c.lay(front * step(-.02, .02, c.z - 11.48 - y * 1.3), L['skin'] * .95, .7)
        edge = np.where(front, np.abs(c.z - 11.15 - y * 1.15), 9); c.lay(1 - step(.04, .06, edge), BROWN[2], .9, .04); seam(c, np.where(front & (c.z < 11.15), c.y, 9), .045, .05, .55); [seam(c, np.where(front & (c.z < 11.15) & (y < .20), np.abs(c.z - q) - y * .35, 9), .03, -.03, .45) for q in (9.35, 9.75, 10.15, 10.55)]
        folds(c, c.p.lu * .42, .5, 9, .06, .12, .8, (-.5, .5), seed=4); folds(c, c.p.lu * .62, .5, 5, .05, .14, .8, (-.7, .7), (.3, .7), seed=9)
    her_torso(m, waistcoat, waist=.90); her(m, legs, slim=True); her(m, low_boots, top=1.5, toe=.5); her(m, lean_hands, YELLOW, cuff=True); astride(m, .42 if CARRIES == 'rifle' else .05)
    L['cloth'] = PALE
    def shirt(c): c.lay(c.all, camo(c, *PALE, seed=5)); [seam(c, along(c, 1) - q, .06, .03, .16) for q in (3.35, 4.52, 5.02)]
    over(her(m, arms), shirt); L['cloth'] = dark; caps(m, 'army', BROWN[2])
    coat_tails(m, BROWN, to=4.5, flare=1.22, lean=.88, cols=18, deep=.06, cleft=-.55, ahead=-.4, point=.2, paint=lined(BROWN[2] * .7))
    def pleated(c): c.lay(c.all, ARMY, .9, team=True); q = np.sin(c.v * 2 * np.pi * 9 + .5); c.col = c.col * (.90 - .30 * step(.2, -1, q) * step(.05, .3, c.u))[..., None]; c.H += .05 * q * step(.05, .3, c.u)
    coat_tails(m, BROWN, to=6.9, flare=1.16, lean=.95, cols=18, deep=.05, point=.1, name='peplum', paint=pleated, rows=3); sash(m, YELLOW * .70, high=.42, thick=.17)
    lotus.neck(m); her_collar(m, PALE[1]); loose_hair(m)
    m.only = 'a:1'; lotus.head(m, 'head1', mood=-.1, fine=1.6)
    m.only = 'a:2'; lotus.head(m, 'head2', mood=.1, skin=rgb(196, 140, 102), jaw=1.05, fine=1.6); m.only = None; kalashnikov(m); return m
MOVES = [[('stand', 0, 30), ('stand', 1, 200), ('look_about', 1.5, 30), ('look_about', 3.9, 30)], [('walk', .3, 60), ('run', .1, 20), ('run', .3, -60), ('die_spin', 9, 30)], [('die_back', .3, 30), ('die_back', 9, 30), ('die_front', .6, 60), ('die_front', 9, 60)]]
