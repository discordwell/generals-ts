# moves_march.py: what soldiers do in the films between the battles: they march in step, and they give themselves up. moves.py brings it in among the others (SETS).
#   march: on parade. Upright, the rifle in both hands slantwise before the chest, the bayonet up, and each leg flies up straight and comes down flat. The drawing keeps all who march in one step (`Playing::in_step`).
#   surrender, give_up: he lays his gun down before him, goes down on both knees and raises his hands, and stays so. A pilot, who has none, folds them behind his head.
import moves
from moves import *

LARGE = 1.25                                                                                              # on parade one looks at the rifle first of all, and only from afar: it is so much larger there
PACE = 7.07                                                                                                # from one foot to the other: long ones, 120 of them a minute. So fast the parades go over the ground
def sharp(x, much=1.5): return np.tanh(much * x) / np.tanh(much)          # from side to side in a jerk, and a moment of rest at each end

def march(carry='bayonet', seconds=1., paces=2 * PACE, kick=52., slant=43.):
    """kick: how high the straight leg flies up, in degrees. slant: how far the rifle, which he holds in both hands before his breast, leans to his right, the bayonet up: so one sees from above how long it is, and no arm swings. It is held so high that barrel and bayonet stand out over his right shoulder, also for who looks from behind. (The lead, 2027-01-02: as in 2003.)"""
    c = CARRY[carry]; m = Move(seconds, True, {'neck.turn': (0, -2, 0)}, c['lie'], carry=carry); long = 6.54; high = 7.26; up = lambda a, r=long: (r * np.sin(np.radians(a)), high - .2 - r * np.cos(np.radians(a)) - SKELETON.place['foot_l'][2])
    (far, top), (down, low) = up(kick), up(kick - 9); w, c1, c2 = gait(m, paces, on=.5, land=3.25, heel=[(0, -8), (.1, 0), (.55, 0), (.8, 16), (1, 46)], swing=[(.17, -2.9, 1.2, 56), (.38, .6, .8, 12), (.64, far, top, -16), (.78, down, low, -20)],
        bob=-.28, high=high, hips=dict(yaw=4, pitch=0, roll=2.5, sway=.1), back=dict(yaw=8, pitch=-4, roll=1.5), toe_out=6, wide=.72)
    f = m.t / seconds; stamp = sum(knock((f - a) % 1 * seconds, 0, 5., .45) for a in (0, .5)); m.add('hips.place', rows(0, 0, -.08 * stamp)); m.set('look.turn', rows(0, -4 - .9 * stamp, 0))
    lean = np.radians(slant); rock = .035 * np.cos(w + .1); gun = Hold('chest', rows(2.15, .55, .05 - .06 * stamp), rows(.26 + .012 * stamp, -np.sin(lean + rock), np.cos(lean + rock)), (-.95, -.10, .12))
    R = gun.world({'chest': (np.zeros((m.n, 3)), np.repeat(np.eye(3)[None], m.n, 0))}, m.n)[1][0]; at = lambda x, *fingers: Hold('weapon', (x, 0, .1), back(R) @ V(*fingers), (1, 0, 0))          # both fists close round it, the thumbs towards the bayonet
    return m.set('elbow_r', (-.5, -.9, -.5)).set('elbow_l', (-.7, .7, -.4)).set('fist_l', .9).set('index_l', .9).set('index_r', .9).hold('weapon', gun).hold('hand_l', at(-1.9, 1, -.35, 0)).hold('hand_r', at(1.95, .8, .6, 0)).set('weapon.size', LARGE)

BEFORE_HIM = Hold('ground', (4.9, -1.8, .4), (.3, .95, 0), (-.95, .3, .06))          # where his gun lies: across his way, out of his reach when he kneels upright
ON_HIS_KNEES = {**EMPTY_EASE, 'hips.place': (2.9, 0, 4.05), 'hips.turn': (0, 0, 0), 'back.turn': (0, 2, 0), 'look.turn': (0, 4, 0), 'elbow_l': (-.3, 1, -.3), 'elbow_r': (-.3, -1, -.3)}; HIS_FEET = ((-.1, .95, 6), (-.1, -.95, -6))
def raised(m, sway=1.):
    """Both hands open and high, where everybody sees them: (left, right)."""
    b = np.sin(2 * np.pi * m.t / 2.); return [Loose('chest', rows(.95 + .1 * b * sway, e * (2.9 + .12 * b * e * sway), 5.5 - .16 * b * sway)) for e in (1, -1)]
def give_up(carry, seconds=4.):
    """On both knees, his gun on the ground before him, both hands up. He looks from one to the other of those who take him."""
    m = Move(seconds, True, ON_HIS_KNEES, CARRY[carry]['lie'], carry=carry).feet((HIS_FEET[0],), (HIS_FEET[1],), dict(l=[(0, 66)], r=[(0, 66)])); breathe(m, 1.3, sway=.4); m.add('look.turn', rows(14 * np.sin(2 * np.pi * m.t / seconds), 0, 0)); l, r = raised(m)
    return m.set('fist_l', .08).set('index_l', .05).set('fist_r', .08).set('index_r', .05).hold('weapon', BEFORE_HIM).hold('hand_l', l).hold('hand_r', r)
def drops_to_his_knees(carry, seconds=1.5):
    """Who has nothing in his hands and has had enough does not stand there first: his knees fold at once, he is on both of them after a third of a second, and his hands go up and behind his head, as in `give_up` of moves.py."""
    m = begin(seconds, carry); c = CARRY[carry]; k = m.key; (lx, ly, la), (rx, ry, ra) = c['feet']; K = ON_HIS_KNEES['hips.place']
    k('hips.place', (0, None), (.10, (.5, 0, 6.7)), (.34, (2.7, 0, 3.95)), (.44, (2.9, 0, 4.35)), (.62, K), (seconds, K)); k('hips.turn', (0, None), (.14, (0, 12, 0)), (.34, (0, -4, 0)), (.60, (0, 3, 0)), (.9, (0, 0, 0)), (seconds, (0, 0, 0)))
    k('back.turn', (0, None), (.14, (0, 8, 0)), (.36, (0, 26, 0)), (.62, (0, -3, 0)), (.95, (0, 4, 0)), (seconds, (0, 4, 0))); k('look.turn', (0, None), (.36, (0, 30, 0)), (.8, (0, 18, 0)), (1.1, (0, 22, 0)), (seconds, (0, 22, 0)))
    m.feet(((lx, ly, la), (.04, .30, *HIS_FEET[0], .1)), ((rx, ry, ra), (.02, .28, *HIS_FEET[1], .1)), dict(l=[(0, 0), (.08, 10), (.34, 66), (seconds, 66)], r=[(0, 0), (.08, 10), (.32, 66), (seconds, 66)]))
    for n, e in (('l', 1), ('r', -1)):
        for f in ('fist_', 'index_'): k(f + n, (0, None), (.25, .08), (seconds, .08))
        k('elbow_' + n, (0, None), (.35, None), (.8, (-.25, e, .1)), (seconds, (-.25, e, .1)))
    l, r = raised(m, 0.); end = [Hold('head', (-1.0, .45 * e, .5), (-.3, -.95 * e, 0), (0, 0, -1)) for e in (1, -1)]
    return m.hold('hand_l', c['left'], (.04, .48, l, (.6, .5, 0)), (.50, .98, end[0], (.2, .9, .4))).hold('hand_r', c['right'], (.08, .54, r, (.6, -.5, 0)), (.56, 1.06, end[1], (.2, -.9, .4)))
def surrender(carry, seconds=3.2):
    """The left hand goes up at once, with the right one he lays his gun down before him, goes from one knee onto both, and raises the right hand too."""
    if carry == 'pilot': return drops_to_his_knees(carry)
    m = begin(seconds, carry); c = CARRY[carry]; k = m.key; (lx, ly, la), (rx, ry, ra) = c['feet']; K = ON_HIS_KNEES; down = 1.15
    k('hips.place', (0, None), (.35, (-.1, .1, 7.5)), (down, (1.5, -.2, 4.5)), (down + .3, (1.7, -.15, 4.3)), (down + .75, (2.9, 0, 3.95)), (down + .95, K['hips.place']), (seconds, K['hips.place'])); k('hips.turn', (0, None), (down, (4, 34, 0)), (down + .3, (4, 30, 0)), (down + .8, (0, 4, 0)), (down + 1.1, (0, 0, 0)), (seconds, (0, 0, 0)))
    k('back.turn', (0, None), (.35, (0, -4, 0)), (down, (14, 46, 0)), (down + .25, (14, 42, 0)), (down + .9, (0, -2, 0)), (seconds, K['back.turn'])); k('look.turn', (0, None), (.35, (0, -4, 0)), (down - .1, (-8, 24, 0)), (down + .6, (0, -4, 0)), (seconds, K['look.turn']))
    m.feet(((lx, ly, la), (.1, .42, *HIS_FEET[0], .4)), ((rx, ry, ra), (.45, .8, *HIS_FEET[1], .3)), dict(l=[(0, 0), (down, 6), (down + .75, 66), (seconds, 66)], r=[(0, 0), (down - .4, 0), (down + .1, 60), (down + .75, 66), (seconds, 66)])); l, r = raised(m)
    for n in ('fist_l', 'index_l'): k(n, (0, None), (.1, None), (.4, .08), (seconds, .08))
    k('fist_r', (0, None), (down, None), (down + .25, .2), (down + .8, .08), (seconds, .08)); k('index_r', (0, None), (down, None), (down + .25, .1), (seconds, .05))
    return m.hold('weapon', c['weapon'], (.45, down + .08, BEFORE_HIM, (.3, -.2, .5))).hold('hand_l', c['left'], (.08, .6, l, (.5, .6, 0))).hold('hand_r', c['right'], (down + .16, down + .95, r, (.7, -.7, 0)))

def mended(sets):
    sets['bayonet'] |= dict(march=march); sets['rifle'] |= dict(surrender=surrender, give_up=give_up)
    sets['pilot'] |= {n: lambda c, f=f: f(c).set('load.size', 0.) for n, f in dict(surrender=surrender, give_up=moves.give_up).items()}; return sets          # the aerial of his radio is in
