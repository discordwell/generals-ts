# What one among many of China's men has besides hat, helmet and goose (china_finds.py), so that among men who are nearly alike one sees the exception: the leek among a Tank Hunter's rockets, the umbrella that a hacker opens over his computer and not over himself, and the eyelids of who sleeps on his feet.
# What they do with it stands in moves_china_more.py, how often somebody has it in models/traits.json5.
from body import *
import finds

# ---------------------------------------------------------------- who gives the orders
# The lead, 2027-01-02, keep it: somebody who gives orders: a high cap with a flat, wide top and a visor, its band in the army's colour, and nothing on it that a real uniform has: no star, no badge, no piping. In the close fur cap that he had he was taken for a man of the GLA with a turban in four looks of six.
def high_cap(m, crown, visor=rgb(20, 21, 20)):
    """A stiff cap: an upright band, over it a crown that leans out on all sides to a flat plate wider than his head, and a black visor low over his eyes."""
    a = np.array(m.DOME); cs = np.cos(np.radians(a)); R = []
    for z, f, b, w, tilt in ((13.52, .80, .86, .80, 0), (13.48, .93, .98, .91, 0), (13.98, .95, 1.00, .93, .02), (14.03, 1.00, 1.05, .98, .03), (14.50, 1.36, 1.32, 1.38, .09), (14.66, 1.45, 1.40, 1.47, .11), (14.74, 1.43, 1.38, 1.45, .11), (14.79, 1.22, 1.18, 1.24, .09), (14.80, .60, .58, .61, .05), (14.80, 0, 0, 0, 0)): P = ring((-.06, 0, 0), f, b, w, w, 2.1, m.DOME); P[:, 2] = z + tilt * cs - .08 * np.clip(-cs, 0, 1) * (z < 13.9); R.append(P)
    def cloth(c):
        c.lay(c.all, crown, .9); drape(c, .012, 1.2, (1, 1, 1)); top = step(c.row(6) - .02, c.row(7), c.u); c.col = c.col * (.95 + .06 * top)[..., None]; seam(c, c.s - c.p.lu * c.row(5), .05, .03, .22)
        c.lay(band(c.row(1) - .01, c.row(3) - .004, c.u, .004), ARMY, .9, .02, team=True)
    m.add('cap', np.array(R), HEAD, cloth, fine=1.3); A = np.radians(np.linspace(-70, 70, 11)); C, S = np.cos(A), np.sin(A); on = np.clip(np.cos(A * 90 / 70), 0, 1) ** .7; N = []
    for o, d_ in ((-.08, .03), (.26, -.09), (.50, -.25), (.49, -.29), (.24, -.15), (-.08, -.04)): N.append(np.stack([-.06 + (.95 + o * on) * C, (.92 + o * on * .35) * S, 13.55 + .05 * C + d_ * on], 1))
    m.add('cap-visor', np.array(N), HEAD, lambda c: (c.lay(c.all, visor, .35), light(c, .25)), loop=False, fine=1.1, inside=(.4, 0, 13.4))
def waist(m, tight=.12):
    """His belt is pulled tight, so that breast and coat stand off from it."""
    for row in m.body.net: row[:, :2] *= 1 - tight * np.exp(-((row[:, 2:] - 8.9) / .50) ** 2)

# ---------------------------------------------------------------- a leek among the rockets
def leek(m, on='spare2'):
    """Where the third spare rocket of a Tank Hunter belongs stands a leek that is just as long: white below, and its green tuft looks out above the red tips and his helmet."""
    m.part(on).only = 'i:1'; m.only = 'i:2/25'; B = solid('pack'); WHITE, PALE, GREEN = rgb(240, 238, 216), rgb(190, 216, 112), rgb(92, 168, 62); foot = V(-1.55, 1.17, 10.95); up = unit(V(-.05, .12, 1)); fan = unit(V(-.55, .84, 0)); away = np.cross(fan, up)
    def stalk(c): c.lay(c.all, WHITE, .6); c.lay(step(12.5, 13.2, c.z), PALE, .6); c.lay(step(13.1, 13.8, c.z), GREEN, .6); c.col = c.col * (.94 + .06 * np.sin(np.arctan2(c.y - 1.3, c.x + 1.6) * 9))[..., None]
    m.add('leek', pipe([foot, foot + up * .9, foot + up * 1.9, foot + up * 2.9], [.34, .36, .33, .30], 8, up=(1, 0, 0), close=(True, False)), B, stalk, fine=1.1)
    def leaf(c): c.lay(c.all, GREEN, .6); c.lay(step(.34, .0, c.u), PALE, .6); c.col = c.col * (1 + .28 * np.exp(-((c.v - .5) / .07) ** 2))[..., None]; c.open = .8
    for i, (a, long_) in enumerate(((-9, 2.0), (2, 2.7), (12, 3.0), (23, 2.7), (33, 2.0))):          # as a leek's do, they lie in one plane, and bend over at their ends
        net = []
        for t in (0, .3, .6, .85, 1.):
            b = math.radians(a + (16 + .5 * abs(a)) * t ** 2.5 * (1 if a > -10 else -1)); p = foot + up * 2.6 + (up * math.cos(b) + fan * math.sin(b)) * long_ * t + away * (.10 * (i % 2) - .05); side = -up * math.sin(b) + fan * math.cos(b); w = .50 * (1 - .80 * max(t - .45, 0) ** 1.6 / .384); net.append([p - side * w, p - away * .12, p + side * w])
        m.add(f'leek-leaf{i}', np.array(net), B, leaf, loop=False, fine=.9, inside=tuple(foot + up * 2.6 - away * 3))
    m.only = None

# ---------------------------------------------------------------- an umbrella for the computer
HUB, GRIP = 6.1, .9                                                                                       # how far up its stick the canopy sits, and where he takes hold of it in his pack
ON_PACK = place((-2.32, 1.15, 8.5), about('x', 24))                                                        # closed, slantwise behind his pack, its handle low on the left
CANOPY = V(-.05, 0, 13.62)                                                                                # where the bone `hat` is at rest: the open canopy hangs on that, 0 where it sits on the stick
PAPER, RIB, RIM = rgb(240, 196, 104), rgb(112, 66, 34), rgb(160, 52, 34)
def umbrella(m, wide=2.95, deep=1.2):
    """Of oiled paper, on a stick of bamboo. Closed it hangs behind his pack (the bone `pet`), and only while he works the canopy is open (`hat`, whose size is 0 in all else that he does)."""
    m.only = 'i:1/12'; B = solid('pet'); on = lambda name, net, paint, **k: m.add(name, move(ON_PACK, np.asarray(net, float)), B, paint, **k)
    def bamboo(c): c.lay(c.all, rgb(206, 172, 108), .6); z = (c.P - ON_PACK[:3, 3]) @ ON_PACK[:3, 2]; c.lay(np.exp(-((z % 1.1 - .55) / .05) ** 2), rgb(132, 92, 48)); c.lay(1 - step(.5, .56, z), rgb(74, 46, 30), .5)
    def furled(c): z = (c.P - ON_PACK[:3, 3]) @ ON_PACK[:3, 2]; c.lay(c.all, PAPER, .6); c.lay(.8 * step(.35, .7, np.abs(c.t * 7 % 1 - .5) * 2), RIB); c.lay(band(3.0, 3.45, z, .03), RIM); c.lay(step(HUB - .28, HUB - .22, z), rgb(66, 42, 30))
    on('umbrella', pipe([(0, 0, 0), (0, 0, 2.6), (0, 0, HUB + .35)], [.13, .11, .10], 6, up=(1, 0, 0), close=(True, True)), bamboo, fine=.8)
    on('umbrella-furled', pipe([(0, 0, 2.7), (0, 0, 3.1), (0, 0, 4.4), (0, 0, HUB - .2), (0, 0, HUB + .05)], [.24, .33, .28, .17, .10], 8, up=(1, 0, 0), close=(False, True)), furled, fine=.9)
    a = np.array(round_(20)); k = np.arange(20) % 2 == 0; rows = []          # ten ribs, between which the paper is drawn in
    for r, z, side in ((0, .06, 1), (.34, -.03, 1), (.68, -.36, 1), (1, -1, 1), (.99, -1.07, 0), (.60, -.44, 0), (0, -.12, 0)): R = r * wide * np.where(k, 1, 1 - .06 * r); rows.append(np.stack([R * np.cos(np.radians(a)), R * np.sin(np.radians(a)), np.broadcast_to(z * deep, a.shape) * np.where(k, 1, 1 - .10 * r * r)], 1))
    def paper(c):
        q = c.P - CANOPY; r = np.hypot(q[..., 0], q[..., 1]) / wide; turn = np.degrees(np.arctan2(q[..., 1], q[..., 0])) % 36; rib = np.minimum(turn, 36 - turn) / 57.3 * r * wide; above = 1 - step(c.row(3) + .01, c.row(3) + .02, c.u)
        c.lay(c.all, PAPER, .55); c.col = c.col * (1.04 - .14 * r + .10 * cloud(c.P, .9, 9, 2))[..., None]; c.lay(band(.80, .93, r, .01) * (.35 + .65 * above), RIM, .55); c.lay(.85 * step(.075, .045, rib) * step(.08, .12, r), RIB, .6); c.lay(1 - step(.10, .12, r), rgb(66, 42, 30), .6); c.col = c.col * (1 - .35 * (1 - above))[..., None]; c.open = .9
    m.add('umbrella-open', np.array(rows) + CANOPY, solid('hat'), paper, fine=.8, flat=3, inside=tuple(CANOPY + V(0, 0, -.35))); m.only = None

# ---------------------------------------------------------------- asleep on his feet
def eyelids(m, head='head1'):
    """Shut eyes, for who sleeps while he stands: on the bone `sway3`, which moves_china_more.py lays upon his face while he sleeps and lets vanish when he starts up."""
    m.only = 's:1/25'; S = m.look['skin']
    def lid(c): c.lay(c.all, S * V(.98, .90, .84), .7); c.lay(1 - step(.20, .30, c.u), rgb(40, 28, 24), .6); c.open = .8
    m.add('eyelids', finds.patch(m.part(head), (.5, .30, 13.325), .40, .19, 3, 5, lambda x, y: .022), solid('sway3'), lid, loop=False, both=True, fine=2.2, inside=(0, 0, 13.3)); m.only = None
