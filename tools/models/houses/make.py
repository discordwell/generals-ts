# Makes the houses of the maps, those of a town with one picture that they share (town.py), on top of the toolbox for buildings (docs/buildings.md):
#
#   python3 tools/models/houses/make.py FAMILY HOUSE OUT.glb [--state damaged|ruin|rubble] [--look FOLDER] [--grey] [--alone] [--room]
#   python3 tools/models/houses/make.py FAMILY --sheet FOLDER       the picture of the town, out of all its houses as they are now
#   python3 tools/models/houses/make.py FAMILY --all FOLDER         that, and then every house in every state: HOUSE-STATE.glb
#
# FAMILY is german, stan, arab ..: FAMILY_parts.py beside this file, and its HOUSES = dict(cbtownhs01='town_houses', ..) says which program makes which house; 'grounds whole' for one that has no other state. A house takes the sheet that lies where OUT.glb goes; where none lies, and with --alone, it has all on a picture of its own.
import functools, glob, importlib, inspect, os, sys, time
sys.dont_write_bytecode = True; HERE = os.path.dirname(os.path.abspath(__file__)); MODELS = os.path.dirname(HERE); sys.path[:1] = [MODELS, os.path.join(MODELS, 'men')]           # so `kit` is that of the men, and ours is `buildings.kit`
import numpy as np
import smaller
from buildings import kit, upright
from houses import town

del kit.SIZE                                                             # or every program that takes all of the toolbox would seem to say that its picture has 1,024 points
STATES = 'whole', 'damaged', 'ruin', 'rubble'
houses = lambda family: importlib.import_module(f'houses.{family}_parts').HOUSES
def build(family, house, state):
    """A house as its program makes it: make(house, state), or make(state) of a program for one, or KINDS[house](state)"""
    who = importlib.import_module(f'houses.{houses(family)[house].split()[0]}'); kinds = getattr(who, 'KINDS', {}); b = kinds[house](state) if house in kinds else who.make(house, state) if len(inspect.signature(who.make).parameters) > 1 else who.make(state)
    b.pages, b.points = 1, getattr(b, 'points', getattr(b, 'size', getattr(who, 'SIZE', 512)))
    if not hasattr(b, 'replaces'): b.replaces = who.REPLACES[state] if hasattr(who, 'REPLACES') else who.replaces(house, state)
    return b
def write(family, house, state, out, sheet, grey=False):
    """Out: what was made, and a line about it"""
    start = time.time(); b = build(family, house, state); made = town.house(b, b.points, sheet, grey); kit.write(out, b, made, f'{house}_{state}', kit.extras(b, b.replaces)); shares = made[-1][1][0].shape[0] == 2
    if sheet: town.small(out, sheet.name if shares else None)
    upright.file(out, house); smaller.file(out)                          # roofs look straight up, for houses stand turned every way; and the file is as small as it gets
    at = np.concatenate([q[0] for parts, _ in made for q in parts.values()]); count = [sum(len(q[3]) for q in parts.values()) for parts, _ in made]; own = len(made) > shares and len(made[0][1][0])
    return b, made, f'{house} {state}: size ' + ', '.join(f'{a:.1f} to {e:.1f}' for a, e in zip(at.min(0), at.max(0))) + f'; triangles {sum(count)}' + (f', {count[-1]} of them on the sheet' if shares else '') + f', shadow {sum(len(s.tri) for q in b.cast for s in q)}; own picture {own} points' + (f', {b.sharp:.1f} a unit' if shares and len(made) > 1 else '') + f' ({len([1 for p in b.pieces[:getattr(b, "own", None)] for _ in p.sheets])} pieces); {os.path.getsize(out)} bytes, {time.time() - start:.0f} s'
def one(job): family, house, state, folder = job; return write(family, house, state, f'{folder}/{house}-{state}.glb', town.TownSheet(folder, family))[2]

def pictures(b, made, sheet, path, everything):
    """Four sides, from where one plays; and with everything by night, and where snow lies"""
    import stage
    at = np.concatenate([q[0] for parts, _ in made for q in parts.values()]); mid, far = (at.min(0) + at.max(0)) / 2, np.linalg.norm(np.ptp(at, axis=0)) * 1.25; up = lambda a, n: np.asarray(a).repeat(n // len(a), 0).repeat(n // len(a), 1)
    def paint(colour, facts, glow, how): a = colour[..., :3]; return a if how == 'day' else np.clip(a * (.22, .26, .4) + up(glow, len(a)), 0, 1) if how == 'night' else up(facts[..., :1].repeat(3, 2), len(a)) * .85 + .1
    def shot(how, turn, pitch=40): return stage.quick([(q[0], q[3], q[2], q[1], paint(*(pictures if len(pictures[0]) > 2 else sheet.pictures), how)) for parts, pictures in made for q in parts.values()], mid, turn, far, pitch, (620, 460))
    stage.sheet(path, [[shot('day', turn) for turn in (-45, 45, 135, 225)]] + ([[shot('night', -45), shot('night', 135), shot('snow', -45), shot('day', 20, 12)]] if everything else []))

if __name__ == '__main__':
    words = sys.argv[1:]; family, word, out = words[:3]; told = lambda name, other=None: words[words.index(name) + 1] if name in words else other; workers = min(4, os.cpu_count() or 1)
    if word in ('--sheet', '--all'):
        jobs = {(house, state): functools.partial(build, family, house, state) for house, how in houses(family).items() for state in how.split()[1:] or STATES}; town.sheet(family, out, jobs, workers)
        if word == '--all':
            with town.Pool(workers) as pool: [print(line, flush=True) for line in pool.imap(one, [(family, house, state, out) for house, state in jobs])]
            for old in glob.glob(f'{out}/{family}-????*.webp'): old.startswith(f'{out}/{town.TownSheet(out, family).name}') or os.remove(old)
    else:
        state, folder = told('--state', 'whole'), os.path.dirname(os.path.abspath(out)); sheet = town.TownSheet(folder, family) if os.path.exists(f'{folder}/{family}.json') and '--alone' not in words else None; b, made, line = write(family, word, state, out, sheet, '--grey' in words); print(line if sheet else f'{line} (no sheet of {family})')
        if '--room' in words:                                            # what takes the room on its own picture
            rows = sorted(((np.prod(town.span(sh)[1]) * p.fine ** 2, p.fine, np.round(town.span(sh)[1], 1).tolist(), len(p.places)) for p in b.pieces[:getattr(b, 'own', None)] for sh in p.sheets), key=lambda r: -r[0]); [print(round(q[0]), *q[1:]) for q in rows[:16]]
        if look := told('--look'): os.makedirs(look, exist_ok=True); pictures(b, made, sheet, f'{look}/{word}-{state}.png', '--quick' not in words)
