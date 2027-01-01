# The harbour tug: broad and low, a raised deck house, a white wheelhouse with a funnel behind it, tyres along its sides, and a gun for water on the bow.
# Civilian: it wears no army's colour. Nothing of it moves in the game.
from vehicles.boats_parts import *

REPLACES, DAMAGED = 'cvtugboat', ['cvtugboat_d', 'cvtugboat_d1']
HULL, BOOT, DECK, PLANK, WHITE, GREY_, RED, BUFF, HOLE, STEEL_ = rgb(58, 66, 70), rgb(128, 62, 44), rgb(98, 78, 62), rgb(76, 61, 49), rgb(214, 211, 200), rgb(132, 132, 128), rgb(176, 62, 42), rgb(176, 148, 96), rgb(20, 21, 22), rgb(128, 132, 132)
RAIL = [(0, -26.8, 0, 2.8), (.6, -26.7, 5, 2.8), (1, -26, 8.2, 2.9), (2, -20, 11, 3.2), (3, -13, 13, 3.9), (4, -6, 14.1, 4.7), (5, 3, 13.9, 5.7), (6, 11, 13, 6.6), (7, 17, 11, 7.3), (8, 21.5, 8, 7.8), (9, 24.8, 4.6, 8.1), (10, 26.5, 1.8, 8.3), (10.6, 26.8, 0, 8.3)]

def make(hurt=False):
    def white(c): c.lay(c.all, mix(np.broadcast_to(WHITE * .92, c.col.shape), WHITE, c.roof)); c.lay(.35 * step(.48, .66, cloud(c.P, .2, 3, 3)), GREY_ * 1.2); rain(c, c.z.max() if len(c.z) else 0, STAIN, .4, 3, wide=.9)
    v = Ship(white, hurt=hurt, reach=4., bright=.92); v.on('CHASSIS'); top = curve(RAIL, np.r_[0, .3, .6, 1:10, 10, 10.6]); under = top * V(1, .9, 0) + V(0, 0, .02); x = under[:, 0]; under[:, 0] = np.where(x > 12, 12 + (x - 12) * .66, np.where(x < -14, -14 + (x + 14) * .66, x)); mid = top * .62 + under * .38; mid[:, 1] *= 1.015
    if hurt: v.smoke, v.burns, v.wounds = .9, [(-9, -1, 15, 5.5, 1.7), (3, -6, 12, 4.5, 1.4), (8, 12.6, 4, 4.5, 1.8), (-12, -12.8, 2.5, 4, 1.6), (14, 1, 8, 4, 1.5)], [(-7.5, -4.6, 12.5, 1.3), (8, 13, 4, 1.7), (-13, -12.6, 2.2, 1.5), (4.2, -6.3, 12.8, 1.2), (16.5, 6, 7.4, 1.3)]
    def side(c):
        drop = np.interp(c.x, top[:, 0], top[:, 2]) - c.z; c.lay(c.all, HULL * 1.5); c.lay(step(1.5, 1.1, c.z), BOOT * 1.3); dark(c, -.5, band(1.15, 1.5, c.z, .08)); dark(c, .25, step(.45, .65, cloud(c.P * V(.3, 1, 1), .2, 6, 3))); c.lay(step(.75, .65, drop), BUFF * 1.1); dark(c, .5, line(drop - .78, .14)); dark(c, .3, line(every(c.x, 8.5), .14)); rain(c, 4, STAIN, .5, 3, wide=.7)
    v.add(shell([under, mid, top]), side, both=True, keep=True); edge, inner = rail(top, .8, .7); v.add([edge], lambda c: (c.lay(c.all, BUFF * 1.05), c.lay(.5 * step(.45, .6, cloud(c.P, .5, 5, 2)), PLANK)), both=True, fine=.8); v.add([inner], HULL * 1.2, both=True, fine=.5)
    def planks(c): c.lay(c.all, mix(DECK, PLANK, step(.38, .66, cloud(c.P * V(.3, 1, 1), .16, 4, 3)))); c.col *= (.9 + .2 * men.noise(np.c_[np.floor(c.y / .95), np.floor((c.x + 5 * np.floor(c.y / .95)) / 9), c.y * 0] + .5, 1.3, 6))[:, None]; dark(c, .32, line(every(c.y, .95, .475), .1)); dark(c, .3, step(2.2, .6, np.interp(c.x, top[:, 0], top[:, 1]) - np.abs(c.y)))
    v.add(deck(top, .65, (-26.7, 26.75), None, 3), planks)
    # ---- tyres hang along its sides on short chains
    def tyre(c): q = np.hypot(c.b, c.c); c.lay(c.all, rgb(52, 50, 48)); dark(c, -.35, band(1.15, 1.5, q, .1)); dark(c, .6, step(.85, .7, q))
    at_ = []
    for x in (-19, -12.5, -6, .5, 7, 13.5, 19): y, z = np.interp(x, top[:, 0], top[:, 1]), np.interp(x, top[:, 0], top[:, 2]); dy = float(np.interp(x + 1, top[:, 0], top[:, 1]) - np.interp(x - 1, top[:, 0], top[:, 1])) / 2; at_.append(put((x, y - .55, z - 1.6), turned(('z', 90 + math.degrees(math.atan(dy))))))
    v.round([(0, 1.5), (.55, 1.5), (.75, 1.2), (.62, .78), (.3, .75), (.3, 0)], at_, tyre, 10, w=0, both=True, fine=.9)
    # ---- the house on the deck, with a grey roof; in front a plate across it that warns in yellow and black
    wall = lambda z, g, f=0.: [(16.2 - 2.1 * f, -8.4 + g, z), (16.2 - 2.1 * f, 8.4 - g, z), (-14.3, 8.2 - g, z - .5 * f), (-14.3, -8.2 + g, z - .5 * f)]
    def house_(c): c.lay(c.all, mix(np.broadcast_to(WHITE * .82, c.col.shape), GREY_ * 1.25, c.roof)); c.lay(c.wall * step(4.6, 4.3, c.z), HULL * 1.3); scuttles(c, 7.4, 4.2, .55, rgb(206, 180, 120), at=1.5, on=np.abs(c.N[:, 1]) > .6); c.lay(c.roof * .4 * step(.44, .62, cloud(c.P, .16, 7, 3)), WHITE); dark(c, .25, c.roof * line(every(c.x, 5.1), .14)); c.lay(step(1.1, .9, c.edge) * (c.N[:, 2] > .8) * .8, WHITE * .95); rain(c, 9.4, STAIN, .45, 4)
    v.add(solid([wall(3, 0), wall(9, .7, .85), wall(9.6, .9, 1)], .2), house_)
    v.on('HAZARD PLATFORM')
    def striped(c): q = ((c.y * .8 + np.where(c.roof > .5, c.x, c.z)) / 2.5) % 1; c.lay(c.all, rgb(226, 172, 44)); c.lay(step(.04, -.04, np.abs(q - .5) - .24) * c.roof * step(.35, .45, c.edge), HOLE * 1.6); c.lay(.35 * step(.5, .66, cloud(c.P, .35, 3, 3)), rgb(150, 108, 44))
    v.box((7.9, 12.5), (-5.7, 6.3), (9, 10.4), striped, w=.22, fine=1.3); v.on('CHASSIS')
    # ---- the wheelhouse: panes all round under a wide roof, behind it the engine's part with the funnel
    v.on('CABIN'); five = lambda g, z, f=0.: [(6.2 - f, -5.9 + g, z), (8 - g - 1.2 * f, -.5, z), (6.2 - f, 4.9 - g, z), (-5.2, 4.9 - g, z), (-5.2, -5.9 + g, z)]
    def glass_(c):
        white(c); m = c.wall; b = np.maximum(12.3 - c.z, c.z - 14.9); d = np.where(np.abs(c.N[:, 1]) > .8, every(c.x, 2.3, .4), np.where(c.N[:, 0] > .3, every(c.y + .5, 2.3, 1.15), every(c.y, 2.3))) - .2; c.lay(m * step(.35, .25, b), WHITE * 1.1); k = m * step(.04, -.05, b) * step(-.05, .05, d) * step(.3, .4, c.edge); c.lay(k, mix(WINDOW * .8, WINDOW * 3, .8 * step(12.3, 14.9, c.z) ** 2)); c.glow += k[:, None] * LAMPLIGHT; c.rough = np.where(k > .5, .25, c.rough); dark(c, .25, m * line(c.z - 11.6, .13)); door(c, 3, 9.6, 1.6, 2.1, BUFF * .9, on=np.abs(c.N[:, 1]) > .8)
    v.add(solid([five(0, 8.8), five(.5, 15.6, .5)], .18), glass_)
    v.add(solid([five(-.75, 15.4, -.4), five(-.75, 16, -.4), five(-.4, 16.25, 0)], .12), lambda c: (c.lay(c.all, GREY_ * .8), c.lay(c.wall, WHITE), c.lay(c.roof * .4 * step(.45, .62, cloud(c.P, .25, 7, 3)), GREY_ * 1.1), dark(c, .25, c.roof * line(c.edge - 1.1, .12))))
    def rear(c): white(c); scuttles(c, 12.4, 3.1, .6, BUFF, at=-9.3, on=np.abs(c.N[:, 1]) > .7); c.lay(c.roof, GREY_ * 1.1); dark(c, .5, c.roof * step(.06, -.06, np.maximum(np.abs(c.x + 11) - .8, np.abs(c.y + .5) - 2.6)) * step(.14, .26, every(c.y, .8)))
    v.hull([(-12.1, 8.6), (-5, 8.6), (-5, 15), (-11.3, 15), (-12.1, 14.2)], (-4.5, 3.6), rear, w=.18)
    def funnel(c): q = np.hypot(c.b, c.c); c.lay(c.all, BUFF); c.lay(step(2.6, 2.75, c.a), HOLE * 1.6); c.lay(band(1.2, 2.6, c.a, .06), RED); dark(c, .9, (q < 1.15) * (c.LN[:, 0] > .5)); c.glow *= 0
    v.round([(0, 1.75), (4.6, 1.5), (4.6, 1.15), (3.6, 1.1), (3.6, 0)], put((-8.6, -.5, 15), turned(('y', -96 if not hurt else -84), ('x', 0 if not hurt else 7))), funnel, 12, w=.1)
    for x, y in ((3.6, 2.6), (3.6, -3.6)): v.round([(-.5, .35), (.2, .6), (.5, .62), (.5, 0)], put((x + 1.4, y, 17)), lambda c: (c.lay(c.all, STEEL_), c.lay((c.LN[:, 0] > .8) * step(.5, .42, np.hypot(c.b, c.c)), rgb(250, 250, 240))), 8, w=0); v.box((x + 1.2, x + 1.6), (y - .2, y + .2), (16.1, 16.6), STEEL_ * .7, w=0, fine=.5)
    # ---- the mast: two posts with rungs, a yard, and the bar of a radar
    v.on('ANTENNAS', lean=hinged((-1, .4, 16), ('y', -24), ('x', 16)) if hurt else None); ladder = [((-2 + .03 * z, .4 + s, 15.6), (-3.2, .4 + s * .55, 33)) for s in (1.1, -1.1) for z in (0,)]
    v.add(strut(ladder, .26, 4), STEEL_ * .95, fine=.6); v.add(strut([((-2 - 1.2 * t, .4 + 1.1 - .5 * t, 15.6 + 17.4 * t), (-2 - 1.2 * t, .4 - 1.1 + .5 * t, 15.6 + 17.4 * t)) for t in np.linspace(.1, 1, 8)], .18, 3), STEEL_, fine=.5)
    v.round([(0, .24), (2.7, .14), (2.7, 0)], put((-3.2, .4, 33), UP), HOLE * 2.5, 6, w=0, fine=.5); v.box((-2.8, -2.3), (-3.4, 4.2), (26.4, 26.9), STEEL_ * .8, w=.1); v.box((-1.3, .7), (-.5, 1.3), (20, 20.6), STEEL_ * .8, w=.1); v.round([(0, .95), (.25, .95), (.5, .42), (3.9, .34), (3.9, 0)], put((-.3, .4, 16.15), UP), STEEL_ * .9, 8, w=0, fine=.7); v.add(strut([((-2.3, .4 + y, 19.3), (-.3, .4 + y * .3, 19.3)) for y in (.9, -.9)], .2, 4), STEEL_ * .9, fine=.5)          # the radar stands on a post of its own, with two stays to the mast
    v.box((-.9, .3), (-2.2, 3), (20.9, 21.7), lambda c: (c.lay(c.all, WHITE), c.lay((c.LN[:, 0] > .7) * step(.15, .25, c.edge), GREY_ * .8)), w=.14)
    for y in (-3.1, 3.9): v.round([(-.45, 0), (-.3, .36), (.3, .36), (.45, 0)], put((-2.5, y, 27.3), UP), lambda c, y=y: (c.lay(c.all, rgb(255, 60, 44) if y > 0 else rgb(70, 220, 110)), np.add(c.glow, c.col * .9, out=c.glow)), 7, w=0, fine=1.3)
    # ---- rails beside the engine's part, and the gun that throws water
    v.on('RAILS'); bars = [((-13.6, s * 6.1 + .2, z), (-5.4, s * 6.1 + .2, z)) for s in (1, -1) for z in (10.9, 12.4)] + [((x, s * 6.1 + .2, 8.8), (x, s * 6.1 + .2, 12.4)) for s in (1, -1) for x in (-13.6, -10.9, -8.1, -5.4)]; v.add(strut(bars[:3] + bars[4:] if hurt else bars, .17, 4), WHITE, fine=.6)
    v.on('CANNON', lean=hinged((21, 0, 8), ('x', -40), ('y', 20)) if hurt else None); v.round([(0, 1.35), (.4, 1.2), (.7, .55), (3.1, .45), (3.1, 0)], put((20.9, .3, 7.8), UP), RED, 9, w=0); v.box((20.2, 21.6), (-.5, 1.1), (10.7, 12), RED * 1.05, w=.16); v.gun((20.6, .3, 11.5), (24.1, .3, 12.8), [(0, .5), (.5, .4), (.55, .5), (1, .6)], BUFF, bore=.7, cols=9); v.tube([(20.2, .3, 11), (19.4, .3, 10), (19.5, .3, 8.4), (19.6, .3, 7.6)], .28, HOLE * 2.4, 6)
    # ---- what lies about: the towing hook with its rope, chests, a ring to throw, bollards
    v.on('CHASSIS'); v.round([(0, 1.9), (1.3, 1.6), (1.3, .7), (.5, .6), (.5, 0)], put((-18.4, 0, 2.7), UP), lambda c: (c.lay(c.all, rgb(188, 160, 108)), dark(c, .4, line(every(c.a + np.hypot(c.b, c.c), .5), .1))), 12, w=0); v.box((-16.4, -14.6), (-2.1, 2.1), (3.2, 5.6), STEEL_ * .8, w=.16)
    v.box((-22.6, -20.4), (4, 7.6), (2.3, 4.2), BUFF * .8, w=.16); bollards(v, [(-23.6, -6, 2.3), (-4, 11.6, 4.1), (15.5, 9.2, 6.5)], .42, 1.3, HOLE * 2.5, both=True); v.round([(0, .75), (1.3, .75), (1.6, .9), (1.6, 0)], put((24.9, 0, 7.5), UP), WHITE, 8, w=0)
    def ring(c): a = np.arctan2(c.b, c.c); q = np.hypot(c.b, c.c); c.lay(c.all, WHITE); c.lay(step(.2, -.2, np.cos(2 * a)) * (q > .5), RED * 1.3); c.lay(step(.62, .55, q), PLANK)
    v.round([(0, 1.05), (.3, 1.05), (.45, .8), (.3, .55), (.1, 0)], [put((-3, 7.76, 7.9), LEFT), put((5.5, 7.78, 7.9), LEFT)], ring, 10, w=0, both=True, fine=1.3)
    return v
