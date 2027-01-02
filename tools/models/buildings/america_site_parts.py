# What America's building sites are made of (america_site.py says where it stands): a pale scaffold of steel, a fence of wire with lamps, what lies ready, a tower crane. All of it takes its look from one picture of 256 points, which lies beside the files and is on the graphics card once for all sites.
#
# A site is a `Site`: a Building whose pieces are not painted one by one. Each call names a row of the picture (ROWS) and lays its faces on it. Site(.., snow=True): the same in winter, with a picture of its own (WINTER says where snow lies on each row), heaps of it on all that is level, and icicles.
# rods, flats, beam, box, tube, net, sides shapes on a row of the picture: round bars, flat ones with hard edges
# stars                                    the crosses in the fields of a scaffold, with a knot where the bars meet
# b.turned(angle)                          how the game turns the building: which sides of it lie in the sun (TONES), and which way a fence runs across the screen
# snowcap, icicles                         snow on a beam and what hangs from it, only where b.snow is set
# fence, lamp, scaffold, crane             what stands there
# container, pipes, tubes_, girders, lumber, generator, tanker, goods, crate, blocks, foot      what lies ready, each at (x, y, turned by so many degrees)
# b.waits = {part: matrix}                   where a part lies before the game moves it. All is made as it stands in the end, and goes there when it is done (`rest` is the word of strategy_parts.py for it, which comes along with the strategy center's plate and would do it a second time)
# b.hang = part, (x, y, z)                  the part that the shadow goes along with, and where its bone is in the end
import io
from buildings import kit as toolbox
from buildings.kit import *

PALE, SEA, MUD, RED, WOOL, BRICK = rgb(206, 210, 200), rgb(50, 118, 142), rgb(104, 102, 66), rgb(114, 76, 66), rgb(240, 230, 212), rgb(206, 196, 164)
GREEN_, BOARD, WET = rgb(58, 84, 88), rgb(250, 228, 176), rgb(212, 206, 194)
LIGHT = unit(V(.25, -.3, .92))
def dice(*q, seed=3): return chance(*(np.ravel(k) for k in q), seed=seed).reshape(np.shape(q[0]))          # a chance of its own for each of these whole numbers

# ---------------------------------------------------------------- the picture
class Row:
    """One row of the picture while it is painted. u: along it, v: up, both in units, high of them across; it goes on and on along u, `along` units a turn. n(size, seed): clouds that do so too."""
    def __init__(c, points, along, high): c.along, c.high = along, high; c.v, c.u = np.meshgrid((np.arange(points) + .5) / points * high, (np.arange(POINTS) + .5) / POINTS * along, indexing='ij'); c.col = np.zeros((*c.u.shape, 3)); c.glow, c.lies, c.rough, c.h = c.col * 0, c.u * 0 + .5, c.u * 0 + .8, c.v / high
    def n(c, size, seed=1, wide=1., k=3): a = c.u / c.along * 2 * np.pi; r = c.along / 2 / np.pi; return cloud(np.stack([np.cos(a) * r, np.sin(a) * r, c.v * wide], -1).reshape(-1, 3), size, seed, k).reshape(c.u.shape)
    def lay(c, k, colour): c.col = mix(c.col, np.broadcast_to(colour, c.col.shape), np.broadcast_to(k, c.u.shape)) if np.ndim(k) else c.col * (1 - k) + np.asarray(colour) * k
    def times(c, k): c.col = c.col * np.asarray(k)[..., None]
    def line(c, way, at, dark, wide, gap=None): d = np.abs(way - at) if gap is None else np.abs((way - at + gap / 2) % gap - gap / 2); c.times(1 - dark * np.exp(-(d / wide) ** 2))
def bar(base, plates=.07, rust=.0, lit=.0):
    """Of a rod or beam: dark below, light above, a plate where it is bolted to the next. lit: how much of the lamps' light lies on it by night, when the sites are lit from all corners"""
    def paint(c): c.lay(1., base); c.times(.74 + .34 * step(.1, .9, c.h)); c.times(.94 + .12 * c.n(.5, 3)); near = c.u % c.bay / c.bay; near = np.minimum(near, 1 - near); c.times(1 + .1 * step(plates + .01, plates, near)); c.times(1 - .3 * np.exp(-((near - plates - .012) / .012) ** 2)); c.lay(rust * step(.55, .75, c.n(.6, 9)), RUST); c.lies = .04 + .34 * step(.7, .95, c.h); c.glow = np.clip(c.col, 0, 1) * lit
    return paint
def girder(base, web=True, lit=.0, rust=.12):
    """A flat side of a beam of the scaffold. web: the hollow one between its two flanges, dark below the upper one; else the back of a flange, pale, with a hard edge. In the cold light of winter it is greyer, or its posts are brown between white beams"""
    def paint(c):
        c.lay(1., base * (V(.86, .98, 1.12) if c.cold else 1)); c.times(.95 + .1 * c.n(.3, 3)); edge = np.minimum(c.h, 1 - c.h); c.lies = c.u * 0 + (.03 if web else .12)
        if web: c.times(1.06 - .4 * step(.17, .25, edge)); c.times(1 - .3 * np.exp(-((c.h - .7) / .08) ** 2))
        else: c.times(1.04 - .26 * step(.16, .04, edge))
        c.lay(rust * (.4 if c.cold else 1) * step(.56, .74, c.n(.45, 9)), RUST * 1.1); c.glow = np.clip(c.col, 0, 1) * lit
    return paint
def rusty(c): bar(rgb(148, 82, 64), .0, .35)(c); c.times(1 - .68 * step(.3, .1, c.h)); c.lies = c.lies * .3          # its lowest part is the dark hollow of a girder
def rusted(c, k, much=.75): c.lay(much * k, rgb(132, 74, 50)); c.lay(.5 * k * step(.45, .7, c.n(.9, 15)), rgb(92, 56, 44))
def sheet(base, pitch=1.6, top=False):
    """Waved sheet steel of a container: standing waves, its foot dirty"""
    def paint(c):
        c.lay(1., base); c.times(.86 + .22 * ridges(c.u, pitch)); c.times(.92 + .16 * c.n(.12, 4)); c.lay(.5 * step(.6, .78, c.n(.3, 6)), base * .6 + RUST * .3); c.lies = c.u * 0 + (.35 if top else .03)
        if not top: c.times(.66 + .4 * step(0, .55, c.h)); c.line(c.v, c.high - .5, -.2, .5); rusted(c, step(.55, .7, c.n(.5, 23, .25) + .22 * step(.3, .0, c.h) + .12 * step(.8, 1., c.h)), .6); k = band(32.6, 35.4, c.u, .3) * band(.14, .86, c.h, .04); c.lay(.85 * k, rgb(176, 112, 98)); c.lay(.8 * k * step(.46, .58, c.n(.8, 27)), rgb(222, 200, 180)); k = np.max([step(.9, .5, np.hypot(c.u - u, c.v - v)) for u in (1.1, 37) for v in (.9, 10.2)], 0); c.lay(k, rgb(196, 190, 162))          # a plate that has lost its paint beside the door, and pale castings at the corners
        else: rusted(c, step(.6, .72, c.n(.35, 25)), .4)
    return paint
def timber(wide=1.2, base=BOARD):
    """Four pale boards, the uppermost the brightest; they want to stand out from sand"""
    return lambda c: (c.lay(1., base), c.times(np.array((.9, 1., .84, 1.1))[np.minimum(np.floor(c.v / wide), 3).astype(int)]), c.times(.92 + .16 * c.n(.5, 2, 5)), c.lay(.3 * step(.58, .7, c.n(.3, 8, 4)), rgb(214, 150, 92)), c.line(c.v, 0, .5, .16, wide), setattr(c, 'lies', c.u * 0))
def side(c): c.lay(1., CONCRETE * .8); c.times(.9 + .2 * c.n(.3, 3)); c.line(c.u, 0, .3, .3, 12)
def wet(c): c.lay(1., WET); c.times(.72 + .36 * c.h); c.times(.93 + .14 * c.n(.3, 3)); c.line(c.u, c.along / 2, .14, .2); near = np.minimum(c.u, c.along - c.u); c.times(1 - .2 * np.exp(-((near - 1.5) / .25) ** 2)); c.lies = .04 + .15 * step(.7, .95, c.h)
def olive(c): c.lay(1., MUD * 1.1); c.times(.62 + .48 * step(0, .8, c.h)); c.times(.92 + .16 * c.n(.3, 3)); panel_ = np.abs((c.u + 1.2) % 4.6 - 2.3); on = band(1.6, c.high - 1.8, c.v, .2) * step(1.9, 1.7, panel_); c.times(1 - .45 * on * step(.35, .8, ridges(c.v, 1.25))); c.line(c.u + 1.2, 0, .35, .12, 4.6); c.lies = c.u * 0 + .1
def wool(c): c.lay(1., WOOL); c.times(.68 + .38 * step(0, .75, c.h)); c.times(.92 + .16 * c.n(.25, 3)); c.line(c.u, 0, .3, .22, 4.5); c.line(c.u + .5, 0, -.12, .25, 4.5); c.lies = .04 + .12 * step(.75, .97, c.h)
def cloth_(c): c.lay(1., rgb(214, 198, 168)); k = c.n(.16, 11, 1., 2); c.lay(.92 * step(.47, .55, k), rgb(142, 92, 58)); c.times(.84 + .3 * c.n(.5, 4)); c.times(.8 + .24 * step(0, .5, c.h)); c.lies = c.u * 0 + .25
def stones(c): row = np.floor(c.v / 1.6); c.lay(1., BRICK); c.times(.84 + .26 * dice(np.floor(c.u / 3.2 + .5 * (row % 2)) % (c.along / 3.2), row)); c.line(c.v, 0, .4, .14, 1.6); c.line(c.u + 1.6 * (row % 2), 0, .4, .14, 3.2); c.times(.82 + .26 * step(0, .5, c.h)); c.lies = c.u * 0 + .12
def things(c):
    """Patches beside each other, each seen whole: (from, to) in points along the row"""
    x = c.u / c.along * POINTS; h = c.h; c.lay(1., IRON)
    def patch(name, paint): a, e = PATCHES[name]; on = (x >= a) & (x < e); s = np.clip((x - a) / (e - a), 0, 1); paint(on, s)
    def case(on, s):                                                     # a crate that has been about: dark stains, edges worn down to the pale wood
        edge = np.minimum(np.minimum(s, 1 - s), np.minimum(h, 1 - h)); c.lay(on * 1., rgb(164, 117, 104)); c.times(1 - on * .2 * step(.55, .9, ridges(s, .2))); c.times(1 - on * .34 * step(.45, .75, c.n(.24, 7))); c.times(1 + on * (.2 * (h - .5))); c.times(1 - on * .55 * np.exp(-((edge - .14) / .025) ** 2)); worn = step(.12, .07, edge); c.lay(on * worn * .7, rgb(158, 114, 96)); c.lay(on * worn * .8 * step(.48, .62, c.n(.7, 19)), rgb(214, 180, 150)); c.lay(on * step(.66, .74, c.n(.9, 29)) * .4, rgb(196, 156, 130)); c.lay(on * band(.66, .84, s, .02) * band(.2, .36, h, .03), rgb(220, 196, 158)); c.lies = np.where(on, .1, c.lies)
    def doors(on, s):                                                    # the end of a container: two leaves, a pale bar on each side of each, a handle across, rust that runs from them
        pale = rgb(222, 226, 206); edge = np.minimum(np.minimum(s, 1 - s), np.minimum(h, 1 - h)); c.lay(on * 1., SEA * 1.15); c.times(1 + on * (-.25 + .35 * step(0, .6, h))); c.lay(on * .8 * step(.52, .66, c.n(.6, 15) + .2 * step(.45, .05, h)), rgb(140, 82, 56)); c.times(1 - on * .6 * np.exp(-((s - .5) / .025) ** 2))
        [c.lay(on * step(.034, .022, np.abs(s - q)) * band(.07, .93, h, .02), pale) for q in (.17, .37, .63, .83)]; [c.lay(on * band(a, e, s, .01) * band(.4, .47, h, .015), pale) for a, e in ((.15, .44), (.56, .85))]; [c.lay(on * band(a, e, s, .01) * band(.62, .78, h, .015), pale * .96) for a, e in ((.21, .33), (.67, .79))]; c.lay(on * step(.055, .03, edge), SEA * .62); c.lay(on * (np.maximum(np.minimum(s, 1 - s), np.minimum(h, 1 - h)) < .09), pale * .86); c.lies = np.where(on, 0, c.lies)
    def grille(on, s): c.lay(on * 1., rgb(56, 54, 50)); c.times(1 + on * (.5 * step(.5, .9, ridges(h, .2)) - .15)); edge = np.minimum(np.minimum(s, 1 - s), np.minimum(h, 1 - h)); c.lay(on * step(.1, .07, edge), rgb(150, 142, 122)); c.lies = np.where(on, 0, c.lies)
    def cabin(on, s): c.lay(on * 1., rgb(196, 186, 162)); c.times(1 + on * (-.25 + .3 * h)); win = on * band(.16, .84, s, .03) * band(.5, .86, h, .03); c.lay(win, rgb(52, 66, 74)); c.glow = c.glow + (win * .45)[..., None] * LAMP; c.times(1 - on * .4 * band(.15, .85, s, .03) * band(.12, .38, h, .03) * step(.4, .8, ridges(h, .09))); c.lies = np.where(on, .1, c.lies)
    def lamp_(on, s): c.lay(on * 1., rgb(246, 240, 218)); edge = np.minimum(np.minimum(s, 1 - s), np.minimum(h, 1 - h)); c.lay(on * step(.14, .1, edge), rgb(120, 120, 112)); c.glow = c.glow + (on * step(.1, .16, edge))[..., None] * rgb(255, 236, 190); c.lies = np.where(on, 0, c.lies)
    def dark(on, s): c.lay(on * 1., DARK * .8); c.lies = np.where(on, 0, c.lies)
    def stripes(on, s): k = step(.45, .55, np.abs((s * 2 + h) % 1 - .5) * 2); c.lay(on * 1., rgb(232, 188, 40)); c.lay(on * k, DARK); c.lies = np.where(on, .1, c.lies)
    def plate_(on, s): edge = np.minimum(np.minimum(s, 1 - s), np.minimum(h, 1 - h)); c.lay(on * 1., STEEL); c.times(1 - on * .5 * step(.12, .04, edge)); bolt = np.hypot(np.abs(s - .5) - .24, np.abs(h - .5) - .24); c.times(1 - on * .5 * step(.085, .045, bolt)); c.lies = np.where(on, .05, c.lies); c.glow = c.glow + (on * .27)[..., None] * c.col
    def white(on, s): c.lay(on * 1., SNOW * .97); c.lies = np.where(on, .5, c.lies); c.glow = c.glow + (on * .3)[..., None] * SNOW          # snow on the beams, which the lamps light by night; that on the ground and on what lies there is as dark as the ground
    for name, paint in (('case', case), ('doors', doors), ('grille', grille), ('cabin', cabin), ('lamp', lamp_), ('dark', dark), ('stripes', stripes), ('plate', plate_), ('white', white)): patch(name, paint)
PATCHES = dict(case=(0, 40), doors=(44, 80), grille=(84, 112), cabin=(116, 144), lamp=(150, 170), dark=(174, 194), stripes=(198, 212), white=(216, 226), plate=(230, 254))

POINTS = 256
STEEL, SHADE, DIM = rgb(206, 224, 224), rgb(158, 164, 162), rgb(144, 138, 130)
# name: (points high, units a turn is long, or one bay of a bar, units it is high, its paint)
ROWS = dict(black=(6, 9., .5, bar(rgb(44, 44, 44), 0)), crane=(12, 5.2, 1., bar(GREEN_, .1, .25, .7)), sea=(12, 19.8, 4.2, lambda c: (bar(SEA * .92, 0, .3)(c), c.times(.94 + .1 * step(0, .5, c.h)))), corr=(26, 38.4, 11.1, sheet(SEA * 1.05)), lid=(12, 38.4, 11.1, sheet(SEA * 1.2, top=True)), olive=(18, 18.4, 11., olive), red=(10, 19.6, 3.1, rusty), things=(24, 256, 24, things),
            web=(12, 128., 1.3, girder(STEEL, lit=.27)), steel=(8, 128., 1.5, girder(STEEL, False, .27)), shade=(8, 128., 1.5, girder(SHADE, False, .36, .25)), board=(14, 19.2, 4.8, timber()), stones=(16, 32., 6.4, stones), cloth=(14, 24., 11., cloth_), slab=(6, 48., 2.5, side), dimweb=(12, 128., 1.3, girder(DIM, lit=.5, rust=.25)), dim=(8, 128., 1.5, girder(DIM, False, .5, .25)), post=(12, 13.5, 1., bar(PALE * .97)), wool=(14, 18., 12., wool), wet=(12, 19., 6., wet))
TONES = dict(steel=('steel', 'shade', 'shade'), web=('web', 'dimweb', 'dimweb'))         # of a bar of steel: the row for what looks at the sun, for what looks away from it, and for what looks up. As people know it: pale posts, grey beams, and one sees which way the light falls
BAYS = dict(crane=4, post=2)                                             # so many bays of a bar lie side by side in its row, no two alike
def places():
    y, out = 0, {}
    for name, (n, along, high, _) in ROWS.items(): k = BAYS.get(name, 1); out[name] = (y, n, along * k, high, along); y += n
    assert y <= POINTS, y; y, n, *more = out['board']; out |= dict(pale=out['steel'], batten=(y + n - 4, 4, *more)); y, n, along, *more = out['lid']; return out | dict(snow=(y, n // 2, along, *more), crust=(y + n // 2, n // 2, 4 * along, *more))          # in winter the row of the lid is two: deep snow, and the back of a beam with snow in lumps on it
AT = places()
# In winter. name: where its snow begins (0 its foot, 1 its upper edge), how ragged that line is, and how large its lumps are (the smaller the number the larger)
WINTER = dict(black=(.8, .3, .5), crane=(.73, 2.2, .2), sea=(.8, .35, .3), corr=(.9, .1, .3), olive=(.86, .14, .35), red=(.66, .3, .4), things=(.87, .12, 1.), web=(.74, .7, .5), steel=(.92, .7, .5), shade=(.92, .6, .5), board=(.8, .25, .4), stones=(.84, .2, .4), cloth=(.8, .25, .25), slab=(.7, .5, .2), dimweb=(.74, .7, .5), dim=(.92, .6, .5), post=(.72, .5, .4), wool=(.8, .2, .22), wet=(.72, .25, .25))
SNOW = rgb(236, 241, 248)
def winter(c, name):
    """Snow on a row of the picture, when all else of it is painted. `lid` is `snow` and `crust` then"""
    if name == 'lid': c.lay(1., SNOW); c.times(.9 + .14 * c.n(.16, 31)); h = c.h * 2 % 1; c.times(1 - .1 * step(.2, 0, np.minimum(h, 1 - h))); bare = (c.h > .5) * step(.47, .53, c.n(1.3, 17) + .3 * np.abs(h - .5) - .03); c.lay(bare, STEEL * (.98 - .24 * step(.3, .05, np.minimum(h, 1 - h)))[..., None]); c.lies = c.u * 0 + .5; c.glow = np.where((c.h > .5)[..., None], c.col * .36, 0); return
    low, rough, size = WINTER[name]; k = step(-.05, .05, c.h + 3 * rough * (c.n(size, 31, 1., 2) - .5) - low) if name != 'crane' else step(-.16, .16, c.h + rough * (c.n(size, 31, .8, 2) - .5) + .4 * (c.n(.8, 7) - .5) - low); shine = c.glow.max() > 0 and name != 'things'
    if name == 'things': k = k * np.any([(c.u >= PATCHES[q][0]) & (c.u < PATCHES[q][1]) for q in ('case', 'doors', 'grille', 'cabin', 'stripes')], 0) + np.where(np.abs(c.u - np.mean(PATCHES['plate'])) <= 12, step(.5, .62, c.h + .8 * (c.n(.12, 5) - .5)), 0)
    c.lay(.96 * k, SNOW * (.84 + .16 * step(low - .1, 1., c.h))[..., None]); c.lies = np.maximum(c.lies, .4 * k)
    if shine: c.glow = mix(c.glow, SNOW * .32, k)
    if name == 'post': c.glow = c.col * .14
@functools.cache
def picture(snow=False):
    colour, facts, glow = np.zeros((POINTS, POINTS, 4)), np.zeros((POINTS, POINTS, 4)), np.zeros((POINTS, POINTS, 3)); facts[..., 1], facts[..., 3] = .8, 1
    for name in ROWS: y, n, along, high, bay = AT[name]; c = Row(n, along, high); c.bay, c.cold = bay, snow; ROWS[name][3](c); snow and winter(c, name); colour[y:y + n, :, :3] = np.clip(c.col, 0, 1); facts[y:y + n, :, 0], facts[y:y + n, :, 1] = np.clip(c.lies, 0, 1), c.rough; glow[y:y + n] = np.clip(c.glow, 0, 1)
    return colour, facts.reshape(128, 2, 128, 2, 4).mean((1, 3)), glow
# The wire: fine and grey. In winter its picture has two halves, one above the other: below the whole height of the fence, close and dark, with snow along its foot and its rail; above the icicles, which hang from v = 1
NET, FENCE, HANGS = dict(mesh=3, thick=.09, colour=rgb(188, 198, 188)), 16.5, 6.
TALL = 16.8                                                              # units that the picture of the wire is high: its meshes are more than twice as high as wide, as the original's. Square ones turn into a blind of level slats on a side that runs away from the eye
def daywire(n=128, mesh=3, thick=.1, colour=None):
    """Chain link for a side that climbs to the right across the screen: the wires that lie nearly level there come out broad and the steep ones thin, so those are thinner and these thicker. For the other sides it is laid on mirrored"""
    y, x = (np.mgrid[:n, :n] + .5) / n * mesh; level, steep = (np.abs((q + .5) % 1 - .5) / math.sqrt(2) for q in (x + y, x - y)); k = lambda d, t: step(t * 1.6, t * .4, d); return np.dstack([np.broadcast_to(colour, (n, n, 3)) * (1 - .25 * step(0, thick, np.minimum(level, steep)))[..., None], np.maximum(k(level, thick * .8), k(steep, thick * 1.2))])
def winterwire(n=128):
    """(points up, points along, 4), the lowest row first"""
    u, v = (np.arange(n) + .5) / n, ((np.arange(n) + .5) / n)[:, None]; round_ = lambda up, size, seed: cloud(np.stack(np.broadcast_arrays(np.cos(u * 2 * np.pi) * WIRE / 2 / np.pi, np.sin(u * 2 * np.pi) * WIRE / 2 / np.pi, v * up), -1).reshape(-1, 3), size, seed, 2).reshape(n, n)
    low = np.tile(wire(2 * n, 4, .125, rgb(134, 132, 126)), (2, 1, 1)).reshape(n, 4, n, 2, 4).mean((1, 3)); foot = np.maximum(step(0, .03, v - .955 - .1 * (round_(FENCE, .5, 3) - .5)), step(0, .03, .04 + .16 * (round_(FENCE, .3, 5) - .5) - v))
    low[..., :3] = mix(low[..., :3], SNOW * .95, np.maximum(foot, .55 * step(.55, .68, round_(FENCE, .45, 9)))); low[..., 3] = np.maximum(low[..., 3], foot)
    g = np.random.default_rng(11); deep = (1 - v) * HANGS; thick = 1.1 + 1.8 * (round_(0, .55, 21) - .3)          # a crust with an uneven edge, and out of it seven icicles, no two as long
    for k in range(7): at, long, wide = (k + g.uniform(-.25, .25)) / 7, g.uniform(1.8, 5.5), g.uniform(.5, .95); thick = np.maximum(thick, long * np.clip(1 - ((np.abs((u - at + .5) % 1 - .5) * WIRE) / wide) ** 2, 0, 1) ** .8)
    return np.concatenate([low, np.dstack([SNOW * ((1 - .5 * step(.75, 0, thick - deep)) * (1 - .1 * step(0, 3, deep)))[..., None] * V(.98, 1., 1.02), step(-.12, .12, thick - deep)])])

# ---------------------------------------------------------------- shapes on it
class Site(Building):
    def __init__(b, state, hidden=(), keep=(), snow=False): super().__init__(men.plain(PALE), 'whole', hidden=hidden, keep=keep); b.rows, b.waits, b.hang, b.snow = {}, {}, None, snow; b.wiring = NET; b.turned(-45)
    def turned(b, angle):
        """By how many degrees the game turns the building when one sets it down: from that, which of its sides the sun sees, and which way a fence runs across the screen"""
        a = math.radians(angle); b.screen = np.array([(math.cos(a), -math.sin(a), 0), (math.sin(a), math.cos(a), 0), (0, 0, 1.)]); b.sun = b.screen.T @ V(.7071, -.7071, 0)
    def toned(b, row, n):
        """(row, which of the faces with these normals lie on it)"""
        if row not in TONES: return [(row, np.ones(len(n), bool))]
        up = n[:, 2] > .7; lit = ~up & (n @ b.sun > .3); return [(r, k) for r, k in zip(TONES[row], (lit, ~up & ~lit, up)) if k.any()]
    def faces(b, row, at, normal, uv, tri):
        """Corners with normals, uv: along the row in units (a patch: 0 to 1 over it), and 0 to 1 up it"""
        at, normal, uv, tri = (np.asarray(q, float) for q in (at, normal, uv, tri)); tri = tri.astype(int); g = np.cross(at[tri[:, 1]] - at[tri[:, 0]], at[tri[:, 2]] - at[tri[:, 0]]); tri = np.where(((g * normal[tri].sum(1)).sum(1) < 0)[:, None], tri[:, ::-1], tri)
        y, n, along, *_ = AT[row if row in AT else 'things']; u = uv[:, 0] / along if row in AT else (PATCHES[row][0] + .7 + uv[:, 0] * (PATCHES[row][1] - PATCHES[row][0] - 1.4)) / POINTS; b.rows.setdefault(b.part, []).append((v_lean(b.lean, at), unit(normal @ b.lean[:3, :3].T), np.c_[u, (y + .8 + np.clip(uv[:, 1], 0, 1) * (n - 1.6)) / POINTS], tri))
    def rods(b, ends, r=.4, row='steel', n=4, turns=1, close=False, at=None, wide=None):
        """Bars from a to e, r: half as thick as they are. Their corners are round to the light; what looks up is pale, what looks down dark. turns: how often the row goes along each. wide: where they are wider than high, half of that"""
        if not ends: return
        A, E = (np.array([q[i] for q in ends], float) for i in (0, 1)); d = unit(E - A); side = np.cross(d, V(0, 0, 1)); flat = np.linalg.norm(side, axis=1) < .05; side[flat] = np.cross(d[flat], V(0, 1., 0)); side = unit(side); up = np.cross(side, d); a = (np.arange(n) + .5) * 2 * np.pi / n + (np.pi / 6 if n == 3 else 0)
        N = np.cos(a)[None, :, None] * side[:, None] + np.sin(a)[None, :, None] * up[:, None]; R = r / math.cos(np.pi / n) if n > 3 else r * 1.5; off = N * R if wide is None else np.cos(a)[None, :, None] * side[:, None] * wide * 1.414 + np.sin(a)[None, :, None] * up[:, None] * r * 1.414; P = np.stack([q[:, None] + off for q in (A, E)], 1); m = len(A); M = b.lean if at is None else b.lean @ at; v = .5 + .48 * (N @ M[:3, :3].T @ LIGHT); bay = AT[row][4]; u = bay * (np.arange(m) * 5 % BAYS.get(row, 1))[:, None] + np.stack([np.zeros(m), np.full(m, turns * bay)], 1)
        uv = np.stack([np.broadcast_to(u[:, :, None], (m, 2, n)), np.broadcast_to(v[:, None], (m, 2, n))], -1); j = np.arange(n); k = (j + 1) % n; one = np.r_[np.c_[j, n + j, n + k], np.c_[j, n + k, k]]
        if close: one = np.r_[one, [(n, n + i + 1, n + i) for i in range(1, n - 1)], [(0, i, i + 1) for i in range(1, n - 1)]]
        tri = (one[None] + np.arange(m)[:, None, None] * 2 * n).reshape(-1, 3); held = b.lean; b.lean = M; q = np.broadcast_to(N[:, None], P.shape).reshape(-1, 3); P = P.reshape(-1, 3)
        y, rows, along, *_ = AT[row]; b.rows.setdefault(b.part, []).append((v_lean(M, P), unit(q @ M[:3, :3].T), np.c_[uv[..., 0].ravel() / along, (y + .8 + np.clip(uv[..., 1].ravel(), 0, 1) * (rows - 1.6)) / POINTS], tri if np.linalg.det(M[:3, :3]) > 0 else tri[:, ::-1])); b.lean = held
    def flats(b, ends, out, wide, deep, rows=('steel', 'web'), under=True, narrow=True):
        """Bars with flat sides and hard edges, from a to e. out: where their broad sides look (one for all, or one for each), `wide` across; the narrow ones are `deep`. rows: of the broad ones, of the narrow ones. under: their lower broad side is there too. narrow: and the narrow ones"""
        if not ends: return
        A, E = (np.array([q[i] for q in ends], float) for i in (0, 1)); d = unit(E - A); out = np.broadcast_to(out, A.shape).astype(float); side = np.cross(d, out); long = np.linalg.norm(E - A, axis=1); begin = dice((A @ V(3.1, 5.3, 2.3)).round(), seed=5)
        for n, far, t, half, row in ((out, deep / 2, side, wide / 2, rows[0]), *(((side, wide / 2, out, deep / 2, rows[1]), (-side, wide / 2, out, deep / 2, rows[1])) if narrow else ()), *([(-out, deep / 2, side, wide / 2, rows[0])] if under else [])):
            for row, some in b.toned(row, n):
                m, l = some.sum(), long[some]; P = np.stack([q[some] + n[some] * far + t[some] * half * k for q in (A, E) for k in (-1, 1)], 1).reshape(-1, 3); u = begin[some] * np.maximum(AT[row][2] - l, 0) if row in AT else 0 * l; u = np.stack([u, u, u + l, u + l] if row in AT else [u, u, u + 1, u + 1], 1).ravel(); b.faces(row, P, np.repeat(n[some], 4, 0), np.c_[u, np.tile((0, 1), 2 * m)], (np.array([(0, 1, 3), (0, 3, 2)]) + np.arange(m)[:, None, None] * 4).reshape(-1, 3))
    def stars(b, fields, out, wide, knot, rows=('steel', 'plate'), both=False, rays=False):
        """Two thin bars across each field and a plate where they meet: what one knows this scaffold by. fields: four corners each, one after the other round it. out: where they look. both: they are seen from behind too. rays: two more through the middle of its sides. On a roof they are as bright as the posts: to the light they look at the sun"""
        if not fields: return
        since = len(b.rows.get(b.part, ()))
        F = np.array(fields, float); mid = lambda i, j: (F[:, i] + F[:, j]) / 2; ends = [*zip(F[:, 0], F[:, 2]), *zip(F[:, 1], F[:, 3]), *([*zip(mid(0, 1), mid(2, 3)), *zip(mid(1, 2), mid(3, 0))] if rays else [])]; b.flats(ends, out, wide, .1, (rows[0],) * 2, under=both, narrow=False)
        for f in F: m = f.mean(0); u = unit(f[1] - f[0]) * knot; v = unit(f[3] - f[0]) * knot; n = unit(np.cross(u, v)); s = 1 if n @ out > 0 else -1; [b.quad(b.plated(rows[1], n * s * k), [m - u - v + n * s * k * .12, m + u - v + n * s * k * .12, m + u + v + n * s * k * .12, m - u + v + n * s * k * .12], flip=s * k < 0) for k in ((1, -1) if both else (1,))]
        if out[2] > .7: new = b.rows[b.part][since:]; b.rows[b.part][since:] = [(at, 0 * no + unit(V(0, 0, .5) + b.sun * .87), *more) for at, no, *more in new]
    def plated(b, row, n): return 'shade' if row == 'plate' and abs(n[2]) < .7 and n @ b.sun < .3 else row          # a plate with its bolts, in the sun or out of it
    def snowcap(b, ends, wide, high=.5):
        """Snow on level beams, in lumps with gaps between them: ends lie on their upper edge"""
        if not b.snow: return
        lumps, g = [], np.random.default_rng(len(ends))
        for a, e in ends:
            a, e = V(*a), V(*e); long, u = np.linalg.norm(e - a), g.uniform(0, 2)
            while u < long - 1: n = min(g.uniform(14, 34), long - u); lumps.append((a + (e - a) * u / long, a + (e - a) * (u + n) / long)); u += n + g.uniform(.8, 3.2)
        if lumps: a, e = (np.array([q[i] for q in lumps], float) + (0, 0, high / 2 - .05) for i in (0, 1)); b.flats(list(zip(a, e)), V(0, 0, 1), wide, high, ('white', 'white'), under=False)
    def icicles(b, ends, out, long=1., both=True):
        """What hangs from level beams at their side `out`, from a to e, along their upper edge. long: 1 is up to 5.5 units. both: seen from behind as well"""
        if not b.snow: return
        for k, (a, e) in enumerate(ends):
            a, e = V(*a) + out, V(*e) + out; way = np.linalg.norm(e - a); u = float(dice(np.array([a @ V(3.1, 5.3, 2.3)]).round(), seed=8)[0]); drop = V(0, 0, -HANGS * long) + out * .12
            for p, q, r, t in ((a, e, u, u + way / WIRE / long), (e, a, u + way / WIRE / long, u))[:1 + both]: b.wires.append((b.part, v_lean(b.lean, np.array([[p + drop, q + drop], [p, q]])), unit(b.lean[:3, :3] @ (np.cross(q - p, V(0, 0, 1)) / way + V(0, 0, .6))), np.array([[(r, .504), (t, .504)], [(r, .996), (t, .996)]])))
    def topped(b, x, y, z, high=None):
        """Snow on a level top: it falls off towards the edges"""
        h = high or min(.25 + .07 * min(x[1] - x[0], y[1] - y[0]), .95); w = min(1.8 * h, .3 * (x[1] - x[0]), .3 * (y[1] - y[0])); lo, hi = area_(x[0] - .12, x[1] + .12, y[0] - .12, y[1] + .12), area_(x[0] + w, x[1] - w, y[0] + w, y[1] - w)
        for i in range(4): j = (i + 1) % 4; b.quad('snow', [(*lo[i], z - .05), (*lo[j], z - .05), (*hi[j], z + h), (*hi[i], z + h)], v=(.0, .4))
        b.quad('snow', [(*q, z + h) for q in (hi if x[1] - x[0] >= y[1] - y[0] else hi[1:] + hi[:1])], v=(.1, .9))
    def quad(b, row, P, turn=None, v=(0, 1), flip=False):
        """A flat face, P its four corners: along its foot, then back along its top. turn: units along the row, or what is measured"""
        P = np.array(P, float); long = np.linalg.norm(P[1] - P[0]); u = (0, 1) if row in PATCHES else (0, long if turn is None else turn); n = unit(np.cross(P[1] - P[0], P[3] - P[0])); b.faces(row, P, np.tile(-n if flip else n, (4, 1)), [(u[0], v[0]), (u[1], v[0]), (u[1], v[1]), (u[0], v[1])], [(0, 1, 2), (0, 2, 3)])
    def box(b, x, y, z, side, top=None, ends=None, at=None, lean=0., below=False):
        """Upright walls from the row `side` (ends: those at both ends of x), `top` on it. lean: so much smaller above"""
        (x0, x1), (y0, y1), (z0, z1) = x, y, z; held = b.lean; b.lean = held if at is None else held @ at; lo = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0)]; l = lean; hi = [(x0 + l, y0 + l, z1), (x1 - l, y0 + l, z1), (x1 - l, y1 - l, z1), (x0 + l, y1 - l, z1)]
        for i in range(4): j = (i + 1) % 4; b.quad(side if i % 2 == 0 or ends is None else ends, [lo[i], lo[j], hi[j], hi[i]])
        if b.snow and min(x1 - x0, y1 - y0) > 1.5 and b.lean[2, 2] > .8: b.topped((x0 + l, x1 - l), (y0 + l, y1 - l), z1)
        else: b.quad(top or side, hi if x1 - x0 >= y1 - y0 else hi[1:] + hi[:1])
        below and b.quad(top or side, lo, flip=True); b.lean = held
    def beam(b, a, e, wide, high, row='steel', turns=1, at=None):
        """A beam with flat sides, wide and high across"""
        M = along(a, e); long = np.linalg.norm(V(*e) - V(*a)); w, h = wide / 2, high / 2; held = b.lean; b.lean = (held if at is None else held @ at) @ M; t = AT[row][4] * turns; o = [(-w, -h), (w, -h), (w, h), (-w, h)]
        for i, v in enumerate(((.1, .3), (.35, .7), (.8, 1.), (.35, .7))): p, q = o[i], o[(i + 1) % 4]; b.quad('crust' if b.snow and i == 2 and b.lean[2, 2] > .8 else row, [(0, *p), (long, *p), (long, *q), (0, *q)], t, v, flip=True)
        for x, s in ((0, True), (long, False)): b.quad(row, [(x, *q) for q in o], .5, (.4, .7), flip=s)
        b.lean = held
    def tube(b, a, e, r, row, n=9, bore=None, turns=1, cap='dark', at=None):
        """A round body from a to e, closed at its ends, or with a dark bore of that radius"""
        M = along(a, e); long = np.linalg.norm(V(*e) - V(*a)); held = b.lean; b.lean = (held if at is None else held @ at) @ M; s = np.arange(n + 1) * 2 * np.pi / n; ring = np.stack([0 * s, np.cos(s), np.sin(s)], -1); v = .5 + .48 * (ring @ b.lean[:3, :3].T @ LIGHT); t = AT[row][4] * turns; k = np.arange(n); two = lambda m: np.r_[np.c_[k, k + 1, m + k + 1], np.c_[k, m + k + 1, m + k]]
        b.faces(row, np.r_[ring * r, ring * r + (long, 0, 0)], np.r_[ring, ring], np.r_[np.c_[0 * s, v], np.c_[0 * s + t, v]], two(n + 1))
        for x, d in ((0, -1), (long, 1)):
            no = np.tile((d, 0, 0), (2 * n + 2, 1)); inner = bore or 0
            if bore: b.faces(row, np.r_[ring * r, ring * bore] + (x, 0, 0), no, np.r_[np.c_[0 * s, 0 * s + .9], np.c_[0 * s + .1, 0 * s + .8]], two(n + 1)); b.faces('dark', np.r_[ring * bore + (x, 0, 0), ring * bore * .9 + (x - d * min(6, long / 2), 0, 0)], -np.r_[ring, ring], np.r_[np.c_[0 * s + .1, 0 * s + .8], np.c_[0 * s + .6, 0 * s + .4]], two(n + 1)); b.faces('dark', np.r_[ring * bore * .9][:n] + (x - d * min(6, long / 2), 0, 0), no[:n], np.full((n, 2), .5), [(0, i, i + 1) for i in range(1, n - 1)])
            else: b.faces(cap if cap in PATCHES else row, (ring * r)[:n] + (x, 0, 0), no[:n], np.c_[ring[:n, 1] * .4 + .5, ring[:n, 2] * .4 + .5], [(0, i, i + 1) for i in range(1, n - 1)])
        b.lean = held
    def net(b, path, high, low=0.):
        """Chain link that one sees through, along a path: one for each side, a hand's breadth apart, or those in the shade would be as bright as those in the sun"""
        v = (.004, .496) if b.snow else (0, (high - low) / TALL)
        for p, q in zip(path, path[1:]):
            for a, e in ((p, q), (q, p)): a, e = V(*a, low), V(*e, low); long = np.linalg.norm(e - a) / WIRE; up = V(0, 0, high - low); n = unit(np.cross(e - a, V(0, 0, 1))); long *= 1 if b.snow or (b.screen @ (e - a))[1] > 0 else -1; b.wires.append((b.part, v_lean(b.lean, np.array([[a, e], [a + up, e + up]]) + n * .04), n, np.array([[(0, v[0]), (long, v[0])], [(0, v[1]), (long, v[1])]])))
    def sides(b, plan, z, deep=2.5): [b.quad('slab', [(*p, z - deep), (*q, z - deep), (*q, z), (*p, z)], min(math.dist(p, q), AT['slab'][2])) for p, q in zip(plan, plan[1:] + plan[:1])]          # the edge of a plate

# ---------------------------------------------------------------- the fence and what lies ready
def at_(x, y, turn=0, z=0.): return put((x, y, z), turned(('z', turn)))
def fence(b, path, high=16.5, gap=18.5):
    """Wire between pale posts, a rail above and one below"""
    posts, rails = [], []
    for a, e in zip(path, path[1:]): a, e = V(*a), V(*e); n = max(1, round(np.linalg.norm(e - a) / gap)); posts += [a + (e - a) * i / n for i in range(n + 1)]; rails += [((*(a + (e - a) * i / n), h), (*(a + (e - a) * (i + 1) / n), h)) for i in range(n) for h in (high - .35, .9)]
    posts = np.unique(np.round(posts, 2), axis=0); b.rods([((*p, -2.5), (*p, high)) for p in posts], .45, 'post', close=True); b.rods(rails, .26, 'post', n=3); b.net(path, high - .3, .5); b.snow and b.rods([((*p, high), (*q, high)) for p, q in zip(path, path[1:])], .3, 'crust', wide=.5)
def lamp(b, x, y, turn, high=39.5):
    """A tall lamp at a corner of the fence, two heads that look at the site"""
    b.box((-1.5, 1.5), (-1.5, 1.5), (-2.5, 2.2), 'post', at=at_(x, y, turn)); b.rods([((x, y, 2), (x, y, high - 1.4))], .55, 'post', n=6, turns=3); M = at_(x, y, turn, high - 1.2); b.beam((.1, -1.9, 0), (.1, 1.9, 0), .7, .6, 'post', at=M)
    for s in (-1, 1): H = M @ put((.7, 1.25 * s, 0), turned(('y', 32), ('z', 14 * s))); b.box((-1., .8), (-1.05, 1.05), (-.9, 1.), 'post', ends='lamp', at=H, below=True)
    shade(b, at_(x, y), (-.9, .9), (-.9, .9), high - 1)
def shade(b, M, x, y, z): M = b.lean @ M; p = v_lean(M, np.array([(*q, 0) for q in area_(x[0] + .3, x[1] - .3, y[0] + .3, y[1] - .3)])); b.casts(p[:, :2], (M[2, 3] + .1, M[2, 3] + z - .3))
def area_(x0, x1, y0, y1): return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
def container(b, x, y, turn=0):
    M = at_(x, y, turn); b.box((-19, 19), (-5.4, 5.4), (.2, 10.9), 'corr', 'lid', 'doors', at=M); b.rods([((s * 19, t * 5.4, .1), (s * 19, t * 5.4, 11.1)) for s in (-1, 1) for t in (-1, 1)] + [((-19, t * 5.4, h), (19, t * 5.4, h)) for t in (-1, 1) for h in (.5, 10.9)] + [((s * 19, -5.4, 10.9), (s * 19, 5.4, 10.9)) for s in (-1, 1)], .38, 'sea', at=M); shade(b, M, (-19, 19), (-5.4, 5.4), 11)
def pipes(b, x, y, turn=0):
    """Three of wet concrete, one on two others"""
    M = at_(x, y, turn)
    for s, y_, z in ((-.25, -2.95, 2.9), (.3, 2.95, 2.9), (0, 0, 7.9)): b.tube((-9.2 + s, y_, z), (9.2 + s, y_, z), 2.9, 'wet', 10, 2.25, at=M)
    shade(b, M, (-9.2, 9.2), (-5.4, 5.4), 7)
def tubes_(b, x, y, turn=0): M = at_(x, y, turn); [b.tube((-6.2 + s, y_, z), (6.2 + s, y_, z), 1.05, 'red', 7, at=M) for s, y_, z in ((0, -1.1, 1.05), (.4, 1.1, 1.05), (-.3, .1, 2.85))]
def girders(b, x, y, turn=0, across=32):
    """Four heavy beams of red steel, thrown over each other: two below and two `across` them, by so many degrees. Their sides are hollow and dark below the upper flange, and where they are cut off they are pale"""
    M = at_(x, y, turn); w, h, t = 1.6, 1.56, .6                         # half as wide and as high as they are, and how thick a flange is
    for x_, y_, z, turn_, long, roll in ((.2, -2.2, h, 3, 9.9, 0), (-.3, 2., w, -6, 9.7, 90), (-2.4, .1, 2 * h + w, across - 5, 8.6, 90), (2.2, 1.9, 3 * h, across + 6, 7.8, 0)):
        Q = M @ put((x_, y_, z), turned(('x', roll), ('z', turn_)))          # on its side one looks from above into its hollow
        for s in (-1, 1): b.beam((-long, 0, s * (h - t / 2)), (long, 0, s * (h - t / 2)), 2 * w, t, 'red', at=Q); P = [v_lean(Q, V(*q)) for q in ((-long * s, .35 * s, t - h), (long * s, .35 * s, t - h), (long * s, .35 * s, h - t), (-long * s, .35 * s, h - t))]; b.quad('red', P, v=(.3, .0), flip=True); [b.quad('post', [v_lean(Q, V((long + .03) * s, *q)) for q in ((-y1, z0), (y1, z0), (y1, z1), (-y1, z1))], .5, (.5, .7), flip=s < 0) for y1, z0, z1 in ((.4, t - h, h - t), (w, -h, t - h), (w, h - t, h))]
    shade(b, M, (-9, 9), (-3.4, 3.4), 5.6)
def lumber(b, x, y, turn=0):
    """Pale boards in four layers, none quite above the other, and two bright battens that lean on them"""
    M = at_(x, y, turn)
    for y0, y1, z0, z1, askew in ((-5.7, 5.2, 0, 1.4, 1.5), (-4.2, 3.7, 1.35, 3.4, 2), (-3.8, 3.2, 3.35, 5.2, 1), (-3.2, 2.8, 5.15, 7, -2)): b.box((-9.7, 9.7), (y0, y1), (z0, z1), 'board', at=M @ put((0, 0, 0), turned(('z', askew))))
    held, b.lean = b.lean, b.lean @ M
    for a, e in (((-2.9, -9.6, .2), (-1., -1.6, 9.6)), ((3.2, -7.4, .1), (.9, -2.8, 8.3))): a, e = V(*a), V(*e); b.flats([(a, e)], unit(np.cross(e - a, V(1, 0, 0))) * -1, 1.5, .7, ('batten', 'batten'), under=False)
    b.lean = held
    shade(b, M, (-9.6, 9.6), (-4.6, 4), 6)
def generator(b, x, y, turn=0):
    """A diesel in an olive box with slats, three pipes at its end"""
    M = at_(x, y, turn); b.box((-9.3, 1.2), (-6.7, 6.7), (.4, 10.6), 'olive', at=M, lean=.35); b.box((-9.6, 1.5), (-7, 7), (-.4, .7), 'black', at=M); b.box((1.2, 9.2), (-4.4, 4.8), (.2, 7.6), 'olive', ends='grille', at=M, lean=.2); b.box((-7.6, -1), (-4.6, 4.6), (10.4, 11.3), 'olive', 'grille', at=M, lean=.3)
    for y_ in (-2.8, .2, 3.2): b.rods([((2.6, y_, 7.4), (2.6, y_, 11)), ((2.6, y_, 10.8), (6.4, y_, 10.8))], .7, 'steel', 6, close=True, at=M)
    shade(b, M, (-9.3, 1.2), (-6.7, 6.7), 10.6); shade(b, M, (1.2, 9.2), (-4.4, 4.8), 7.6)
def tanker(b, x, y, turn=0):
    """A tank for cement on a trailer: pale and round above, its engine behind"""
    M = at_(x, y, turn); b.box((-12.8, 12.8), (-6.6, 6.6), (-.6, 2), 'sea', 'black', at=M); s = np.linspace(0, np.pi, 9); o = np.c_[np.cos(s) * 6, 5.2 + np.sin(s) * 7.2]; o = np.r_[[(6, 1.9)], o, [(-6, 1.9)]]; no = np.r_[[(1, 0)], np.c_[np.cos(s), np.sin(s)], [(-1, 0)]]; held = b.lean; b.lean = held @ M; n = len(o); k = np.arange(n - 1); v = np.r_[0, .25 + .75 * np.sin(s), 0]
    b.faces('wool', np.r_[np.c_[np.full(n, -12.2), o], np.c_[np.full(n, 5.8), o]], np.tile(np.c_[0 * v, no], (2, 1)), np.r_[np.c_[0 * v, v], np.c_[0 * v + 18, v]], np.r_[np.c_[k, k + 1, n + k + 1], np.c_[k, n + k + 1, n + k]])
    for x_, d in ((-12.2, -1), (5.8, 1)): b.faces('wool', np.c_[np.full(n, x_), o], np.tile((d, 0, 0), (n, 1)), np.c_[2 + o[:, 0] * .2, (o[:, 1] - 2) / 11 * .8], [(0, i, i + 1) for i in range(1, n - 1)])
    b.lean = held; b.box((5.8, 12.2), (-5.2, 5.2), (1.9, 8.8), 'grille', 'olive', at=M, lean=.3); b.rods([((9, y_, 8.6), (9, y_, 11.4)) for y_ in (-3, 0)] + [((7.4, 3.6, 8.6), (7.4, 3.6, 13))], .6, 'black', 6, close=True, at=M); shade(b, M, (-12.2, 5.8), (-5.6, 5.6), 11); shade(b, M, (5.8, 12.2), (-5.2, 5.2), 8.8)
def goods(b, x, y, turn=0):
    """Sacks and stones on a pallet, a cloth with a pattern over them"""
    M = at_(x, y, turn); b.box((-9.8, 9.8), (-5.4, 5.4), (0, 1), 'board', at=M); b.box((-9.5, 9.5), (-5.1, 5.1), (1, 8), 'stones', at=M); b.box((-10, 10), (-5.6, 5.6), (6.2, 10.2), 'cloth', at=M, lean=.5); b.box((-9.5, 9.5), (-5.1, 5.1), (10.2, 11.2), 'cloth', at=M, lean=1.9); b.rods([((s, -5.5, 6.5), (s, -5.05, 10.3)) for s in (-5, 5)] + [((s, 5.5, 6.5), (s, 5.05, 10.3)) for s in (-5, 5)], .16, 'black', 3, at=M); shade(b, M, (-9.5, 9.5), (-5.1, 5.1), 10.6)
def crate(b, x, y, turn=0): M = at_(x, y, turn); b.box((-5.8, 5.8), (-5.6, 5.6), (.2, 10.7), 'case', at=M); shade(b, M, (-5.8, 5.8), (-5.6, 5.6), 10.7)
def blocks(b, x, y, turn=0, loose=()):
    M = at_(x, y, turn); b.box((-8.3, 8.3), (-3.9, 3.9), (0, .9), 'board', at=M); b.box((-8.1, 8.1), (-3.7, 3.7), (.9, 6.4), 'stones', at=M); b.rods([((s, -3.8, .9), (s, -3.8, 6.5)) for s in (-4, 4)] + [((s, 3.8, .9), (s, 3.8, 6.5)) for s in (-4, 4)], .15, 'post', 3, at=M); shade(b, M, (-8.1, 8.1), (-3.7, 3.7), 6.4)
    for p, q, t in loose: b.box((-1.7, 1.7), (-.8, .8), (0, 1.4), 'stones', at=at_(p, q, t))
def foot(b, x, y, turn=90, cabin=(0, 0), chimney=True):
    """The heavy block on which the crane stands, and the cabin on it (its middle from that of the block, along and across)"""
    M = at_(x, y, turn); b.box((-9.8, 9.8), (-8.2, 8.2), (-2, 4.3), 'sea', 'sea', at=M, lean=.3); b.rods([((s * 9.5, -7.9, 4.2), (s * 9.5, 7.9, 4.2)) for s in (-1, 1)] + [((-9.5, s * 7.9, 4.2), (9.5, s * 7.9, 4.2)) for s in (-1, 1)], .3, 'sea', at=M); Q = at_(*cabin); b.box((-3.3, 3.3), (-2.8, 2.8), (4, 12.5), 'cabin', 'steel', at=Q); b.box((-3.6, 3.6), (-3.1, 3.1), (12.5, 13.1), 'steel', 'steel', at=Q)
    chimney and b.rods([((cabin[0] + 1.2, cabin[1] - .8, 13), (cabin[0] + 1.2, cabin[1] - .8, 18))], .6, 'black', 6, close=True); shade(b, M, (-9.8, 9.8), (-8.2, 8.2), 4.3); shade(b, Q, (-3.3, 3.3), (-2.8, 2.8), 13)

# ---------------------------------------------------------------- the scaffold
def ruled(lo, hi, bay, through=()):
    """Lines from lo to hi, about `bay` apart; some of them go `through` these places, unless that is too near to the last one"""
    fixed, out = [lo], []
    for q in sorted(through): min(q - fixed[-1], hi - q) > .45 * bay and fixed.append(q)
    for p, q in zip(fixed, [*fixed[1:], hi]): out += np.linspace(p, q, max(1, round((q - p) / bay)) + 1)[:-1].tolist()
    return np.array([*out, hi])
def scaffold(b, x, y, z, bay=13.6, storey=15.5, k=1., row='steel', others=(), before=(), far=(), every=2, rays=False):
    """An open block of steel girders: broad flat uprights with a plate at each joint, strong beams one way across its top and thin ones the other way, and pale stars of two thin bars in its fields. Fewer and thicker bars than the game's: from where one plays thin ones flicker. One sees the house grow in it.
    k: how much stouter than usual: a small house wants finer bars, and `bay` and `storey` smaller with them. others: the blocks (x, y, z) beside it: where a wall stands inside one of them, or in the same place as one of `before`, there is none; for one that stands on top of it there is a beam below each of its walls. far: those of its sides (0 to 3: smaller y, larger x, larger y, smaller x) at which one looks through all others: darker, and with half the stars. every: a star in each, in every second field. rays: with two more bars each"""
    back = 'crust' if b.snow else None; dim = row == 'dim'; star = 'shade' if dim else 'steel'
    wide, deep, high = 1.5 * k, .95 * k, 1.25 * k; i = .55 * k; (x0, x1), (y0, y1), (z0, z1) = (x[0] + i, x[1] - i), (y[0] + i, y[1] - i), (z[0], z[1] - high / 2); thin, knot = max(.42, .5 * k), max(.62, .85 * k); UP_ = V(0, 0, 1)
    upon = [o for o in others if abs(o[2][0] - z[1]) < 1.5 and o[0][0] > x[0] - 2 and o[0][1] < x[1] + 2 and o[1][0] > y[0] - 2 and o[1][1] < y[1] + 2]; feet = [[q + s * i for o in upon for q, s in zip(o[axis], (1, -1))] for axis in (0, 1)]          # the walls of what stands on it
    X, Y = ruled(x0, x1, bay, feet[0]), ruled(y0, y1, bay, feet[1]); nx, ny = len(X) - 1, len(Y) - 1; floors = max(1, round((z1 - z0) / storey)); Z = np.linspace(z0, z1, floors + 1); corners = area_(x0, x1, y0, y1); short = nx >= ny          # short: its strong beams run along y
    within = lambda p, block, more=0.: all(lo - more < q < hi + more for q, (lo, hi) in zip(p, block)); webs = {'steel': 'web', 'dim': 'dimweb'}; posts, plates, stars = {}, [], {}
    for side, line in enumerate(([(u, y0) for u in X], [(x1, v) for v in Y], [(u, y1) for u in X[::-1]], [(x0, v) for v in Y[::-1]])):
        line = [V(*q, 0) for q in line]; n = len(line) - 1; d = unit(line[-1] - line[0]); out = V(d[1], -d[0], 0); tone = 'dim' if side in far else row; rows = tone, webs[tone]; strong = (side % 2 == 1) == short
        # Which fields of it are there: (storey, field)
        middle = lambda f, j: (line[j] + line[j + 1]) / 2 + UP_ * (Z[f] + Z[f + 1]) / 2
        there = np.array([[not any(within(middle(f, j) + out * 2.5, o) for o in others) and not any(within(middle(f, j) - out * 2.5, o) and within(middle(f, j), o, 1.) for o in before) for j in range(n)] for f in range(floors)])
        level = lambda f: np.ones(n, bool) if f == floors else there[max(f - 1, 0)] | there[min(f, floors - 1)] if f else there[0]
        for f in range(floors + 1):
            ends = [(line[a] + UP_ * (Z[f] if f else z0 + .45), line[e] + UP_ * (Z[f] if f else z0 + .45)) for a, e in np.nonzero(np.diff(np.r_[0, level(f) * 1, 0]))[0].reshape(-1, 2)]; top = f == floors; w = deep * (1.5 if top and strong else 1.)
            b.flats(ends, UP_, w, high if top and strong else high * .7, (back or tone, rows[1]), under=False); edge = [(a + UP_ * high * (.5 if strong or not top else .35), e + UP_ * high * (.5 if strong or not top else .35)) for a, e in ends]
            if top and not dim: b.snowcap(edge, w + .35, .6)
            if f: b.icicles([(a + UP_ * .12, e + UP_ * .12) for a, e in edge], out * (w * .5 + .2), (.85 if top else .5) * min(k, 1.3) * (.6 if dim else 1), both=top and not dim); top and not dim and b.icicles([(a + UP_ * .12, e + UP_ * .12) for a, e in edge], -out * (w * .5 + .2), .7 * min(k, 1.3))
        for j in range(n + 1):
            on = np.array([any(there[f, max(j - 1, 0):j + 1]) for f in range(floors)]); corner = j in (0, n); stands = np.nonzero(on)[0]
            if not corner and len(stands): posts.setdefault(rows, []).append((line[j] + UP_ * Z[stands[0]], line[j] + UP_ * (z1 - high * .4), out))
            plates += [(line[j] + UP_ * (Z[f] - (.3 * k if f == floors else 0)) + d * (.5 * k if j == 0 else -.5 * k if j == n else 0), d, out, s, 'dim' if tone == 'dim' else b.plated('plate', out * s)) for f in range(1, floors + 1) if on[min(f, floors - 1)] or on[f - 1] for s in ((1, -1) if f == floors or side in far else (1,))]
        b.stars([(line[j] + UP_ * (Z[f] + .4), line[j + 1] + UP_ * (Z[f] + .4), line[j + 1] + UP_ * (Z[f + 1] - .3), line[j] + UP_ * (Z[f + 1] - .3)) for f in range(floors) for j in range(n) if there[f, j] and not (j + f) % every and not (side in far and (j + 2 * f) % 4)], out, thin, knot, ('dim', 'dim') if side in far else (star, 'shade' if dim else 'plate'), both=True)
    for tone, q in posts.items(): b.flats([(a, e) for a, e, _ in q], np.array([o for *_, o in q]), wide, deep, tone)
    for side, (u, v) in enumerate(corners): tone = 'dim' if side in far and (side - 1) % 4 in far else row; top = z1 + high * .5 + .02; b.flats([((u, v, z0), (u, v, top))], V(1, 0, 0), wide, wide, (tone, tone)); b.quad(back or ('shade' if tone == 'steel' else tone), [(*q, top) for q in area_(u - wide / 2, u + wide / 2, v - wide / 2, v + wide / 2)])
    w, h = 1.6 * k, 1.45 * k
    for at, d, out, s, tone in plates: p = at + out * (wide / 2 + .12 if s > 0 else -wide / 2 - .12); b.quad(tone, [p - d * w - UP_ * h, p + d * w - UP_ * h, p + d * w + UP_ * h, p - d * w + UP_ * h], flip=s < 0)
    # Across its top: a strong beam at each line and below each wall of what stands on it, thin ones the other way, and the stars
    L, W, feet = (X, Y, feet) if short else (Y, X, feet[::-1]); at = lambda u, v, up=0.: V(*((u, v) if short else (v, u)), z1 + up); edge = high * .5; tones = (back or row, webs[row]); free = lambda q, lines, room: all(abs(q - u) > room for u in lines)
    over = [*L[1:-1]]; [over.append(q) for q in feet[0] if free(q, [L[0], L[-1], *over], 1.3 * k)]; strong = [(at(u, W[0]), at(u, W[-1])) for u in over]; lines = np.sort([L[0], *over, L[-1]]); held = []
    for o in upon:
        lo, hi = (o[0] if short else o[1]); lo, hi = lines[lines < lo + 1.5 * k].max(), lines[lines > hi - 1.5 * k].min()
        held += [(at(lo, q), at(hi, q)) for q, s in zip(o[1] if short else o[0], (i, -i)) for q in (q + s,) if free(q, (W[0], W[-1]), .9 * k)]
    b.flats(strong, UP_, 1.8 * k, .95 * k, tones, under=False); b.flats(held, UP_, 1.3 * k, .9 * k, tones, under=False); b.flats([(at(L[0], q), at(L[-1], q)) for q in W[1:-1]], UP_, max(.5, .6 * k), .5 * k, tones, under=False); across = unit(at(1, 0) - at(0, 0)); b.icicles([(p + UP_ * edge, q + UP_ * edge) for p, q in strong], across * .95 * k, (.3 if dim else .5) * k)
    b.stars([(at(L[i], W[j], .15), at(L[i + 1], W[j], .15), at(L[i + 1], W[j + 1], .15), at(L[i], W[j + 1], .15)) for i in range(len(L) - 1) for j in range(len(W) - 1) if not (i + j) % every and not any(within(at((L[i] + L[i + 1]) / 2, (W[j] + W[j + 1]) / 2, o[2][0] + 1 - z1), o) for o in upon)], UP_, thin, knot, ('shade', 'shade') if dim else ('shade', 'plate') if b.snow else ('pale', 'plate'), rays=rays)          # on a plate under snow a pale star is not seen

# ---------------------------------------------------------------- the crane, its arm along X
def lattice(b, a, e, corners, bay, r=.42, thin=.3, row='crane'):
    """Three or four chords from a to e with one brace in each field. corners: where they stand round the line, (to the left, up)"""
    M = along(a, e); long = np.linalg.norm(V(*e) - V(*a)); n = max(1, round(long / bay)); s = np.linspace(0, long, n + 1); k = len(corners); q = lambda i, j: (s[i], *corners[j % k]); b.rods([(q(0, j), q(n, j)) for j in range(k)], r, row, turns=n, at=M); b.rods([(q(i, j + i % 2), q(i + 1, j + 1 - i % 2)) for i in range(n) for j in range(k)] + [(q(i, j), q(i, j + 1)) for i in range(n + 1) for j in range(k)], thin, row, 3, at=M)
def crane(b, stands):
    """A tower of three legs, its arm with the weight behind, two cables to its top, the hook. Every part as the game has it. stands: its place, as a matrix"""
    on = lambda part: b.on(part, lean=stands)
    three = lambda r, turn=0: [(r * math.cos(a), r * math.sin(a)) for a in np.radians(np.array((90, 210, 330)) + turn)]; on('BOX07'); lattice(b, (.3, -.6, 0), (.3, -.6, 20.8), three(4.6, 20), 5.2, .55, .36); on('BOX03'); lattice(b, (.2, .2, 0), (.2, .2, 72.6), three(3.3), 5.6, .46, .3); b.beam((-1.6, .2, 72.5), (2, .2, 72.5), 2.6, .8, 'crane')
    on('BOX64'); lattice(b, (-24.2, 0, 57), (48.2, 0, 57), [(2.8, -1.6), (-2.8, -1.6), (0, 3.4)], 6., .46, .3); b.icicles([((-24, s * 2.9, 55.9), (48, s * 2.9, 55.9)) for s in (-1, 1)], V(0, 0, 0), .35); b.snowcap([((-24, 0, 60.8), (47.6, 0, 60.8))], .9, .5); on('BOX08'); b.box((-24, -15.8), (-6.9, 6.6), (52.4, 57.4), 'sea', 'sea', below=True, lean=.25); on('BOX65'); b.rods([((47.4, -.5, 60.6), (3.4, -.3, 72.6))], .22, 'black', 3); on('BOX13'); b.rods([((-24.2, -.2, 60.6), (-1.8, -.2, 72.6))], .22, 'black', 3)
    on('BOX66'); b.rods([((47.6, .1, 30.6), (48.2, -.5, 55.6))], .22, 'black', 3); on('BOX14'); b.box((46.9, 48.4), (-.6, .8), (29.3, 30.9), 'stripes', at=None, below=True); b.rods([((47.7, .1, 29.4), (48.6, .1, 28.2)), ((48.6, .1, 28.2), (47.9, .1, 27.5)), ((47.9, .1, 27.5), (47, .1, 28.1))], .3, 'black', 4, close=True); on('CYLINDER01'); b.tube((1.2, .3, 4.3), (1.2, .3, 7), 6.3, 'wet', 8, cap='wet')

# ---------------------------------------------------------------- the file
make_picture, write_file = toolbox.finish, toolbox.write
def finish(b, grey=False):
    """What is painted piece by piece (the plate of an airfield) has its own picture; all else is on ours"""
    if not isinstance(b, Site): return make_picture(b, grey)
    made, parts = [], {}
    if b.pieces: held, toolbox.tank.SIZE = toolbox.tank.SIZE, OWN; made = make_picture(b, grey); toolbox.tank.SIZE = held
    back = lambda part, P, N: (v_lean(b.waits[part], P), N @ b.waits[part][:3, :3].T) if part in b.waits else (P, N)
    for done, _ in made:
        for part, rows in done.items(): rows[0], rows[1] = back(part, rows[0], rows[1])
    for part, rows in b.rows.items(): first = np.cumsum([0] + [len(q[0]) for q in rows]); at, no = back(part, np.concatenate([q[0] for q in rows]), np.concatenate([q[1] for q in rows])); parts[part] = [at, no, np.concatenate([q[2] for q in rows]), np.concatenate([q[3] + k for q, k in zip(rows, first)])]
    nets = {}
    for part, at, no, uv in b.wires: nets.setdefault(part, []).append((*back(part, at, np.broadcast_to(no, at.shape)), uv))
    b.wires = [(part, *(np.stack(q) for q in zip(*rows))) for part, rows in nets.items()]
    for sh in (sh for body in b.cast for sh in body): sh.at, sh.normal = back(b.hang[0] if b.hang else None, sh.at, sh.normal)
    colour, facts, glow = picture(b.snow)
    if grey: colour = np.dstack([np.full((POINTS, POINTS, 3), .58), colour[..., 3]])
    return made + [(parts, (colour, facts, glow))]
OWN = 512                                                                # points of the picture of a plate that is painted as its house paints it
NAMES = [[f'america-site{season}{what}.webp' for what in ('', '-facts', '-light', '-wire', '-wire-light')] for season in ('', '-snow')]
def lay_(p): return [float(p[0]), float(p[2]), float(-p[1])]              # Y is up in the file
def write(path, b, made, name, extras):
    """As the toolbox writes it, then smaller: our picture lies beside the file, once for all sites, and places are whole numbers of two bytes, less than a hundredth of a unit apart"""
    if not isinstance(b, Site): return write_file(path, b, made, name, extras)
    held = toolbox.wire
    toolbox.wire = (lambda **_: winterwire()) if b.snow else daywire
    try: write_file(path, b, made, name, extras)
    finally: toolbox.wire = held
    f = open(path, 'rb').read(); n = struct.unpack('<I', f[12:16])[0]; top, old, new = json.loads(f[20:20 + n]), f[28 + n:], bytearray(); ours = top['images'][-3 - bool(b.wires):]
    if b.wires and b.snow:                                                # icicles and a little of the fence in the light of the lamps
        kind, q = men.webp(np.dstack([winterwire()[::2, ::2, :3] * np.r_[np.full(64, .14), np.full(64, .3)][:, None, None], np.ones((128, 64))]), 85); top['bufferViews'].append(dict(buffer=0, byteOffset=len(old), byteLength=len(q))); old += q; image = dict(mimeType=kind, bufferView=len(top['bufferViews']) - 1); top['images'].append(image); ours.append(image)
        top['textures'].append(dict(extensions=dict(EXT_texture_webp=dict(source=len(top['images']) - 1)))); top['materials'][len(made)] |= dict(emissiveTexture=dict(index=len(top['textures']) - 1), emissiveFactor=[1, 1, 1])
    for image, name_ in zip(ours, NAMES[b.snow]):
        v = top['bufferViews'][image.pop('bufferView')]; lies = os.path.join(os.path.dirname(os.path.abspath(path)), name_); q = old[v['byteOffset']:v['byteOffset'] + v['byteLength']]; image['uri'] = name_
        if not os.path.exists(lies) or open(lies, 'rb').read() != q: open(f'{lies}{os.getpid()}', 'wb').write(q); os.replace(f'{lies}{os.getpid()}', lies)
    if b.hang:                                                           # the shadow goes along with a part of the game's: our file has a bone of its name at its place, and it hangs there
        name_, place = b.hang; nodes, x = top['nodes'], lay_(v_lean(b.waits.get(name_, np.eye(4)), np.array([place]))[0]); i = next(i for i, q in enumerate(nodes) if q['name'] == 'shadow'); nodes[0]['children'].remove(i); nodes[0]['children'] or nodes[0].pop('children'); nodes[i]['translation'] = [-q for q in x]; top['skins'].append(dict(joints=[len(nodes)])); top['scenes'][0]['nodes'].append(len(nodes)); nodes.append(dict(name=name_, translation=x, children=[i]))
    for q in (p for m in top['meshes'] for p in m['primitives'] if b.wires and p['material'] == len(made)): a = top['accessors'][q['indices']]; v = top['bufferViews'][a['bufferView']]; i = np.frombuffer(old[v['byteOffset']:v['byteOffset'] + v['byteLength']], '<u2').reshape(-1, 12)[:, :6].tobytes(); v |= dict(byteOffset=len(old), byteLength=len(i)); old += i; a['count'] = len(i) // 2          # `net` and `icicles` say for each side what is seen there, so each is there once and not for both
    short = {}
    for node in top['nodes']:
        if 'mesh' in node and 'skin' not in node: a = top['meshes'][node['mesh']]['primitives'][0]['attributes']['POSITION']; most = max(map(abs, top['accessors'][a]['min'] + top['accessors'][a]['max'])); short[top['accessors'][a]['bufferView']] = a, most; node['scale'] = [most] * 3
    used = {q['bufferView'] for q in (*top['accessors'], *top['images']) if 'bufferView' in q}; number, views = {}, []
    for i, v in enumerate(top['bufferViews']):
        if i not in used: continue
        q = old[v['byteOffset']:v['byteOffset'] + v['byteLength']]
        if i in short: a, most = short[i]; P = np.rint(np.frombuffer(q, '<f4').reshape(-1, 3) / most * 32767).astype('<i2'); q = np.c_[P, P[:, :1] * 0].tobytes(); v['byteStride'] = 8; top['accessors'][a] |= dict(componentType=5122, normalized=True, min=(P.min(0) / 32767).tolist(), max=(P.max(0) / 32767).tolist())
        number[i] = len(views); views.append(v | dict(byteOffset=len(new), byteLength=len(q))); new += q + bytes(-len(q) % 4)
    for q in (*top['accessors'], *top['images']):
        if 'bufferView' in q: q['bufferView'] = number[q['bufferView']]
    top['bufferViews'], top['buffers'] = views, [dict(byteLength=len(new))]; text = json.dumps(top, separators=(',', ':')).encode(); text += b' ' * (-len(text) % 4)
    with open(path, 'wb') as f: f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(text) + len(new)) + struct.pack('<I4s', len(text), b'JSON') + text + struct.pack('<I4s', len(new), b'BIN\0') + new)
toolbox.finish, toolbox.write = finish, write
