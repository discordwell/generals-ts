# Men of one kind with their faces and things by lot, in some seconds and without the page (tools/models/forty.ts shows them as the game deals them out): python3 tools/models/men/deal.py OUT.png NAME [--from 1] [--count 40] [--army blue] [--far | --near] [--shade FILE.npz] [--who a:3,c:1/12] [--act stand]
#   --far: as large as where one plays; else each from near by. --who: all of them have just these choices, to look at a find by itself. What each has stands in the output.
import sys, os
sys.dont_write_bytecode = True; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib
import kit
from kit import *
import stage

ARMIES = dict(blue=(.18, .34, .98), red=(.92, .16, .11), gold=(.95, .80, .06), green=(.24, .82, .18))
def dressed(name, shade=None):
    """A man's page made once: his module, his meshes by choice, and the picture."""
    kit.KEPT = shade; who = importlib.import_module(name); man = who.make(); ps = man.parts; pack_rects(ps); groups = {}; cs = []
    for p in ps:
        groups.setdefault(p.only or '', []).append(p)
        if not p.like: c = Canvas(p, p.rect[2], p.rect[3]); p.paint(c); cs.append(c)
    moves = stage.Moves(os.path.join(HERE, '../../../models/men/movements.glb')); C, T, _ = finish(cs, moves.pose(who.CARRIES + '/stand', 0), getattr(who, 'PLAIN', False)); return who, {k: Mesh(v) for k, v in groups.items()}, C, T, moves, getattr(man, 'needs', {})

if __name__ == '__main__':
    words = sys.argv[1:]; value = lambda w, other=None: words[words.index(w) + 1] if w in words else other; out, name = words[:2]; who, meshes, C, T, moves, needs = dressed(name, value('--shade')); paint = mix(C, C * V(*ARMIES[value('--army', 'blue')]), T); only = set(value('--who', '').split(',')) - {''}
    first, count = int(value('--from', 1)), int(value('--count', 40)); far = '--far' in words; size = (200, 200) if far else (300, 400); row = []; act = value('--act', 'stand')
    for i in range(count):
        on = [k for k in meshes if not k or (k in only if only else wears(k, first + i, meshes, needs))]; print(first + i, ' '.join(f'{k} {who.CHOICES[k[0]][0]}' for k in on if k)); P = moves.pose(f'{who.CARRIES}/{act}', .4 * i % 2); eye = P['head'][:3, 3]; turn = (35, 75, -30, 110, 15, -60)[i % 6]
        row.append(stage.shoot([(co, meshes[k].tri, meshes[k].uv, n, paint) for k in on for co, n in [meshes[k].posed(P)]], V(eye[0], eye[1], 6.5 if far else 10.9), turn, 52 if far else 15, 37.5 if far else 18, size, floor=0))
    w = 10 if far else 8; stage.sheet(out, [row[i:i + w] for i in range(0, count, w)])
