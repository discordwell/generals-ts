# The airport of a provincial town (cbairport): a low hall with a glass roof, behind it a higher one for luggage and freight, and on the front hall the tower, whose glass pulpit leans outwards.
from houses.city_parts import *

WALL, PALE, ROOF, DARKROOF, BLUE = rgb(178, 174, 166), rgb(168, 164, 154), rgb(98, 94, 86), rgb(70, 64, 55), rgb(70, 104, 130)

def pulpit(c, x0, x1, y0, y1, broken=0.):
    """The glass of the tower: panes that lean outwards, dark below, with the sky in them above"""
    flat = np.abs(c.N[:, 2]) > .8; u = np.where(np.abs(c.N[:, 0]) > .5, c.y - (y0 + y1) / 2, c.x - (x0 + x1) / 2); a = np.abs((u + 2.45) % 4.9 - 2.45); on = ~flat * step(.25, .5, a) * band(52.2, 59.8, c.z, .1); metal(rgb(150, 150, 150))(c); who = men.noise(np.c_[np.floor((u + 2.45) / 4.9), np.round(c.N[:, 0] * 2), np.round(c.N[:, 1] * 2)] * 1., 1.37, 3)
    light = np.clip(.2 + .5 * step(53, 59, c.z) + .2 * (who - .5), 0, 1); pane_(c, on, light); gone_ = on * (who < broken); c.lay(gone_, DARK * .6); c.glow = c.glow + OFFICE * (on * (1 - gone_) * .62 * step(51, 58, c.z))[:, None]

def cbairport(state):
    hurt, ruin, gone = state != 'whole', state in ('ruin', 'rubble'), state == 'rubble'
    b = house('cbairport', state, plaster(WALL), dict(whole=dict(bright=.94), damaged=dict(bright=.8, dusty=.45), ruin=dict(bright=.68, dusty=.6), rubble=dict(bright=.74, dusty=.6))[state], 768, hidden=([f'OBJECT{i:02}' for i in (8, 9, 10)] + ['ROOF', 'ROOF2', 'ROOF4', 'DEFAULT'] + [f'DAMAGE BITS{i:02}' for i in range(3, 10)]) if hurt else [], keep=FORT + BAGS if not ruin else [])
    south, mid, north, shaft = box(-34.3, 36.8, -97.2, -40.4), box(-34.3, 36.8, -40.4, 29.2), box(-42, 42, 29.2, 93.5), box(-7.6, 23.1, -92, -69.4)
    b.soot = dict(whole=[], damaged=[(20, -70, 44, 15), (16, -92, 34, 12), (24, -60, 14, 15), (30, -46, 12, 12), (-20, 6, 17, 13), (-34, 10, 8, 11), (36, 70, 30, 17), (42, 64, 16, 13), (-10, 60, 31, 15), (20, -98, 1, 12), (40, 20, 1, 11), (-22, -84, 14, 15), (8, -52, 14, 12), (18, 14, 17, 9), (-14, -28, 17, 14), (-30, 80, 31, 16), (8, 84, 31, 12), (-4, 40, 31, 13)],
                  ruin=[(12, -80, 34, 20), (20, -60, 12, 20), (-22, -74, 13, 16), (30, -94, 10, 14), (4, 4, 15, 22), (-26, -18, 17, 17), (34, -14, 12, 15), (28, 58, 30, 24), (-20, 76, 30, 20), (42, 50, 14, 17), (-42, 60, 16, 17), (0, -98, 1, 16), (42, 0, 1, 15), (-36, 20, 6, 14), (-8, -48, 14, 16), (28, -78, 14, 16), (20, 22, 17, 15), (-20, 22, 17, 17), (0, 60, 31, 20), (4, 88, 31, 18), (-32, 42, 31, 17), (-24, -92, 14, 14)], rubble=[(10, -76, 8, 32), (-24, -60, 8, 22), (4, 0, 6, 32), (-26, 10, 10, 18), (20, 60, 10, 32), (-24, 74, 14, 26), (30, -30, 6, 20)])[state]
    B = dict(whole=dict(s=[], m=[], n=[], t=[]), damaged=dict(s=[(36.8, -52, 9, 5)], m=[(-34.3, 8, 9, 6)], n=[(42, 62, 15, 14)], t=[(23.1, -69.4, 10, 34)]), ruin=dict(s=[(36.8, -66, 20, 2), (-34.3, -80, 12, 4)], m=[(36.8, -12, 15, 3), (-34.3, -20, 15, 4)], n=[(42, 60, 26, 4), (-42, 74, 21, 9), (-10, 93.5, 11, 15)], t=[(23.1, -69.4, 26, 20), (-7.6, -92, 12, 30)]), rubble=dict(s=[(36.8, -60, 30, 1), (-34.3, -76, 24, 2), (4, -97.2, 14, 3)], m=[(36.8, -4, 30, 1), (-34.3, -8, 28, 2)], n=[(42, 60, 34, 2), (-42, 74, 30, 3), (-6, 93.5, 20, 4), (-40, 34, 12, 8)], t=[(23.1, -69.4, 26, 8), (-7.6, -92, 18, 9)]))[state]
    tall = dict(s=14.2, m=17.3, n=30); tall = tall if not gone else dict(s=12, m=14, n=20)
    def coat(top, base=WALL, band_at=None):
        def paint(c):
            plaster(base, 4)(c); joints(c, (11.6, c.t, 0), dark=.13, wide=.25); streaks(c, top - .5, .3, rgb(98, 92, 82), 6); c.lay(.5 * step(1.6, 1.2, c.z), base * .66)
            if band_at: c.lay(band(*band_at, c.z, .1) * (np.abs(c.N[:, 2]) < .5) * .85, BLUE)
        return paint
    lit = not ruin; strip = lambda side, at, wide, low=2.6, high=8.1, n=None, on=True: window(side, at, wide, low, high, (n or max(2, round(wide / 4)), 1), on and lit, frame=.5)
    # Sides go round from the front: 0 to -Y, 1 to +X, 2 to +Y, 3 to -X
    b.walls(south, (-3, tall['s']), 1.2, [door(0, 9, 5, .2, 7, BLUE), strip(0, 21, 10, 4, 7), strip(0, 44, 25, 4, 7), strip(1, 17.5, 28), door(1, 45, 14, .2, 9, kind='roller', colour=rgb(132, 136, 138)), strip(3, 16.6, 22), door(3, 39, 12, .2, 9, BLUE, 'double'), strip(3, 49, 5)], B['s'], paint=coat(13.5), inside=rgb(86, 78, 70), low=None if hurt else 13, fine=.52)
    b.walls([mid[1], mid[2]], (-3, tall['m']), 1.2, [door(0, 20, 7, .2, 7.8, BLUE, 'double'), strip(0, 36, 14), strip(0, 54, 18)], B['m'], closed=False, paint=coat(16.6), inside=rgb(86, 78, 70), fine=.52)
    b.walls([mid[3], mid[0]], (-3, tall['m']), 1.2, [door(0, 11, 10, .2, 8.6, kind='roller', colour=rgb(132, 136, 138)), strip(0, 30, 20), strip(0, 53, 14)], B['m'], closed=False, paint=coat(16.6), inside=rgb(86, 78, 70), fine=.52)
    b.walls([(36.8, -40.4), (-34.3, -40.4)][::-1], (12, tall['m']), 1.2, closed=False, bites=[q for q in B['m']], paint=coat(16.6), fine=.4)
    gates = [door(1, 32, 22, .2, 15, kind='roller', colour=rgb(150, 154, 156)), window(1, 32, 56, 18.9, 23.7, (14, 1), lit, frame=.5), door(3, 32, 22, .2, 15, kind='roller', colour=rgb(150, 154, 156)), window(3, 32, 56, 18.9, 23.7, (14, 1), lit, frame=.5), door(2, 20, 15, .2, 12, kind='roller', colour=rgb(150, 154, 156)), door(2, 58, 15, .2, 12, kind='roller', colour=rgb(150, 154, 156)), door(2, 39, 4, .2, 7, IRON)]
    b.walls(north, (-3, tall['n']), 1.4, [q for q in gates if q.high < tall['n'] - 2], B['n'], paint=coat(28.5, rgb(168, 162, 152), (25.6, 27.6) if not gone else None), inside=rgb(80, 74, 66), low=None if hurt else 28, fine=.5)
    stain = lambda base, seed: lambda c: (gravel(base, (17.6, 14), seed)(c), c.lay(.45 * step(.52, .68, cloud(c.P, .05, seed + 4, 3)), base * .66), c.lay(.3 * step(.58, .72, cloud(c.P, .07, seed + 9, 3)), base * 1.3)); lip = lambda c: (plaster(PALE, 6)(c), joints(c, (11.6, c.t, 0), dark=.14, wide=.25))
    grey = metal(STEEL_ * .92); at_ = lambda k, h: [(x, y, r * .95, 0) for x, y, r, low in B[k]]; small = lambda p, holes: [h for h in holes]
    torn = lambda k, holes: dict(whole=[], damaged=holes[:1], ruin=holes)[state]
    if not gone:
        b.roof(south, 14.6, 1.2, .8, 2, at_('s', 14), torn('s', [ragged(-20, -60, (6, 5), 4, 15), ragged(28, -52, (5, 6), 5, 15)][1:] if ruin else [ragged(22, -56, (6, 4.5), 4, 15)]), stain(ROOF, 3), lip, 1., fine=.5)
        inner_ = [(-34.3, -40.4), (36.8, -40.4), (36.8, 29.2), (-34.3, 29.2)]
        b.roof(inner_, 16.7, 1.2, .8, 1, at_('m', 17), torn('m', [ragged(-22, -6, (6, 7), 6, 15), ragged(8, 8, (15, 9), 7, 19), ragged(14, -26, (7, 5), 8, 15)]), stain(ROOF * 1.04, 7), lip, 1.4, fine=.5)
        # The glass roof: three long gables, by night the hall shines through them
        if not ruin:
            def sky_(c): a = np.abs((c.a + 2.3) % 4.6 - 2.3); up = np.abs(c.LN[:, 2]) > .3; on = up * step(.18, .36, a) * step(.3, .5, c.edge); metal(rgb(170, 172, 172))(c); who = men.noise(np.c_[np.floor((c.a + 2.3) / 4.6), c.b > 0, c.a * 0] * 1., 1.37, 5); pane_(c, on, np.clip(.42 + .34 * cloud(c.P, .05, 6, 3) + .14 * (who - .5), 0, 1)); hit = on * (who < .28) * hurt; c.lay(hit, DARK * .5); c.glow = c.glow + OFFICE * (on * (1 - hit) * .4)[:, None]
            for y in (2, 11.5, 21): b.bar((-8.4, y, 16.6), (32.6, y, 16.6), [(-4.5, 0), (4.5, 0), (4.5, .7), (0, 3.1), (-4.5, .7)], sky_, .15, fine=.85)
        else: b.floor(box(-30, 33, -36, 26), .4, rgb(50, 46, 42), fine=.2); [b.rod((x, -4, 16), (x + 2, 27, 16 - d), .5, rgb(120, 122, 122), 4) for x, d in ((-4, 0), (6, 5), (17, 9), (28, 1))]
        b.roof(box(-43.4, 43.4, 28.2, 94.5), 30.9, 1.3, 1., .7, at_('n', 31), torn('n', [ragged(26, 64, (9, 7), 9, 17), ragged(-16, 78, (8, 6), 10, 15)]), stain(DARKROOF, 11), lip, 1.3, fine=.5); ruin and b.floor(box(-39, 39, 32, 91), .4, rgb(50, 46, 42), fine=.2)
        # On the roofs
        lifthouse(b, (-25.5, -19.2), (-14.7, -8.4), 16.7, 5.6, plaster(PALE * .92), grey, 2, .25); machine(b, (11.5, 32.2, 30.9) if not hurt else (-28, 40, 30.9), (9, 5.4, 5), 2); machine(b, (-22, -56, 14.6), (11, 6.4, 3.6), 2, 90); machine(b, (-24, 12, 16.7), (9, 5.4, 3.4), 2) if not hurt else None; duct(b, (-22, -49, 14.6), (-22, -42, 14.6), 3, 2)
        for x, y in ((-22, 48), (0, 62), (22, 48) if not hurt else (-22, 62)): b.vent((x, y, 30.9), (5, 4, 2.6), 0, grey)
        duct(b, (-30, 84, 30.9), (-6, 84, 30.9), 3.4, 2.2) if not ruin else None; b.fan((30, -88, 14.6), 2, None, grey) if not hurt else None; b.fan((-26, -90, 14.6), 2, None, grey)
    if hurt: [b.floor(box(x0 + 1.5, x1 - 1.5, y0 + 1.5, y1 - 1.5), .35, lambda c: (c.lay(c.all, rgb(60, 55, 50)), blotch(c, 1.3, .7, .12, 4)), fine=.25) for x0, x1, y0, y1 in ((-34.3, 36.8, -97.2, -40.4), (-34.3, 36.8, -40.4, 29.2), (-42, 42, 29.2, 93.5))]
    b.strips = [(box(-36.6, 39.6, -99.9, -40.4), 14.4, [(x, y, r + 3) for x, y, r, _ in B['s']]), (box(-36.8, 40, -42.6, 29.3), 16.3, [(x, y, r + 3) for x, y, r, _ in B['m']]), (box(-46.2, 46.4, 25.5, 97.5), 30.6, [(x, y, r + 3) for x, y, r, _ in B['n']])]
    # The tower
    up = 47.7 if not gone else 26; flat = front(rgb(160, 160, 158), 11.3, 9.4, .16, .84, 14, 34, .86 if not hurt else .25 if not ruin else 0, 4, 1.4, ((23.1 - 7.6) / 2, -80.7), day=.34)
    w = Wound(shaft, (12, up), B['t']); skin(b, w, lambda c: (flat(c), np.multiply(c.col, 1.6, out=c.col), c.lay(.4 * band(13, 14.8, c.z), DARK)), 1., None, True, fine=.8)
    if hurt: decks(b, w, [h for h in (14.2, 25.3, 36.6) if h < up], core=None); b.box((3, 13), (-86, -76), (2, up - 4 if not ruin else 24 if not gone else 12), dark_, fine=.3)
    if not ruin: b.roof(shaft, 47, .9, .7, .7, [(x, y, r * .96, 0) for x, y, r, _ in B['t']], [], stain(ROOF, 5), lip, 1., fine=.7); b.box((3.4, 22.5) if not hurt else (3.4, 19), (-90.3, -71.4), (47, 51.8), lambda c: (plaster(PALE * .8)(c), c.lay(band(48.4, 50.6, c.z), DARK)), fine=.7)
    if not gone:
        lean_ = dict(whole=np.eye(4), damaged=put((13, -81, 51), turned(('x', -3.5), ('y', 5))) @ put((-13, 81, -51.3)), ruin=put((25, -62, 25), turned(('y', 27), ('x', -24), ('z', 14))) @ put((-13, 81, -55)))[state]; b.on('body', lean=lean_)
        if ruin: b.box((3.4, 22.5), (-90.3, -71.4), (50, 51.8), plaster(PALE * .7), fine=.5)
        b.stack(box(3.4, 22.5, -90.3, -71.4), [(51.6, 0), (60.6, -2.3)], lambda c: pulpit(c, 3.4, 22.5, -90.3, -71.4, .0 if not hurt else .45 if not ruin else .8), w=.15, fine=1.05); b.box((1.1, 24.8), (-92.6, -69.1), (60.6, 62.1), lambda c: (stain(ROOF * 1.1, 6)(c), c.lay(step(1.2, .9, c.edge), PALE)), w=.2, fine=.8)
        if state != 'ruin': lifthouse(b, (5.7, 12.9), (-85.1, -76.5), 62, 1.2, grey, grey, 0, .1); b.mast((19, -76, 62.1), 1.2, .5, STEEL_, ball=True) if not hurt else None
        b.on('body')
    if state == 'damaged': rubble(b, (41, -52, -.2), (6, 9), 2.4, 20, WALL, (1.2, 3.2), 2); rubble(b, (-39, 8, -.2), (5, 9), 2.2, 18, WALL, (1.2, 3), 3); rubble(b, (47, 62, -.2), (7, 13), 3, 26, WALL, (1.4, 3.8), 4, 2); b.bent([(22, -74, 44), (41, 54, 24), (18, -70, 40)], 3, 4)
    if state == 'ruin': rubble(b, (34, -66, -.2), (15, 21), 7, 34, WALL, (1.7, 5), 2, 4); rubble(b, (8, 8, .2), (18, 12), 4, 30, WALL, (1.4, 4), 3, 3); rubble(b, (38, -12, -.2), (10, 14), 4, 24, WALL, (1.3, 4), 5, 2); rubble(b, (40, 60, -.2), (15, 24), 7, 32, WALL, (1.8, 5.2), 6, 4); rubble(b, (-40, 74, -.2), (11, 18), 5, 28, WALL, (1.5, 4.4), 7, 3); rubble(b, (-36, -20, -.2), (8, 13), 3.4, 20, WALL, (1.3, 3.8), 8); b.bent([(12, -72, 26), (34, 40, 24), (30, 76, 26), (-36, 60, 26), (30, -4, 14)], 4, 5)
    if gone: rubble(b, (8, -68, -.2), (34, 26), 11, 42, WALL, (2, 6.4), 2, 7); rubble(b, (4, -4, -.2), (36, 31), 9, 36, WALL, (2, 6), 3, 6); rubble(b, (6, 62, -.2), (40, 32), 12, 44, WALL, (2.2, 7), 6, 7); b.bent([(-20, -60, 9), (20, 0, 8), (-10, 50, 11), (26, 74, 9), (-30, 30, 9)], 4, 6)
    cut_ = lambda p, k: bitten(p, [(x, y, r * .8) for x, y, r, _ in B[k]]) if B[k] else p; s_ = lambda p, d=.5: np.array(box(p[0][0] + d, p[1][0] - d, p[0][1] + d, p[2][1] - d))
    if not gone: b.casts(cut_(s_(south), 's'), (-1, 13.8)); b.casts(cut_(s_(mid), 'm'), (-1, 17)); b.casts(cut_(s_(north, -1), 'n'), (-1, 31)); b.casts(s_(shaft), (13, 47 if not ruin else 24)); ruin or b.casts(box(2, 24, -92, -70), (52, 61.4))
    else: b.casts(box(-30, 32, -94, 26), (-1, 7)); b.casts(box(-36, 36, 34, 90), (-1, 10))
    return b

HOUSES = dict(cbairport=cbairport)
def make(name, state='whole'): return finished(HOUSES[name], state)
