// The player's own models for tools/models: the TypeScript engine without a screen, a model out of its memory, and which units show it in which of their states.

import { readdirSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { nodeFolder } from '../../judge/disk.ts'
import { installDirect3D } from '../../src/browser/d3d8.ts'
import * as Engine from '../../src/engine/all.ts'
import { decodeDXT, WW3DFormat } from '../../src/formats/dds.ts'
import type { Theirs } from '../../src/formats/ownmodel.ts'
import { FlagsType } from '../../src/formats/w3d_file.ts'
import { type KeptTextures, keepingCard } from '../draw/intake.ts'
import { idleFonts } from '../idlefonts.ts'

const { G } = Engine
type Vector = [number, number, number]
type Turn = [number, number, number, number]

let kept: KeptTextures
/** What went into the textures of the engine's card */
export const textures = (): KeptTextures => kept

/** FOLDER holds both games, wherever they lie in it. */
export function startGame(folder: string): void {
  const files = readdirSync(resolve(folder), { recursive: true, encoding: 'utf8' })
  const folderWith = (archive: string): string => {
    const found = files.find(path => basename(path).toLowerCase() === archive)
    if (found === undefined) throw new Error(`Both games, Generals and Zero Hour, have to lie in the folder: ${archive} is not there.`)
    return join(resolve(folder), dirname(found))
  }
  const { canvas, textures } = keepingCard(1024, 768)
  kept = textures
  installDirect3D({ canvas, present: () => {} })
  idleFonts()
  Engine.WinMainFile.clientWidth = 1024
  Engine.WinMainFile.clientHeight = 768
  Engine.mountFolder('', nodeFolder(folderWith('inizh.big')))
  Engine.mountFolder('C:\\Generals\\', nodeFolder(folderWith('ini.big')))
  Engine.setStringInRegistry('HKEY_LOCAL_MACHINE', 'SOFTWARE\\Electronic Arts\\EA Games\\Generals', 'InstallPath', 'C:\\Generals\\')
  G.TheVersion = new Engine.Version()
  G.TheVersion.setVersion(1, 4, 0, 0, '', '', '', '')
  G.TheGameEngine = new Engine.Win32GameEngine()
  G.TheGameEngine.init_int_char(7, ['generals', '-xres', '1024', '-yres', '768', '-noshellmap', '-quickstart'])
}

/** One of the pictures on a mesh, and the triangles that show it. */
export interface Skin {
  picture: string
  /** Of every corner of the mesh, as this picture lies on it */
  coordinates: [number, number][]
  corners: number[]
}
/** One of the game's meshes, in the model at rest. */
export interface Part {
  name: string
  /** The bone it hangs on */
  bone: number
  isSkin: boolean
  /** It covers what is behind it: no flash, no glass. */
  isSolid: boolean
  hasArmy: boolean
  places: Vector[]
  normals: Vector[]
  /** Of each corner */
  bones: number[]
  corners: number[]
  skins: Skin[]
}
export interface GameModel extends Theirs {
  name: string
  bones: { name: string; parent: number; place: Vector; turn: Turn }[]
  meshes: Part[]
}

export const rotate = ([x, y, z, w]: Turn, [a, b, c]: Vector): Vector => {
  const [p, q, r] = [2 * (y * c - z * b), 2 * (z * a - x * c), 2 * (x * b - y * a)]
  return [a + w * p + y * r - z * q, b + w * q + z * p - x * r, c + w * r + x * q - y * p]
}
export const add = (a: Vector, b: Vector): Vector => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]

const pivotsOf = (tree: Engine.HTreeClass): Engine.PivotClass[] => (tree as unknown as { Pivot: Engine.PivotClass[] }).Pivot
const standing = (pivot: Engine.PivotClass): { place: Vector; turn: Turn; isSeen: boolean } => {
  const { X, Y, Z, W } = Engine.Build_Quaternion(pivot.Transform), { Row } = pivot.Transform
  return { place: [Row[3]!, Row[7]!, Row[11]!], turn: [X, Y, Z, W], isSeen: pivot.IsVisible }
}
const treeOf = (robj: Engine.RenderObjClass): Engine.HTreeClass | null => (robj as Engine.Animatable3DObjClass).Get_HTree?.() ?? null

/** What is painted on a mesh. Each triangle may have a picture of its own, and on lorries, aircraft and glass the first thing that is drawn is the sky that they mirror: the paint comes over it, by other coordinates. */
export function skinsOf(mesh: Engine.MeshMatDescClass, corners: readonly number[]): Skin[] {
  const skins = new Map<string, Skin>()
  for (let triangle = 0; 3 * triangle < corners.length; triangle++) {
    const own = corners.slice(3 * triangle, 3 * triangle + 3)
    const layers = Array.from({ length: mesh.Get_Pass_Count() }, (_, pass) => [0, 1].flatMap(stage => {
      const picture = mesh.Peek_Texture(triangle, pass, stage)?.Get_Texture_Name()
      return picture ? [{ picture, laid: Math.max(mesh.UVSource[pass]![stage]!, 0), isMirror: mesh.Peek_Material(own[0]!, pass)?.Peek_Mapper(stage)?.Needs_Normals() ?? false }] : []
    })).flat()
    const { picture, laid } = layers.find(({ isMirror }) => !isMirror) ?? layers[0] ?? { picture: '', laid: 0 }
    const name = `${laid} ${picture}`
    if (!skins.has(name)) {
      const at = mesh.Get_UV_Array_By_Index(laid, false)
      skins.set(name, { picture, coordinates: Array.from({ length: mesh.VertexCount }, (_, v) => (at ? [at[2 * v]!, at[2 * v + 1]!] : [0, 0])), corners: [] })
    }
    skins.get(name)!.corners.push(...own)
  }
  return [...skins.values()]
}

/** Null if the game has none of this name. */
export function modelOf(name: string): GameModel | null {
  const robj = Engine.WW3DAssetManager.Get_Instance()!.Create_Render_Obj(name)
  if (!robj) return null
  const tree = treeOf(robj)?.clone()
  tree?.Base_Update(new Engine.Matrix3D(true))
  const bones = tree
    ? pivotsOf(tree).map(pivot => ({ name: pivot.Name, parent: pivot.Parent?.Index ?? -1, place: standing(pivot).place, turn: standing(pivot).turn }))
    : [{ name: 'ROOTTRANSFORM', parent: -1, place: [0, 0, 0] as Vector, turn: [0, 0, 0, 1] as Turn }]
  const all = robj.Class_ID() === Engine.RenderObjClass_CLASSID_MESH ? [robj] : Array.from({ length: robj.Get_Num_Sub_Objects() }, (_, i) => robj.Get_Sub_Object(i)!)
  const own = (part: Engine.RenderObjClass): string => part.Get_Name().slice(part.Get_Name().indexOf('.') + 1)
  const meshes: Part[] = [], parts: Theirs['parts'][number][] = []
  for (const part of all) {
    const mesh = part.Class_ID() === Engine.RenderObjClass_CLASSID_MESH ? (part as Engine.MeshClass) : null
    const bone = part === robj ? 0 : (robj as Engine.HLodClass).Get_Sub_Object_Bone_Index(part)
    const isSkin = mesh !== null && mesh.Peek_Model().Get_Flag(FlagsType.SKIN) !== 0
    const isSolid = mesh !== null && !mesh.Is_Alpha() && !mesh.Is_Translucent() && !mesh.Is_Additive?.()
    parts.push({ name: own(part), bone, isSkin, isSeen: mesh !== null, isSolid, size: mesh?.Peek_Model().Get_Vertex_Count() ?? 0 })
    if (!mesh) continue
    const model = mesh.Peek_Model(), count = model.Get_Vertex_Count(), from = model.Get_Vertex_Array(), up = model.Get_Vertex_Normal_Array()
    const three = (list: ArrayLike<number>, v: number): Vector => [list[3 * v]!, list[3 * v + 1]!, list[3 * v + 2]!]
    const links = Array.from({ length: count }, (_, v) => (isSkin ? model.VertexBoneLink![v]! : bone))
    const corners = Array.from(model.Get_Polygon_Array()), skins = skinsOf(model.DefMatDesc, corners)
    meshes.push({
      name: own(part), bone, isSkin, isSolid, hasArmy: skins.some(({ picture }) => /^zhc/i.test(picture)) || /^HOUSECOLOR/i.test(own(part)),
      places: links.map((link, v) => add(bones[link]!.place, rotate(bones[link]!.turn, three(from, v)))), normals: links.map((link, v) => rotate(bones[link]!.turn, three(up, v))),
      bones: links, corners, skins,
    })
  }
  return { name, bones, parts, meshes, scale: 1 }
}

/** All bones in each frame of a movement of this model, and how many frames it has in a second. */
export function movementOf(model: string, name: string): { frames: ReturnType<typeof standing>[][]; rate: number } | null {
  const robj = Engine.WW3DAssetManager.Get_Instance()!.Create_Render_Obj(model), anim = Engine.WW3DAssetManager.Get_Instance()!.Get_HAnim(name)
  const tree = robj && treeOf(robj)?.clone()
  if (!anim || !tree) return null
  const root = new Engine.Matrix3D(true)
  const frames = Array.from({ length: anim.Get_Num_Frames() }, (_, frame) => {
    if (anim instanceof Engine.HRawAnimClass) tree.Anim_Update_Without_Interpolation(root, anim, frame)
    else tree.Anim_Update(root, anim, frame)
    return pivotsOf(tree).map(standing)
  })
  return { frames, rate: anim.Get_Frame_Rate() }
}

/** What the units that show a model do with it. */
export interface Uses {
  units: string[]
  /** Each movement and in which states it is shown, in the game's words */
  movements: Map<string, Set<string>>
  /** Parts that some state hides or shows, and those that flash when it fires */
  hidden: Set<string>
  flashes: Set<string>
  /** Bones at which shots start */
  shots: Set<string>
}
export function usesOf(model: string): Uses {
  const uses: Uses = { units: [], movements: new Map(), hidden: new Set(), flashes: new Set(), shots: new Set() }
  for (let kind = G.TheThingFactory!.firstTemplate(); kind; kind = kind.friend_getNextTemplate()) {
    const modules = kind.getDrawModuleInfo()
    for (let i = 0; i < modules.getCount(); i++) {
      const data = modules.getNthData(i) as Partial<Engine.W3DModelDrawModuleData> | null
      const between = [...(data?.m_transitionMap?.values() ?? [])]
      for (const state of [...(data?.m_conditionStates ?? []), ...between]) {
        if (state.m_modelName.toLowerCase() !== model.toLowerCase()) continue
        if (!uses.units.includes(kind.getName())) uses.units.push(kind.getName())
        const words = between.includes(state) ? ['BETWEEN TWO STATES'] : state.m_conditionsYesVec.map(flags => Engine.ModelConditionFlags.getBitNames().filter((_, bit) => flags.test(bit)).join('+') || 'STANDING')
        for (const movement of state.m_animations) {
          const name = movement.getName().toLowerCase()
          if (!uses.movements.has(name)) uses.movements.set(name, new Set())
          for (const word of words) uses.movements.get(name)!.add(word)
        }
        for (const { subObjName } of state.m_hideShowVec) uses.hidden.add(subObjName.toLowerCase())
        for (const name of [...state.m_weaponMuzzleFlashName, ...state.m_weaponProjectileHideShowName]) if (name) uses.flashes.add(name.toLowerCase())
        for (const name of [...state.m_weaponFireFXBoneName, ...state.m_weaponProjectileLaunchBoneName]) if (name) uses.shots.add(name.toLowerCase())
      }
    }
  }
  return uses
}
/** The game writes MUZZLE and means MUZZLE, MUZZLE01, MUZZLE02 and so on. */
export const isOf = (names: ReadonlySet<string>, name: string): boolean => names.has(name.toLowerCase()) || names.has(name.toLowerCase().replace(/\d\d$/, ''))

/** The picture on a part: red, green, blue and alpha of each point. */
export function pictureOf(name: string): { width: number; height: number; points: Uint8Array } | null {
  const plane = Engine.WW3DAssetManager.Get_Instance()!.Get_Texture(name)?.Peek_D3D_Texture() as unknown as { ready(): WebGLTexture } | null, picture = plane && kept.of(plane.ready()), first = picture?.levels[0]
  if (!picture || !first) return null
  const { width, height, internal } = picture, { bytes, type } = first
  const packed = { 0x83f1: WW3DFormat.WW3D_FORMAT_DXT1, 0x83f2: WW3DFormat.WW3D_FORMAT_DXT3, 0x83f3: WW3DFormat.WW3D_FORMAT_DXT5 }[internal]
  if (packed !== undefined) return { width, height, points: decodeDXT(bytes, width, height, packed) }
  if (type === 0x1401) return { width, height, points: bytes }
  const points = new Uint8Array(4 * width * height), words = new Uint16Array(bytes.buffer, bytes.byteOffset, width * height)
  const spread = (value: number, most: number): number => Math.round((255 * value) / most)
  words.forEach((word, i) => points.set(type === 0x8363 ? [spread(word >> 11, 31), spread((word >> 5) & 63, 63), spread(word & 31, 31), 255]
    : type === 0x8034 ? [spread(word >> 11, 31), spread((word >> 6) & 31, 31), spread((word >> 1) & 31, 31), 255 * (word & 1)]
      : [spread(word >> 12, 15), spread((word >> 8) & 15, 15), spread((word >> 4) & 15, 15), spread(word & 15, 15)], 4 * i))
  return { width, height, points }
}
