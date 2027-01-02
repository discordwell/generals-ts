# Cloth and other things that hang on several bones of the game's at once: `hang` of farm_parts.py gives each corner its share, and this adds what a wide cloth wants, to the finished file. A thing says so with `v.after = after(...)`.
import json, struct
from things.farm_parts import hang
from things.things import *

class File:
    """A finished .glb, to put more into it."""
    def __init__(f, path): f.path = path; b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; f.J = json.loads(b[20:20 + n]); f.B = bytearray(b[28 + n:])
    def store(f, a, kind, code, **k):
        a = np.ascontiguousarray(a); f.B.extend(bytes(-len(f.B) % 4)); f.J['bufferViews'].append(dict(buffer=0, byteOffset=len(f.B), byteLength=a.nbytes)); f.B.extend(a.tobytes()); f.J['accessors'].append(dict(bufferView=len(f.J['bufferViews']) - 1, componentType=code, count=len(a), type=kind, **k)); return len(f.J['accessors']) - 1
    def shadow(f, bone, at, sheets):
        """A closed body that nobody sees. It goes with this bone, which lies there, and throws the shadow."""
        lay = lambda P: np.stack([P[:, 0], P[:, 2], -P[:, 1]], -1).astype('<f4'); n = np.cumsum([0] + [len(sh.at) for sh in sheets]); P = lay(np.concatenate([sh.at for sh in sheets]) - V(*at)); N = lay(np.concatenate([sh.normal for sh in sheets])); T = np.concatenate([sh.tri + k for sh, k in zip(sheets, n)])
        f.J['meshes'].append(dict(name='shadow', primitives=[dict(attributes=dict(POSITION=f.store(P, 'VEC3', 5126, min=P.min(0).tolist(), max=P.max(0).tolist()), NORMAL=f.store(N, 'VEC3', 5126), TEXCOORD_0=f.store(np.zeros((len(P), 2), '<f4'), 'VEC2', 5126)), indices=f.store(T.ravel().astype('<u2'), 'SCALAR', 5123), material=0)]))
        on = [i for i, q in enumerate(f.J['nodes']) if q['name'] == bone][-1]; f.J['nodes'].append(dict(name='shadow', mesh=len(f.J['meshes']) - 1)); f.J['nodes'][on].setdefault('children', []).append(len(f.J['nodes']) - 1)
    def root(f):
        """The bone at its foot, which every model of the game has."""
        if not any(q['name'] == 'ROOTTRANSFORM' for q in f.J['nodes']): f.J['nodes'].append(dict(name='ROOTTRANSFORM')); on = len(f.J['nodes']) - 1; f.J['scenes'][0]['nodes'].append(on); f.J['skins'] = [dict(joints=[on])]
        return 'ROOTTRANSFORM'
    def put_in(f, path):
        """All that another file has, with its own pictures, beside what is here."""
        g = File(path); J, K = f.J, g.J; f.B.extend(bytes(-len(f.B) % 4)); n = {k: len(J.get(k, [])) for k in ('nodes', 'meshes', 'materials', 'textures', 'images', 'accessors', 'bufferViews', 'skins')}; up = lambda d, k, by: d.update({k: d[k] + n[by]}) if k in d else None
        for v in K['bufferViews']: v['byteOffset'] = v.get('byteOffset', 0) + len(f.B)
        for a in K['accessors']: up(a, 'bufferView', 'bufferViews')
        for i in K['images']: up(i, 'bufferView', 'bufferViews')
        for t in K['textures']: up(t, 'source', 'images'); up(t.get('extensions', {}).get('EXT_texture_webp', {}), 'source', 'images')
        for m in K['materials']: [up(t, 'index', 'textures') for t in list(m.get('pbrMetallicRoughness', {}).values()) + [m.get(k) for k in ('normalTexture', 'occlusionTexture', 'emissiveTexture')] if isinstance(t, dict)]
        for m in K['meshes']:
            for p in m['primitives']: p['attributes'] = {k: i + n['accessors'] for k, i in p['attributes'].items()}; up(p, 'indices', 'accessors'); up(p, 'material', 'materials')
        for s in K.get('skins', []): s['joints'] = [i + n['nodes'] for i in s['joints']]; up(s, 'inverseBindMatrices', 'accessors'); up(s, 'skeleton', 'nodes')
        for x in K['nodes']: up(x, 'mesh', 'meshes'); up(x, 'skin', 'skins'); x.update({'children': [i + n['nodes'] for i in x['children']]} if 'children' in x else {})
        for k in n: J[k] = J.get(k, []) + K.get(k, [])
        J['scenes'][0]['nodes'] += [i + n['nodes'] for i in K['scenes'][0]['nodes']]; f.B.extend(g.B)
    def save(f):
        f.B.extend(bytes(-len(f.B) % 4)); f.J['buffers'][0]['byteLength'] = len(f.B); text = json.dumps(f.J, separators=(',', ':')).encode(); text += b' ' * (-len(text) % 4)
        with open(f.path, 'wb') as out: out.write(struct.pack('<4sII', b'glTF', 2, len(text) + len(f.B) + 28) + struct.pack('<I4s', len(text), b'JSON') + text + struct.pack('<I4s', len(f.B), b'BIN\0') + bytes(f.B))

def after(joints=None, held=None, casts=()):
    """joints, held: what `hang` takes. casts: [(bone, sheets)], closed bodies that throw the shadow of all of it, since cloth on several bones throws none. One sees such cloth from behind too, and it needs no second face there."""
    def work(path):
        if held: hang(path, joints, held)
        f = File(path)
        for m in f.J['materials']: m['doubleSided'] = True
        for bone, sheets in casts: f.shadow(bone, joints[bone][0], sheets)
        f.save()
    return work
