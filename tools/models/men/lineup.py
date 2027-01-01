# All our soldiers side by side at the size of the game, plain grey and in an army's colour, and how much of each is the army's: python3 tools/models/men/lineup.py OUT.png NAME... [--high 70] [--large] [--mute]
#   Seen as one plays: from 37.5 degrees above. --high: how many points a standing man is high. --large: the same picture drawn four times as large. --mute: no names, for somebody who shall say who is who; the order is in OUT.txt.
import sys, os
sys.dont_write_bytecode = True; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, zlib
import kit
from kit import *
import stage

words = sys.argv[1:]; value = lambda w, other: words[words.index(w) + 1] if w in words else other
out = words[0]; high = int(value('--high', 70)); names = [w for i, w in enumerate(words[1:], 1) if not w.startswith('--') and words[i - 1] != '--high']; BLUE = V(.18, .34, .98); TURNS = (35, 125, 215, 305); MARK = V(1, 0, 1)
moves = stage.Moves(os.path.join(HERE, '../../../models/men/movements.glb')); SEAT = {n: m.copy() for n, m in REST.items()}

def pictures(name):
    REST.update({n: m.copy() for n, m in SEAT.items()}); who = importlib.import_module(name); man = who.make(); ps = [p for p in man.parts if not p.only or p.only.endswith(':1')]; pack_rects(ps); m = Mesh(ps); cs = []
    for p in ps:
        if p.like: continue
        c = Canvas(p, p.rect[2], p.rect[3]); p.paint(c); cs.append(c)
    acts = [a for a in ('stand', 'aim', 'run') if f'{who.CARRIES}/{a}' in moves.all]; C, T, _ = finish(cs, moves.pose(f'{who.CARRIES}/stand', 0), getattr(who, 'PLAIN', False)); rows = {'grey': [], 'army': []}; share = []
    far = 12.9 * .79 * (high * 2) / (2 * math.tan(math.radians(21))) / high          # so that 12.9 units upright are `high` points at 37.5 degrees
    for a in acts:
        co, n = m.posed(moves.pose(f'{who.CARRIES}/{a}', .1)); mid = V(*np.median(co[:, :2], 0), 6.3)
        for turn in TURNS if a == 'stand' else TURNS[:2]:
            show = lambda mat: stage.quick([(co, m.tri, m.uv, n, mat)], mid, turn, far, size=(high * 2, high * 2))
            rows['grey'].append(show(V(.42, .42, .40))); rows['army'].append(show(mix(C, C * BLUE, T))); q = stage.quick([(co, m.tri, m.uv, n, np.broadcast_to(MARK, C.shape) * T[..., None])], mid, turn, far, size=(high * 2, high * 2), fine=1, ground=(0, .6, 0)); body = np.abs(q[..., 1] - .6 ** (1 / 2.2)) > .25; share.append(((q[..., 0] > .25) & body).sum() / max(body.sum(), 1))
    return rows, np.mean(share)

if __name__ == '__main__':
    table = []; grey, army = [], []
    for name in names: rows, s = pictures(name); grey.append(np.concatenate(rows['grey'], 1)); army.append(np.concatenate(rows['army'], 1)); table.append((name, s)); print(f'{name}: {100 * s:.1f} of 100 points are the army\'s')
    w = max(g.shape[1] for g in grey); pad = lambda g: np.pad(g, [(0, 0), (0, w - g.shape[1]), (0, 0)], 'edge'); S = np.concatenate([np.concatenate([pad(g), pad(a)], 1) for g, a in list(zip(grey, army))[::-1]], 0); S = np.kron(S, np.ones((4, 4, 1))) if '--large' in words else S
    open(out, 'wb').write(png(S)); open(os.path.splitext(out)[0] + '.txt', 'w').write('\n'.join(f'{i + 1} {n} {100 * s:.1f}' for i, (n, s) in enumerate(table)) + '\n'); print('sheet', out)
