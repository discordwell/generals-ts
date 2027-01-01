# Makes one of our soldiers: blender -b --factory-startup -P tools/models/men/make.py -- NAME OUT.glb [--look FOLDER] [--theirs FILE.json] [--grey]
#   NAME is a file beside this one (defender). --look takes pictures of him; --theirs puts the game's man beside him, out of numbers from the player's own files, which stay at home.
import sys, os
sys.dont_write_bytecode = True; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, time
import kit
from kit import *
import stage
if BLENDER: import bpy

words = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]; name, out = words[:2]; value = lambda w: words[words.index(w) + 1] if w in words else None
start = time.time(); clock = lambda what: print(what, round(time.time() - start, 1), 's', flush=True); BLENDER and bpy.ops.wm.read_factory_settings(use_empty=True); kit.KEPT = value('--shade'); who = importlib.import_module(name); man = who.make(); ps = man.parts; pack_rects(ps); pose = who.standing()
groups = {}
for p in ps: groups.setdefault(p.only or 'body', []).append(p)
meshes = {k: Mesh(v) for k, v in groups.items()}; count = {k: len(m.tri) for k, m in meshes.items()}; print('triangles', count, 'of the first choice', sum(n for k, n in count.items() if k == 'body' or k.endswith(':1'))); print({k: v for m in meshes.values() for k, v in m.count.items()})
if '--grey' not in words:
    cs = []
    for p in ps:
        if p.like: continue
        c = Canvas(p, p.rect[2], p.rect[3]); p.paint(c); cs.append(c)
    C, T, R = finish(cs, pose); write_glb(out, {f'{k} {who.CHOICES[k[0]][0]}' if ':' in k else k: m for k, m in meshes.items()}, np.dstack([C, T]), R, name, dict(replaces=who.REPLACES, carries=who.CARRIES)); print('file', out, os.path.getsize(out), 'bytes,', round(time.time() - start), 's')

look = value('--look')
if look:
    os.makedirs(look, exist_ok=True); near = lambda m: np.array(m) * 1.
    def worn(army): return mix(C, C * V(*army), T)
    grey = '--grey' in words; mats = [stage.matter('grey', plain_=(.42, .42, .40))] * 3 if grey else [stage.matter(f'worn{i}', worn(a), R) for i, a in enumerate([(.86, .72, .05), (.16, .30, .95), (.90, .14, .10)])]
    def things(pose, choice=1, mat=0):
        for k, m in meshes.items():
            if k == 'body' or k.endswith(f':{choice}'): co, n = m.posed(pose); yield co, m.tri, m.uv, n, mats[mat]
    S = pose; eye = (1.2, -.2, 7.4); big = (760, 1000)
    if '--close' in words:
        stage.sheet(f'{look}/close.png', [[stage.shoot(list(things(S, k)), (.3, 0, 13.4), a, 7, p, (520, 520)) for k, a, p in ((1, 25, 15), (1, -60, 30), (2, 20, 10), (3, 70, 30))], [stage.shoot(list(things(S, 2)), q, a, d, p, (520, 520)) for q, a, d, p in ((tuple(who.WEAPON[:3, 3] + V(0, .6, 0)), 50, 10, 10), (tuple(who.WEAPON[:3, 3]), 160, 9, 5), (tuple(who.WEAPON[:3, 3]), -60, 9, 0), ((0, 0, 1.5), 40, 11, 20))]])
    stage.sheet(f'{look}/large.png', [[stage.shoot(list(things(S, k)), eye, a, 23, 14, big, 32) for k, a in ((1, 42), (2, -50), (3, 165))]])
    file = value('--theirs')
    if file:
        g = stage.Theirs(file); rows = []; skins = {}
        for views in (who.VIEWS[:4], who.VIEWS[4:]):
            a, b = [], []
            for mv, n, t in views:
                F = g.frame(mv, n); their = [(co, tri, uv, None, skins.setdefault(f, stage.matter('theirs', f) if os.path.exists(f) else mats[0])) for co, tri, uv, f in g.mesh(F)]; co = their[0][0]; mid = (co.min(0) + co.max(0)) / 2; floor = co[:, 2].min() - .02
                a.append(stage.shoot(their, mid, t - 90, 24, floor=floor)); b.append(stage.shoot(list(things(stage.after(g, mv, n, who.THEIRS, who.LEFT))), mid, t - 90, 24, floor=floor))
            rows += [a, b]
        stage.sheet(f'{look}/beside.png', rows)
    # With our own movements (write.py): --moves FILE.glb
    file = value('--moves')
    if file:
        q = stage.Moves(file); rows = []
        for views in who.MOVES:
            row = []
            for mv, t, turn in views:
                P = q.pose(mv, t); co = np.concatenate([x[0] for x in things(P)]); mid = (co.min(0) + co.max(0)) / 2; row.append(stage.shoot(list(things(P)), mid, turn, 26, floor=co[:, 2].min() - .02 if mv.split('/')[1] in ('free_fall', 'hang') else 0))
            rows.append(row)
        stage.sheet(f'{look}/moves.png', rows)
print('ready', round(time.time() - start), 's')
