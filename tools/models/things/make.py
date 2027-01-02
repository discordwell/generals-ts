# Makes the small things of one family: python3 tools/models/things/make.py FAMILY FOLDER [NAME ...] [--grey]
#   FAMILY is a file beside this one (crates). Each thing becomes FOLDER/NAME.glb, NAME being the game's model in whose place it stands. Needs numpy, Pillow and a C compiler (docs/vehicles.md).
import importlib, os, sys, time
sys.dont_write_bytecode = True; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:1] = [os.path.dirname(HERE), os.path.join(os.path.dirname(HERE), 'men')]           # so `kit` is that of the men, and ours is `vehicles.kit`
from things import things

words = [w for w in sys.argv[1:] if not w.startswith('--')]; family, folder, only = words[0], words[1], words[2:]; module = importlib.import_module(f'things.{family}'); every, finish = module.ALL, getattr(module, 'finish', things.finish); os.makedirs(folder, exist_ok=True)
for name, make in every.items():
    if only and name not in only: continue
    start, path = time.time(), os.path.join(folder, f'{name}.glb'); triangles, size = finish(make(), path, name, name, '--grey' in sys.argv)
    print(f'{name}: {triangles} triangles, {" x ".join(f"{q:.1f}" for q in size)}, {os.path.getsize(path)} bytes, {time.time() - start:.1f} s')
