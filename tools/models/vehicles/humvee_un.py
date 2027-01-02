# The Humvee of the peacekeepers on some maps: ours (humvee.py) in white, over its roof and its sloping back a slate blue canvas in soft folds, tied down along the sides, and on it a small black machine gun in place of the cupola. No letters stand on it: nothing of ours has any.
from vehicles.humvee_parts import *
from vehicles import humvee

REPLACES, DAMAGED = 'cvhumvee', 'cvhumvee_d'
WHITE, SNOW, SHADE, STEEL = rgb(230, 234, 234), rgb(242, 246, 248), rgb(192, 198, 200), rgb(168, 178, 184); CANVAS, FOLD, WORN_ = rgb(84, 103, 116), rgb(38, 48, 58), rgb(132, 152, 162)

def make(hurt=False):
    v = humvee.make(hurt, (WHITE, SNOW, SHADE, STEEL)); low = lambda p: max((sh.at @ M[:3, :3].T + M[:3, 3])[:, 2].max() for sh in p.sheets for M in p.places) < 6
    v.pieces = [p for p in v.pieces if p.part not in (*humvee.GUNS, humvee.GUNS, 'TURRET', 'TURRETUP01', 'HOUSECOLOR02', 'HOUSECOLOR03') and (p.part != 'HOUSECOLOR01' or low(p))]; v.without += ['BACKDOOR01']
    # Across it from eave to eave, and along it from the tail to the windscreen; it sags a little between the bows below it
    bows = np.linspace(-11.15, 4.7, 23); across = [(-6.68, -.95), (-6.5, -.2), (-5.5, .12), (-2.8, .2), (0, .24), (2.8, .2), (5.5, .12), (6.5, -.2), (6.68, -.95)]
    def roof(x): return np.interp(x, [-11.15, -10.9, -4.9, 4.7], [8.3, 8.95, ROOF + .3, ROOF + .3])
    net = np.array([[(x - (.25 if i == 0 else 0), y * (1 + .012 * (i % 2)), roof(x) + k - .13 * (i % 3 == 1) - (.12 * np.sin(x * 2.1 + y) if abs(y) > 6.6 else 0)) for y, k in across] for i, x in enumerate(bows)])
    def skin(c):
        """Folds run across it, dark and soft, broken in the middle; pale where it is stretched over its edges."""
        kit.cloth(c, CANVAS); t = c.x + .9 * (cloud(c.P * V(.3, 1, 1), .4, 6, 2) - .5); c.lay(.8 * step(.35, .0, np.abs((t / 2.25) % 1 - .5) * 2 - .1 - .5 * (cloud(c.P * V(1, .45, 1), .5, 7, 2) - .4)), FOLD); c.lay(.45 * step(.6, .9, np.abs((t / 2.25 + .5) % 1 - .5) * 2), WORN_)
        beside = step(6.45, 6.6, np.abs(c.y)); c.lay(beside * .75, FOLD); c.lay(.8 * np.exp(-((np.abs(c.y) - 6.35) / .16) ** 2), WORN_); c.lay(beside * step(.16, .1, np.abs((c.x / 1.6) % 1 - .5) * 1.6), rgb(206, 200, 180))
    v.on('CHASSIS'); v.add(soft(net), skin)
    # The gun: a short post, a box and a barrel, all black
    v.on('TURRETEL', turns=True); iron = lambda c: (c.lay(c.all, DARK * .8), c.lay(.5 * step(.6, .95, c.LN[:, 2]), GUN)); x = 1.9
    v.round([(0, .75), (.5, .6), (.5, 0)], put((x, 0, 11.45), UP), iron, 9, w=.05); v.box((x - 1.1, x + 1.5), (-.8, .8), (11.8, 12.95), iron, w=.14); v.box((x - .5, x + .6), (.75, 1.25), (11.9, 12.6), OLIVE * .7, w=.08); v.gun((x + 1.2, 0, 12.5), (8.9, 0, 12.5), [(0, .42), (.4, .4), (.41, .27), (.9, .27), (.905, .42), (1, .42)], iron, bore=0, cols=8)
    # Water on its tail
    v.on('CHASSIS'); v.can((-11.7, -5.3, 5.9), None, lambda c: (c.lay(c.all, SNOW), c.lay(step(.5, .42, np.hypot(c.b, c.c)) * (np.abs(c.LN[:, 0]) > .6), DARK)), (1.5, 2.6, 2.9)); return v
