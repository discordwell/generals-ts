# moves_usa_crew.py: what the two Americans without a rifle do in ways of their own. moves.py brings them in among the others (SETS), as it does those of moves_tube.py.
#   pilot: as `bare`, and alone behind the enemy's lines: on one knee he calls for help by radio, he shades his eyes and hitches up the pack by its straps, and shot from ahead he comes down on his seat.
#   spray: as `hip`, with a long lance that kicks nobody: `fire` is a round, one slow sweep to the left, to the right and back, and `walk_fire` is the same while he goes. In a long quiet he lays the lance down and stretches.
#          Its hose hangs from the tank on `sway`, `sway2` and `sway3` like a cord with weight.
import sys
import moves
from moves import *

def bring(a, b):
    """The smallest turn that brings the directions a to b."""
    c = np.cross(a, b); s = np.linalg.norm(c, axis=-1); return about(np.where(s[..., None] > 1e-6, c, V(1, 0, 0)), np.degrees(np.arctan2(s, (a * b).sum(-1))))

# ---------------------------------------------------------------- the pilot
POUCH = Hold('hips', (-.02, 1.72, .78), (.66, -.13, -.74), (.75, .02, .67))                                  # where the left hand takes the radio out of its pouch, on his belt at the left side
LOW = Hold('chest', (2.5, .55, .2), (.72, -.62, .3), (-.30, .05, .95))                                # before his chest, where he sees its keys
AT_EAR = Hold('head', (.42, 1.56, .55), (.5, -.5, .7), (-.72, -.1, .69))                                 # beside the helmet, its lower end towards his mouth
def calls(carry, seconds=11.4):
    """On one knee he takes the radio out of its pouch, draws its aerial, sets it and calls. He looks up for who should come and waves to him; nothing; he strikes it with his hand, listens once more, and gets up again."""
    m = waiting(carry, seconds); c = CARRY[carry]; o = (0, 0, 0); H, L = Hold, lambda *a: Loose('chest', a); kneel(m, (.3, 1.3), (10.1, 11.2), 12); breathe(m, .8, sway=.35); t = m.t; r = lambda *q: row(m, *q)
    m.add('look.turn', r((0, o), (.35, o), (.9, (20, 30, 0)), (1.5, (14, 34, 0)), (3.5, (10, 30, 0)), (4.0, (-6, 4, -9)), (5.0, (-10, 2, -10)), (5.5, (-34, -24, -6)), (6.9, (-52, -28, -4)), (7.35, (12, 26, 0)), (8.35, (12, 30, 0)), (8.8, (6, 6, -9)), (9.5, (20, -2, -9)), (9.95, (22, 24, 0)), (10.6, (6, 12, 0)), (11.2, o), (seconds, o)))
    m.add('back.turn', r((0, o), (1.2, o), (1.8, (0, 7, 0)), (3.5, (0, 8, 0)), (4.0, (4, 2, 3)), (5.0, (4, 0, 3)), (5.6, (-16, -14, 0)), (6.9, (-22, -15, -2)), (7.4, (0, 8, 0)), (8.4, (0, 8, 0)), (8.9, (6, 1, 3)), (9.6, (4, 0, 3)), (10.1, o), (seconds, o)))
    nod = smooth(np.sin(2 * np.pi * 1.9 * t) * (t > 4.1) * (t < 5.3), .05, True); hit = knock(t, 7.86, 3.2, .5) + knock(t, 8.14, 3.2, .5); m.add('look.turn', rows(0, 2.6 * nod + 2 * hit, 0)).add('back.turn', rows(0, 1.2 * nod + 1.6 * hit, 0))
    low, ear = moved(LOW, rows(-.1 * hit, 0, -.16 * hit)), moved(AT_EAR, rows(0, 0, .05 * nod)); m.hold('hand_l', c['left'], (.55, 1.2, POUCH, (.3, .5, .2)), (1.5, 2.0, low, (.5, .3, 0)), (3.55, 4.05, ear, (.5, .5, 0)), (7.0, 7.45, low, (.5, .5, 0)), (8.35, 8.8, ear, (.5, .5, 0)), (9.75, 10.15, POUCH, (.6, .5, .2)), (10.35, 11.1, c['left'], (.2, .5, .1)))
    m.set('other.size', soft((t - 1.34) / .1) * (1 - soft((t - 10.2) / .1))); pull = lambda z: H('other', (.08, -.14, z), (.1, .55, .83), (-.3, -.75, .55)); p = .11 * np.sin(2 * np.pi * 3.1 * t) * (t > 2.85) * (t < 3.4); key = H('other', rows(.48, -.42 + p, -.05), (.1, .99, .05), (-.21, -.02, .98))
    wave = np.sin(2 * np.pi * 1.45 * (t - 5.75)) * soft((t - 5.7) / .2) * (1 - soft((t - 6.75) / .2)); up_ = Loose('chest', rows(.9, -2.0 - 1.5 * wave, 5.6 - .5 * np.abs(wave))); strike = H('other', rows(.15, -.95 + .62 * hit, .15), (.8, .55, .2), (-.2, -.02, .98))
    m.hold('hand_r', c['right'], (.6, 1.3, L(1.5, -2.2, -1.7)), (1.75, 2.1, pull(.95), (.3, -.4, .2)), (2.2, 2.55, pull(2.5)), (2.6, 2.85, key, (.3, -.3, 0)), (3.5, 4.0, L(2.3, -1.7, -2.4), (.4, -.5, 0)), (5.2, 5.75, up_, (1.2, -.6, 0)), (6.95, 7.4, L(2.2, -1.5, -.6), (.9, -.8, .3)), (7.5, 7.78, strike, (.2, -.4, .2)), (8.3, 8.75, L(2.3, -1.7, -2.4), (.4, -.5, 0)), (10.2, 11.1, c['right'], (.3, -.4, 0)))
    m.hold('load', H('other', rows(.10, .10, -.52 + 1.62 * soft((t - 2.14) / .38) * (1 - soft((t - 9.7) / .3))))).set('load.size', m.of('other.size'))          # its aerial
    for h in ('fist_l', 'index_l'): m.key(h, (0, None), (.6, None), (1.1, .25), (1.3, .25), (1.42, .8), (10.15, .8), (10.35, .25), (10.9, None), (seconds, None))
    m.key('fist_r', (0, None), (1.8, .35), (2.1, .8), (2.55, .8), (2.75, .9), (3.5, .9), (4.0, .4), (5.3, .4), (5.7, .1), (6.8, .1), (7.3, .2), (8.3, .2), (8.8, .45), (11., None), (seconds, None)).key('index_r', (0, None), (1.8, .3), (2.1, .8), (2.55, .8), (2.75, .15), (3.5, .15), (4.0, .35), (5.7, .05), (6.8, .05), (8.3, .2), (8.8, .4), (11., None), (seconds, None)); return m

def looks_out(carry, seconds=7.2):
    """A hand above his visor, he looks for somebody from the left to the right. Then the pack hangs heavy: he bends, takes its straps in both hands, throws it up and lets it come down where it should sit."""
    m = waiting(carry, seconds); c = CARRY[carry]; o = (0, 0, 0); r = lambda *q: row(m, *q); up_ = r((0, 0), (5.02, 0), (5.3, -.3), (5.48, .6), (5.66, .12), (5.84, -.12), (6.1, 0), (seconds, 0))[:, 0]
    m.add('look.turn', r((0, o), (.3, o), (.95, (44, 2, 0)), (1.5, (50, 0, 0)), (3.0, (-38, 0, 0)), (3.7, (-46, 2, 0)), (4.3, (0, 6, 0)), (4.9, (4, 20, 0)), (5.5, (0, -2, 0)), (6.3, o), (seconds, o))).add('back.turn', r((0, o), (.4, o), (1.1, (16, -4, 0)), (1.6, (18, -4, 0)), (3.1, (-20, -3, 0)), (3.8, (-22, -3, 0)), (4.4, o), (5.0, (0, 15, 0)), (5.3, (0, 19, 0)), (5.5, (0, -7, 0)), (5.8, (0, 3, 0)), (6.3, o), (seconds, o)))
    m.add('hips.place', r((0, o), (.5, o), (1.3, (.1, .30, -.03)), (2.0, (.1, .30, -.03)), (3.3, (.05, -.16, -.02)), (4.4, o), (5.28, (0, 0, -.62)), (5.48, (0, 0, .02)), (5.72, (0, 0, -.28)), (6.1, o), (seconds, o))).add('pack.turn', rows(0, 9 * up_, 0)); m.add('shoulder_l', rows(16 * up_, 0)).add('shoulder_r', rows(16 * up_, 0))
    edge = Hold('head', (1.35, -.62, 1.62), (-.25, .93, .2), (.55, .1, -.8)); strap = lambda e: Hold('chest', V(1.22, .84 * e, .75) + rows(.1 * up_, 0, .34 * up_), (-.1, -.55 * e, .8), (.35, .8 * e, .5)); free = lambda e: Loose('chest', (2.3, 2.0 * e, -.6))
    m.hold('hand_r', c['right'], (.3, .7, Loose('chest', (2.3, -2.3, .8)), (.3, -.3, 0)), (.65, 1.1, edge), (3.75, 4.2, free(-1)), (4.2, 4.75, strap(-1)), (5.95, 6.8, c['right'], (.5, -.4, 0))).hold('hand_l', c['left'], (4.0, 4.4, free(1)), (4.4, 4.8, strap(1)), (5.95, 6.8, c['left'], (.5, .4, 0)))
    m.key('fist_r', (0, None), (.4, None), (.95, .05), (3.8, .05), (4.4, .3), (4.8, .9), (5.9, .9), (6.4, None), (seconds, None)).key('index_r', (0, None), (.4, None), (.95, .05), (3.8, .05), (4.4, .3), (4.8, .85), (5.9, .85), (6.4, None), (seconds, None)); return m.key('fist_l', (0, None), (4.2, None), (4.45, .3), (4.8, .9), (5.9, .9), (6.4, None), (seconds, None)).key('index_l', (0, None), (4.2, None), (4.45, .3), (4.8, .85), (5.9, .85), (6.4, None), (seconds, None))

# ---------------------------------------------------------------- how they die: he with the heavy pack, and he with the long lance
def sits_down_hard(carry, seconds=2.6):
    """Shot from ahead: his legs fly out from under him and he comes down on his seat. The pack draws him on over his back, both legs go up over him; there he stands on his shoulders for a moment, and then they fall down wide, one behind the other."""
    m = hands_open(begin(seconds, carry)); k = m.key; L = lambda *a: Loose('chest', a); g = lambda *a: Loose('ground', a); (lx, ly, la), (rx, ry, ra) = CARRY[carry]['feet']
    k('hips.place', (0, None), (.034, (-.45, -.1, 7.45)), (.14, (-1.4, 0, 6.7)), (.30, (-2.4, .1, 3.9)), (.42, (-3.0, .1, 1.25)), (.52, (-3.3, .1, 1.62)), (.64, (-3.7, .15, 1.15)), (.86, (-4.6, .2, 1.5)), (1.08, (-5.0, .2, 2.6)), (1.24, (-5.0, .2, 2.7)), (1.5, (-4.7, .1, 1.5)), (1.68, (-4.5, .05, 1.05)), (1.8, (-4.5, .05, 1.2)), (1.94, (-4.5, .05, 1.0)), (seconds, (-4.5, .05, 1.0)))
    k('hips.turn', (0, None), (.034, (-8, -4, 0)), (.14, (-10, -14, -3)), (.30, (-6, -30, -4)), (.42, (-4, -40, -2)), (.52, (-4, -44, -2)), (.64, (-4, -66, 0)), (.86, (-6, -108, 3)), (1.08, (-8, -142, 5)), (1.24, (-8, -144, 5)), (1.5, (-8, -112, 3)), (1.68, (-6, -90, 4)), (1.8, (-6, -95, 2)), (1.94, (-6, -88, 4)), (seconds, (-6, -88, 4)))
    k('back.turn', (0, None), (.034, (-14, -12, 4)), (.14, (-10, 10, 6)), (.30, (-4, 34, 4)), (.42, (0, 44, 0)), (.52, (2, 28, 0)), (.64, (2, 16, 0)), (.86, (4, 34, 0)), (1.08, (4, 56, 0)), (1.24, (4, 56, 0)), (1.5, (2, 26, 0)), (1.68, (-4, 0, 0)), (1.8, (-6, 5, 0)), (1.94, (-8, 0, -3)), (seconds, (-8, 0, -3)))
    k('look.own', (0, 1), (.06, .7), (.16, 0)); k('neck.turn', (0, (0, 0, 0)), (.05, (0, 22, 0)), (.16, (-4, 14, 4)), (.42, (0, 34, 0)), (.54, (0, -16, 0)), (.7, (0, 26, 0)), (.9, (0, 40, 0)), (1.24, (4, 42, 0)), (1.68, (10, 4, 0)), (1.84, (24, -14, 4)), (2.1, (38, -8, 6)), (seconds, (38, -8, 6)))
    m.feet(((lx, ly, la),), ((rx, ry, ra),)); slack(m, 'l', .05, (.18, (1.6, 1.1, 2.4)), (.34, (2.9, 1.3, 3.1)), (.46, (3.0, 1.5, 1.0)), (.56, (2.6, 1.6, 1.9)), (.72, (.6, 1.6, 5.0)), (.9, (-3.4, 1.5, 7.6)), (1.1, (-7.9, 1.4, 7.0)), (1.26, (-8.4, 1.5, 6.5)), (1.5, (-3.0, 2.3, 7.0)), (1.7, (.9, 3.3, 3.4)), (1.82, (1.6, 3.8, 1.0)), (1.92, (1.6, 3.8, 1.3)), (2.04, (1.65, 3.85, .95)))
    slack(m, 'r', .08, (.2, (1.1, -1.1, 1.8)), (.36, (2.4, -1.2, 2.5)), (.5, (2.9, -1.4, 1.0)), (.6, (2.6, -1.4, 1.6)), (.78, (.4, -1.3, 4.9)), (.98, (-4.2, -1.2, 7.4)), (1.16, (-7.9, -1.3, 6.4)), (1.34, (-7.8, -1.5, 6.2)), (1.62, (-2.6, -1.8, 6.6)), (1.84, (-.9, -1.7, 3.2)), (1.98, (-.7, -1.7, 1.0)), (2.08, (-.7, -1.7, 1.25)), (2.2, (-.65, -1.7, .95)))
    k('knee_l.out', (0, None), (.6, 6), (1.3, 8), (1.9, 28), (seconds, 28)); k('knee_r.out', (0, None), (.6, 4), (1.3, 10), (2.0, 74), (seconds, 74))
    held_still(m, left=((.03, .15, L(2.9, 2.2, 1.8)), (.16, .34, L(2.4, 3.4, 2.4)), (.38, .5, L(.2, 3.9, -.4)), (.56, .8, L(1.0, 4.2, 2.6)), (.86, 1.1, g(-9.6, 4.4, .8)), (1.5, 1.8, g(-9.9, 3.6, .5))), right=((.03, .15, L(2.8, -2.4, 1.4)), (.18, .36, L(2.2, -3.6, 1.8)), (.4, .52, L(-.2, -3.9, -.8)), (.6, .84, L(.8, -4.3, 2.0)), (.9, 1.14, g(-7.9, -5.0, .8)), (1.54, 1.84, g(-6.9, -4.9, .5))))
    torn_off(m, .60, (-10.4, 7.3), 160, 5.); return let_go(m, .1)
def on_his_knees(carry, seconds=3.7, on_his_face=True):
    """Shot from ahead: he staggers back, doubled up over the wound, and the long lance falls out of his hands. One more step ahead, and his knees give way. There he kneels with both hands before his belly and sways; his head sinks, and he goes over on his face, slowly, and lies with an arm under him. Or (on_his_face=False) he sinks back on his heels and goes over on his right side."""
    m = hands_open(begin(seconds, carry)); k = m.key; L = lambda *a: Loose('chest', a); g = lambda *a: Loose('ground', a); (lx, ly, la), (rx, ry, ra) = CARRY[carry]['feet']; end = seconds
    k('hips.place', (0, None), (.034, (-.5, -.1, 7.25)), (.2, (-1.7, -.2, 6.9)), (.44, (-3.0, .3, 6.5)), (.70, (-3.4, .5, 6.7)), (1.0, (-2.9, -.3, 6.5)), (1.2, (-2.2, -.3, 6.3)), (1.44, (-1.1, -.1, 4.15)), (1.56, (-1.1, -.1, 4.5)), (1.74, (-1.2, -.1, 4.2)), (2.2, (-1.6, .15, 3.9)), *(((2.55, (-1.3, -.1, 4.0)), (2.8, (-.3, -.1, 3.4)), (2.98, (.6, -.1, 1.7)), (3.06, (.7, -.1, 1.9)), (3.2, (.75, -.1, 1.12)), (end, (.75, -.1, 1.12))) if on_his_face else ((2.5, (-2.1, -.1, 3.2)), (2.75, (-2.1, -.7, 2.9)), (2.98, (-1.9, -1.9, 1.7)), (3.08, (-1.9, -2.1, 1.9)), (3.24, (-1.9, -2.25, 1.4)), (end, (-1.9, -2.25, 1.4)))))
    k('hips.turn', (0, None), (.034, (-14, -6, 0)), (.2, (-24, -16, -5)), (.44, (-10, 12, 7)), (.70, (4, 16, 6)), (1.0, (-12, 12, -7)), (1.2, (-6, 6, 0)), (1.44, (-2, 8, 0)), (1.58, (0, 12, 0)), (1.74, (0, 6, 0)), (2.2, (4, 0, -5)), *(((2.55, (0, 12, 4)), (2.8, (-4, 40, 3)), (2.98, (-8, 82, 4)), (3.06, (-8, 78, 4)), (3.2, (-8, 87, 6)), (end, (-8, 87, 6))) if on_his_face else ((2.5, (6, -6, 4)), (2.75, (8, -2, 30)), (2.98, (12, 4, 80)), (3.08, (12, 4, 70)), (3.24, (12, 6, 80)), (end, (12, 6, 80)))))
    k('back.turn', (0, None), (.034, (-10, -18, 4)), (.18, (-12, -24, 8)), (.42, (6, 36, 6)), (.70, (10, 34, 4)), (1.0, (-8, 32, -6)), (1.2, (-4, 22, 0)), (1.44, (0, 40, 0)), (1.6, (0, 46, 2)), (1.8, (2, 34, 0)), (2.2, (8, 20, -6)), *(((2.55, (2, 38, 4)), (2.8, (-4, 30, 2)), (2.98, (-6, -4, 2)), (3.08, (-6, 6, 2)), (3.24, (-8, -2, 4)), (end, (-8, -2, 4))) if on_his_face else ((2.5, (6, 6, 2)), (2.75, (8, 12, 10)), (2.98, (8, 24, -4)), (3.24, (8, 30, 0)), (end, (8, 32, 2)))))
    k('look.own', (0, 1), (.05, .6), (.16, 0)); k('neck.turn', (0, (0, 0, 0)), (.05, (0, 26, 0)), (.18, (-4, -22, 6)), (.44, (4, 26, 0)), (1.0, (-4, 20, 0)), (1.2, (-4, 4, 0)), (1.46, (0, 34, 0)), (1.7, (0, 12, 0)), (2.1, (4, -24, 4)), (2.4, (2, -14, 0)), *(((2.62, (-2, 34, 0)), (2.9, (-6, 10, 0)), (3.0, (-14, -22, 0)), (3.16, (-34, 6, 0)), (3.4, (-44, -4, 0)), (end, (-44, -4, 0))) if on_his_face else ((2.7, (6, -24, 10)), (2.96, (0, 4, -22)), (3.1, (0, 6, 24)), (3.3, (-6, 8, 32)), (end, (-10, 12, 36)))))
    m.feet(((lx, ly, la), (.10, .32, -2.5, 1.5, 24, .7), (.86, 1.12, -.9, 1.0, 10, .5)), ((rx, ry, ra), (.34, .62, -4.3, -1.2, -30, .7), (1.14, 1.42, -3.3, -.9, -12, .3)), dict(l=[(0, 0), (1.16, 0), (1.4, 60), (end, 72)], r=[(0, 0), (1.1, 16), (1.4, 64), (end, 72)]))
    if on_his_face: slack(m, 'l', 1.24, (1.44, (-4.2, 1.1, .95)), (1.8, (-4.3, 1.1, .8)), (2.7, (-4.2, 1.1, .8)), (2.9, (-4.0, 1.2, 1.2)), (3.04, (-4.6, 1.3, 2.5)), (3.2, (-5.2, 1.4, .8)), (3.3, (-5.2, 1.4, .72))); slack(m, 'r', 1.24, (1.44, (-4.4, -1.1, .95)), (1.8, (-4.5, -1.1, .8)), (2.7, (-4.4, -1.1, .8)), (2.92, (-4.3, -1.2, 1.5)), (3.06, (-4.9, -1.5, 3.1)), (3.24, (-5.6, -1.8, .8)), (3.34, (-5.6, -1.8, .72)))
    else: slack(m, 'l', 1.24, (1.44, (-4.2, 1.1, .95)), (1.8, (-4.3, 1.1, .8)), (2.75, (-4.2, 1.1, .9)), (3.0, (-3.8, .4, 2.0)), (3.14, (-3.5, -.6, 2.5)), (3.3, (-3.3, -1.2, 1.7)), (end, (-3.3, -1.2, 1.6))); slack(m, 'r', 1.24, (1.44, (-4.4, -1.1, .95)), (1.8, (-4.5, -1.1, .8)), (2.8, (-4.5, -1.3, .8)), (3.1, (-4.0, -2.4, .8)), (3.3, (-3.9, -2.7, .72)), (end, (-3.9, -2.7, .72)))
    k('knee_l.out', (0, None), (1.1, None), (1.5, 12), (2.7, 12), (3.2, 20), (end, 20)); k('knee_r.out', (0, None), (1.1, None), (1.5, 12), (2.7, 12), (3.2, 34), (end, 34)); wound = L(2.0, .65, -.9); over = L(2.3, -.45, -.5)
    held_still(m, left=((.05, .18, L(2.8, 2.6, 1.2)), (.26, .5, wound), *(((2.68, 2.96, g(5.6, 2.8, .9)), (3.04, 3.22, g(6.0, 3.0, .5))) if on_his_face else ((3.1, 3.4, g(1.9, -3.4, .5)),))), right=((.05, .2, L(1.6, -3.9, 1.9)), (.24, .46, L(2.4, -3.2, .2)), (.6, .92, L(.9, -4.0, .6)), (1.14, 1.42, over), *(((2.8, 3.1, g(3.0, -2.9, .6)), (3.1, 3.26, g(3.0, -3.3, .5))) if on_his_face else ((2.66, 2.94, g(.4, -6.9, .6)), (3.0, 3.2, g(.8, -8.0, .5))))))
    return let_go(m, .22, .3, -18, throw=(5, -13, 3))

# ---------------------------------------------------------------- the man who cleans poison away: how he holds the lance
def steady(m, much=1.):
    """While he goes the lance stays on its line, ahead at his right side: what his chest does goes into his arms. It is long and heavy, so its end nods a little behind each step."""
    c = CARRY['spray']; w = 2 * np.pi * m.t / m.seconds * m.about.get('rounds', 1); return hands_on(m.hold('weapon', level(m, c['carried'], rows(.06 * np.cos(2 * w - 1.2), 0, .11 * much * np.cos(2 * w - 2.0)), 1.5 * much * np.cos(w - .6), 1.4 * much * np.cos(2 * w - 2.6), 0)), c)
def goes(make): return lambda carry: steady(make(carry))

ROUND = 4.4                                                                                                # one sweep: to the left, to the right, back to the middle
def sweep_by(m, h, far=58.):
    """Hips, trunk, lance and head go round one behind the other, and wait a little at each end. The water presses him back all the time and the lance trembles with it."""
    w = 2 * np.pi * m.t / m.seconds; s_ = lambda late: (lambda x: x * (1.18 - .18 * x * x))(np.sin(w - late)); a, b, d, e = s_(0), s_(.12), s_(.22), s_(.16); c = CARRY['spray']
    m.add('hips.turn', rows(.24 * far * a, 0, 0)).add('back.turn', rows(.58 * far * b, 2.5, -4 * b)).add('look.turn', rows(.94 * far * e, 5, 0)).add('hips.place', rows(.14, .30 * a, -.10 * a * a))
    shake = lambda k, q: np.sin(k * w + q) * .5 + np.sin((k + 11) * w + 2 * q) * .35; return hands_on(m.hold('weapon', level(m, h, rows(.035 * shake(41, 0), .02 * shake(37, 1), .03 * shake(44, 2)), (.20 * far) * d, 3.5 + 1.0 * shake(39, 3) - 2.5 * d * d, 0, follow=1.)), c, True)
def sprays(carry, seconds=ROUND):
    """His trade: legs planted, the lance against his hip, a slow sweep over the ground from one side to the other. No kick: the next shot finds him in it and does not begin it anew."""
    c = CARRY[carry]; m = Move(seconds, True, c['aim'], c['lie'], carry=carry).feet((c['aim_feet'][0],), (c['aim_feet'][1],)); breathe(m, .5, sway=.2); return sweep_by(m, c['sight'])
def sprays_on(carry, rounds=4):
    """The same while he goes: so many rounds of two steps in one sweep."""
    one, _ = walking(ROUND / rounds, 13.5, lean=9.); c = CARRY[carry]; m = Move(one.seconds * rounds, True, c['base'], c['lie'], carry=carry, way=13.5 * rounds, steps=[x + i * one.seconds for i in range(rounds) for x in one.about['steps']])
    for k, y in one.ch.items(): m.ch[k] = np.concatenate([y[:-1]] * rounds + [y[-1:]])
    return sweep_by(m, Hold('chest', (1.6, -1.95, -2.0)), 42.)

LAID_DOWN = Hold('ground', (2.4, -1.75, .84), (.80, .60, .035), (.60, -.80, .08))                        # before his feet, on its side, its grip towards him
def lays_it_down(carry, seconds=10.):
    """The lance is heavy: bent deep from the waist he lays it on the ground before him, straightens up with his hands on his hips, leans back, wipes the pane with his glove, bends down and takes it up again."""
    m = waiting(carry, seconds); c = CARRY[carry]; o = (0, 0, 0); r = lambda *q: row(m, *q); H = Hold; hip = lambda e: H('hips', (.42, 1.34 * e, 1.0), (.90, -.38 * e, -.22), (.22, -.05 * e, .97)); low = H('ground', (2.15, -1.6, 3.5), (.95, .28, -.12), (.2, -.4, .9))
    bends = lambda down, half, up_, *q: (lambda o: r((0, o), (.4, o), (.86, half), (1.5, down), (1.8, down), (2.35, half), (2.8, up_), *q, (6.5, o), (7.05, half), (7.55, down), (7.85, down), (8.55, half), (9.1, o), (seconds, o)))(np.zeros(len(down)))
    m.add('hips.place', bends((-1.15, -.1, -2.1), (-.55, 0, -.95), (.1, 0, 0), (3.3, (.35, 0, -.02)), (4.2, (.35, 0, -.02)), (5.0, o))).add('hips.turn', bends((2, 54, 0), (1, 27, 0), o, (3.3, (0, -8, 0)), (4.2, (0, -8, 0)), (5.0, o))).add('back.turn', bends((4, 60, 6), (2, 34, 3), (0, 2, 0), (3.3, (0, -17, 0)), (3.7, (7, -19, 0)), (4.2, (-7, -18, 0)), (5.0, o)))
    m.add('look.turn', bends((0, 56, 0), (0, 34, 0), (0, 4, 0), (3.3, (0, -24, 0)), (3.7, (14, -24, 0)), (4.2, (-14, -20, 0)), (4.9, (0, 10, 0)), (6.0, (0, 12, 0))))
    m.add('knee_l.out', bends(*([(26,), (16,), (0,)]))[:, 0]); m.hold('weapon', c['weapon'], (.45, 1.1, low), (1.0, 1.66, LAID_DOWN), (7.7, 8.3, low), (8.2, 9.05, c['weapon'])); rub = smooth(np.sin(2 * np.pi * 2.0 * (m.t - 5.1)) * (m.t > 5.1) * (m.t < 6.1), .03, True); pane = H('head', rows(1.62, .15 + .62 * rub, .95 + .12 * np.cos(4 * np.pi * (m.t - 5.1))), (.08, -.72, .69), (0, .69, .72))
    m.hold('hand_r', c['right'], (1.72, 2.2, Loose('chest', (2.2, -3.3, -.2)), (-.1, -.3, .2)), (2.15, 2.9, hip(-1), (0, -.9, 0)), (6.45, 7.0, Loose('chest', (2.4, -3.3, -.2)), (0, -.7, 0)), (7.05, 7.55, c['right'])).hold('hand_l', c['left'], (1.7, 2.2, Loose('chest', (2.3, 3.2, -.1)), (-.3, .6, 1.7)), (2.15, 2.9, hip(1), (0, .9, 0)), (4.5, 5.05, pane, (.6, .7, 0)), (6.1, 6.9, Loose('chest', (2.5, 3.2, .1)), (.5, .5, 0)), (7.05, 7.55, c['left'], (-.3, .6, 1.5))).key('elbow_r', (0, None), (.4, None), (.9, (-.1, -1, .35)), (1.7, (-.1, -1, .35)), (2.3, None), (6.9, None), (7.5, (-.1, -1, .35)), (8.5, (-.1, -1, .35)), (9.1, None), (seconds, None)).key('elbow_r.own', (0, None), (.4, None), (.9, .8), (1.7, .8), (2.3, None), (6.9, None), (7.5, .8), (8.5, .8), (9.1, None), (seconds, None))
    for h in 'lr': e = h == 'l'; m.key(f'fist_{h}', (0, None), (1.64, None), (1.88, .2), (2.4, .3), (2.85, .55), (4.5, .55), (5.0, .08 if e else .55), (6.1, .08 if e else .55), (6.9, .2), (7.4, .3), (7.68, None), (seconds, None)).key(f'index_{h}', (0, None), (1.64, None), (1.88, .15), (2.4, .2), (2.85, .5), (4.5, .5), (5.0, .05 if e else .5), (6.1, .05 if e else .5), (6.9, .2), (7.4, .3), (7.68, None), (seconds, None))
    return m

# ---------------------------------------------------------------- his hose: a cord with weight between the pump and the lance
PUMP, FOOT, LONG, HALF = V(-.42, -.62, -1.72), V(-.16, 0, -.62), 7.0, .165                               # where it leaves the pump (`pack`) and where it ends at the grip (`weapon`), how long it is and half as thick
HOSE_AT_REST = V(-1.62, -.62, 8.88), V(0, 0, -1)                                                          # in the man's file it hangs straight down from the pump
HE = [('hips', (0, .45, -.5), 'chest', (-.05, .5, 1.2), 1.2), ('hips', (0, -.45, -.5), 'chest', (-.05, -.5, 1.2), 1.2), ('pack', (-.8, 0, -1.2), 'pack', (-.8, 0, 1.2), .95), ('arm_r', (0, 0, 0), 'forearm_r', (0, 0, 0), .78), ('forearm_r', (0, 0, 0), 'hand_r', (0, 0, 0), .74), ('arm_l', (0, 0, 0), 'forearm_l', (0, 0, 0), .78), ('forearm_l', (0, 0, 0), 'hand_l', (0, 0, 0), .74), ('leg_r', (0, 0, 0), 'shin_r', (0, 0, 0), 1.35), ('shin_r', (0, 0, 0), 'foot_r', (0, 0, 0), .95), ('leg_l', (0, 0, 0), 'shin_l', (0, 0, 0), 1.12), ('shin_l', (0, 0, 0), 'foot_l', (0, 0, 0), .84), ('head', (0, 0, .3), 'head', (0, 0, 1.2), 1.35)]
def with_hose(make):
    """It swings, lies against him, and upon the ground. When the lance flies out of his hands its end is torn out of it and falls, and the hose stays with the tank."""
    def made(carry):
        m = make(carry)
        if not hasattr(m, 'W'): m.solve()
        W, n, N, K = m.W, m.n, 16, SKELETON; spot = lambda b, q: W[b][0] + mul(W[b][1], V(*q)); A, B = spot('pack', PUMP), spot('weapon', FOOT); out = mul(W['pack'][1], unit(V(-.25, -.45, -.85))); into = mul(W['weapon'][1], unit(V(.05, 0, 1))); torn = m.about.get('gone', np.inf) + .04; each = np.maximum(LONG, 1.05 * np.linalg.norm(A - B, axis=1) * (m.t <= torn)) / (N - 1)
        a, b, thick = np.stack([spot(k, x) for k, x, *_ in HE], 1), np.stack([spot(k, y) for _, _, k, y, _ in HE], 1), np.array([q[4] for q in HE]) + HALF; h = 6; dt = 1 / RATE / h; u = np.linspace(0, 1, N)[:, None]; free = np.r_[0., 0., np.ones(N - 2)]
        x = A[0] + (B[0] - A[0]) * u + mul(W['chest'][1][0], V(-.3, -1.2, -2.4)) * 4 * u * (1 - u); v = x * 0
        def go(x, v, i, j, f, slow):
            mix = lambda y: y[i] + (y[j] - y[i]) * f; held = (i + f) / RATE <= torn; w = free.copy(); w[-2:] = w[-2:] * (not held); new = x + v * dt + V(0, 0, -G) * dt * dt; l0 = mix(each); e0, e1 = mix(a), mix(b); p, q = mix(A), mix(B); d0, d1 = mix(out), mix(into)
            for _ in range(10):
                new[0], new[1] = p, p + d0 * l0
                if held: new[-1], new[-2] = q, q - d1 * l0
                for k in (np.arange(0, N - 1, 2), np.arange(1, N - 1, 2)): d = new[k + 1] - new[k]; l = np.linalg.norm(d, axis=1); c = (l - l0) / np.maximum(l, 1e-9) / np.maximum(w[k] + w[k + 1], 1); new[k] += d * (c * w[k])[:, None]; new[k + 1] -= d * (c * w[k + 1])[:, None]
                d = new[2:] - new[:-2]; l = np.linalg.norm(d, axis=1); c = np.minimum(l - 1.72 * l0, 0) / np.maximum(l, 1e-9) * .5; new[:-2] += d * (c * w[:-2])[:, None]; new[2:] -= d * (c * w[2:])[:, None]          # it is stiff and does not fold
                d = e1 - e0; s = np.clip(np.einsum('nkj,kj->nk', new[:, None] - e0, d) / np.maximum((d * d).sum(-1), 1e-9), 0, 1); r = new[:, None] - (e0 + d * s[..., None]); far = np.linalg.norm(r, axis=-1); deep = np.maximum(thick - far, 0); new += (r / np.maximum(far, 1e-6)[..., None] * deep[..., None]).sum(1) * (w * (np.arange(N) > 2))[:, None]; new[:, 2] = np.maximum(new[:, 2], HALF)
            v = np.clip((new - x) / dt * (1 - slow), -90, 90); v[new[:, 2] < HALF + .02] *= .8; return new, v
        for _ in range(400): x, v = go(x, v, 0, 0, 0., .03)
        X = np.empty((n, N, 3))
        for _ in range(3 if m.loop and m.seconds < 5.2 else 1):
            X[0] = x
            for i in range(1, n):
                for q in range(h): x, v = go(x, v, i - 1, i, (q + 1) / h, .012)
                X[i] = x
        if m.loop: k = min(max(3, n // 4), 12); X[-k:] += (X[0] - X[-1]) * soft((np.arange(k) + 1) / k)[:, None, None]
        X = smooth(X, .015, m.loop); m.about['hose'] = X; T = np.gradient(X, axis=1); T = unit(T + .5 * np.pad(T, ((0, 0), (1, 1), (0, 0)), 'edge')[:, 2:] + .5 * np.pad(T, ((0, 0), (1, 1), (0, 0)), 'edge')[:, :-2]); O, down = HOSE_AT_REST; R = W['pack'][1]; R = bring(mul(R, np.broadcast_to(down, (n, 3))), T[:, 0]) @ R; third = (N - 1) // 3
        for i in range(1, N):
            R = bring(T[:, i - 1], T[:, i]) @ R          # no wringing on the way
            if i % third == 0: k = i // third; bone = ('sway', 'sway2', 'sway3')[k - 1]; W[bone] = (X[:, i] + mul(R, K.place[bone] - O - down * LONG * k / 3), R @ K.turn[bone])
        m.place_bones(); return m
    return made

NEVER = ('give_up', 'die_poison', 'unpack', 'pack', 'raise_flag', 'climb', 'slide_down')                   # no state of theirs asks for these
def mended(sets):
    """The ways to carry of moves.py, and these two."""
    hip = CARRY['hip']; CARRY['pilot'] = CARRY['bare']; low = Hold('chest', (1.5, -1.9, -2.15), (.93, .26, -.25), (-.02, -.1, 1))          # he waits with his legs apart, the lance low ahead of him at his right side: so one sees from above how long it is
    CARRY['spray'] = {**hip, 'base': {**hip['base'], 'hips.place': (-.05, -.1, 7.38), 'hips.turn': (-20, 1, 1), 'back.turn': (2, 4, -1), 'look.turn': (4, 3, 0)}, 'feet': ((.95, 1.25, 12), (-.75, -1.2, -32)), 'weapon': low, 'lie': {**hip['lie'], 'muzzle': (9.84, .1, 1.1), 'ends': (9.9, -1.3, -.35)}, 'rest': (86, .68), 'carried': Hold('chest', (1.55, -2.0, -2.05), (.97, .22, -.02), (-.02, -.1, 1))}; moves.BIG = (*moves.BIG, 'spray')
    bare = {n: f for n, f in sets['bare'].items() if n not in NEVER}; spray = {n: f for n, f in sets['hip'].items() if n not in NEVER}
    def as_hip(make):          # these two ask for `hip` by its name
        def made(carry):
            CARRY['hip'] = CARRY[carry]
            try: return make('hip')
            finally: CARRY['hip'] = hip
        return made
    pilot = bare | dict(look_about=calls, shift_weight=looks_out, helmet=helmet, die_back=sits_down_hard, die_back_2=the_other_way(sits_down_hard), die_spin=the_other_way(sits_down_hard))
    spray |= dict(fire=sprays, walk_fire=sprays_on, look_about=lays_it_down, walk=goes(walk), run=goes(run), die_back=on_his_knees, die_back_2=lambda c: on_his_knees(c, on_his_face=False), die_spin=on_his_knees, **{n: as_hip(spray[n]) for n in ('cheer', 'limp')})
    without = lambda f: lambda c: (lambda m: m if 'load' in m.holds else m.set('load.size', 0.))(f(c))          # the aerial is seen only while he calls
    return sets | dict(pilot={n: without(f) for n, f in pilot.items()}, spray={n: with_hose(f) for n, f in spray.items()})
