# The stage: how our men stand for a picture, and the pictures themselves. The game's camera looks down at 37.5 degrees.
#
# A pose is {bone: matrix in the model}; `Moves` takes it out of our movements.
import ctypes, subprocess, tempfile
from kit import *

_drawer = None
def drawer():
    """draw.c, compiled once for each machine."""
    global _drawer
    if _drawer is None:
        src = os.path.join(HERE, 'draw.c'); lib = os.path.join(tempfile.gettempdir(), f'men-draw-{os.getuid()}-{zlib.crc32(open(src, "rb").read()):x}.so')
        if not os.path.exists(lib): subprocess.run(['cc', '-O2', '-shared', '-fPIC', '-o', f'{lib}.{os.getpid()}', src, '-lm'], check=True); os.replace(f'{lib}.{os.getpid()}', lib)
        _drawer = ctypes.CDLL(lib)
    return _drawer

at_rest = lambda a, b: inv(REST[a]) @ REST[b]

# ---------------------------------------------------------------- pictures
def scene(size, samples=24, ground=(.25, .17, .09), sun=(38, -28, 25)):
    import bpy
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.samples = samples; s.cycles.use_denoising = True; s.render.resolution_x, s.render.resolution_y = size; s.render.resolution_percentage = 100; s.view_settings.view_transform = 'Standard'; s.render.image_settings.file_format = 'PNG'; s.cycles.seed = 1
    if 'sun' not in bpy.data.objects:
        l = bpy.data.lights.new('sun', 'SUN'); l.energy = 3.2; l.angle = .03; o = bpy.data.objects.new('sun', l); s.collection.objects.link(o); w = bpy.data.worlds.new('sky'); w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.62, .66, .74, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .55; s.world = w
        bpy.ops.mesh.primitive_plane_add(size=400); g = bpy.context.object; g.name = 'ground'; m = bpy.data.materials.new('ground'); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 1; g.data.materials.append(m); c = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); s.collection.objects.link(c); s.camera = c
    bpy.data.objects['sun'].rotation_euler = [math.radians(a) for a in sun]; bpy.data.materials['ground'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*ground, 1); return s
def matter(name, colour=None, rough=None, plain_=None, shine=.3):
    """A material out of arrays (0..1, first row below), of a picture's file, or of one colour."""
    if not BLENDER:
        if isinstance(colour, str): from PIL import Image; return np.asarray(Image.open(colour).convert('RGB')).astype(float)[::-1] / 255
        return V(*plain_) if colour is None else colour
    import bpy
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree.nodes; b = n['Principled BSDF']; b.inputs['Roughness'].default_value = .85; b.inputs['Specular IOR Level'].default_value = shine
    def picture(a, space):
        if isinstance(a, str): i = bpy.data.images.load(a)
        else: i = bpy.data.images.new(name, a.shape[1], a.shape[0], alpha=False); i.pixels.foreach_set(np.dstack([a if a.ndim == 3 else np.dstack([a] * 3), np.ones(a.shape[:2])]).astype(np.float32).ravel()); i.pack()
        i.colorspace_settings.name = space; t = n.new('ShaderNodeTexImage'); t.image = i; return t.outputs['Color']
    if colour is not None: m.node_tree.links.new(picture(colour, 'sRGB'), b.inputs['Base Color'])
    if rough is not None: m.node_tree.links.new(picture(rough, 'Non-Color'), b.inputs['Roughness'])
    if plain_ is not None: b.inputs['Base Color'].default_value = (*plain_, 1)
    return m
def shoot(things, middle, turn, far, pitch=37.5, size=(480, 480), samples=24, floor=None, ground=(.25, .17, .09)):
    """A picture of `things` (places, triangles, uv, normals or None, material) as an array. turn: from where, in degrees (0 before him, 90 from his left)."""
    import bpy, tempfile
    s = scene(size, samples, ground); made = []
    for co, tri, uv, normal, mat in things: o = blender_mesh('thing', co, tri, uv, normal); o.data.materials.append(mat); made.append(o)
    bpy.data.objects['ground'].location.z = (min(t[0][:, 2].min() for t in things) - .02) if floor is None else floor; a, p = math.radians(turn), math.radians(pitch); d = V(math.cos(a) * math.cos(p), math.sin(a) * math.cos(p), math.sin(p)); c = bpy.data.objects['cam']
    from mathutils import Vector
    c.data.lens_unit = 'FOV'; c.data.angle = math.radians(42); c.data.clip_end = 2000; c.location = V(*middle) + d * far; c.rotation_euler = Vector(-d).to_track_quat('-Z', 'Y').to_euler()
    f = os.path.join(tempfile.gettempdir(), f'men-{os.getpid()}.png'); s.render.filepath = f; bpy.ops.render.render(write_still=True); i = bpy.data.images.load(f, check_existing=False); px = np.empty(i.size[0] * i.size[1] * 4, np.float32); i.pixels.foreach_get(px); w, h = i.size; bpy.data.images.remove(i); os.remove(f)
    for o in made: me = o.data; bpy.data.objects.remove(o, do_unlink=True); bpy.data.meshes.remove(me)
    return px.reshape(h, w, 4)[..., :3]
def quick(things, middle, turn, far, pitch=37.5, size=(480, 480), samples=0, floor=None, ground=(.25, .17, .09), fine=2):
    """The same picture without Blender, in a second, lit as the game does it: each corner by a sun and by what is everywhere, multiplied onto the paint. A material is a picture (an array) or one colour."""
    W, H = size[0] * fine, size[1] * fine; a, p = math.radians(turn), math.radians(pitch); d = V(math.cos(a) * math.cos(p), math.sin(a) * math.cos(p), math.sin(p)); right = V(-math.sin(a), math.cos(a), 0); up = np.cross(d, right); eye = V(*middle) + d * far; f = max(W, H) / 2 / math.tan(math.radians(21)); sun = unit(V(.48, -.42, .77))
    low = (min(t[0][:, 2].min() for t in things) - .02) if floor is None else floor
    def draw(P, A):
        """The points on which a triangle is seen, and its attributes there."""
        q = P - eye; z = -(q @ d); k = f / np.maximum(z, .1); S = np.stack([(q @ right) * k + W / 2, (q @ up) * k + H / 2, np.where(z > .1, 1 / np.maximum(z, .1), 0)], -1).astype(np.float32); which = np.empty(W * H, np.int32); share = np.zeros((W * H, 2), np.float32); near = np.empty(W * H, np.float32)
        p = lambda a: a.ctypes.data_as(ctypes.c_void_p); drawer().draw(len(S), p(S), W, H, p(which), p(share), p(near)); at = np.nonzero(which >= 0)[0]; B = share[at]; B = np.c_[B, 1 - B.sum(1)]; return at, (B[..., None] * A[which[at]]).sum(1)
    img = np.broadcast_to(np.array([c ** (1 / 2.2) for c in ground]), (W * H, 3)).copy(); P = np.concatenate([t[0][t[1]] for t in things])
    flat = P - sun * ((P[..., 2] - low) / sun[2])[..., None]; at, _ = draw(flat, np.zeros((len(flat), 3, 1))); img[at] *= .62
    N = [t[3] if t[3] is not None else None for t in things]
    for k, (co, tri, *_r) in enumerate(things):
        if N[k] is None: g = np.cross(co[tri[:, 1]] - co[tri[:, 0]], co[tri[:, 2]] - co[tri[:, 0]]); n = np.zeros_like(co); [np.add.at(n, tri[:, j], g) for j in range(3)]; N[k] = unit(n)
    A = np.concatenate([np.concatenate([N[k][t[1]], t[2][t[1]], np.full((len(t[1]), 3, 1), k)], -1) for k, t in enumerate(things)]); at, q = draw(P, A); n = unit(q[:, :3]); which = np.rint(q[:, 5]).astype(int); n = n * np.where((n @ d) < -.4, -1, 1)[:, None]; c = np.zeros((len(at), 3))
    for k, t in enumerate(things):
        on = which == k; m = t[4]
        if np.ndim(m) == 1: c[on] = np.array(m) ** (1 / 2.2); continue
        for _ in range(int(max(0, math.log2(max(1, m.shape[0] / 1024 * 53 * far / f * .8))))): m = (m[::2, ::2] + m[1::2, ::2] + m[::2, 1::2] + m[1::2, 1::2]) / 4
        h, w = m.shape[:2]; x, y = np.clip(q[on, 3] % 1 * w - .5, 0, w - 1.001), np.clip(q[on, 4] % 1 * h - .5, 0, h - 1.001); i, j = y.astype(int), x.astype(int); v, u = (y - i)[:, None], (x - j)[:, None]; c[on] = (m[i, j, :3] * (1 - u) + m[i, j + 1, :3] * u) * (1 - v) + (m[i + 1, j, :3] * (1 - u) + m[i + 1, j + 1, :3] * u) * v
    img[at] = c * np.clip(V(.50, .52, .56) * (.85 + .15 * n[:, 2:]) + V(.80, .76, .68) * np.maximum(n @ sun, 0)[:, None], 0, 1.1); return np.clip(img, 0, 1).reshape(H, W, 3).reshape(size[1], fine, size[0], fine, 3).mean((1, 3))

class Moves:
    """The movements of our men (write.py), as poses of the man who is being made."""
    def __init__(s, path):
        b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; s.J = J = json.loads(b[20:20 + n]); B = b[28 + n:]
        def get(i): a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; t = {5126: '<f4', 5122: '<i2'}[a['componentType']]; k = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}[a['type']]; r = np.frombuffer(B, t, a['count'] * k, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, k).astype(float); return r / 32767 if a.get('normalized') else r
        s.all = {n: dict(a['extras'], rows=[(J['nodes'][c['target']['node']]['name'], c['target']['path'], get(a['samplers'][c['sampler']]['input'])[:, 0], get(a['samplers'][c['sampler']]['output'])) for c in a['channels']]) for a in J['animations'] for n in [a['name'], *a['extras'].get('also', [])]}
    def pose(s, name, t):
        m = s.all[name]; local = {n: at_rest(PARENT[n], n) if PARENT[n] else place((0, 0, 0), about('x', -90)) for n in NAMES}; size = {'other': 0.}
        for bone, what, k, y in m['rows']:
            i = min(max(np.searchsorted(k, t, 'right') - 1, 0), max(len(k) - 2, 0)); j = min(i + 1, len(k) - 1); u = np.clip((t - k[i]) / max(k[j] - k[i], 1e-9), 0, 1); v = y[i] + (y[j] - y[i]) * u
            if what == 'rotation': local[bone][:3, :3] = turn_of(unit(v))
            elif what == 'translation': local[bone][:3, 3] = v
            else: size[bone] = v[0]
        pose = {}
        for n in NAMES: pose[n] = pose[PARENT[n]] @ local[n] if PARENT[n] else place((0, 0, 0), about('x', 90)) @ local[n]          # glTF has Y up, all below the root Z
        for n, k in size.items(): pose[n] = pose[n] @ np.diag([k, k, k, 1.])
        return pose

if not BLENDER: shoot = quick
def sheet(path, rows):
    """rows: lists of pictures of one size."""
    h, w = rows[0][0].shape[:2]; n = max(map(len, rows)); S = np.zeros((h * len(rows), w * n, 3))
    for i, row in enumerate(rows):
        for j, a in enumerate(row): y = h * (len(rows) - 1 - i); S[y:y + h, j * w:(j + 1) * w] = a
    open(path, 'wb').write(png(S)); print('sheet', path)
