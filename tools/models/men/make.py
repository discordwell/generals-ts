# Makes one of our soldiers: blender -b --factory-startup -P tools/models/men/make.py -- NAME OUT.glb [--look FOLDER] [--close] [--grey] [--shade FILE.npz] [--moves movements.glb]
#   NAME is a file beside this one (defender). Without Blender any Python with numpy does it in some seconds, without the traced shade: docs/men.md.
import sys, os
sys.dont_write_bytecode = True; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, time
import kit
from kit import *
import stage
if BLENDER: import bpy

words = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]; name, out = words[:2]; value = lambda w, other=None: words[words.index(w) + 1] if w in words else other; start = time.time()
BLENDER and bpy.ops.wm.read_factory_settings(use_empty=True); kit.KEPT = value('--shade'); who = importlib.import_module(name); man = who.make(); ps = man.parts; pack_rects(ps)
moves = stage.Moves(value('--moves', os.path.join(HERE, '../../../models/men/movements.glb'))); pose = moves.pose(who.CARRIES + '/stand', 0)
groups = {}
for p in ps: groups.setdefault(p.only or 'body', []).append(p)
meshes = {k: Mesh(v) for k, v in groups.items()}; count = {k: len(m.tri) for k, m in meshes.items()}; print('triangles', count, 'of the first choice', sum(n for k, n in count.items() if k == 'body' or k.endswith(':1'))); '--count' in words and print({k: v for m in meshes.values() for k, v in m.count.items()})
grey = '--grey' in words
if not grey:
    cs = []
    for p in ps:
        if p.like: continue
        c = Canvas(p, p.rect[2], p.rect[3]); p.paint(c); cs.append(c)
    C, T, R = finish(cs, pose); write_glb(out, {f'{k} {who.CHOICES[k[0]][0]}' if ':' in k else k: m for k, m in meshes.items()}, np.dstack([C, T]), R, name, dict(replaces=who.REPLACES, carries=who.CARRIES, **({'without': who.WITHOUT} if hasattr(who, 'WITHOUT') else {}))); print('file', out, os.path.getsize(out), 'bytes,', round(time.time() - start), 's')

look = value('--look')
if look:
    os.makedirs(look, exist_ok=True); mats = [stage.matter('grey', plain_=(.42, .42, .40))] if grey else [stage.matter(f'worn{i}', mix(C, C * V(*a), T), R) for i, a in enumerate([(.95, .80, .06), (.18, .34, .98), (.92, .16, .11)])]
    def things(pose, choice=1, army=0):
        """The man in a pose, with this choice of everything there is."""
        for k, m in meshes.items():
            n = sum(q.startswith(k[:2]) for q in meshes)
            if ':' not in k or int(k[2:]) == (choice - 1) % n + 1: co, normal = m.posed(pose); yield co, m.tri, m.uv, normal, mats[army % len(mats)]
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
