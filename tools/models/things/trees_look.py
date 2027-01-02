# Trees as the game's camera sees them, without the game: quick looks while one makes a kind, and how many points it covers.
import ctypes, os, subprocess, tempfile, zlib
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
PITCH, FAR, CUT = 37.5, 509., 96 / 255      # the usual camera: how steep it looks down and from how far; what has less alpha is a hole (rust/draw/src/trees.rs)
# Light as maps have it: what comes from everywhere, and the way to each sun with its colour. A sun stands low in this game.
LIGHTS = dict(green=((.22, .20, .17), (((.58, -.69, .42), (1, 1, .78)), ((-.69, .66, .29), (.22, .22, .31)), ((.42, .85, .31), (.11, .17, .22)))), desert=((.43, .35, .30), (((.96, -.05, .28), (.90, .47, .27)), ((0, 0, 1), (.16, .16, .24)))),
    snow=((.31, .31, .35), (((.81, -.39, .44), (1, 1, .78)), ((-.99, -.10, .05), (.24, .24, .31)), ((-.28, .90, .33), (.11, .11, .17)))), night=((.16, .18, .30), (((.5, -.5, .7), (.22, .26, .42)),)))
AMBIENT, SUNS = LIGHTS['green']

_lib = None
def lib():
    """trees_draw.c, compiled once for each machine."""
    global _lib
    if _lib is None:
        src = os.path.join(HERE, 'trees_draw.c'); path = os.path.join(tempfile.gettempdir(), f'trees-draw-{os.getuid()}-{zlib.crc32(open(src, "rb").read()):x}.so')
        if not os.path.exists(path): subprocess.run(['cc', '-O2', '-shared', '-fPIC', '-o', f'{path}.{os.getpid()}', src, '-lm'], check=True); os.replace(f'{path}.{os.getpid()}', path)
        _lib = ctypes.CDLL(path)
    return _lib

def levels(picture):
    """A picture (RGBA, 0 to 255) and its smaller forms, each the mean of four points, as the card makes them."""
    p = np.asarray(picture, 'f4') / 255; out = [np.ascontiguousarray(p)]
    while p.shape[0] > 1: p = p.reshape(p.shape[0] // 2, 2, p.shape[1] // 2, 2, 4).mean((1, 3)); out.append(np.ascontiguousarray(p))
    return out

def look(trees, turn=0, pitch=PITCH, scale=3.4, size=(480, 480), middle=(0, 0, 20), ground=(.36, .36, .22), fine=4, far=FAR, suns=SUNS, ambient=AMBIENT, is_bare=False):
    """trees: [(mesh, place, turn, size)], a mesh has P, N, uv, C, T and `levels`. Comes back as RGB of 0 to 255, how many points they cover, and how many the card works out for them, holes and hidden ones too. `scale`: points for a unit in the middle."""
    w, h = size[0] * fine, size[1] * fine; out = np.zeros((h, w, 4), 'f4'); near = np.zeros((h, w), 'f4'); t, p = np.radians(turn), np.radians(pitch)
    ahead = np.array([np.cos(t) * np.cos(p), np.sin(t) * np.cos(p), -np.sin(p)]); right = np.array([np.sin(t), -np.cos(t), 0]); up = np.cross(right, ahead); eye = np.array(middle) - ahead * far; drawn = ctypes.c_double(0)
    for mesh, place, own, big in trees:
        c, s = np.cos(own), np.sin(own); R = np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]]); P = mesh['P'] @ R.T * big + place - eye; N = mesh['N'] @ R.T
        light = np.array(ambient)[None].repeat(len(P), 0)
        for way, colour in suns: way = np.array(way) / np.linalg.norm(way); light = light + np.clip(N @ way, 0, 1)[:, None] * colour
        light = np.clip(light, 0, 1) * mesh['C'][:, :3]; z = P @ ahead; k = far * scale * fine / z
        V = np.c_[w / 2 + P @ right * k, h / 2 - P @ up * k, far / z, mesh['uv'], light].astype('f4'); T = np.ascontiguousarray(V[mesh['T']])
        L = mesh['levels']; ptr = (ctypes.c_void_p * len(L))(*[l.ctypes.data for l in L]); side = (ctypes.c_int * len(L))(*[l.shape[0] for l in L]); q = lambda a: a.ctypes.data_as(ctypes.c_void_p)
        lib().draw_trees(len(T), q(T), len(L), ptr, side, (ctypes.c_float * len(L))(*(mesh.get('cuts') or [CUT] * len(L))), fine, w, h, int(mesh.get('culls', False)), q(near), q(out), ctypes.byref(drawn))
    there = out[..., 3:]; covered = float(there.sum()) / fine ** 2
    if is_bare: return there[..., 0].reshape(size[1], fine, size[0], fine).mean((1, 3)), (covered, drawn.value / fine ** 2)
    c = out[..., :3] + (1 - there) * np.array(ground, 'f4'); return (c.reshape(size[1], fine, size[0], fine, 3).mean((1, 3)) * 255).clip(0, 255), (covered, drawn.value / fine ** 2)

def tone(mesh, turns=8, middle=(0, 0, 20), light='green', **more):
    """The mean colour of what one sees of it from all sides, 0 to 255"""
    meshes = mesh if isinstance(mesh, list) else [mesh]; ambient, suns = LIGHTS[light]; sum_, n = 0, 0
    for k in range(turns):
        p = [look([(m, (0, 0, 0), 0, 1) for m in meshes], turn=360 * k / turns, size=(200, 260), middle=middle, fine=2, ground=(g,) * 3, ambient=ambient, suns=suns, **more)[0] for g in (0, 1)]; there = 1 - (p[1] - p[0])[..., :1] / 255; on = there[..., 0] > .5; sum_ = sum_ + (p[0][on] / there[on]).sum(0); n += on.sum()
    return sum_ / n

def covers(mesh, turns=8, middle=(0, 0, 20), **more):
    """From where one plays, from so many directions: points covered, holes left out, and points worked out, a row for each."""
    meshes = mesh if isinstance(mesh, list) else [mesh]; return np.array([look([(m, (0, 0, 0), 0, 1) for m in meshes], turn=360 * k / turns, size=(256, 320), middle=middle, is_bare=True, **more)[1] for k in range(turns)])

def sheet(path, rows, gap=6):
    """Pictures in rows, one file"""
    rows = [[np.asarray(p).astype('u1') for p in r] for r in rows]; w = max(sum(p.shape[1] + gap for p in r) for r in rows); out = Image.new('RGB', (w, sum(max(p.shape[0] for p in r) + gap for r in rows)), (20, 20, 20)); y = 0
    for r in rows:
        x = 0
        for p in r: out.paste(Image.fromarray(p), (x, y)); x += p.shape[1] + gap
        y += max(p.shape[0] for p in r) + gap
    out.save(path, quality=90)
