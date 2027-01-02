# Makes one of our vehicles: python3 tools/models/vehicles/make.py NAME OUT.glb [--damaged] [--look FOLDER] [--grey]
#   NAME is a file beside this one (crusader). Needs numpy, Pillow and a C compiler (docs/vehicles.md).
import importlib, os, sys, time
sys.dont_write_bytecode = True; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:1] = [os.path.dirname(HERE), os.path.join(os.path.dirname(HERE), 'men')]           # so `kit` is that of the men, and ours is `vehicles.kit`
import numpy as np
from vehicles import kit
import smaller

words = sys.argv[1:]; name, out = words[:2]; start = time.time(); who = importlib.import_module(f'vehicles.{name}'); damaged = '--damaged' in words
if hasattr(who, 'ALL'):          # many small things in one file, each by the name of the game's model in whose place it stands, which is that of OUT.glb (wrecks.py)
    from vehicles import wreck_parts
    model = os.path.basename(out)[:-4]; triangles, size = wreck_parts.finish(who.ALL[model](), out, model, '--grey' in words); print(f'{model}: {triangles} triangles, {" x ".join(f"{q:.1f}" for q in size)}, {os.path.getsize(out)} bytes, {time.time() - start:.1f} s'); sys.exit()
# `various` only where the program has one of its own, and not that of a vehicle from which it has taken everything over (battlebus_hulk.py)
v = (who.various if getattr(getattr(who, 'various', None), '__module__', '') == who.__name__ else who.make)(damaged); picture, facts = kit.finish(v, '--grey' in words); parts = kit.meshes(v); extras = kit.extras(v, who.DAMAGED if damaged else who.REPLACES); kit.write(out, parts, picture, facts, name, extras, getattr(v, 'tight', False)); smaller.file(out)
at = np.concatenate([q[0] for q in parts.values()]); print('size', *(f'{a:.1f} to {b:.1f}' for a, b in zip(at.min(0), at.max(0)))); print('triangles', sum(len(q[3]) for q in parts.values()), {k: len(q[3]) for k, q in parts.items()}); print('extras', extras); print('file', out, os.path.getsize(out), 'bytes,', round(time.time() - start, 1), 's')

if '--look' in words:
    import stage
    look = words[words.index('--look') + 1]; os.makedirs(look, exist_ok=True); tall = max(2, int(at[:, 2].max())); mid = (at.min(0) + at.max(0)) / 2; far = np.linalg.norm(np.ptp(at, axis=0)) * 1.35
    things = lambda army: [(*[q[0], q[3], q[2], q[1]], picture[..., :3] * (1 - picture[..., 3:] * (1 - np.array(army)))) for q in parts.values()]; blue, red = (.19, .38, 1), (1, .16, .09)
    lies = np.repeat(facts[..., :1].repeat(2, 0).repeat(2, 1), 3, 2) * .85 + .1; snow = [(q[0], q[3], q[2], q[1], lies) for q in parts.values()]          # where snow and dust come to lie, white
    stage.sheet(f'{look}/{name}-lies.png', [[stage.quick(snow, mid, a, far, p, (760, 560)) for a, p in ((35, 40), (205, 40))]])
    stage.sheet(f'{look}/{name}{"_d" if damaged else ""}.png', [[stage.quick(things(c), mid, a, d, p, (760, 560)) for c, a, d, p in row] for row in (((blue, 35, far, 28), (red, 205, far, 30)), ((red, 90, far, 8), (blue, 35, far * 1.9, 37.5)))])
