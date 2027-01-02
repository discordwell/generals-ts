# What only a few of China's soldiers have (docs/men.md, "No two quite alike"). China's men are alike, and that is what tells who they are: so the one among thirty who is not is seen. A man's page takes what is here with one line behind his cap: china_finds.on_his_head(m).
# Each piece is for itself and sits right on every face. What he wears in place of the cap hangs on the bone `hat`, 0 in the middle of its rim: moves_hat.py has the movements in which it slips, is set straight, falls and rolls away. At rest it lies as in all others, where nobody holds it: a little askew.
from body import *
import finds

AT = V(-.05, 0, 13.62)                                                                                    # of the bone `hat`, as in skeleton.json
HAT_LIES, HAT_RIM = (4., 10.), 1.72                                                                       # so many degrees ahead and to the right he has it; how far the rim of the hat is from its middle
HELMET_LIES, HELMET_RIM = (11., 3.), 1.42
def laid(net, lies, at=(0, 0, 0)): return net @ (about('x', lies[1]) @ about('y', lies[0])).T + AT + V(*at)

FELT = rgb(222, 194, 138)
def hat(m, colour=FELT, name='hat'):
    """A soft hat of felt out of somebody's wardrobe, its rim bent by many hands, a dent along its crown. Round it he has tied a broad strip of the army's cloth, so that everybody knows whose he is; its knot is on the left."""
    a = np.array(round_(16)); A = np.radians(a); R = []
    for z, r in ((.86, 0), (.70, .80), (.04, .90), (-.07, 1.34), (-.10, HAT_RIM - .02), (-.05, HAT_RIM + .03), (.0, HAT_RIM - .03), (.03, 1.32), (.07, 1.04), (.32, 1.06), (.66, 1.02), (1.02, .95), (1.22, .76), (1.27, .44), (1.28, 0)):
        x, y = 1.04 * r * np.cos(A), .97 * r * np.sin(A); out, top = step(1.04, 1.7, r), step(.7, 1.2, z); z_ = z + out * (.15 * np.cos(2 * A + 2.6) + .07 * np.cos(3 * A + .7) - .05) - top * .30 * np.exp(-(y / .30) ** 2) * step(-1.1, .2, x + .5); y = y * (1 - .20 * step(.5, 1.2, z) * step(.1, .9, x)) + .07 * step(.3, 1.2, z); R.append(np.stack([x - .05 * top, y, np.broadcast_to(z_, x.shape)], 1))
    def felt(c):
        inner = 1 - step(c.row(2) - .01, c.row(2) + .01, c.u); c.lay(c.all, colour, .95); c.col = c.col * (.93 + .12 * cloud(c.L, 1.3, 7, 2))[..., None]; drape(c, .05, 1.1, (1, 1, 1), 4); c.lay(.5 * band(c.row(4) - .012, c.row(6) + .012, c.u, .008), colour * V(.72, .62, .50)); c.lay(inner, colour * V(.46, .38, .30))
        c.lay(.35 * step(c.row(7), c.row(8), c.u) * (1 - step(c.row(8), c.row(9), c.u)), colour * V(.6, .5, .4)); tied = band(c.row(8) + .004, c.row(12) + .25 * (c.row(13) - c.row(12)), c.u, .005); c.H *= 1 - .6 * tied; c.lay(tied, ARMY, .9, .05, team=True); folds(c, c.p.lu * .5 * (c.row(8) + c.row(11)), .22, 7, .03, .05, 1.6, (-.12, .12), seed=5)
    m.add(name, laid(np.array(R), HAT_LIES), solid('hat'), felt, fine=.95, inside=tuple(AT + V(0, 0, .3)))
    def strip(c): c.lay(c.all, ARMY * .97, .9, team=True); c.H += .03 * np.sin(c.t * 16); c.col = c.col * (.93 + .1 * step(0, .4, c.s))[..., None]
    for i, (x, y, z, long_) in enumerate(((-.36, .34, -.40, .92), (-.56, .20, -.10, .80))):          # the two ends behind the knot
        p = V(-.28, 1.02, .36); d = unit(V(x, y, z)); side = unit(np.cross(d, V(.3, 1, .2))); net = [[p + d * long_ * t + V(0, .05 * math.sin(3 * t + i), -.10 * t * t) + side * w * (.09 + .11 * t) for w in (-1, 0, 1)] for t in (0, .35, .7, 1)]; m.add(f'{name}-end{i}', laid(np.array(net), HAT_LIES), solid('hat'), strip, loop=False, fine=.8, inside=tuple(AT))
    m.add(name + '-knot', laid(pillow((-.26, .98, .38), (-1, -.3, 0), (0, 0, 1), (-.25, 1, 0), .30, .30, .15, .09, sink=.05), HAT_LIES), solid('hat'), strip, loop=False, fine=.8)

def large_helmet(m, colour=rgb(92, 122, 50), name='large-helmet'):
    """A helmet made for a larger head: it comes down over his eyes, and its strap hangs open."""
    first = len(m.parts); m.steel_helmet(name, colour=colour, crown=True, top=14.86); shell, straps = m.parts[first], m.parts[first + 1:]; m.parts = m.parts[:first]; c = V(-.03, 0, 13.42); net = (shell.net - c) * V(1.17, 1.19, 1.10)
    m.add(name, laid(net, HELMET_LIES, (0, 0, -.20)), solid('hat'), shell.paint, fine=1.1, inside=tuple(AT + V(0, 0, .4)))

def hairline(m, *heads):
    """Hair at the temples and before the ears: under a cap nobody sees it, under a hat one does."""
    for name in heads:
        p = m.part(name)
        def paint(c, old=p.paint): old(c); edge = 13.46 + .24 * step(.16, .46, c.x) + .02 * np.sin(c.y * 40 + c.x * 17); side = step(-.02, .05, c.z - edge); burn = band(-.10, .16, c.x, .03) * step(13.16, 13.22, c.z) * (np.abs(c.y) > .5); c.lay(np.maximum(side, burn), m.look['hair'] * (.95 + .2 * cloud(c.P * V(3, 3, 1), 1.5, 8, 2))[..., None], .85, .02)
        p.paint = paint

# ---------------------------------------------------------------- three faces for each kind
def somebody(m, name, nose=1., full=0., long=0., age=0., lip=0., brow=0., grey=0., blush=0., tan=(1, 1, 1), mole=None, **k):
    """A head with the calm skin of china_parts.face, and what makes him this one and no other: nose, full: how large, and how full his cheeks are; long: his chin; age: folds beside the mouth and round the eyes; lip, brow: a moustache, heavy brows; grey: his hair; tan: what the sun has done to his skin."""
    from china_parts import face
    S, hair = m.look['skin'] * V(*tan), m.look['hair'] * (1 - grey) + rgb(150, 148, 142) * grey; look = m.look; m.look = {**look, 'skin': S, 'hair': hair}; face(m, name, **k); m.look = look; p = m.part(name); N = p.net; y, z = np.abs(N[..., 1]), N[..., 2]; f = step(.05, .3, N[..., 0])
    N[..., 0] += f * (nose - 1) * np.clip(N[..., 0] - .50, 0, 1) * (y < .17) * step(12.90, 13.0, z) * step(13.34, 13.2, z); cheek = np.exp(-((z - 12.90) / .30) ** 2) * step(.18, .40, y) * f; N[..., 1] *= 1 + .09 * full * cheek; N[..., 0] += .05 * full * cheek; N[..., 2] -= .10 * long * step(12.82, 12.56, z)
    def paint(c, old=p.paint):
        old(c); y, z = np.abs(c.y), c.z; f = step(.1, .4, c.x); dark = lambda on, k: setattr(c, 'col', c.col * (1 - k * on)[..., None])
        if blush: c.col = mix(c.col, S * V(1.06, .84, .78), .45 * blush * np.exp(-((z - 13.04) / .13) ** 2 - ((y - .42) / .17) ** 2) * f)
        if age:
            q = (13.04 - z) / .30; fold = np.exp(-((y - .19 - .15 * q) / .030) ** 2) * band(.05, .95, q, .1) * f; c.H -= .03 * age * fold; dark(fold, .26 * age); dark(np.exp(-((z - 13.205 - .5 * (y - .30) ** 2) / .022) ** 2) * band(.17, .45, y, .03) * f, .24 * age)
            for i in (-1, 0, 1): dark(np.exp(-((z - 13.325 - .5 * i * (y - .42)) / .012) ** 2) * band(.47, .62, y, .02), .22 * age)
        if lip: on = np.exp(-((z - 12.890 + y * .14 + .5 * y * y) / .036) ** 4) * (1 - step(.20, .27, y)) * f; c.lay(lip * on, hair * (.95 + .2 * cloud(c.P * V(3, 6, 1), 2., 8, 2))[..., None], .8, .02)
        if brow: c.lay(.9 * brow * f * band(-.035, .055, z - 13.475 + np.abs(y - .28) * .16, .015) * band(.11, .52, y, .03), hair, .8, .02)
        if mole: c.lay((np.hypot(c.y - mole[0], z - mole[1]) < .026) * f, S * .38, .7)
    p.paint = paint; return p
YOUNG, SUN, WEATHER = (1.03, 1.01, 1.0), (.93, .87, .81), (.95, .90, .85)
PEOPLE = dict(
    redguard=(dict(beard=.05, jaw=.92, mood=.15, nose=.85, blush=1., tan=YOUNG), dict(beard=.10, jaw=1.12, mood=.1, nose=1.15, full=.8, brow=.8, tan=SUN), dict(beard=.30, jaw=.98, mood=-.35, nose=1.1, age=1., lip=.9, grey=.45, tan=WEATHER)),
    tankhunter=(dict(beard=.15, jaw=.90, mood=-.1, nose=1.2, long=.8, full=-.7, age=.45), dict(beard=.05, jaw=1.10, mood=.2, nose=.9, full=1., blush=.8, tan=YOUNG), dict(beard=.35, jaw=1.04, mood=-.3, brow=1., lip=1., age=.5, tan=WEATHER)),
    minigunner=(dict(beard=.10, jaw=1.14, mood=.1, full=1., brow=1., tan=WEATHER), dict(beard=.05, jaw=1.0, mood=.2, nose=.85, blush=.9, mole=(.30, 12.74), tan=YOUNG), dict(beard=.45, jaw=1.06, mood=-.4, nose=1.15, age=1., grey=.5, tan=SUN)),
    hacker=(dict(beard=.05, jaw=.88, mood=.1, nose=.9, long=.6, full=-.5, mole=(-.24, 12.70), tan=YOUNG), dict(beard=.05, jaw=1.12, mood=.15, full=1.1, blush=1.), dict(beard=.85, jaw=1.0, mood=-.1, nose=1.15, lip=.45, tan=WEATHER)),
    chinaofficer=(dict(beard=.25, jaw=1.02, mood=-.25, nose=1.1, age=1., lip=.8, grey=.75), dict(beard=.10, jaw=1.14, mood=-.2, full=.9, brow=1., tan=SUN), dict(beard=.10, jaw=.90, mood=-.2, nose=1.2, long=.9, full=-.6, age=.3)))
def faces(m, kind):
    """Three men, each with a face of his own, by turns (the letter a)."""
    for i, k in enumerate(PEOPLE[kind]): m.only = f'a:{i + 1}'; somebody(m, f'head{i + 1}', **k)
    m.only = None

def mended_elbow(m, colour=rgb(104, 132, 66)):
    """A neat piece of newer cloth on his left sleeve: China mends with its own, and straight."""
    m.only = PATCH; finds.neatly(m, colour, on='sleeve', at=(-.42, 4.02, 11.95), w=.72, h=.62, bones=W_ARM, up=(0, -1, 0)); m.only = None

PET = V(-2.0, .75, 13.9)                                                                                  # of the bone `pet`, as in skeleton.json: in the upper end of the neck of whoever travels in his pack
DOWN, BEAK = rgb(240, 234, 218), rgb(238, 128, 30)
def goose(m, name='goose'):
    """A live goose that sits across in his pack behind the blanket, her neck on the left: it bends between the pack and the bone `pet`, on which her head is. moves_hat.py says where she looks."""
    def feathers(c):
        c.lay(c.all, DOWN, .9); c.col = c.col * (.93 + .10 * cloud(c.P * V(1, .5, 1), 2.2, 4, 2))[..., None]; c.H += .03 * np.sin(c.P[..., 1] * 11 + 2 * np.sin(c.P[..., 0] * 7)); c.open = .5
    def down(c): c.lay(c.all, DOWN, .9); c.open = .6
    across = about('z', 90); body = turned([(-1.18, 0), (-1.10, .16), (-.82, .30), (-.40, .46), (.10, .52), (.52, .40), (.74, .20), (.80, 0)], 9) * V(1, .92, .98); body[..., 2] += .34 * step(-.55, -1.15, body[..., 0]); m.add(name, body @ across.T + V(-2.12, .06, 11.62), solid('pack'), feathers, fine=.9)          # her tail stands up on the right
    m.add(name + '-neck', pipe([(-2.14, .50, 11.66), (-2.26, .56, 12.25), (-2.24, .64, 12.95), (-2.10, .71, 13.6), (-1.98, .75, 14.14), (-1.93, .75, 14.42)], [.44, .35, .30, .27, .265, .25], 7, up=(1, 0, 0), close=(False, False)), chain(('pack',), ('pet', Z, 12.1, 13.9)), down, fine=1.)
    def head(c): down(c); c.lay(1 - step(.055, .072, np.hypot(c.P[..., 0] + 1.79, c.P[..., 2] - 14.53)), rgb(22, 22, 26), .2); c.lay(step(-1.58, -1.54, c.P[..., 0]), BEAK, .6)
    m.add(name + '-head', turned([(-.36, 0), (-.30, .16), (-.08, .275), (.14, .255), (.30, .175), (.38, .0)], 8) * V(1.2, 1.06, 1.2) + PET + V(.09, 0, .56), solid('pet'), head, fine=1.3)
    m.add(name + '-beak', turned([(-.10, .165), (.10, .145), (.34, .095), (.47, .06), (.50, 0)], 6) * V(1.15, 1.2, .86) @ about('y', 9).T + PET + V(.36, 0, .52), solid('pet'), lambda c: (c.lay(c.all, BEAK, .55), c.lay(.6 * (np.abs(c.LN[..., 2]) < .16) * (c.P[..., 0] > -1.56), BEAK * .55)), fine=1.1)

# ---------------------------------------------------------------- who has it
PATCH, HAT, HELMET, GOOSE = 'c:1/10', 'd:2/28', 'd:3/30', 'g:1/40'
WHAT = {'c': ('patch', 'a mended elbow'), 'd': ('hat', 'the cap that all have', 'a soft hat of his own, which he holds on as he runs', 'a helmet too large for him'), 'g': ('goose', 'a live goose in his pack')}          # for the CHOICES of the Red Guard
WHAT_HELMET = {'d': ('hat', 'what all have', 'a helmet too large for him')}          # and of others, who have both hands full and get the helmet alone
def brings(carries, hat_=True): return ({HAT[:3]: carries + '_hat', HELMET[:3]: carries + '_helmet', GOOSE[:3]: carries + '_goose'} if hat_ else {'d:2': carries + '_helmet'})          # who has it moves so, in place of `carries` (moves_hat.py)
def on_his_head(m, *usual, hat_=True):
    """What everybody has on his head, the parts `usual`, is the first of the letter d from now on; one in 28 has lost it and has the hat, one in 30 the large helmet."""
    for name in usual: m.part(name).only = 'd:1'
    if hat_: m.only = HAT; hat(m)
    m.only = HELMET if hat_ else 'd:2/30'; large_helmet(m); m.only = None
def with_goose(m):
    """She has no room beside a hat, and one joke on a man is enough: only who has the usual cap carries her."""
    m.only = GOOSE; goose(m); m.only = None; m.needs = {**getattr(m, 'needs', {}), GOOSE[0]: 'd:1'}
