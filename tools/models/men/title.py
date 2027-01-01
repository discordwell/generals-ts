# The title pictures and the logos of the example packs: our own people on a stage, by the same quick drawer as in stage.py. Any Python with numpy and PIL: python3 tools/models/men/title.py wizards packs/wizards/assets
import importlib, sys
sys.dont_write_bytecode = True
import kit
from kit import *
import stage
from PIL import Image

MOVES = stage.Moves(os.path.join(HERE, '../../../models/men/movements.glb')); ARMIES = [V(.30, .52, 1), V(.92, .20, .14), V(.95, .78, .10), V(.26, .72, .30)]
_made = {}
def person(name, act, at, turn, army=0, choice=1, size=1.):
    """Somebody in a pose at a place of the stage, as `things` for the drawer."""
    if name not in _made:
        who = importlib.import_module(name); rest = {k: v.copy() for k, v in kit.REST.items()}; man = who.make(); pack_rects(man.parts); groups = {}
        for p in man.parts: groups.setdefault(p.only or 'body', []).append(p)
        pose = MOVES.pose(who.CARRIES + '/stand', 0); cs = []
        for p in man.parts: c = Canvas(p, p.rect[2], p.rect[3]); p.paint(c); cs.append(c)
        C, T, _ = finish(cs, pose, getattr(who, 'PLAIN', False)); _made[name] = ({k: Mesh(v) for k, v in groups.items()}, C, T, who.CARRIES, {k: v.copy() for k, v in kit.REST.items()}); kit.REST.update(rest)
    meshes, C, T, carries, rest = _made[name]; was = {k: v.copy() for k, v in kit.REST.items()}; kit.REST.update(rest); pose = MOVES.pose(f'{carries}/{act[0]}', act[1]); R = about('z', turn) * size; out = []
    for k, m in meshes.items():
        if ':' in k and not k.endswith(f':{choice}'): continue
        co, n = m.posed(pose); out.append((co @ R.T + V(*at), m.tri, m.uv, n @ about('z', turn).T, mix(C, C * ARMIES[army], T)))
    kit.REST.update(was); return out
def picture(things, middle, turn, far, pitch, size, sky, ground, stars=0, moon=None, snow=0, seed=1):
    """The stage before a sky: (above, at the horizon), both as colours."""
    W, H = size; KEY = tuple(.5 * (np.array(ground) + np.array(sky[1]))); a = stage.quick(things, middle, turn, far, pitch, size, floor=0, ground=KEY, fine=2); key = V(*KEY) ** (1 / 2.2); empty = np.abs(a - key).sum(-1) < 1e-4; shade = np.abs(a - key * .62).sum(-1) < 1e-4
    y, x = np.mgrid[0:H, 0:W].astype(float); f = W / 2 / math.tan(math.radians(21)); line = H / 2 + f * math.tan(math.radians(pitch)); up_ = np.clip((y - line) / (H - line + 1), 0, 1); back = mix(V(*sky[1]) + np.zeros((H, W, 3)), V(*sky[0]), up_ ** .6); g = np.random.default_rng(seed)
    for _ in range(stars): i, j, r = g.uniform(line + 20, H), g.uniform(0, W), g.uniform(.5, 1.5); back += (np.exp(-((x - j) ** 2 + (y - i) ** 2) / (2 * r * r)) * g.uniform(.3, .9))[..., None] if r > 1.2 else 0; back[int(i) % H, int(j) % W] += .5
    if moon: d = np.hypot(x - moon[0] * W, y - moon[1] * H) / (moon[2] * H); back = mix(back, V(.96, .95, .86) * (.90 + .1 * cloud(np.dstack([x, y, x * 0]).reshape(-1, 3) / H, 9, 3).reshape(H, W))[..., None], 1 - step(.97, 1.03, d)) + (.35 * np.exp(-np.clip(d - 1, 0, 9) * 1.6) * (d > 1))[..., None] * V(.7, .8, 1)
    below = y < line; near = np.clip((line - y) / line, 0, 1); floor = mix(V(*sky[1]) * .9 + np.zeros((H, W, 3)), V(*ground), near ** .45) * (.92 + .16 * cloud(np.dstack([x / (.15 + near), 60 / (.06 + near) * 4, x * 0]).reshape(-1, 3) / 160, 1, 5).reshape(H, W))[..., None]; back = np.where(below[..., None], floor, back)
    a = np.where(empty[..., None], back, np.where((shade & below)[..., None], back * .58, a))
    for _ in range(snow): i, j, r = g.uniform(0, H), g.uniform(0, W), g.uniform(.8, 3.2); n = int(3 * r) + 1; y0, x0 = max(0, int(i) - n), max(0, int(j) - n); sl = (slice(y0, int(i) + n), slice(x0, int(j) + n)); a[sl] = mix(a[sl], V(1, 1, 1), .85 * np.exp(-((x[sl] - j) ** 2 + (y[sl] - i) ** 2) / (2 * (r * .6) ** 2)))
    return np.clip(a, 0, 1)
def save(a, path, **k): Image.fromarray(np.rint(a[::-1] * 255).astype(np.uint8)).save(path, **k); print(path, os.path.getsize(path))

def wizards(to):
    P = person; g = np.random.default_rng(4); night, dusk = (.03, .04, .12), (.20, .22, .42); T = P('wizard', ('stand', .6), (6, -9, 0), 24) + P('redwizard', ('fire', .05), (8, 2, 0), 200) + P('whitewizard', ('cheer', .9), (4, 13, 0), -10)
    for i in range(13): a = -34 + i * 6.2 + g.uniform(-2, 2); T += P('ghost', ('run', g.uniform(0, .7)), (-34 - 16 * g.uniform(0, 1.6), a, g.uniform(0, 1)), g.uniform(-25, 25))
    T += P('ghostking', ('cheer', 1.1), (-52, 8, 0), 0, size=2.3); save(picture(T, (-10, 1, 15), 8, 76, 7, (1280, 720), (night, dusk), (.10, .13, .16), 160, (.17, .83, .09)), f'{to}/title.jpg', quality=88)
    save(picture(P('wizard', ('stand', 0), (0, 0, 0), 20), (0, 0, 13.6), 0, 13, 4, (256, 256), ((.10, .11, .30), (.34, .30, .55)), (.1, .1, .2), 24, (.78, .74, .13), seed=3), f'{to}/logo.png')
def hill(to):
    P = person; day, low = (.36, .56, .86), (.80, .88, .96); T = P('snowman', ('cheer', .9), (-16, 0, 7), 10, 0, 1) + P('snowman', ('strike', .05), (8, -15, 0), 145, 1, 2) + P('snowman', ('ready', .45), (10, 14, 0), -160, 3, 3) + P('snowman', ('run', .2), (-4, -28, 1), 75, 2, 2)
    a = np.array(round_(40)); T += [(np.array([ring((-16, 0, z), r, r, r * 1.5, r * 1.5, 2, a) for z, r in [(-.1, 27), (1.6, 21), (4.2, 14), (6.4, 9), (7, 6), (7.05, 0)]]).reshape(-1, 3), np.array([(i * 40 + j, i * 40 + (j + 1) % 40, (i + 1) * 40 + j) for i in range(5) for j in range(40)] + [((i + 1) * 40 + j, i * 40 + (j + 1) % 40, (i + 1) * 40 + (j + 1) % 40) for i in range(5) for j in range(40)]), np.zeros((240, 2)), None, V(.80, .86, .94))]
    save(picture(T, (-6, -3, 13), 12, 78, 8, (1280, 720), (day, low), (.86, .91, .97), snow=420), f'{to}/title.jpg', quality=88)
    save(picture(P('snowman', ('stand', 0), (0, 0, 0), 24), (0, 0, 11.6), 0, 17, 4, (256, 256), (day, low), (.9, .94, .98), snow=40), f'{to}/logo.png')

def towers(to):
    P = person; g = np.random.default_rng(6); sky, low = (.24, .46, .80), (.98, .84, .62); T = P('pumpkin', ('run', .1), (-62, -6, 0), 8, 1, size=3.4)
    for i in range(9): T += P('radish', ('run', g.uniform(0, .7)), (-8 - 11 * (i % 3) + g.uniform(-2, 2), -24 + 7.4 * (i % 9) + g.uniform(-1, 1), 0), g.uniform(-16, 16), 1, 1 + i % 2)
    for i, (x, y) in enumerate([(10, -15), (6, 13), (-22, 30), (-30, -30)]): T += P('carrot', ('run', .15 + .2 * i), (x, y, 0), g.uniform(-12, 12), 1)
    save(picture(T, (-12, 0, 15), 6, 78, 8, (1280, 720), (sky, low), (.30, .42, .16), seed=5), f'{to}/title.jpg', quality=88)
    save(picture(P('radish', ('run', .1), (0, 0, 0), 20, 1), (0, 0, 9.4), 0, 20, 4, (256, 256), (sky, low), (.34, .46, .20)), f'{to}/logo.png')

if __name__ == '__main__': globals()[sys.argv[1]](sys.argv[2])
