# What of a house is seen only while soldiers are inside: a part of its own, which models/traits.json5 shows while the game shows its POLE, the pole of the flag, which no house has but one that is held (docs/own-models.md, "Only while something is so").
# So one file stands for the empty and for the held house, and nobody fetches it twice. A family's page imports this, and builds such things under `with inside(b):`.
import contextlib, json, struct
from buildings import kit

HELD = 'p:1 boards'

@contextlib.contextmanager
def inside(b):
    part, b.part = b.part, HELD
    try: yield b
    finally: b.part = part
class OpenSky(kit.Sky):
    """They are mostly not there: they hide nothing, and their shade lies on nothing."""
    def __init__(s, b): all_ = b.pieces; b.pieces = [p for p in all_ if p.part != HELD]; super().__init__(b); b.pieces = all_
def standing(write):
    """kit.write, for which a part with a name of its own is one of the game's: a trait stands on the root, as the body does."""
    def written(path, *a):
        write(path, *a); f = open(path, 'rb').read(); n = struct.unpack('<I', f[12:16])[0]; top = json.loads(f[20:20 + n]); nodes = top['nodes']; mine = [i for i, q in enumerate(nodes) if q.get('name') == HELD]
        if not mine: return
        nodes[0]['children'] += mine; top['scenes'][0]['nodes'] = [i for i in top['scenes'][0]['nodes'] if i not in mine]; text = json.dumps(top, separators=(',', ':')).encode(); text += b' ' * (-len(text) % 4); rest = f[20 + n:]
        with open(path, 'wb') as out: out.write(struct.pack('<4sII', b'glTF', 2, 20 + len(text) + len(rest)) + struct.pack('<I4s', len(text), b'JSON') + text + rest)
    return written
kit.Sky, kit.write = OpenSky, standing(kit.write)
