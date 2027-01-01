# A woman of the town: a red blouse with a pale edge at its sleeves and open at the neck, wide brown trousers, black hair tied into a knot, a brown handbag on a strap over her right shoulder, sandals. One is about forty-five, the other about sixty and grey.
from women_parts import *
from usa_crew_parts import smaller

REPLACES, CARRIES = 'cinfciv01_skn', way('handbag')
CHOICES = {'a': ('head', 'black hair', 'grey hair')}

def make():
    m = Man(skin=rgb(212, 156, 114), hair=rgb(24, 20, 25)); red = (rgb(250, 30, 30), rgb(255, 84, 74), rgb(222, 10, 22)); brown = (rgb(130, 50, 24), rgb(178, 84, 44), rgb(84, 29, 15)); pale = rgb(244, 206, 196); S = m.look['skin']
    def blouse(c):          # open at the neck, buttoned below that, with a belt
        c.lay(band(8.72, 9.1, c.z, .015), red[0]); on = (c.x > 0) * step(8.72, 8.76, c.z) * step(11.14, 11.08, c.z); [c.lay(on * band(q - .03, q + .03, c.y, .012), red[2] * .9, rise=.02) for q in (-.13, .13)]; [c.lay(on * (1 - step(.035, .055, np.hypot(c.y, c.z - z))), pale * .95, .5, .03) for z in np.arange(9.1, 11.0, .46)]
        c.lay(band(8.50, 8.74, c.z, .015), rgb(54, 34, 26), .7, .04); c.lay(band(8.48, 8.76, c.z, .015) * (np.abs(c.y) < .17) * (c.x > 0), rgb(206, 170, 96), .5, .04)
        wide = .30 * np.clip((c.z - 11.12) / .76, 0, 1) ** .9; skin = np.maximum(step(-.035, .035, wide - np.abs(c.y)) * (c.x > 0) * (c.z > 11.12), step(.57, .54, np.hypot(c.x + .06, c.y)) * (c.z > 11.5)); c.H *= 1 - .8 * skin; c.lay(skin, S * .97, .7, -.05)
    figure(m, top=red, below=brown, collar=0, belt=False, buttons=False, over=blouse, waist=.84, hips=1.12, shoulders=.98); collar(m, red[1], top=12.14, wide=1.0, gap=24, points=.26)
    short_sleeves(m, red, until=3.2, wide=.02, edge=pale, slim=.06); bare_arms(m); her_hands(m); neck(m)
    sheen(wide_trousers(m, brown, wide=1.3, flare=.20), rgb(190, 118, 52), .65, lambda c: np.exp(-((c.y - .86) / .22) ** 2) * (c.x > .1) * band(2.2, 6.8, c.z, 1.)); sandals(m, strap=rgb(232, 200, 150), sole_=rgb(190, 150, 104)); handbag(m, rgb(196, 104, 52), rgb(56, 32, 26))
    knot = dict(fringe=13.84, sweep=.10, face=(38, 66), volume=1.05)
    m.only = 'a:1'; face(m, name='head1', mood=.05, age=.3, jaw=1.04, cheek=1.35, eyes=.96, nose=.85, lips=1.15, lip=rgb(176, 62, 58), ears=True); lights(locks(waves(tied(m, 'hair1', **knot), .03, .05)), rgb(128, 112, 116), .9); tail(m, 'knot1', at=(-.66, 0, 14.10), knot=True, thick=.34)
    m.only = 'a:2'; grey = rgb(134, 126, 120); face(m, name='head2', mood=.2, age=.9, jaw=1.08, cheek=1.5, eyes=.90, nose=.95, lips=.9, hair=grey * .8, ears=True); locks(waves(tied(m, 'hair2', colour=grey, **knot), .018, .035)); tail(m, 'knot2', at=(-.80, 0, 13.86), knot=True, thick=.32, colour=grey * .96)
    m.only = None; smaller(m, .98); return m
MOVES = [[('stand', 0, 30), ('walk', .3, 60), ('panic', .1, 20), ('panic_2', 1.1, 30)], [('stand', 4.4, 30), ('stand_2', 3, 30), ('stand_3', 4.1, 40), ('cheer', .8, 30)], [('die_back', 9, 30), ('die_front', 9, 60), ('die_spin', 9, -50), ('panic', 1.0, -50)]]
