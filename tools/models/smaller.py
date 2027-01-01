# Makes finished models of ours smaller, and nobody sees a difference: python3 tools/models/smaller.py FILE.glb ... (docs/own-models.md, "How large a file is"). Needs numpy, and Pillow for the pictures.
#   Each file is written anew in its place. The make.py of every kit does it at its end, and who has been through it once comes out the same a second time.
#
# Places stay as they are, to the last bit. Normals are bytes, places in the picture are numbers of two bytes where they lie within it, weights are bytes that are 255 together, bones are bytes. Corners that are the same in all of that are there
# once, and so are rows of numbers and pictures. The description is as short as the format lets it be. Of a colour picture only the colour is packed harder (QUALITY); its alpha, and every other picture, keeps each point. The movements of our men
# (men/write.py) lie in five long rows and not in fifteen thousand short ones: `movements`, which src/formats/movements.ts reads.
import io, json, math, os, struct, sys
import numpy as np
try: from PIL import Image
except ImportError: Image = None          # Blender's own Python

QUALITY = 80                              # of colour pictures, in the kits as well. `quality` in the extras of a picture says that it has been packed so, and nobody packs it a second time: each time takes something away
RATE = 30                                 # pictures a second in the movements
DTYPES = {5120: 'i1', 5121: 'u1', 5122: '<i2', 5123: '<u2', 5125: '<u4', 5126: '<f4'}; WIDE = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
CODES = {np.dtype(d): k for k, d in DTYPES.items()}; MOST = {5120: 127, 5121: 255, 5122: 32767, 5123: 65535}
WHAT = 'rotation', 'translation', 'scale'; HALF = 16383 * 2 ** .5          # of a turn's four numbers the three small ones are .7071 at most


class Glb:
    """A finished file. J: its description."""
    def __init__(s, path):
        b = path if isinstance(path, bytes) else open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; s.J, s.B = json.loads(b[20:20 + n]), b[28 + n:]
    def piece(s, i): v = s.J['bufferViews'][i]; o = v.get('byteOffset', 0); return s.B[o:o + v['byteLength']]
    def raw(s, i):
        """The numbers of an accessor as they stand there, a row for each."""
        a = s.J['accessors'][i]; v = s.J['bufferViews'][a['bufferView']]; d = np.dtype(DTYPES[a['componentType']]); k = WIDE[a['type']]
        return np.ndarray((a['count'], k), d, s.B, v.get('byteOffset', 0) + a.get('byteOffset', 0), (v.get('byteStride') or d.itemsize * k, d.itemsize)).copy()
    def numbers(s, i):
        """And what they mean."""
        a, q = s.J['accessors'][i], s.raw(i).astype(float); return np.maximum(q / MOST[a['componentType']], -1) if a.get('normalized') else q
    def movements(s):
        """[(name, extras, [(bone, what, seconds, values)])], out of short rows or long ones."""
        J, nodes = s.J, s.J['nodes']; long = J['scenes'][0].get('extras', {}).get('movements')
        if not long: return [(a['name'], a.get('extras', {}), [(nodes[c['target']['node']]['name'], c['target']['path'], s.numbers(q['input'])[:, 0], s.numbers(q['output'])) for c in a['channels'] for q in [a['samplers'][c['sampler']]]]) for a in J.get('animations', [])]
        rows, of, times, places = (s.numbers(long[k]) for k in ('rows', 'of', 'times', 'places')); turns, places, made = four(s.raw(long['turns'])), places * long['step'], []
        for head, at, first in rows.astype(int).reshape(-1, 3): n, what = head >> 16, head >> 8 & 255; made.append((nodes[J['skins'][0]['joints'][head & 255]]['name'], WHAT[what], times[at:at + n, 0] / RATE, (places if what else turns)[first:first + n]))
        return [(m['name'], {k: q for k, q in m.items() if k not in ('name', 'rows')}, [made[int(i)] for i in of[m['rows'][0]:sum(m['rows']), 0]]) for m in long['all']]


def three(q):
    """Turns in six bytes and not in eight: the largest of the four numbers follows from the others. The lowest bits of the three that stay say which one is left out, and whether it is below 0. Nothing turns by more than a hundredth of a degree."""
    i = np.abs(q).argmax(1); rest = np.array([[1, 2, 3], [0, 2, 3], [0, 1, 3], [0, 1, 2]])[i]; below = np.take_along_axis(q, i[:, None], 1)[:, 0] < 0
    return (np.rint(np.take_along_axis(q, rest, 1) / np.linalg.norm(q, axis=1, keepdims=True) * HALF).astype(int) * 2 + np.stack([i & 1, i >> 1, below], 1)).astype('<i2')
def four(r):
    """And back."""
    r = r.astype(int); bit, small = r & 1, (r >> 1) / HALF; i = bit[:, 0] + 2 * bit[:, 1]; q = np.empty((len(r), 4)); np.put_along_axis(q, np.array([[1, 2, 3], [0, 2, 3], [0, 1, 3], [0, 1, 2]])[i], small, 1)
    np.put_along_axis(q, i[:, None], (np.sqrt(np.maximum(1 - (small ** 2).sum(1), 0)) * np.where(bit[:, 2], -1, 1))[:, None], 1); return q

def pack(J, views):
    """The file. Rows of numbers that are equally wide lie in one piece."""
    out, J['bufferViews'] = bytearray(), []
    for b, more in views: J['bufferViews'].append(dict(buffer=0, byteOffset=len(out), byteLength=len(b), **more)); out += b; out += bytes(-len(out) % 4)
    J['buffers'] = [dict(byteLength=len(out))]; text = json.dumps(J, separators=(',', ':')).encode(); text += b' ' * (-len(text) % 4)
    return struct.pack('<4sII', b'glTF', 2, len(text) + len(out) + 28) + struct.pack('<I4s', len(text), b'JSON') + text + struct.pack('<I4s', len(out), b'BIN\0') + bytes(out)

class Rows:
    """Rows of numbers on their way into a file, each once."""
    def __init__(s): s.acc, s.had, s.views = [], {}, {}
    def put(s, a, kind, wide=None, **more):
        """wide: how many bytes each takes, if they lie in one piece with others; the rest of it is empty."""
        a = np.ascontiguousarray(a); own = a.dtype.itemsize * a.shape[1]; full = a if wide in (None, own) else np.pad(a, ((0, 0), (0, (wide - own) // a.dtype.itemsize))); b = full.tobytes(); key = kind, a.dtype.str, wide, b
        if key not in s.had:
            view = s.views.setdefault((wide, wide or a.dtype.itemsize), bytearray()); s.had[key] = len(s.acc)
            s.acc.append(dict(bufferView=(wide, wide or a.dtype.itemsize), **({'byteOffset': len(view)} if view else {}), componentType=CODES[a.dtype], count=len(a), type=kind, **more)); view += b; view += bytes(-len(view) % 4)
        return s.had[key]
    def end(s):
        """(the accessors, their pieces)"""
        number = {k: i for i, k in enumerate(s.views)}
        return [dict(a, bufferView=number[a['bufferView']]) for a in s.acc], [(bytes(b), dict(byteStride=wide) if wide else {}) for (wide, _), b in s.views.items()]

short = lambda a: [float(str(x)) for x in a]          # a number of four bytes in as few digits as say it


# ---------------------------------------------------------------- corners
def normals(n):
    """As bytes. Whoever reads one makes it as long as 1 again, so of some lengths, a tenth shorter at most, that one is taken with which the bytes point where it does: five times as near as with the full length alone."""
    long = np.linalg.norm(n, axis=1, keepdims=True); n = n / np.where(long > 0, long, 1); best, near = np.zeros(n.shape, 'i1'), np.full(len(n), -2.)
    for most in np.arange(127, 114, -.5): q = np.rint(n * most); fits = (q * n).sum(1) / np.maximum(np.linalg.norm(q, axis=1), 1e-9); on = fits > near + 1e-12; best[on], near[on] = q[on], fits[on]
    return best
def weights(w):
    """Bytes as src/formats/ownmodel.ts makes them, so that it comes to the same: the largest first, and what is missing to 255 goes to the fourth, or to the first if there are not so many."""
    order = np.argsort(-w, 1, kind='stable'); q = np.take_along_axis(w, order, 1); has_four = q[:, 3] > 0; q = np.floor(255 * q / q.sum(1, keepdims=True) + .5).astype(int); left = np.full(len(q), 255)
    for k in range(4): q[:, k] = np.minimum(left, np.where(has_four, left, 0) if k == 3 else q[:, k]); left -= q[:, k]
    q[:, 0] += left; out = np.empty(w.shape, 'u1'); np.put_along_axis(out, order, q.astype('u1'), 1); return out

def corners(glb, part, rows):
    """A mesh's attributes and indices anew, those that src/formats/ownmodel.ts reads."""
    at, acc = part['attributes'], glb.J['accessors']
    def get(name, dtype=None):
        """(as it stands there, None if it has this form already or is not there, else what it means)"""
        if name not in at: return None, None
        a = glb.raw(at[name]); return a, None if a.dtype == dtype and acc[at[name]].get('normalized') else glb.numbers(at[name])
    (place, _), (normal, n), (flat, f), (bones, _), (hold, h) = get('POSITION'), get('NORMAL', 'i1'), get('TEXCOORD_0', '<u2'), get('JOINTS_0'), get('WEIGHTS_0', 'u1'); order = glb.raw(part['indices'])[:, 0].astype(int) if 'indices' in part else np.arange(len(place))
    if n is not None: normal = normals(n)
    if f is not None: flat = np.rint(f * 65535).astype('<u2') if f.min() >= 0 and f.max() <= 1 else f.astype('<f4')          # a track's picture goes on past 1, and so does the wire of a fence
    if h is not None: hold = weights(h)
    if hold is not None: bones = np.where(hold > 0, bones, 0); bones = bones.astype('u1') if bones.max() < 256 else bones
    key = np.concatenate([np.ascontiguousarray(a).view('u1').reshape(len(place), -1) for a in (place, normal, flat, bones, hold) if a is not None], 1); _, first, same = np.unique(key[order], axis=0, return_index=True, return_inverse=True)
    rank = np.argsort(np.argsort(order[first], kind='stable'), kind='stable'); keep = np.sort(order[first]); order = rank[same.ravel()]          # the corners that are left stand in the order in which they stood
    ends = short if place.dtype == '<f4' else np.ndarray.tolist; parts_of_1 = {'normalized': True} if acc[at['POSITION']].get('normalized') else {}          # places as whole numbers, which the trains have, stay so
    new = dict(POSITION=rows.put(place[keep], 'VEC3', {4: 12, 2: 8, 1: 4}[place.itemsize], **parts_of_1, min=ends(place[keep].min(0)), max=ends(place[keep].max(0))))
    if normal is not None: new['NORMAL'] = rows.put(normal[keep], 'VEC3', 4, normalized=True)
    if flat is not None: new['TEXCOORD_0'] = rows.put(flat[keep], 'VEC2', 4, normalized=True) if flat.dtype == '<u2' else rows.put(flat[keep], 'VEC2', 8)
    if hold is not None: new['JOINTS_0'] = rows.put(bones[keep], 'VEC4', 4 * bones.itemsize); new['WEIGHTS_0'] = rows.put(hold[keep], 'VEC4', 4, normalized=True)
    return dict(part, attributes=new, indices=rows.put(order.astype('<u2' if len(keep) < 65536 else '<u4')[:, None], 'SCALAR'))


# ---------------------------------------------------------------- pictures
def picture(b, kind, is_colour, quality):
    """(bytes, type, quality). What is no colour keeps every point."""
    if Image is None or kind == 'image/webp' and (quality or not is_colour): return b, kind, quality
    with Image.open(io.BytesIO(b)) as i: i = i.convert('RGBA' if i.mode in ('RGBA', 'LA', 'PA') or 'transparency' in i.info else 'RGB')
    f = io.BytesIO(); i.save(f, 'WEBP', method=6, exact=True, **(dict(quality=QUALITY, alpha_quality=100) if is_colour else dict(lossless=True, quality=100))); new = f.getvalue()
    return (new, 'image/webp', QUALITY if is_colour else None) if len(new) < len(b) else (b, kind, QUALITY if is_colour else None)

def pictures(glb, J):
    """The pieces of all pictures; `images` and `textures` go to them."""
    if 'images' not in J: return []
    source = lambda t: t.get('extensions', {}).get('EXT_texture_webp', {}).get('source', t.get('source')); colour = {source(J['textures'][q['index']]) for m in J.get('materials', []) for q in [m.get('pbrMetallicRoughness', {}).get('baseColorTexture')] if q}
    images, pieces, number, had = [], [], {}, {}
    for i, image in enumerate(J['images']):
        if 'bufferView' not in image: number[i] = len(images); images.append(image); continue          # it lies beside the file
        b = glb.piece(image['bufferView']); key = b, i in colour
        if key not in had: had[key] = len(images); b, kind, quality = picture(b, image['mimeType'], i in colour, image.get('extras', {}).get('quality')); images.append(dict(image, mimeType=kind, bufferView=len(pieces), **({'extras': dict(image.get('extras', {}), quality=quality)} if quality else {}))); pieces.append((b, {}))
        number[i] = had[key]
    for t in J['textures']:
        i = number[source(t)]; t.pop('source', None); t.pop('extensions', None); t.update(dict(extensions=dict(EXT_texture_webp=dict(source=i))) if images[i].get('mimeType') == 'image/webp' else dict(source=i))
    J['images'] = images; return pieces


# ---------------------------------------------------------------- movements
def movements(glb, J, rows):
    """Each track once, in `rows` three numbers: its bone, what it turns or moves and how many points it has; where their times begin, and where their values. `of` has the tracks of all movements one after the other. Times are pictures, RATE a second. False: somebody else's movements, with times between those."""
    joint = {n: i for i, n in enumerate(J['skins'][0]['joints'])}; tracks, had, all_, of = [], {}, [], []; long = dict(times=[], turns=[], places=[]); begun = {}
    def lay(where, a):
        key = where, a.tobytes()
        if key not in begun: begun[key] = sum(map(len, long[where])); long[where].append(a)
        return begun[key]
    for m in J.pop('animations'):
        first = len(of)
        for c in m['channels']:
            q = m['samplers'][c['sampler']]; what = WHAT.index(c['target']['path']); key = c['target']['node'], what, q['input'], q['output']
            if key not in had:
                t, y = glb.numbers(q['input']), glb.numbers(q['output']); k = np.rint(t * RATE).astype('<u2')
                if np.abs(k / RATE - t).max() > 1e-4 or q.get('interpolation', 'LINEAR') != 'LINEAR': return False
                had[key] = len(tracks); tracks.append((joint[key[0]] | what << 8 | len(t) << 16, lay('times', k), lay('places' if what else 'turns', y)))
            of.append(had[key])
        all_.append(dict(name=m['name'], **m.get('extras', {}), rows=[first, len(of) - first]))
    times, turns, places = (np.concatenate(long[k]) for k in ('times', 'turns', 'places')); step = 2. ** math.ceil(math.log2(np.abs(places).max() / 32767))          # so 1 stays 1
    J['scenes'][0].setdefault('extras', {})['movements'] = dict(rows=rows.put(np.array(tracks, '<u4').reshape(-1, 1), 'SCALAR'), of=rows.put(np.array(of, '<u2')[:, None], 'SCALAR'), times=rows.put(times, 'SCALAR'), turns=rows.put(three(turns), 'VEC3'), places=rows.put(np.rint(places / step).astype('<i2'), 'VEC3'), step=step, all=all_); return True


def smaller(b):
    """The bytes of a file, and out come those of the smaller one."""
    glb = Glb(b); J, rows = glb.J, Rows()
    if not J.get('meshes'):          # a file of movements
        if not J.get('animations') or not movements(glb, J, rows): return b
    J.pop('animations', None)          # of a model nobody reads them
    for m in J.get('meshes', []): m['primitives'] = [corners(glb, p, rows) for p in m['primitives']]
    for s in J.get('skins', []):
        if 'inverseBindMatrices' in s: s['inverseBindMatrices'] = rows.put(glb.raw(s['inverseBindMatrices']), 'MAT4')
    shown = pictures(glb, J); J['accessors'], views = rows.end()
    for i in J.get('images', []):
        if 'bufferView' in i: i['bufferView'] += len(views)
    used = {'EXT_texture_webp': any(i.get('mimeType') == 'image/webp' for i in J.get('images', [])), 'KHR_mesh_quantization': any(J['accessors'][p['attributes'][k]]['componentType'] != 5126 for m in J.get('meshes', []) for p in m['primitives'] for k in ('POSITION', 'NORMAL') if k in p['attributes'])}
    for key, on in (('extensionsUsed', used), ('extensionsRequired', {'EXT_texture_webp': used['EXT_texture_webp']})):
        names = [n for n in J.pop(key, []) if n not in used] + [n for n, is_ in on.items() if is_]
        if names: J[key] = names
    return pack(J, views + shown)

def file(path):
    """Writes it anew in its place, if it gets smaller. Out: how large it was and is."""
    b = open(path, 'rb').read(); new = smaller(b)
    if len(new) >= len(b): return len(b), len(b)
    with open(path + '.new', 'wb') as f: f.write(new)
    os.replace(path + '.new', path); return len(b), len(new)

if __name__ == '__main__':
    import multiprocessing
    with multiprocessing.Pool() as all_:
        had = now = 0
        for path, (a, b) in zip(sys.argv[1:], all_.imap(file, sys.argv[1:])): had += a; now += b; print(f'{path}: {a} bytes, now {b}')
    print(f'{len(sys.argv) - 1} files, {had / 1e6:.2f} MB, now {now / 1e6:.2f}')
