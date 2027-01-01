# America's repair drone: a small car on four fat tyres with pale studs, with a mast, a red joint on top of it, a long arm that a red ram holds down before it, with a torch at its end, and a bottle of gas for it at each side.
from vehicles.drones_parts import *

REPLACES, DAMAGED = 'avrepairdr', 'avrepairdr_d'
COPPER, BRASS, RED = rgb(190, 116, 62), rgb(226, 190, 70), rgb(226, 24, 16)

def make(hurt=False):
    v = Drone(drone(SAND * .92, PALE * .92, TAN * .92), .1); lean = None
    if hurt: v.patchy, v.smoky = 3.2, .05; v.burnt = [(-4.3, 1.9, 6.8, 3.5, .9), (-5.6, -2.4, 5.6, 2.2, 0), (1.5, -.9, 7.2, 1.9, 0), (1.5, 3.6, 4.4, 1.6, 0), (5.2, .5, 8.6, 1.7, 0)]; lean = put((0, 0, -.15), turned(('x', 3), ('y', 1.5)))
    v.look.update(side=.56)

    # The body: a back with sloped sides over a dark frame, a short nose, and behind, across it, the silencer of its motor
    v.on('CHASSIS', lean=lean)
    v.hull([(-7.3, 2.1), (-7.3, 3.5), (6.6, 3.5), (7.2, 2.9), (6.9, 1.9)], 1.35, GUN, .1)
    def deck(c):
        v.coat(c); up = c.N[:, 2] > .9; panel(c, (-5.6, -3.4), (-1.9, 1.9), .9, up, .09); [c.lay(up * band(x, x + .34, c.x, .03) * (np.abs(c.y) < 1.7), DARK) for x in (-5.2, -4.55)]; seam(c, np.where(up, c.x + 2.6, 9), np.where(np.abs(c.N[:, 1]) > .7, c.z - 4.3, 9), wide=.07); behind = (c.N[:, 0] < -.6) & (c.z < 5); [c.lay(behind * band(z, z + .4, c.z, .04) * step(1.95, 1.85, np.abs(c.y)) * step(.2, .3, np.abs(c.y)), DARK) for z in (3.55, 4.3)]
    v.hull([(-7.5, 3.3), (-7.75, 5), (-6.3, 7.05), (-1.2, 7.1), (1.1, 5.1), (2.6, 4.7), (2.6, 3.3)], [2.6, 2.6, 2.1, 2.1, 2.5, 2.5, 2.5], deck, .14)
    def nose(c): v.coat(c); c.lay(c.all * .5, WHITE)
    v.hull([(3.9, 1.9), (3.9, 4.6), (5.2, 4.55), (5.5, 1.5)], 1.75, nose, .12)
    def drum(c): c.lay(c.all, GREY * .75); [seam(c, c.a - a, wide=.1, deep=.6) for a in (-1.6, 0, 1.6)]
    v.round([(-2.7, 0), (-2.62, .95), (2.62, .95), (2.7, 0)], put((-7.0, 0, 2.5), LEFT), drum, 11, 0)
    def axle(c): c.lay(c.all, GREY * .9); c.lay(band(4.0, 4.5, np.abs(c.a), .05), GUN)
    v.on('CHASSIS')
    for x in (6.2, -6.5): v.round([(-5.5, .36), (5.5, .36)], put((x, 0, 2.38), LEFT), axle, 8, 0)
    for x, t in ((5.2, 1), (-5.5, -1)): v.tube([(x - t * .9, 1.3, 3.5), (x + .4 * t, 4.6, 2.5)], .24, GUN, 4, both=True)

    # At each side a box in the army's colour, a bottle of gas in its dark mouth, and over it a pale lid with two bolts
    v.on('CHASSIS', lean=lean)
    def bottle(c): c.lay(c.all, BRASS); c.lay(band(1.1, 1.4, c.a, .03) + band(2.8, 3.1, c.a, .03), GUN); c.lay(step(3.6, 3.7, c.a), GREY * .7)
    v.round([(.3, 0), (.32, .56), (3.4, .56), (3.75, .24), (4.05, 0)], put((-.7, 3.3, 3.8), turned(('y', 4))), bottle, 9, 0, both=True)
    v.hull([(-.6, 2.8), (3.0, 2.8), (3.0, 3.15), (-.6, 3.15)], (2.3, 3.9), GUN, .06, both=True)
    def lid(c): v.coat(c); c.lay(.25 * (c.LN[:, 2] > .8), WHITE); [c.lay(step(.32, .25, np.hypot(c.a - x, c.b - 2.95)) * (c.LN[:, 2] > .8), DARK) for x in (-4.6, -2.2)]; c.lay(.55 * step(5.35, 4.95, c.c), TAN * .8)
    v.add(solid([[(-6.2, 1.9, 4.9), (-6.2, 4.15, 4.9), (-.8, 4.15, 4.9), (-.8, 1.9, 4.9)], [(-5.6, 1.9, 6.45), (-5.6, 3.6, 6.45), (-1.5, 3.6, 6.45), (-1.5, 1.9, 6.45)]], .13), lid, both=True)
    v.on('HOUSECOLOR01', lean=lean)
    def box(c): c.lay(c.all, ARMY * (1.15 + .5 * step(.6, .3, c.LN[:, 2]))[:, None], team=True); c.lay((c.LN[:, 0] > .8) * step(.84, .76, np.hypot(c.b - 3.3, c.c - 3.85)), DARK * .6)
    v.hull([(-4.9, 2.9), (-5.3, 4.95), (-.3, 4.95), (-.3, 2.75)], (2.0, 4.6), box, .1, both=True)
    # Behind, in a dark frame, a plate in the army's colour with four holes, the aerial in its middle
    slope = put((-7.02, 0, 6.03), np.stack([V(0, -1, 0), unit(V(1.45, 0, 2.05)), unit(V(-2.05, 0, 1.45))], 1)); rim = lambda w, h, z: [(-w, -h, z), (w, -h, z), (w, h, z), (-w, h, z)]
    def back(c): c.lay(c.all, ARMY * 1.4, team=True); [c.lay(step(.27, .2, np.hypot(np.abs(c.a) - x, c.b - y)), DARK * .6) for x, y in ((.85, .1), (0, -.62), (0, .62))]; c.col = c.col * (1 - .25 * np.exp(-((np.abs(c.a) - np.abs(c.b) * 1.3) / .08) ** 2))[:, None]
    v.add(solid([rim(1.35, 1.0, 0), rim(.5, .35, .42)], .08), back, slope)
    v.on('CHASSIS', lean=lean); v.add(solid([rim(1.7, 1.25, -.1), rim(1.6, 1.15, .1)], .06), DARK, slope)
    v.on('HOUSECOLOR01', lean=lean)
    def plate(c): c.lay(c.all, ARMY * (1.15 + .5 * step(.6, .3, c.LN[:, 2]))[:, None], team=True); [c.lay(step(.3, .24, np.hypot(c.x - x, np.abs(c.y) - y)) * (c.N[:, 2] > .5), DARK) for x, y in ((6.1, 1.3), (7.7, 1.05))]; seam(c, np.where(c.N[:, 2] > .5, np.abs(c.y) - .3, 9), wide=.06)
    v.hull([(5.1, 1.5), (5.1, 4.45), (5.5, 4.5), (9.1, 2.3), (9.1, 1.8), (8.4, 1.3)], [2.0, 2.0, 2.0, 1.5, 1.5, 1.5], plate, .12)

    # The mast, with the eye on top of it
    v.on('CHASSIS', lean=lean)
    def mast(c): v.coat(c); c.col = c.col * (1 + .4 * step(-.3, -.7, c.N[:, 0]) + .2 * (np.abs(c.N[:, 1]) > .8))[:, None]; c.lay((np.abs(c.N[:, 1]) > .8) * step(.1, -.02, np.abs(c.x - 2.75 + .05 * (c.z - 7)) - .7 + .09 * (c.z - 7)) * band(5.6, 9.4, c.z, .05), TAN * .62)
    v.hull([(.7, 4.4), (4.7, 4.3), (3.4, 10.3), (1.5, 10.3)], [1.15, 1.15, .78, .78], mast, .12)
    # The joint is red, whoever drives it: a drum across the mast and a block that stands up out of it, with a dark round mouth on top and a small light in that
    v.on('TURRET01', lean=lean)
    def red(c): c.spared = .8 * c.all; c.lay(c.all, RED); c.lay((np.abs(c.LN[:, 0]) > .8) * step(.5, .42, np.hypot(c.b, c.c)), GUN); c.lies -= 1
    v.round([(-1.08, 0), (-1.02, .98), (1.02, .98), (1.08, 0)], put((2.6, 0, 10.35), LEFT), red, 12, .1)
    def block(c): c.spared = .8 * c.all; c.lay(c.all, RED * 1.1); q = np.hypot(c.b, c.c); top = c.LN[:, 0] > .8; c.lay(top * step(.56, .48, q), DARK * .5); c.lay(top * step(.2, .12, q), EYE); c.bare = np.maximum(c.bare, top * step(.56, .5, q)); c.lay((c.LN[:, 0] < .5) * band(1.15, 1.3, c.a, .04), RED * .45); c.lies -= 1
    r = lambda x, y, z: [(x, y, -z), (x, y, z), (x, -y, z), (x, -y, -z)]; v.add(solid([r(0, .72, .74), r(1.95, .72, .74)], .14), block, along((2.5, 0, 10.35), (1.98, 0, 12.1)))
    # The arm: a beam, a joint, and the torch with its flame; below it the red ram that lifts it
    root, tip = V(2.9, 0, 10.6), V(8.7, 0, 3.5); arm = along(root, tip); long = np.linalg.norm(tip - root)
    if hurt: arm = arm @ put(turn=turned(('z', 7)))
    v.on('BARREL01', lean=lean)
    def beam(c): v.coat(c); c.lay(c.all * .7, WHITE * .87); c.spared = .3 * c.all; c.lay(sum(band(x, x + .3, c.a, .03) for x in (.55, 1.5, 3.55)), DARK); c.lay((np.abs(c.LN[:, 1]) > .8) * band(2.05, 3.2, c.a) * (np.abs(c.c) < .3), TAN * .5)
    r = lambda x, y, z, up=0: [(x, y, z + up), (x, -y, z + up), (x, -y, -z), (x, y, -z)]
    v.add(solid([r(-1.1, .7, .5), r(-.6, 1.05, .78), r(4.3, 1.0, .74), r(4.9, .66, .5)], .11), beam, arm)
    def rod(c): c.lay(c.all, PALE); c.lay(band(6.2, 6.5, c.a, .03) + step(8.2, 8.3, c.a), GUN)
    v.round([(4.7, .46), (long, .4)], arm, rod, 8, 0); v.round([(-.52, 0), (-.5, .6), (.5, .6), (.52, 0)], arm @ put((long, 0, 0), LEFT), GUN, 10, 0)
    def torch(c): c.lay(c.all, GREY * .9); c.lay(step(.9, .94, c.a), COPPER * 1.3); c.lay(step(1.5, 1.56, c.a), V(.9, 2, 3)); c.lay(step(1.56, 1.7, c.a) * step(.2, .05, np.hypot(c.b, c.c)), FLAME); c.bare = np.maximum(c.bare, step(1.45, 1.5, c.a)); c.lies -= 1
    v.round([(0, .36), (.85, .36), (.92, .3), (1.5, .17), (1.52, .1), (1.66, .24), (1.9, .2), (2.35, 0)], arm @ put((long + .1, 0, 0), turned(('y', 8))) @ put(turn=np.eye(3)), torch, 10, 0)
    v.tube([(5.9, .9, 7.7), (6.9, 1.0, 6.3), (7.7, .8, 5.0), (8.6, .4, 3.9)], .14, DARK * 1.5, 4)
    v.on('ARM01', lean=lean)
    def ram(c): c.spared = .8 * c.all; c.lay(c.all, RED * 1.7); c.lay(band(.35, .6, c.a, .03) + band(2.2, 2.45, c.a, .03), RED * .4); c.lay(step(2.6, 2.66, c.a), WHITE * 1.1); c.lies -= 1
    v.round([(0, .8), (2.6, .8), (2.62, .4), (4.0, .4)], along((5.35, 0, 4.1), (4.55, 0, 8.1)), ram, 9, 0)

    v.on('ANTENNA', lean=lean); v.tube([(-7.4, 0, 6.3), (-8.2, 0, 7.0), (-13.5, 0, 10.8)], [.24, .13, .07], lambda c: (c.lay(c.all, WHITE), c.lay(step(-12.3, -12.6, c.x), ARMY, team=True)), 4)
    flat = {'TIRE03': put((-6.5, 6.5, 2.5)) @ put(turn=turned(('x', -9), ('z', 9)))} if hurt else {}
    tyres(v, {'TIRE01': (6.2, 6.5, 2.5), 'TIRE02': (6.2, -6.5, 2.5), 'TIRE03': (-6.5, 6.5, 2.5), 'TIRE04': (-6.5, -6.5, 2.5), **flat}, 2.6, 2.2)
    return v
