# Makes one of our soldiers: blender -b --factory-startup -P tools/models/men/make.py -- NAME OUT.glb [--look FOLDER] [--close] [--grey] [--shade FILE.npz] [--moves movements.glb]
#   --portrait FILE.png paints him from the chest up, 240 by 192, for his button and for the place below where one sees who is chosen (docs/packs.md).
#   NAME is a file beside this one (defender). Without Blender any Python with numpy does it in some seconds, without the traced shade: docs/men.md.
import sys, os
sys.dont_write_bytecode = True; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, time
import kit
from kit import *
import stage
import smaller
if BLENDER: import bpy

words = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]; name, out = words[:2]; value = lambda w, other=None: words[words.index(w) + 1] if w in words else other; start = time.time()
BLENDER and bpy.ops.wm.read_factory_settings(use_empty=True); kit.KEPT = value('--shade'); who = importlib.import_module(name); man = who.make(); ps = man.parts; pack_rects(ps)
moves = stage.Moves(value('--moves', os.path.join(HERE, '../../../models/men/movements.glb'))); pose = moves.pose(getattr(who, 'SHADED', who.CARRIES) + '/stand', 0)
groups = {}
for p in ps: groups.setdefault(p.only or 'body', []).append(p)
meshes = {k: Mesh(v) for k, v in groups.items()}; count = {k: len(m.tri) for k, m in meshes.items()}; print('triangles', count, 'of the first choice', sum(n for k, n in count.items() if k == 'body' or k.endswith(':1'))); '--count' in words and print({k: v for m in meshes.values() for k, v in m.count.items()})
grey = '--grey' in words
if not grey:
    cs = []
    for p in ps:
        if p.like: continue
        c = Canvas(p, p.rect[2], p.rect[3]); p.paint(c); cs.append(c)
    C, T, R = finish(cs, pose, getattr(who, 'PLAIN', False)); print('shade', kit.TRACED if kit.TRACED is not None else 'not traced, .8 everywhere'); write_glb(out, {f'{k} {who.CHOICES[k[0]][0]}' if ':' in k else k: m for k, m in meshes.items()}, np.dstack([C, T]), R, name, dict(replaces=who.REPLACES, carries=who.CARRIES, **({'without': who.WITHOUT} if hasattr(who, 'WITHOUT') else {}), **({'brings': who.BRINGS} if hasattr(who, 'BRINGS') else {}), **({'needs': man.needs} if getattr(man, 'needs', None) else {}), **({} if kit.TRACED is None else {'shade': kit.TRACED})), getattr(who, 'SHINES', None)); smaller.file(out); print('file', out, os.path.getsize(out), 'bytes,', round(time.time() - start), 's')

portrait = value('--portrait')
if portrait:
    P = pose; top = np.concatenate([m.posed(P)[0] for k, m in meshes.items() if ':' not in k or k.endswith(':1')]); head = P['head'][:3, 3]; tall = top[:, 2].max() - head[2] + 5.2          # with his hat, and down to his chest
    act = [(co, m.tri, m.uv, n, mix(C, C * V(.30, .52, 1), T)) for k, m in meshes.items() if ':' not in k or k.endswith(':1') for co, n in [m.posed(P)]]; W, H = 240, 192
    a = stage.quick(act, (head[0], head[1], top[:, 2].max() + .35 - tall / 2), 28, tall / 2 / math.tan(math.radians(21)) * max(W, H) / H, 6, (W, H), floor=-50, ground=(.05, .07, .10)); y, x = np.mgrid[0:H, 0:W]; sky = np.array([a[0, 0]] * 1)[0]; empty = np.abs(a - sky).sum(-1) < .004
    glow = np.exp(-(((x - W / 2) / (W * .55)) ** 2 + ((y - H * .55) / (H * .6)) ** 2))[..., None]; a = np.where(empty[..., None], V(.13, .17, .24) + glow * V(.20, .24, .28), a); open(portrait, 'wb').write(png(a)); print('portrait', portrait)

look = value('--look')
if look:
    os.makedirs(look, exist_ok=True); mats = [stage.matter('grey', plain_=(.42, .42, .40))] if grey else [stage.matter(f'worn{i}', mix(C, C * V(*a), T), R) for i, a in enumerate([(.95, .80, .06), (.18, .34, .98), (.92, .16, .11)])]
    def things(pose, choice=1, army=0):
        """The man in a pose, with this choice of everything there is, and nothing of what only some have (tools/models/forty.ts shows those)."""
        for k, m in meshes.items():
            n = sum(q.startswith(k[:2]) and '/' not in q for q in meshes)
            if ':' not in k or '/' not in k and int(k[2:]) == (choice - 1) % n + 1: co, normal = m.posed(pose); yield co, m.tri, m.uv, normal, mats[army % len(mats)]
    act = lambda what, t=0.: moves.pose(f'{who.CARRIES}/{what}', t); show = lambda P, k, mid, turn, far, pitch, size, army=0: stage.shoot(list(things(P, k, army)), mid, turn, far, pitch, size)
    S = act('stand'); A = act('aim') if f'{who.CARRIES}/aim' in moves.all else act('walk', .2); eye = (1.0, -.3, 7.2); big = (600, 900)
    stage.sheet(f'{look}/large.png', [[show(P, k, eye, a, 23, 14, big, k - 1) for P, k, a in ((S, 1, 35), (A, 2, 48), (S, 3, 205))]])
    if '--close' in words:
        face = S['head'][:3, 3] + V(0, 0, .7); held = A['weapon'][:3, 3]; q = (520, 520)
        stage.sheet(f'{look}/close.png', [[show(S, k, face, a, 8, p, q) for k, a, p in ((1, 15, 8), (2, 50, 20), (3, -35, 12), (1, 190, 35))], [show(A, 2, held, a, d, p, q) for a, d, p in ((50, 11, 10), (150, 10, 10), (-60, 10, 5))] + [show(S, 1, (0, 0, 1.5), 40, 11, 20, q)]])
    rows = []
    for row in who.MOVES:
        rows.append([])
        for i, (mv, t, turn) in enumerate(row):
            P = act(mv, t); co = np.concatenate([x[0] for x in things(P)]); mid = np.median(co, 0); mid[2] = np.clip(mid[2], 4, 8.5) if mv not in ('free_fall', 'hang') else mid[2]; rows[-1].append(stage.shoot(list(things(P, i + 1, i)), mid, turn, 26, floor=co[:, 2].min() - .02 if mv in ('free_fall', 'hang') else 0))
    stage.sheet(f'{look}/moves.png', rows)
print('ready', round(time.time() - start), 's')
