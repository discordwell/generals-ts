# All building sites of China at once, with the one picture that they share beside them: python3 tools/models/buildings/built_cn_all.py FOLDER [BEGINNING OF STATE ...]
#   Each file is called after the first of the game's models in whose place it stands. One alone: make.py built_cn OUT.glb --state barracks_site_low
import os, sys
sys.dont_write_bytecode = True; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:1] = [os.path.dirname(HERE), os.path.join(os.path.dirname(HERE), 'men')]
import smaller
from buildings import kit, built_cn

folder, *some = sys.argv[1:]; os.makedirs(folder, exist_ok=True)
for state, replaces in built_cn.REPLACES.items():
    if some and not state.startswith(tuple(some)): continue
    b = built_cn.make(state); made = kit.finish(b); out = f'{folder}/{replaces[0]}.glb'; kit.write(out, b, made, 'built_cn', kit.extras(b, replaces)); smaller.file(out); rows = made[0][0].values()
    print(f'{state:24} {replaces[0]:16} {sum(len(q[3]) for q in rows):5} triangles {sum(len(q[0]) for q in rows):5} corners {os.path.getsize(out) / 1000:4.0f} KB  for {len(replaces)}', flush=True)
