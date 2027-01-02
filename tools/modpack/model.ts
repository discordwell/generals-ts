// A model of the old program, .w3d, as a .glb for a pack: as it stands at rest, each mesh by its name. A mesh hangs on a bone where the one of the game whose place it takes has one of this name at the same place, and so its turret turns;
// all else stands still on the ground.

import { Build_Matrix3D } from '../../src/engine/quat.ts'
import { Matrix3D } from '../../src/engine/matrix3d.ts'
import { Quaternion } from '../../src/engine/quat.ts'
import { ChunkLoadClass, MemoryFile } from '../../src/formats/chunkio.ts'
import { GlbWriter, type Gltf } from '../../src/formats/glb.ts'
import { BESIDE } from '../../src/formats/ownmodel.ts'
import { Load_3D_Assets, Load_Prototype, type W3dHLod, type W3dMesh } from '../../src/formats/w3d.ts'
import * as F from '../../src/formats/w3d_file.ts'
import { halved, pngOf, type Sheet } from './pictures.ts'

export interface Bone { name: string; parent: number; /** Three rows of four */ at: Float32Array }
export interface Old { meshes: W3dMesh[]; lods: W3dHLod[]; trees: { name: string; bones: Bone[] }[] }

function treeIn(cload: ChunkLoadClass): { name: string; bones: Bone[] } | null {
  if (!cload.Open_Chunk()) return null
  const header = cload.Cur_Chunk_ID() === F.W3D_CHUNK_HIERARCHY_HEADER ? cload.Read_Struct(F.W3dHierarchyStruct) : null, bones: Bone[] = []
  cload.Close_Chunk()
  if (!header) return null
  while (cload.Open_Chunk()) {
    if (cload.Cur_Chunk_ID() === F.W3D_CHUNK_PIVOTS) for (let i = 0; i < header.NumPivots && i < 4096; i++) {
      const pivot = cload.Read_Struct(F.W3dPivotStruct)
      if (!pivot) break
      const { Name, ParentIdx, Translation: { X, Y, Z }, Rotation: { Q } } = pivot, way = new Matrix3D(true), parent = bones[ParentIdx]
      way.Translate(X, Y, Z)
      way.postMul(Build_Matrix3D(new Quaternion(Q[0]!, Q[1]!, Q[2]!, Q[3]!), new Matrix3D(true)))
      const own = way.Row as unknown as Float32Array
      bones.push({ name: Name.trim(), parent: parent ? ParentIdx : -1, at: parent ? times(parent.at, own) : Float32Array.from(own) })
    }
    cload.Close_Chunk()
  }
  return { name: header.Name, bones }
}
/** One way behind another, each three rows of four */
function times(a: Float32Array, b: ArrayLike<number>): Float32Array {
  const out = new Float32Array(12)
  for (let row = 0; row < 3; row++) for (let k = 0; k < 4; k++) out[4 * row + k] = a[4 * row]! * b[k]! + a[4 * row + 1]! * b[4 + k]! + a[4 * row + 2]! * b[8 + k]! + (k === 3 ? a[4 * row + 3]! : 0)
  return out
}
export function readW3d(bytes: Uint8Array): Old {
  const old: Old = { meshes: [], lods: [], trees: [] }
  Load_3D_Assets(new ChunkLoadClass(new MemoryFile(bytes)), {
    Load_Tree: cload => { const tree = treeIn(cload); if (tree) old.trees.push(tree) },
    Load_Anim: () => {},
    Load_Prototype: cload => {
      const it = Load_Prototype(cload)
      if (it?.kind === 'mesh') old.meshes.push(it)
      else if (it?.kind === 'hlod') old.lods.push(it)
    },
  })
  return old
}

const SAME = Float32Array.of(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0)
const shortOf = (name: string): string => name.slice(name.indexOf('.') + 1).trim()
/** What shines, glows or is a pane is drawn by light alone, and a pack has no such thing. */
const isSeen = ({ Header: { Attributes } }: W3dMesh): boolean => (Attributes & F.W3D_MESH_FLAG_HIDDEN) === 0
const isLight = ({ Shaders: [shader] }: W3dMesh): boolean => shader !== undefined && shader.DestBlend !== 0 && shader.SrcBlend !== 0 && shader.AlphaTest === 0
const LARGEST = 512

/** `get` has the other files of the mod and of the game: a skeleton may lie in one of its own. `picture` gives one of the mod's own, or why not. `like` is the model of the game whose place it takes. Throws with a word for the maker. */
export function glbOf(name: string, get: (model: string) => Old | null, picture: (file: string) => Sheet | string, like: string): { bytes: Uint8Array; still: string[] } {
  const old = get(name)
  if (!old || old.meshes.length === 0) throw new Error('has nothing in it that a pack could show')
  const lod = old.lods[0], top = lod?.Lod.at(-1), bones = lod ? [...old.trees, ...get(lod.HierarchyTreeName)?.trees ?? []].find(tree => tree.name.toLowerCase() === lod.HierarchyTreeName.toLowerCase())?.bones ?? [] : []
  const on = new Map<string, number>(top?.ModelName.map((model, i) => [shortOf(model).toLowerCase(), top.BoneIndex[i]!]) ?? [])
  const theirs = get(like), theirBones = theirs?.lods[0] ? [...theirs.trees, ...get(theirs.lods[0].HierarchyTreeName)?.trees ?? []].flatMap(({ bones }) => bones) : []
  const isThere = ({ name, at }: Bone): boolean => theirBones.some(bone => bone.name.toLowerCase() === name.toLowerCase() && Math.hypot(bone.at[3]! - at[3]!, bone.at[7]! - at[7]!, bone.at[11]! - at[11]!) <= BESIDE)

  const json: Gltf = { asset: { version: '2.0', generator: 'tools/modpack.ts' }, scene: 0, scenes: [{ nodes: [], extras: { without: withoutOf(theirs) } }], nodes: [], meshes: [], materials: [], textures: [], images: [], samplers: [{}] }, file = new GlbWriter(json)
  const roots = json.scenes![0]!.nodes!, joints = new Map<number, number>(), materials = new Map<string, number>(), still: string[] = []
  for (const mesh of old.meshes) {
    if (!isSeen(mesh) || isLight(mesh) || mesh.Poly.length === 0) continue
    const own = shortOf(mesh.Name) || name, bone = on.get(own.toLowerCase()) ?? 0, links = mesh.VertexBoneLink
    const count = mesh.Vertex.length / 3, places = new Float32Array(3 * count), normals = new Float32Array(3 * count)
    for (let v = 0; v < count; v++) {
      const way = bones[links ? links[v]! : bone]?.at ?? SAME, turned = (from: Float32Array, move: number): number[] => [0, 1, 2].map(row => way[4 * row]! * from[3 * v]! + way[4 * row + 1]! * from[3 * v + 1]! + way[4 * row + 2]! * from[3 * v + 2]! + move * way[4 * row + 3]!)
      const [x, y, z] = turned(mesh.Vertex, 1), [a, b, c] = turned(mesh.VertexNorm, 0)
      places.set([x!, z!, -y!], 3 * v)
      normals.set([a!, c!, -b!], 3 * v)
    }
    const pass = mesh.DefMatDesc.Passes[0], stage = pass?.Stages[0], texture = mesh.Textures[stage?.TextureIds?.[0] ?? 0]?.Name ?? ''
    const isArmy = /^HOUSECOLOR/i.test(own) || /^zhc/i.test(texture), isCut = (mesh.Shaders[0]?.AlphaTest ?? 0) !== 0, key = `${texture.toLowerCase()} ${isArmy} ${isCut}`
    let material = materials.get(key)
    if (material === undefined) {
      const index = texture === '' ? undefined : pictureIn(json, file, texture, picture, isCut)
      material = json.materials!.push({
        name: `${texture.replace(/\.\w+$/, '') || 'plain'}${isArmy ? '_army' : ''}`, pbrMetallicRoughness: { ...(index === undefined ? {} : { baseColorTexture: { index } }), metallicFactor: 0, roughnessFactor: 0.8 }, ...(isCut && { alphaMode: 'MASK', alphaCutoff: 0.4 }),
      }) - 1
      materials.set(key, material)
    }
    const uv = stage?.UV ?? new Float32Array(2 * count)
    const attributes = { POSITION: file.numbers(places, 'VEC3'), NORMAL: file.numbers(normals, 'VEC3'), TEXCOORD_0: file.numbers(Float32Array.from(uv), 'VEC2') }
    const shape = json.meshes!.push({ name: own, primitives: [{ attributes, indices: file.numbers(Uint32Array.from(mesh.Poly), 'SCALAR'), material }] }) - 1, node = json.nodes!.push({ name: own, mesh: shape }) - 1
    const holds = bones[bone]
    if (links || bone === 0 || !holds || !isThere(holds)) {
      roots.push(node)
      if (!links && bone !== 0 && /turret|barrel|gun|weapon/i.test(`${own} ${holds?.name ?? ''}`)) still.push(own)
      continue
    }
    let joint = joints.get(bone)
    const at = [holds.at[3]!, holds.at[11]!, -holds.at[7]!]
    if (joint === undefined) {
      joint = json.nodes!.push({ name: holds.name, translation: at, children: [] }) - 1
      joints.set(bone, joint)
      roots.push(joint)
    }
    json.nodes![joint]!.children!.push(node)
    json.nodes![node]!.translation = at.map(value => -value)
  }
  if (json.meshes!.length === 0) throw new Error('has nothing in it that a pack could show')
  if (joints.size > 0) json.skins = [{ joints: [...joints.values()] }]
  if (json.images!.length === 0) for (const list of ['textures', 'images', 'samplers'] as const) delete json[list]
  return { bytes: file.end(), still }
}
/** Of the game's model all that is solid, and its panes and lamps, which would hang in the air. Flashes at its muzzle stay. */
const withoutOf = (theirs: Old | null): string[] => ['solid', ...theirs?.meshes.map(mesh => shortOf(mesh.Name)).filter(name => name !== '' && !/muzzle|flash|fx/i.test(name)) ?? []]
function pictureIn(json: Gltf, file: GlbWriter, texture: string, picture: (file: string) => Sheet | string, isCut: boolean): number {
  const known = json.images!.findIndex(({ name }) => name === texture.toLowerCase())
  if (known >= 0) return known
  let sheet = picture(texture)
  if (typeof sheet === 'string') throw new Error(sheet)
  while (Math.max(sheet.width, sheet.height) > LARGEST) sheet = halved(sheet)
  json.images!.push({ name: texture.toLowerCase(), mimeType: 'image/png', bufferView: file.bytes(pngOf(sheet, !isCut)) })
  return json.textures!.push({ source: json.images!.length - 1, sampler: 0 }) - 1
}
