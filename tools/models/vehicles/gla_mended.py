# What the GLA's vehicles are mended with (the owner, 2 January 2027: "we can absolutely have a high baseline of variety for the GLA"; no vehicle of theirs looks as it came out of a factory). Each kind has two sets to choose from: (a) a bonnet, a
# mudguard, a door or a plate of another vehicle, welded on, and (b) what a workshop in a back yard adds: a road sign without writing as armour, cans, a tarpaulin, corrugated iron. One in 25 has a cage with a hen, or a carpet over its bonnet.
# Nothing stands on a gun or a turret, where the scrap upgrades are seen, and nothing covers the army's colour: `Skin` stops when it would.
from vehicles.finds import *

BRICK, RUSSET, TURQ, MOSS, GREY, IRONED = rgb(146, 92, 68), rgb(140, 102, 82), rgb(132, 152, 142), rgb(112, 120, 90), rgb(150, 148, 138), rgb(168, 164, 150)          # none of them is the colour of an army
def within(x=(-99, 99), y=(-99, 99), z=(-99, 99)): return lambda P: all(lo - .06 <= P[:, i].min() and P[:, i].max() <= hi + .06 for i, (lo, hi) in enumerate((x, y, z)))
def heavy():
    """Of the two with the most parts the colours are packed a little harder, so that they stay below 400 KB: eight wheels or four loads, each with corners of its own."""
    kit.QUALITY = 66
def onto(v, s, way, at, size, colour, turn=0., near=np.inf, **k):
    """A plate of another vehicle, welded on. at: where its middle lies. near: on the outermost wall that is not beyond that."""
    v.on('CHASSIS'); plate(v, s.on(way, *at, size, turn, near), size, colour, weld=True, **k)

def tub(v, pick):
    """Its bottom stays, for whoever sees it from below: the toolbox takes away what looks down."""
    for p in v.pieces: p.keep = getattr(p, 'keep', False) or p.part == 'CHASSIS' and not p.turns and pick(places(p))

def scorpion(v):
    """On its bow a plate of a green vehicle, or its left mudguard is a grey one, or corrugated iron; and road signs as skirts, a tarpaulin over the back of its engine, or two cans."""
    s = Skin(v); tub(v, lambda P: P[:, 2].min() < 2 and np.ptp(P[:, 0]) > 20 and np.abs(P[:, 1]).max() < 6)
    with choice(v, 'a:1'): onto(v, s, 'z', (7.2, 2.5), (2.0, 1.7), MOSS, 6)
    repaint(v, within((.4, 10.5), (5.4, 8.5), (5.5, 7.6)), rgb(146, 146, 134), 'a:2', 'a:1', 'a:3')
    with choice(v, 'a:2'): bead(v, along_(s, 'z', (.9, 5.9), (.9, 8.2)), .2, 3); onto(v, s, 'z', (9.9, -2.6), (1.5, 1.5), GREY, 9, seed=6)
    with choice(v, 'a:3'): onto(v, s, 'z', (7.0, -2.6), (2.1, 1.7), IRONED, 94, ribs=.6, rust=.6)
    with choice(v, 'b:1'): v.on('CHASSIS'); sign(v, s.on('y+', -5.4, 4.5, (1.5, 1.3)), 1.8); sign(v, s.on('y-', -1.5, 4.4, (1.5, 1.3)), 1.8, 'square')
    with choice(v, 'b:2'): v.on('CHASSIS'); canvas(v, s, (-11.5, -9.5), (-4.0, 2.4), rgb(134, 138, 108), way=7, high=.1, hang=.25)
    with choice(v, 'b:3'): v.on('CHASSIS'); cans(v, put((-10.9, 4.1, 6.9), turned(('z', 90))), 2)
    hen(v, (-5.0, 4.3, 6.6))

def quadcannon(v):
    """The lorry below the guns: a brown bonnet, or the left mudguard of another car and a plate, or a green door; corrugated iron, a road sign on its door, or a patch in its bonnet and a can."""
    s = Skin(v); nose, guard, door = within((10.3, 18.9), (-4.7, 4.4), (3.9, 9.3)), within((10.9, 18.8), (3.8, 7.5), (3.1, 6.7)), within((4.8, 11.5), (-.1, 5.2), (3.4, 8.2))
    repaint(v, nose, RUSSET, 'a:1', 'a:2', 'a:3'); repaint(v, guard, TURQ, 'a:2', 'a:1', 'a:3'); repaint(v, door, rgb(120, 130, 96), 'a:3', 'a:1', 'a:2')
    with choice(v, 'a:1'): v.on('CHASSIS'); bead(v, along_(s, 'z', (11.5, -4.2), (11.5, 4.2)), .2, 2)
    with choice(v, 'a:2'): v.on('CHASSIS'); bead(v, along_(s, 'z', (12.4, 4.3), (17, 4.3)), .2, 3); onto(v, s, 'z', (16.4, -5.6), (1.5, 1.2), GREY, 8)
    with choice(v, 'a:3'): onto(v, s, 'z', (14.6, 1.2), (2.2, 1.7), IRONED, 4, ribs=.6, rust=.6)
    with choice(v, 'b:1'): onto(v, s, 'y-', (8.1, 6.1), (2.3, 1.5), IRONED, 4, ribs=.55, rust=.6)
    with choice(v, 'b:2'): v.on('CHASSIS'); sign(v, s.on('y+', 8.1, 6.0, (1.5, 1.3)), 1.75); sign(v, s.on('y-', 8.1, 6.0, (1.5, 1.3)), 1.9, 'corner')
    with choice(v, 'b:3'): v.on('CHASSIS'); patch(v, s.on('y+', 8.0, 5.9, (1.7, 1.3), -4), (1.7, 1.3)); cans(v, put((3.2, -5.9, 6.2), turned(('z', 90))), 2)
    v.on('CHASSIS'); carpet(v, (12.0, 17.6), (-3.9, 3.9)); hen(v, (2.7, 5.2, 6.2)); belly(v, (-16.2, 17.4), 4.2, (1.95, 4.4), [(14.98, 2.27)], over=((-16.9, 4.6, 4, 5, 5.3), (4.9, 11.2, 4, 5, 3.6)))

def marauder(v):
    """The hull below the turret: mudguards of a green or a brown vehicle on one side, or a welded plate on the other; cans, a tarpaulin or a spare wheel on its back."""
    tub(v, lambda P: P[:, 2].min() < 3.5 and np.ptp(P[:, 0]) > 25 and np.abs(P[:, 1]).max() < 6); s = Skin(v); left, right = within((-12.5, 13), (5.3, 11.3), (4.2, 7.3)), within((-12.5, 13), (-11.3, -5.3), (4.2, 7.3))
    repaint(v, left, MOSS, 'a:1', 'a:2', 'a:3'); repaint(v, right, BRICK, 'a:2', 'a:1', 'a:3')
    with choice(v, 'a:1'): v.on('CHASSIS'); bead(v, along_(s, 'z', (-5.5, 6.1), (8, 6.1)), .2, 2)
    with choice(v, 'a:2'): v.on('CHASSIS'); bead(v, along_(s, 'z', (-.5, -6.1), (8, -6.1)), .2, 3)
    with choice(v, 'a:3'): onto(v, s, 'z', (3.2, 8.3), (2.2, 1.9), GREY, 5); onto(v, s, 'z', (3.5, -8.3), (2.0, 1.8), IRONED, 93, ribs=.6, rust=.6)
    with choice(v, 'b:1'): v.on('CHASSIS'); cans(v, s.on('z', -14.0, 5.4, (.6, .6), 90), 2)
    with choice(v, 'b:2'): v.on('CHASSIS'); canvas(v, s, (-16.6, -12.2), (-3.7, 3.7), rgb(134, 138, 108), way=7)
    with choice(v, 'b:3'): onto(v, s, 'z', (-14.3, 0), (1.9, 2.8), TURQ, 4)
    v.on('CHASSIS'); hen(v, (-14.2, 1.8, 7.35))

def rocketbuggy(v):
    """Its tub green or its engine's cover brown, or plates welded on both sides; a can behind, a road sign on its side, or a patch on its roof."""
    s = Skin(v); tub_, tail = within((-3.3, 10), (-4.4, 4.4), (2.6, 5.4)), within((-9.8, -2.7), (-2.3, 2.3), (3.5, 6.1))
    tub(v, lambda P: (tub_(P) or tail(P)) and np.ptp(P[:, 0]) > 5)
    repaint(v, tub_, rgb(128, 136, 104), 'a:1', 'a:2', 'a:3'); repaint(v, tail, BRICK, 'a:2', 'a:1', 'a:3')
    with choice(v, 'a:1'): v.on('CHASSIS'); bead(v, along_(s, 'y+', (-2.9, 3.0), (-2.9, 5.2)), .17, 2); bead(v, along_(s, 'y-', (-2.9, 3.0), (-2.9, 5.2)), .17, 3)
    with choice(v, 'a:2'): onto(v, s, 'y+', (1.2, 4.1), (1.9, .95), TURQ, 3)
    with choice(v, 'a:3'): onto(v, s, 'y+', (.8, 4.1), (2.2, 1.05), BRICK, 3); onto(v, s, 'y-', (.8, 4.1), (2.2, 1.05), GREY, -4)
    with choice(v, 'b:1'): v.on('CHASSIS'); canvas(v, s, (5.4, 9.3), (-2.7, 2.7), rgb(134, 138, 108), way=7, hang=.6)
    with choice(v, 'b:2'): v.on('CHASSIS'); sign(v, s.on('y-', 1.2, 4.1, (1.0, .9)), 1.25); sign(v, s.on('y+', -1.6, 4.1, (.8, .8)), 1.2, 'square')
    with choice(v, 'b:3'): v.on('CHASSIS'); patch(v, s.on('z', 1.0, 0, (1.5, .95), 4), (1.5, .95))

def toxintractor(v):
    """A bonnet of a brown tractor, or one large mudguard of a green or a grey one; a door welded onto its cab, corrugated iron over its window, or a road sign."""
    s = Skin(v); nose, left, right = within((.4, 11.5), (-2.8, 2.8), (7.7, 11.5)), within((-13.1, -.9), (3.6, 7), (4.7, 11.6)), within((-13.1, -.9), (-6.6, -3.6), (5.8, 11.6))
    repaint(v, nose, RUSSET, 'a:1', 'a:2', 'a:3'); repaint(v, left, MOSS * 1.2, 'a:2', 'a:1', 'a:3'); repaint(v, right, rgb(150, 150, 140), 'a:3', 'a:1', 'a:2')
    with choice(v, 'a:1'): v.on('CHASSIS'); bead(v, along_(s, 'z', (1.2, -2.4), (1.2, 2.4)), .18, 2)
    with choice(v, 'a:2', 'a:3'): onto(v, s, 'z', (5.6, 0), (1.9, 1.2), GREY, 4)
    with choice(v, 'b:1'): onto(v, s, 'y+', (-5.6, 13.4), (1.9, 1.5), BRICK, 3, 4.5); onto(v, s, 'y-', (-2.2, 13.2), (1.6, 1.4), GREY, -3, 4.5)
    with choice(v, 'b:2'): onto(v, s, 'y-', (-5.4, 13.3), (2.1, 1.5), IRONED, 4, 4.5, ribs=.55, rust=.6); onto(v, s, 'y+', (-2.2, 13.2), (1.6, 1.4), TURQ, -4, 4.5)
    with choice(v, 'b:3'): v.on('CHASSIS'); sign(v, s.on('y+', -5.6, 13.2, (1.3, 1.2), 0, 4.5), 1.6); patch(v, s.on('y-', -5.2, 13.2, (1.7, 1.4), 4, 4.5), (1.7, 1.4))

def scudlauncher(v):
    """One of its two cabs is another lorry's; a tarpaulin over a box, corrugated iron, or cans and a road sign."""
    heavy(); s = Skin(v); left, right = within((18.3, 28.6), (3.3, 7.7), (3.8, 12.6)), within((18.3, 28.6), (-7.7, -3.3), (3.8, 12.6))
    repaint(v, left, rgb(136, 146, 114), 'a:1', 'a:2'); repaint(v, right, BRICK * 1.1, 'a:2', 'a:1')
    with choice(v, 'a:1'): v.on('CHASSIS'); bead(v, along_(s, 'y+', (18.7, 4.4), (18.7, 11.8)), .24, 2)
    with choice(v, 'a:2'): v.on('CHASSIS'); bead(v, along_(s, 'y-', (18.7, 4.4), (18.7, 11.8)), .24, 3)
    with choice(v, 'b:1'): v.on('CHASSIS'); canvas(v, s, (-6.9, -1.4), (3.7, 7.2), rgb(134, 138, 108), way=7); onto(v, s, 'y-', (-3.9, 6), (2.2, 1.6), GREY, 3)
    with choice(v, 'b:2'): onto(v, s, 'y+', (-3.9, 6), (2.4, 1.7), IRONED, 3, ribs=.6, rust=.6); onto(v, s, 'z', (-4.2, -5.4), (2.3, 1.5), MOSS, 4)
    with choice(v, 'b:3'): v.on('CHASSIS'); sign(v, s.on('y+', 2.6, 6, (1.4, 1.3)), 1.8); sign(v, s.on('y-', 2.6, 6, (1.4, 1.3)), 1.8, 'square'); cans(v, s.on('z', -8.4, 5.8, (.7, .8), 0), 2)
    belly(v, (-24.6, 27.3), 4.6, (2.55, 5.4), over=((-24.8, 18, 4.5, 7.5, 6.35), (18.5, 28.3, 3.5, 7.5, 4.2)))

def radarvan(v, hurt=False):
    """A brown or a grey front door, or a green sliding door; corrugated iron over a window, a road sign and a patch, or plates on its back and its bonnet."""
    s = Skin(v)
    with choice(v, 'a:1'): v.on('CHASSIS'); door_(v, (5.4, 10.4), (2.8, 7.3), 6.02, BRICK, hurt)
    with choice(v, 'a:2'): v.on('CHASSIS'); door_(v, (5.4, 10.4), (2.8, 7.3), -6.02, rgb(96, 100, 98), hurt, 72); onto(v, s, 'y+', (1.8, 4.9), (2.0, 1.6), GREY, 4)
    with choice(v, 'a:3'): v.on('CHASSIS'); door_(v, (-2.5, 4.2), (2.8, 7.3), -6.02, rgb(120, 130, 96), hurt, 73); onto(v, s, 'y+', (-5.4, 4.9), (2.3, 1.6), BRICK, -4)
    with choice(v, 'b:1'): onto(v, s, 'y+', (-9.0, 9.5), (2.3, 1.5), IRONED, 3, ribs=.55, rust=.6); onto(v, s, 'y-', (-9.4, 5), (2.2, 1.6), TURQ, -4)
    with choice(v, 'b:2'): v.on('CHASSIS'); sign(v, s.on('y+', -10.2, 5.4, (1.4, 1.3)), 1.7); patch(v, s.on('y-', -8.8, 9.5, (2.1, 1.3), 4), (2.1, 1.3))
    with choice(v, 'b:3'): onto(v, s, 'x-', (1.8, 9.6), (2.2, 1.4), GREY, 4); onto(v, s, 'x-', (-2.6, 5.4), (2.0, 1.4), BRICK, -4); onto(v, s, 'y-', (-9.4, 5), (2.2, 1.6), IRONED, 4, ribs=.55, rust=.6)
    belly(v, (-13.7, 13.6), 5.8, (2.3, 4.6))

def bombtruck(v):
    """A brown bonnet, or one wall of its bed green or grey, out of another lorry; corrugated iron, road signs or a patch on those walls."""
    heavy(); s = Skin(v); nose, left, right = within((8.7, 15.8), (-4.8, 4.8), (4.5, 10.4)), within((-20.5, .1), (5.9, 7.1), (7.1, 12)), within((-20.5, .1), (-7.1, -5.9), (7.1, 12))
    repaint(v, nose, RUSSET, 'a:1', 'a:2', 'a:3'); repaint(v, left, rgb(128, 138, 106), 'a:2', 'a:1', 'a:3'); repaint(v, right, rgb(150, 150, 140), 'a:3', 'a:1', 'a:2')
    with choice(v, 'a:1'): v.on('CHASSIS'); bead(v, along_(s, 'z', (9.1, -4.2), (9.1, 4.2)), .22, 2)
    with choice(v, 'a:2', 'a:3'): v.on('CHASSIS'); [bead(v, along_(s, way, (-.6, 7.4), (-.6, 11.6)), .22, 3) for way in ('y+', 'y-')]
    with choice(v, 'b:1'): onto(v, s, 'y+', (-14.4, 9.6), (2.6, 1.7), IRONED, 3, ribs=.6, rust=.6); onto(v, s, 'y-', (-6.2, 9.6), (2.4, 1.6), BRICK, -3)
    with choice(v, 'b:2'): v.on('CHASSIS'); sign(v, s.on('y+', -6, 9.6, (1.5, 1.4)), 1.9); sign(v, s.on('y-', -13.5, 9.6, (1.5, 1.4)), 1.9, 'corner'); sign(v, s.on('y-', -8.6, 9.6, (1.5, 1.4)), 1.8, 'square')
    with choice(v, 'b:3'): v.on('CHASSIS'); patch(v, s.on('y+', -11, 9.6, (2.2, 1.6), 4), (2.2, 1.6)); onto(v, s, 'y-', (-14.6, 9.6), (2.6, 1.7), TURQ, 4)
    belly(v, (-17.4, 15.4), 4.3, (3.3, 5.4), over=((-20.2, 0, 3.6, 6.9, 7.3), (.2, 8, 3.6, 6.3, 6.0)))

def battlebus(v):
    """A brown bonnet, or the lower half of its left or its right side out of another bus; on its roof and its back corrugated iron, a patch, or road signs."""
    s = Skin(v); nose, left, right = within((9.7, 15.8), (-5.8, 5.8), (8.7, 10.2)), within((-20.4, 8.7), (4.6, 7), (3.2, 9.9)), within((-20.4, 8.7), (-7, -4.6), (3.2, 9.9))
    repaint(v, nose, RUSSET, 'a:1', 'a:2', 'a:3'); repaint(v, left, rgb(128, 138, 106), 'a:2', 'a:1', 'a:3'); repaint(v, right, rgb(150, 150, 140), 'a:3', 'a:1', 'a:2')
    with choice(v, 'a:2', 'a:3'): onto(v, s, 'z', (12.6, -1.6), (1.9, 1.6), GREY, 4)
    with choice(v, 'b:1'): onto(v, s, 'z', (-4.4, 0), (1.6, 2.6), IRONED, 3, ribs=.6, rust=.6); onto(v, s, 'x-', (-3, 7), (1.9, 1.5), BRICK, 3)
    with choice(v, 'b:2'): onto(v, s, 'z', (-4.6, .8), (1.7, 2.2), MOSS, -4); v.on('CHASSIS'); sign(v, s.on('x-', 2.6, 7.1, (1.5, 1.4)), 1.8)
    with choice(v, 'b:3'): v.on('CHASSIS'); patch(v, s.on('z', -4.5, -.6, (1.5, 2), 4), (1.5, 2)); sign(v, s.on('x-', -2.8, 7.1, (1.5, 1.4)), 1.8, 'square')
    belly(v, (-19.6, 14.6), 5.2, (3.2, 5.6), over=((-19.8, -12.9, 5.1, 6.8, 4.2), (-5.6, 4.9, 5.1, 6.8, 4.2), (12.2, 14.6, 5.1, 5.7, 4.2)))

def bike(v):
    """Its tank is brown, green, or its own with a plate of another colour; and for one of its bags it may have a can."""
    tank, bag_ = within((1.1, 5.7), (-1.8, .9), (7.9, 10.9)), lambda P: within((2, 5.5), (-3.6, 2.8), (5.2, 8.8))(P) and np.ptp(P[:, 1]) < 2.1 and np.ptp(P[:, 0]) > 2.8
    repaint(v, tank, BRICK, 'a:1', 'a:3', part='CHASIS'); own = [p for p in v.pieces if p.part == 'CHASIS' and tags(p) == ('a:3',)]
    for p in own: q = another(p); paint = q.paint; q.tags = ('a:2',); q.paint = lambda c, paint=paint: (paint(c), c.lay((1 - c.team) * .8, rgb(110, 122, 92) * (c.col.mean(1) / max(np.median(c.col.mean(1)), .01))[:, None])); v.pieces.append(q)
    bags = [p for p in v.pieces if p.part == 'CHASIS' and not tags(p) and bag_(places(p))]
    for p in bags[:1]: p.tags = ('b:1', 'b:3'); P = places(p); v.on('CHASIS'); n = len(v.pieces); can(v, put((P.min(0) + P.max(0)) / 2, turned(('x', -9), ('z', 90))), (1.15, 2.1, 2.6), rgb(104, 106, 76), 5); [setattr(q, 'tags', ('b:2',)) for q in v.pieces[n:]]
    for p in v.pieces: p.keep = getattr(p, 'keep', False) or p.part in ('BOMBBIKE', 'BOX08')          # seen from below when it is blown into the air
