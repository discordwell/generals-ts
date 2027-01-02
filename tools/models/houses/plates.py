# The grounds under the houses of the maps, one line each, out of the pieces of plates_parts.py. In the game each is a low box with a kerb, and from each door a way goes over the kerb; the same houses stand on them, in the same place, so walls and ways are where the houses have them.
# The game has two forms, whole and hit, and keeps the second one under a ruin.
#
#   plan     its outline: x0, x1, y0, y1
#   ramp     the same, of a slope of concrete by which cars come up from -X
#   field    what it is made of: dark, light (lawns), dry (stony earth), grey (slabs), blue, green (tiles)
#   kerb     pale, grey, sand
#   ways     x0, x1, y0, y1 and the side on which each leaves it: y+, y-, x+, x-; a third letter: at both ends. tone: what they are made of, the kerb's stone if nothing is said
#   beds     a field of another kind on it: kind, x0, x1, y0, y1
#   house    the walls that stand on it, against the clock: along them the grass is worn away
#   burns    where it has burnt: x, y, radius
from houses.plates_parts import *

GROUNDS = {
    # Arab towns
    'cbthouse01_tr': dict(plan=(-20.4, 20.2, -42.8, 40.1), field='blue', kerb='sand', ways=[(-2.8, 2, 20, 40.1, 'y+')], house=box(-20, 20, -30.5, 31.8), burns=[(8, -37, 7), (12, 36, 6), (18, 2, 4)]),
    'cbthouse03_tr': dict(plan=(-61.9, 60.9, -47.1, 54.5), field='dry', kerb='sand', ways=[(-14.6, -6.6, 37, 54.5, 'y+'), (5.8, 13.8, 37, 54.5, 'y+'), (-46.1, -40.6, -47.1, 3, 'y-'), (39.5, 45, -47.1, 3, 'y-')], beds=[('green', -51.6, -22.4, 36.5, 48.2), ('green', 22.4, 51.6, 36.5, 48.2), ('green', -38, -28.5, -28.3, .9), ('green', 28.5, 38, -28.3, .9)],
                          house=[(-29, 2.8), (-29, -31.5), (-22.5, -41.4), (22.5, -41.4), (29, -31.5), (29, 2.8), (54.5, 2.8), (54.5, 37), (-54.5, 37), (-54.5, 2.8)], burns=[(48, -18, 9), (-20, 46, 8), (-51, -30, 10), (57, 30, 7), (26, -44, 6)]),
    'cbthouse04_tr': dict(plan=(-48.5, 43.7, -32.3, 32.5), field='dry', kerb='sand', beds=[('red', -40.5, 37.3, -24.3, 24.5)], tone='stones', ways=[(-18.9, -8.1, -32.3, 32.5, 'y+b'), (-48.5, -33, -4.3, 3.8, 'x-')], burns=[(18, -28, 9), (-42, 20, 8), (40, 14, 7), (-34, -27, 6)]),
    'cbtsmlapt_tr': dict(plan=(-13.3, 13.1, -20.6, 22.2), field='green', kerb='sand', ways=[(-3.1, 3, -20.6, 22.2, 'y+b')], burns=[(9, 18, 5), (-9, -17, 5)]),
    'cbmogdis01_tr': dict(plan=(-39.8, 39.9, -41.7, 41.7), field='dark', kerb='grey', ways=[(-39.8, -21, -27.1, -20.8, 'x-'), (-39.8, -21, 21.9, 28.2, 'x-'), (21, 39.9, -27.1, -20.8, 'x+'), (21, 39.9, 21.9, 28.2, 'x+')], house=box(-23.5, 23.4, -33, 33), burns=[(31, 4, 8), (-30, -36, 8), (-31, 8, 6), (12, 38, 7)]),
    # Towns of Central Asia
    'cbtconvst1_tr': dict(plan=(-16, 23, -24.6, 16.6), field='blue', kerb='grey', ways=[(10.8, 20.4, -24.6, -21, 'y-')], slant=[((12.1, -15.6), 13.6, 7.6, -61)], burns=[(-8, -19, 6), (20, 6, 5)]),
    'cbtconvst2_tr': dict(plan=(-16.6, 16.5, -24.6, 23.1), field='blue', kerb='sand', ways=[(6.2, 12.4, -24.6, -3, 'y-')], burns=[(-9, -19, 6), (10, 18, 5)]),
    'cbtsmlrtl03_tr': dict(plan=(-17.2, 17.1, -29.2, 27.9), field='green', kerb='sand', ways=[(-11.8, -7.9, -29.2, -17, 'y-')], burns=[(9, -24, 6), (-10, 23, 5)]),
    'cbthotel01_tr': dict(plan=(-40.5, 40.7, -31.7, 39.9), field='dry', kerb='sand', tone='stones', ways=[(-31.1, -24.8, -31.7, -18, 'y-'), (-13.1, -6.8, -31.7, -18, 'y-'), (23.3, 29.6, -31.7, -18, 'y-'), (-29.6, -23.3, 27, 39.9, 'y+'), (-12.6, -6.3, 27, 39.9, 'y+'), (15.3, 21.7, 21, 39.9, 'y+')], house=[(-36.3, -19.5), (36.2, -19.5), (36.2, 22.5), (0, 22.5), (0, 28.7), (-36.3, 28.7)], burns=[(8, -26, 8), (31, 32, 9), (-36, 34, 6), (-38, -24, 7)]),
    'cbtaprtmn1_tr': dict(plan=(-57.8, 57, -34.3, 44.3), field='dry', kerb='grey', ways=[(-57.8, -50, 14, 19.9, 'x-'), (48, 57, 14.1, 19.6, 'x+'), (-30.9, -26.2, 26, 44.3, 'y+'), (-4.8, 3.2, 36, 44.3, 'y+'), (-4.8, 3.2, -34.3, -17, 'y-'), (24.5, 29.2, -34.3, -22, 'y-')], house=[(-50.7, -23), (-20, -23), (-20, -18), (20, -18), (20, -23), (49, -23), (49, 27), (20, 27), (20, 37.5), (-20, 37.5), (-20, 27), (-50.7, 27)], burns=[(38, 35, 10), (-33, -28, 9), (53, -12, 7), (-44, 35, 8), (12, -27, 7)]),
    'cbtaprtmn2_tr': dict(plan=(-29.6, 29.1, -31.5, 31.4), field='dry', kerb='grey', house=[(-25.8, -22), (0, -22), (0, -18.5), (25.4, -18.5), (25.4, 18), (0, 18), (0, 21.6), (-25.8, 21.6)], burns=[(14, -25, 8), (-13, 26, 7), (24, 24, 6)]),
    'cbmectdrl02_tr': dict(plan=(-54.5, 54.9, -78.2, 64.3), field='dry', kerb='grey', ways=[(-3.3, 2.6, -78.2, -60, 'y-'), (-54.5, -40, 28.4, 34.2, 'x-'), (40, 54.9, 28.4, 34.2, 'x+')], house=[(-42.3, 57), (-42.3, -12.5), (-35.5, -12.5), (-35.5, -38.6), (-8.9, -38.6), (-8.9, -64.7), (8.7, -64.7), (8.7, -38.6), (35, -38.6), (35, -12.5), (41.5, -12.5), (41.5, 57)], burns=[(28, -56, 12), (-26, -62, 10), (-49, 4, 9), (48, 50, 8), (46, -24, 7)]),
    # Works, and houses of Soviet days
    'cbindwhs01_tr': dict(plan=(-78.1, 73, -34.6, 48.3), field='grey', kerb='pale', ways=[(33.1, 39.7, 38, 48.3, 'y+')], size=(5.1, 6.6), burns=[(-40, 34, 13), (10, 41, 8), (58, 41, 9), (-74, -8, 6)]),
    'cbindwhs02_tr': dict(plan=(-65.3, 73, -41.8, 40.8), field='grey', kerb='pale', ways=[(-7.2, -.6, -41.8, -29, 'y-')], size=(4.3, 6.6), burns=[(-24, 31, 12), (-40, -36, 8), (67, -14, 8), (30, -38, 7), (-62, 26, 6)]),
    'cbsovbldg_tr': dict(plan=(-55.6, 56, -54.2, 40), field='light', kerb='pale', beds=[('brick', -21.7, 21.7, -53.3, -44.5)], house=[(-48.8, -34), (-26, -34), (-26, -32), (-14, -32), (-20, -45.5), (21, -45.5), (15, -32), (27, -32), (27, -34), (49, -34), (49, 32.6), (27, 32.6), (27, 21.5), (-26, 21.5), (-26, 32.6), (-48.8, 32.6)], burns=[(38, -44, 9), (-36, -45, 8), (4, 31, 9), (-52, 10, 6), (53, 18, 6)]),
    'cbsovrdio_tr': dict(plan=(-68.7, 69.6, -43.1, 41.5), field='dry', kerb='grey', ways=[(-15.7, -11, -43.1, -30, 'y-'), (11.3, 16, -43.1, -30, 'y-')], house=[(-61.7, -25), (-23, -25), (-23, -31.5), (24, -31.5), (24, -25), (62.4, -25), (62.4, 25), (24, 25), (24, 31), (-23, 31), (-23, 25), (-61.7, 25)], burns=[(44, -34, 11), (-42, -35, 9), (-46, 34, 10), (36, 34, 7)]),
    # Asian towns
    'cbnaptcom_tr': dict(plan=(-106.3, 111.3, -39.7, 38.9), field='dry', kerb='grey', house=[(-95, -27.5), (-5, -27.5), (-5, 26), (-95, 26)], house2=[(11, -30), (101, -30), (101, 24), (11, 24)], burns=[(2.5, 12, 9), (-60, -33, 9), (62, 31, 10), (-30, 33, 7), (105, -20, 8), (30, -35, 6)]),
    'cbnapart01_tr': dict(plan=(-21.7, 39.1, -22.4, 22.7), ramp=(-35.7, -21.7, -11.7, 12), field='light', kerb='pale', ways=[(20.5, 39.1, -2.5, 2.9, 'x+')], house=box(-20, 20, -18, 18), burns=[(30, -14, 8), (-24, 9, 6), (28, 17, 6)]),
    'cbnoffice1_tr': dict(plan=(-23.1, 39.1, -22.4, 22.7), ramp=(-37.1, -23.1, -11.7, 12), field='grey', kerb='pale', ways=[(24, 39.1, -2.5, 2.9, 'x+')], burns=[(30, -14, 8), (-25, 9, 6), (28, 17, 6)]),
    'cbnbank_tr': dict(plan=(-66.8, 66.9, -50, 50), field='dark', kerb='grey', ways=[(-24.8, -18.5, 39, 50, 'y+'), (18.1, 24.4, 39, 50, 'y+')], house=[(-34, -40), (34, -40), (50, -26), (50, 40), (-50, 40), (-50, -26)], burns=[(57, -38, 11), (-58, 10, 9), (-52, -42, 8), (2, 45, 7), (59, 30, 7)]),
    'cbnretal01_tr': dict(plan=(-26.9, 30.2, -17.2, 17.4), field='grey', kerb='pale', ways=[(-26.9, 30.2, -2.5, 2.9, 'x+b')], burns=[(25, 11, 6), (-23, -10, 5)]),
    'cbnmegamal_tr': dict(plan=(-51.1, 59, -71.1, 71.1), field='grey', kerb='pale', ways=[(38, 59, 25.5, 31, 'x+'), (38, 59, 33.3, 38.8, 'x+'), (34, 59, 47.9, 53.4, 'x+'), (34, 59, 55.7, 61.2, 'x+'), (-5.9, 12, 48.2, 53.7, 'x'), (-5.9, 12, 55.9, 61.4, 'x'), (-6.1, -.6, 62, 71.1, 'y+')], slant=[((45.5, -61.8), 27, 5.6, -29), ((-3.5, -63.2), 26, 6, 206)], burns=[(-20, 58, 14), (-46, -20, 8), (50, 8, 7), (-28, -60, 10), (30, 66, 7)]),
    'cbnhongk02_tr': dict(plan=(-192.1, 192.2, -153, 141.6), field='light', kerb='grey', long=24, ways=[(14.5, 22.5, -153, -125.5, 'y-'), (-47.6, -39.6, -153, -125.5, 'y-')], burns=[(80, -142, 16), (-110, 134, 14), (187, 20, 12), (-187, -60, 12)]),
    'cbhigh01_tr': dict(plan=(-32.7, 34.8, -22.4, 23.8), field='dark', kerb='pale', burns=[(20, -20, 7), (-29, 12, 6)]),
    'cbeurocnd_tr': dict(plan=(-48, 46.1, -43.5, 43.1), field='light', kerb='pale', ways=[(-48, -34, 10.5, 15.9, 'x-'), (-48, -34, -8.9, -3.5, 'x-'), (40, 46.1, 19.9, 25.4, 'x+'), (40, 46.1, -.1, 5.4, 'x+'), (-16.6, -11.1, 33, 43.1, 'y+'), (8.6, 14.1, 33, 43.1, 'y+'), (-16.6, -11.1, -43.5, -33, 'y-'), (8.6, 14.1, -43.5, -33, 'y-')], house=[(-28, -34.4), (41.6, -34.4), (41.6, 35.1), (-35.6, 35.1), (-35.6, -27)], burns=[(30, -39, 8), (-42, 30, 8), (-38, -36, 7)]),
}

def make(house, state='whole'):
    if house == 'cbtaltower_tr': return octagon(state)
    g = GROUNDS[house]; lawn = g['field'] in GRASS; b = Plate(state, box(*g['plan']), g['kerb'], g['burns'], seed=sum(map(ord, house)), kept=[w[:4] for w in g.get('ways', ())]); tone = g.get('tone', 'light' if g['field'] == 'grey' else g['kerb']); i = WIDE - .15
    x0, x1, y0, y1 = g['plan']; b.field(g['field'], x0 + i, x1 - i, y0 + i, y1 - i); b.casts(box(x0 + .5, x1 - .5, y0 + .5, y1 - .5), (-1, 1.2)); 'ramp' in g and b.ramp(*g['ramp'])
    b.kerb(g.get('long', LONG))
    for kind, x0, x1, y0, y1 in g.get('beds', ()): b.bed(kind, x0, x1, y0, y1)
    if lawn: b.edged(g['field'])
    if lawn: [b.worn(g['field'], *[q for q in zip(h, h[1:] + h[:1]) if math.dist(*q) > 5]) for h in (g.get('house'), g.get('house2')) if h]
    for way in g.get('ways', ()): b.way(*way, tone=tone, **({'size': g['size']} if 'size' in g else {}))
    for mid, long, wide, turn in g.get('slant', ()): b.slabs(mid, long, wide, turn, tone, step_=False, z=STEP - .03)
    b.scraps(2 * len(g['burns'])); return b

def octagon(state):
    """The round of blue tiles in a rim of brown stone on which the tallest tower stands"""
    b = Plate(state, [(-13.8, -5.8), (-5.7, -13.9), (5.7, -13.9), (13.8, -5.8), (13.8, 5.6), (5.7, 13.7), (-5.7, 13.7), (-13.8, 5.6)], 'sand', [(8, -6, 5), (-8, 7, 4)], 3); b.points = 256; tiles_, brown = zellij('violet', 1), rgb(174, 132, 92); q = np.c_[b.plan, 0 * b.plan[:, :1]]; up = V(0, 0, 1.); paint = lambda f: lambda c: (f(c), b.hurt and b.burnt(c))
    def rim_(c): w = np.degrees(np.arctan2(c.y, c.x)) % 45 - 22.5; r = np.hypot(c.x, c.y); c.lay(c.all, brown, .9); c.col = c.col * (1 + .24 * (cloud(c.P, .8, 3, 3) - .5))[:, None]; hit(c, brown * .46, .75 * step(.2, .07, np.minimum(np.abs(w), 22.5 - np.abs(w)) * r / 57.3)); c.lies -= .4 * step(.3, .6, cloud(c.P, .35, 5, 2))
    b.stack(b.plan, [(-1.4, 0), (1.8, 0)], paint(rim_), w=.32); b.add([panel(put((0, 0, 1.83)), inset(q, up, 2.)[:, :2])], paint(lambda c: (tiles_(c), c.lay(step(.42, .3, c.edge), DARK * 1.3))))
    b.scraps(3); b.casts(b.plan * .96, (-1, 1.2)); return b
def replaces(house, state): return [house if state == 'whole' else house + 'd']
