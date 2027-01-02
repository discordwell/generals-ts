# Makes one of our buildings: python3 tools/models/buildings/make.py NAME OUT.glb [--state damaged|ruin] [--look FOLDER] [--grey]
#   NAME is a file beside this one (barracks_usa). Needs numpy, Pillow and a C compiler (docs/buildings.md).
import importlib, os, sys, time
sys.dont_write_bytecode = True; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:1] = [os.path.dirname(HERE), os.path.join(os.path.dirname(HERE), 'men')]           # so `kit` is that of the men, and ours is `buildings.kit`
import numpy as np
from buildings import evenly, kit, upright
import smaller

words = sys.argv[1:]; name, out = words[:2]; start = time.time(); who = importlib.import_module(f'buildings.{name}'); state = words[words.index('--state') + 1] if '--state' in words else 'whole'
b = who.make(state); made = kit.finish(b, '--grey' in words); leant = evenly.lean(made) if getattr(who, 'EVENLY', False) else []; extras = kit.extras(b, who.REPLACES[state]); kit.write(out, b, made, name, extras); leant and evenly.add(out, leant)
if hasattr(who, 'after'): who.after(out, b)                               # bridge_parts.py: the shadow of each piece by itself, and the ends that run out
smaller.file(out); said = upright.file(out, who.REPLACES[state][0]); said and print('upright', said)
at = np.concatenate([q[0] for parts, _ in made for q in parts.values()]); count = {}; [count.__setitem__(k, count.get(k, 0) + len(q[3])) for parts, _ in made for k, q in parts.items()]
print('size', *(f'{a:.1f} to {b:.1f}' for a, b in zip(at.min(0), at.max(0)))); print('triangles', sum(count.values()), count, 'shadow', sum(len(s.tri) for q in b.cast for s in q)); print('extras', extras); print('file', out, os.path.getsize(out), 'bytes,', round(time.time() - start, 1), 's')

if '--look' in words:                                                     # four sides, from where one plays; by night; and where snow lies
    import stage
    look = words[words.index('--look') + 1]; os.makedirs(look, exist_ok=True); mid = (at.min(0) + at.max(0)) / 2; far = np.linalg.norm(np.ptp(at, axis=0)) * 1.2; up = lambda a, n: np.asarray(a).repeat(n // len(a), 0).repeat(n // len(a), 1)
    def paint(colour, facts, glow, how):
        a = colour[..., :3] * (1 - colour[..., 3:] * (1 - np.array((.19, .38, 1)))); return a if how == 'day' else np.clip(a * (.22, .26, .4) + up(glow, len(a)), 0, 1) if how == 'night' else up(facts[..., :1].repeat(3, 2), len(a)) * .85 + .1
    def shot(how, turn, pitch=40): return stage.quick([(q[0], q[3], q[2], q[1], paint(*pictures, how)) for parts, pictures in made for q in parts.values()], mid, turn, far, pitch, (900, 660))
    stage.sheet(f'{look}/{name}-{state}.png', [[shot('day', -45), shot('day', 45)], [shot('day', 135), shot('day', 225)]]); stage.sheet(f'{look}/{name}-{state}-night-snow.png', [[shot('night', -45), shot('snow', -45)]])
