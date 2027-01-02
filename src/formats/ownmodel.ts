// A model of our own that stands in the place of one of the game's (docs/own-models.md): a .glb file with the names of the game's bones. Here it is read, and laid on the model that the player's files have. Whatever is wrong
// with a file is an error in words, and then the game's own model stays.

import { bitsOfAsks, type Condition, partsOf } from './conditions.ts'
import { Glb, type Gltf, type GltfMaterial, type GltfTexture } from './glb.ts'
import { type Men, wordsOfText } from './movements.ts'
import { asThing, treeIn, type TreeFacts } from './owntree.ts'
import { type Drawn, keyOf, settle, traitOf, traitsIn, withoutLetter } from './traits.ts'

/** What has to be known of the game's model. */
export interface Theirs {
  /** How many times as large it is as in its file */
  scale: number
  /** At rest. Turns as x, y, z, w */
  bones: readonly { name: string; place: readonly number[]; turn: readonly number[] }[]
  /** `isSeen`: it is a mesh, and not a box for the pointer. `isSolid`: nothing is seen through it, so it is no flash, no pane and no lamp. `size`: how many corners it has. */
  parts: readonly { name: string; bone: number; isSkin: boolean; isSeen: boolean; isSolid?: boolean; size: number }[]
  /** A bridge that a map lays like a road: our file is put together of its pieces as the game puts its own together, so many spans between both ends. */
  pieces?: readonly Piece[]
}
/** `bridge_left`, `bridge_span` or `bridge_right`, and where it lies: three rows of four, X, Y and Z in the world for a place in the file. */
export interface Piece { name: string; way: readonly number[] }

export interface OwnMaterial {
  name: string
  /** The alpha of its picture says where the colour of the army lies. */
  isArmy: boolean
  isTwoSided: boolean
  /** Below this alpha is a hole. 0: it has none. */
  holes: number
  /** What its alpha says of a point is laid over what was drawn before, so an edge can run out on the ground. */
  isSoft?: boolean
  colour: number[]
  metal: number
  rough: number
  /** How much the shade in the picture counts */
  shade: number
  /** How much the normals of the picture count */
  bend: number
  /** The red of the third picture says where snow, dust and mud stay on it, and not where it is shaded. */
  lies: boolean
  /** What shines of itself by night, and how much: 0 for what does not */
  glow: number[]
  /** So much of that by day too, 0 to 1 */
  always?: number
  /** In `pictures`: colour, normals, shade, roughness and metal, and what shines by night. -1 for none */
  pictures: [number, number, number, number]
}
export interface OwnMesh {
  name: string
  /** The key of the trait to which it belongs, or null: everybody has it. */
  trait: string | null
  material: number
  /** In steps of the world, as the game has its models: Z is up, and it looks along X. */
  places: Float32Array
  normals: Float32Array
  coordinates: Float32Array
  /** Four for each corner, in `bones` of the model, and how much each of them holds it: together 255. Null: all of it hangs on `bone`. */
  links: Uint32Array | null
  weights: Uint8Array | null
  /** -1 if it hangs on none */
  bone: number
  /** Four bytes for each corner, or null. Only trees have them: owntree.ts */
  colours?: Uint8Array | null
  corners: Uint32Array
  /** So far further on its picture lies, across and down, as parts of 1. Of meshes that differ in this and in their trait alone all lists are the same ones: one shape in other paint, which is worked out once. */
  shift: readonly [number, number]
}
/** What a vehicle presses into the ground, in units of the map: how wide a tread or a tyre is, how far the middles of both sides are apart, how long a link is, and how far ahead its last axle stands, the chains behind all tyres */
export interface OwnTread { width: number; apart: number; link: number; pattern: (typeof TREADS)[number]; at: number }
export const TREADS = ['bars', 'pads', 'chevrons', 'tyre'] as const
export interface OwnModel {
  replaces: string[]
  treads: OwnTread[]
  /** Parts of the game's model that are not to be seen. `solid`: all that are solid but those in `keep`, whatever they are called. */
  without: string[]
  keep: string[]
  /** How he carries what he has, the first half of the names of his movements: then he is one of our men and moves by himself (docs/men.md). Empty: he moves as the game's model does. */
  carries: string
  /** What brings him another way to carry, and which, those first that count first: `armed`, the weapon that an upgrade gives him, or one of his choices, `d:2`. What that way lacks he does as before. */
  brings: { by: string; carries: string }[]
  /** One of our men: all of his kind go in step (`Doing::together` of rust/draw/src/men_play.rs). */
  together: boolean
  /** What the row of a thing that has it answers, bit by bit: for the traits that wait for something of the match */
  asks: readonly Condition[]
  /** `parent` in this list, or -1 */
  bones: { name: string; place: number[]; parent: number }[]
  materials: OwnMaterial[]
  meshes: OwnMesh[]
  /** By what one of its kind differs from another: `settle` of traits.ts */
  traits: Drawn[]
  pictures: OwnPicture[]
  /** It is a tree, and goes to rust/draw/src/trees.rs: owntree.ts */
  tree?: TreeFacts | null
}
/** In the file itself, or beside it under this name: then several models may share it, and it is on the card once. */
export type OwnPicture = { type: string; bytes: Uint8Array<ArrayBuffer> } | { beside: string }
/** A name and no address: nothing in a file leads anywhere else. */
const PLAIN_NAME = /^\w[\w.-]*\.(png|jpe?g|webp)$/i

/** What the drawing bears of one model. A good one is far below it. */
export const MOST = { bytes: 16 << 20, triangles: 30_000, corners: 60_000, materials: 8, bones: 255, picture: 4096, nodes: 4000, pieces: 1000, size: 10_000 }
/** Each part of a file can name all others once more, so a file within its size could keep the reader busy for days. Throws before anything is worked out. */
function countAll({ nodes = [], skins = [], meshes = [], accessors = [] }: Gltf): void {
  const pieces = nodes.reduce((sum, { mesh }) => sum + (mesh === undefined ? 0 : meshes[mesh]?.primitives.length ?? 0), 0)
  const links = skins.reduce((most, { joints, inverseBindMatrices: back }) => Math.max(most, joints.length, back === undefined ? 0 : accessors[back]?.count ?? 0), skins.length)
  for (const [count, most, what] of [[nodes.length, MOST.nodes, 'nodes'], [pieces, MOST.pieces, 'pieces of meshes'], [links, MOST.bones, 'bones']] as const) if (count > most) throw new Error(`It has ${count} ${what}. ${most} are the most.`)
}
/** So many shapes of one of our men may have a shift, and so many different ones each: `Paints` of rust/draw/src/traits.rs */
const SHIFTED = 24, SHIFTS = 16
/** `FORM` there: a crate that reads other words than these refuses them. */
export const TRAITS_FORM = 2 << 16
/** So far may a bone of the file lie beside that of the game, in steps of the world: then it is another skeleton. */
export const BESIDE = 0.5
/** Bits of `Unit::hidden` */
const PARTS_WITH_A_BIT = 96
const ALWAYS_SEEN = 255

type Matrix = ArrayLike<number>
const SAME: Matrix = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
/** By columns, as glTF has them */
const times = (a: Matrix, b: Matrix): number[] => Array.from({ length: 16 }, (_, i) => a[i % 4]! * b[i - (i % 4)]! + a[(i % 4) + 4]! * b[i - (i % 4) + 1]! + a[(i % 4) + 8]! * b[i - (i % 4) + 2]! + a[(i % 4) + 12]! * b[i - (i % 4) + 3]!)
function matrixOf({ matrix, translation: [x, y, z] = [0, 0, 0], rotation: [a, b, c, d] = [0, 0, 0, 1], scale: [u, v, w] = [1, 1, 1] }: { matrix?: number[]; translation?: number[]; rotation?: number[]; scale?: number[] }): Matrix {
  if (matrix) return matrix
  const [i, j, k, r] = [a!, b!, c!, d!]
  return [
    (1 - 2 * (j * j + k * k)) * u!, 2 * (i * j + k * r) * u!, 2 * (i * k - j * r) * u!, 0,
    2 * (i * j - k * r) * v!, (1 - 2 * (i * i + k * k)) * v!, 2 * (j * k + i * r) * v!, 0,
    2 * (i * k + j * r) * w!, 2 * (j * k - i * r) * w!, (1 - 2 * (i * i + j * j)) * w!, 0,
    x!, y!, z!, 1,
  ]
}
/** glTF has Y up and looks along X too. */
const turnedUp = (x: number, y: number, z: number): [number, number, number] => [x, -z, y]
const turnsOver = (m: Matrix): boolean => m[0]! * (m[5]! * m[10]! - m[6]! * m[9]!) - m[4]! * (m[1]! * m[10]! - m[2]! * m[9]!) + m[8]! * (m[1]! * m[6]! - m[2]! * m[5]!) < 0

const listOf = (from: unknown): string[] => (Array.isArray(from) ? from.map(String) : typeof from === 'string' ? from.split(',') : []).map(name => name.trim().toLowerCase()).filter(name => name !== '')
/** `tread` in the extras, and all of `treads`, those last that go last over the ground: of a half-track its chains. What cannot be one is left out. */
function treadsIn(from: unknown): OwnTread[] {
  if (Array.isArray(from)) return from.flatMap(treadsIn).sort((a, b) => b.at - a.at)
  const { width, apart, link, pattern, axles } = (typeof from === 'object' ? from ?? {} : {}) as Record<'width' | 'apart' | 'link' | 'pattern' | 'axles', unknown>
  const isSize = (size: unknown, least: number, most: number): size is number => typeof size === 'number' && size >= least && size <= most
  if (!isSize(width, 0.2, 15) || !isSize(apart, 0, 60) || !isSize(link, 0.2, 7) || !TREADS.includes(pattern as OwnTread['pattern'])) return []
  const last = Array.isArray(axles) ? Math.min(...axles.map(Number)) : -Infinity
  return [{ width, apart, link, pattern: pattern as OwnTread['pattern'], at: Number.isNaN(last) ? 0 : last }]
}
/** Blender puts a number behind a name that it has already. And a letter before it says to which trait the mesh belongs: traits.ts. */
const named = (name: string): string => withoutLetter(name.replace(/\.\d{3}$/, '').trim()).toLowerCase()
const AERIAL = /_aerial$/
/** `turret_aerial` goes with the part `turret`, and bends. */
export const plainName = (name: string): string => named(name).replace(AERIAL, '')
/** Some names in the game's files end in a tab, which nobody can see who writes them down. */
const inGame = (name: string): string => name.trim().toLowerCase()

/** How far all pictures of a material are moved (KHR_texture_transform, of which only the offset is read), and the material without that: two that differ in it alone are one. */
function shiftOf(material: GltfMaterial): { shift: readonly [number, number]; rest: string } {
  const rest = structuredClone(material), base = rest.pbrMetallicRoughness, name = `The material '${material.name ?? ''}'`
  const shifts = [base?.baseColorTexture, base?.metallicRoughnessTexture, rest.normalTexture, rest.occlusionTexture, rest.emissiveTexture].filter(texture => texture !== undefined).map(texture => {
    const { KHR_texture_transform: way, ...others } = (texture.extensions ?? {}) as { KHR_texture_transform?: { offset?: number[]; rotation?: number; scale?: number[] } }, [x = 0, y = 0] = way?.offset ?? []
    if (way?.rotation || way?.scale?.some(scale => scale !== 1)) throw new Error(`${name} turns its picture or makes it larger. Only an offset is read.`)
    if (!(Math.abs(x) <= 1 && Math.abs(y) <= 1)) throw new Error(`${name} moves its picture by more than all of it.`)
    if (Object.keys(others).length > 0) texture.extensions = others
    else delete texture.extensions
    return [x, y] as const
  })
  const shift = shifts[0] ?? [0, 0]
  if (shifts.some(([x, y]) => x !== shift[0] || y !== shift[1])) throw new Error(`The pictures of ${name.toLowerCase()} have different offsets. They have to be the same.`)
  return { shift, rest: JSON.stringify(rest) }
}

/** `name` is that of the file: whose place it takes, if it says nothing else. */
export function readOwnModel(file: Uint8Array, name = ''): OwnModel {
  if (file.length > MOST.bytes) throw new Error(`The file has ${(file.length / 1e6).toFixed(1)} MB. ${MOST.bytes >> 20} are the most.`)
  const glb = new Glb(file), { json } = glb, nodes = json.nodes ?? []
  countAll(json)
  const said = [json.asset?.extras, ...(json.scenes ?? []).map(scene => scene.extras)].map(extras => (typeof extras === 'object' ? extras ?? {} : {}) as { replaces?: unknown; without?: unknown; keep?: unknown; carries?: unknown; brings?: unknown; needs?: unknown; lies?: unknown; tread?: unknown; treads?: unknown; tree?: unknown })
  const replaces = said.flatMap(({ replaces }) => listOf(replaces))
  const model: OwnModel = { replaces: replaces.length ? replaces : listOf(name.replace(/^.*[\\/]/, '').replace(/\.glb$/i, '')), without: said.flatMap(({ without }) => listOf(without)), keep: said.flatMap(({ keep }) => listOf(keep)), carries: said.flatMap(({ carries }) => listOf(carries))[0] ?? '', brings: said.flatMap(({ brings }) => Object.entries(typeof brings === 'object' ? brings ?? {} : {})).flatMap(([by, way]) => listOf(way).slice(0, 1).map(carries => ({ by: by.trim().toLowerCase(), carries }))), treads: treadsIn(said.flatMap(({ tread, treads }) => [tread, treads])), together: false, asks: [], bones: [], materials: [], meshes: [], traits: [], pictures: [], tree: treeIn(said) }

  // Where each node is
  const parents = new Array<number>(nodes.length).fill(-1), places: (Matrix | undefined)[] = []
  nodes.forEach((node, i) => node.children?.forEach(child => void (parents[child] = i)))
  const placeOf = (node: number, depth = 0): Matrix => {
    if (!nodes[node] || depth > nodes.length) throw new Error('The nodes of the file hang on each other in a ring.')
    return (places[node] ??= parents[node]! < 0 ? matrixOf(nodes[node]) : times(placeOf(parents[node]!, depth + 1), matrixOf(nodes[node])))
  }

  // Bones
  const boneOf = new Map<number, number>()
  for (const { joints } of json.skins ?? []) {
    for (const joint of joints) {
      if (boneOf.has(joint)) continue
      const at = placeOf(joint)
      boneOf.set(joint, model.bones.push({ name: (nodes[joint]?.name ?? '').trim(), place: turnedUp(at[12]!, at[13]!, at[14]!), parent: -1 }) - 1)
    }
  }
  if (model.bones.length > MOST.bones) throw new Error(`It has ${model.bones.length} bones. ${MOST.bones} are the most.`)
  const boneAbove = (node: number): number => {
    for (let at = node, steps = 0; at >= 0 && steps <= nodes.length; at = parents[at]!, steps++) if (boneOf.has(at)) return boneOf.get(at)!
    return -1
  }
  for (const [joint, bone] of boneOf) model.bones[bone]!.parent = boneAbove(parents[joint]!)

  // Materials and their pictures
  const pictureOf = new Map<number, number>()
  const picture = (from: GltfTexture | undefined, what: string): number => {
    if (!from) return -1
    if (from.texCoord) throw new Error(`${what} uses a second unfolding of the model. Only the first one is read.`)
    const texture = json.textures?.[from.index], source = texture?.extensions?.EXT_texture_webp?.source ?? texture?.source ?? -1, image = json.images?.[source]
    if (!image) throw new Error(`${what} names a picture that is not there.`)
    if (image.uri !== undefined && !PLAIN_NAME.test(image.uri)) throw new Error(`${what} names '${image.uri.slice(0, 60)}'. A picture lies in the file, or beside it under a plain name, as walls.webp.`)
    if (!pictureOf.has(source)) pictureOf.set(source, model.pictures.push(image.uri === undefined ? { type: image.mimeType ?? '', bytes: glb.piece(image.bufferView).slice() } : { beside: image.uri }) - 1)
    return pictureOf.get(source)!
  }
  const shifted = (json.materials?.length ? json.materials : [{ name: 'none' }]).map(material => ({ material, ...shiftOf(material) })), lies = said.some(({ lies }) => lies === 'red')
  const rests = [...new Set(shifted.map(({ rest }) => rest))], materials = rests.map(rest => shifted.find(one => one.rest === rest)!.material)
  if (materials.length > MOST.materials) throw new Error(`It has ${materials.length} materials. ${MOST.materials} are the most.`)
  for (const { name = '', pbrMetallicRoughness: base = {}, normalTexture, occlusionTexture, emissiveTexture, emissiveFactor = [0, 0, 0], alphaMode, alphaCutoff = 0.5, doubleSided = false, extras } of materials) {
    const matter = picture(base.metallicRoughnessTexture, `The metal and roughness of '${name}'`), isLaid = lies && matter >= 0, always = Number((extras as { always?: unknown } | null | undefined)?.always)
    model.materials.push({
      name, isArmy: /_army$/i.test(name.replace(/\.\d{3}$/, '')), isTwoSided: doubleSided, holes: alphaMode === 'MASK' ? alphaCutoff : 0, isSoft: alphaMode === 'BLEND', colour: (base.baseColorFactor ?? [1, 1, 1]).slice(0, 3),
      metal: base.metallicFactor ?? 1, rough: base.roughnessFactor ?? 1, shade: occlusionTexture && matter >= 0 && !isLaid && picture(occlusionTexture, `The shade of '${name}'`) === matter ? occlusionTexture.strength ?? 1 : 0, bend: normalTexture?.scale ?? 1, lies: isLaid,
      pictures: [picture(base.baseColorTexture, `The colour of '${name}'`), picture(normalTexture, `The normals of '${name}'`), matter, picture(emissiveTexture, `What shines of '${name}'`)], glow: emissiveFactor.slice(0, 3), always: always > 0 ? Math.min(always, 1) : 0,
    })
  }

  // Meshes
  let triangles = 0, corners = 0
  const shapes = new Map<string, OwnMesh>()
  nodes.forEach((node, nodeNumber) => {
    const mesh = node.mesh === undefined ? null : json.meshes?.[node.mesh]
    if (!mesh) return
    const name = (node.name ?? mesh.name ?? '').trim(), skin = node.skin === undefined ? null : json.skins?.[node.skin], own = placeOf(nodeNumber)
    const back = skin?.inverseBindMatrices === undefined ? null : glb.numbers(skin.inverseBindMatrices, 'MAT4').values
    // Where a corner that hangs on a joint is in the file's own pose. Blender's own pose of an armature may differ from where the corners lie.
    const ways = skin?.joints.map((joint, i) => (back ? times(placeOf(joint), back.subarray(16 * i, 16 * i + 16)) : placeOf(joint)))
    for (const { attributes, indices, material: number = 0, mode = 4 } of mesh.primitives) {
      if (mode !== 4) throw new Error(`'${name}' does not consist of single triangles.`)
      if (!shifted[number]) throw new Error(`'${name}' names a material that is not there.`)
      const { shift, rest } = shifted[number], material = rests.indexOf(rest), trait = traitOf(name)
      const shape = JSON.stringify([Array.from(own), node.skin, boneAbove(nodeNumber), attributes.POSITION, attributes.NORMAL, attributes.TEXCOORD_0, attributes.JOINTS_0, attributes.WEIGHTS_0, indices, material]), known = shapes.get(shape)
      if (known) {
        model.meshes.push({ ...known, name, trait, shift })
        continue
      }
      if (attributes.POSITION === undefined || attributes.NORMAL === undefined) throw new Error(`'${name}' has no ${attributes.POSITION === undefined ? 'corners' : 'normals: export them'}.`)
      const { count, values: from } = glb.numbers(attributes.POSITION, 'VEC3'), up = glb.numbers(attributes.NORMAL, 'VEC3').values
      const at = attributes.TEXCOORD_0 === undefined ? null : glb.numbers(attributes.TEXCOORD_0, 'VEC2').values
      if (!at && model.materials[material]!.pictures.some(picture => picture >= 0)) throw new Error(`'${name}' has pictures and no unfolding for them.`)
      const order = indices === undefined ? Float64Array.from({ length: count }, (_, i) => i) : glb.numbers(indices, 'SCALAR').values
      triangles += order.length / 3
      corners += count
      if (order.length % 3 || up.length !== from.length || (at && at.length !== 2 * count) || order.some(corner => corner >= count)) throw new Error(`The corners of '${name}' do not fit together.`)
      if (triangles > MOST.triangles || corners > MOST.corners) throw new Error(`It has too many faces: ${MOST.triangles} triangles and ${MOST.corners} corners are the most.`)
      if (order.length === 0) continue
      const made: OwnMesh = { name, trait, material, shift, places: new Float32Array(3 * count), normals: new Float32Array(3 * count), coordinates: at ? Float32Array.from(at) : new Float32Array(2 * count), links: null, weights: null, bone: boneAbove(nodeNumber), colours: attributes.COLOR_0 === undefined ? null : Uint8Array.from(glb.numbers(attributes.COLOR_0, 'VEC4').values, value => Math.round(255 * value)), corners: Uint32Array.from(order) }
      let held: { joints: Float64Array; weights: Float64Array } | null = null
      if (skin) {
        if (attributes.JOINTS_0 === undefined || attributes.WEIGHTS_0 === undefined) throw new Error(`'${name}' has an armature, and its corners hang on no bone.`)
        held = { joints: glb.numbers(attributes.JOINTS_0, 'VEC4').values, weights: glb.numbers(attributes.WEIGHTS_0, 'VEC4').values }
        if (held.joints.length !== 4 * count || held.weights.length !== 4 * count) throw new Error(`The weights of '${name}' do not fit together.`)
        made.links = new Uint32Array(4 * count)
        made.weights = new Uint8Array(4 * count)
      }
      for (let v = 0; v < count; v++) {
        let way = own
        if (held) {
          const all = [0, 1, 2, 3].map(k => ({ joint: held.joints[4 * v + k]!, weight: held.weights[4 * v + k]! })).sort((a, b) => b.weight - a.weight), sum = all.reduce((sum, { weight }) => sum + weight, 0)
          if (!(sum > 0)) throw new Error(`A corner of '${name}' hangs on no bone.`)
          const mixed = new Array<number>(16).fill(0)
          let left = 255
          all.forEach(({ joint, weight }, k) => {
            const bone = boneOf.get(skin!.joints[joint] ?? -1)
            if (weight > 0 && bone === undefined) throw new Error(`A corner of '${name}' hangs on a bone that is not there.`)
            if (weight <= 0) return
            const part = Math.min(left, k === 3 ? left : Math.round((255 * weight) / sum))
            left -= part
            made.links![4 * v + k] = bone!
            made.weights![4 * v + k] = part
            ways![joint]!.length // A joint with a corner has a place.
            for (let i = 0; i < 16; i++) mixed[i]! += (ways![joint]![i]! * weight) / sum
          })
          made.weights![4 * v]! += left
          way = mixed
        }
        const [x, y, z] = [from[3 * v]!, from[3 * v + 1]!, from[3 * v + 2]!], [a, b, c] = [up[3 * v]!, up[3 * v + 1]!, up[3 * v + 2]!]
        const turn = (x: number, y: number, z: number, one: number): [number, number, number] => turnedUp(way[0]! * x + way[4]! * y + way[8]! * z + one * way[12]!, way[1]! * x + way[5]! * y + way[9]! * z + one * way[13]!, way[2]! * x + way[6]! * y + way[10]! * z + one * way[14]!)
        const normal = turn(a, b, c, 0), long = Math.hypot(...normal) || 1
        made.places.set(turn(x, y, z, 1), 3 * v)
        made.normals.set(normal.map(part => part / long), 3 * v)
      }
      if (!made.places.every(place => Math.abs(place) <= MOST.size) || !made.normals.every(Number.isFinite)) throw new Error(`The corners of '${name}' lie outside of the world.`)
      if (turnsOver(held ? ways![0]! : own)) for (let t = 0; t < made.corners.length; t += 3) [made.corners[t + 1], made.corners[t + 2]] = [made.corners[t + 2]!, made.corners[t + 1]!]
      shapes.set(shape, made)
      model.meshes.push(made)
    }
  })
  if (model.meshes.length === 0) throw new Error('There is no mesh in it.')
  model.traits = traitsIn(model.meshes.map(({ name }) => name))
  // `needs` in the extras, `{ "c": "i:1" }`: all of the letter c, or one as `c:2`, want this one, or any of a letter. The table of traits says the same, and goes before it.
  const needs = said.flatMap(({ needs }) => Object.entries(typeof needs === 'object' ? needs ?? {} : {})), named = (word: string): Drawn[] => model.traits.filter(one => one.letter === word || keyOf(one) === word)
  const wants = (one: Drawn): string[] => needs.filter(([who]) => named(who.trim().toLowerCase()).includes(one)).flatMap(([, what]) => listOf(what)).flatMap(word => (named(word).length > 0 ? named(word).map(({ name }) => name) : [word]))
  if (needs.length > 0) model.traits = settle(model.traits.map(one => ({ ...one, needs: wants(one) })))
  return model
}

/** Bones that may lie elsewhere in each man than in the skeleton that they all have, as his weapon and his things want it */
const HIS_OWN = ['muzzle', 'load', 'pack', 'bag']
/** A mesh of this name is never seen: it throws the shadow in place of all others. Of a bridge each piece has its own, with the name of the piece before it. */
const isShadow = ({ name }: OwnMesh): boolean => /(^| )shadow$/.test(plainName(name))
const SHADOW: OwnMaterial = { name: 'shadow', isArmy: false, isTwoSided: false, holes: 0, colour: [0, 0, 0], metal: 0, rough: 1, shade: 0, bend: 0, lies: false, glow: [0, 0, 0], pictures: [-1, -1, -1, -1] }
/** What hangs at the end of the game's barrel hangs at the end of ours. */
const MUZZLE = /^MUZZLE/i

type Vector = readonly number[]
type Turn = readonly number[]
const rotate = ([x, y, z, w]: Turn, [a, b, c]: Vector): number[] => {
  const [p, q, r] = [2 * (y! * c! - z! * b!), 2 * (z! * a! - x! * c!), 2 * (x! * b! - y! * a!)]
  return [a! + w! * p + y! * r - z! * q, b! + w! * q + z! * p - x! * r, c! + w! * r + x! * q - y! * p]
}
const turned = ([ax, ay, az, aw]: Turn, [bx, by, bz, bw]: Turn): number[] => [aw! * bx! + ax! * bw! + ay! * bz! - az! * by!, aw! * by! - ax! * bz! + ay! * bw! + az! * bx!, aw! * bz! + ax! * by! - ay! * bx! + az! * bw!, aw! * bw! - ax! * bx! - ay! * by! - az! * bz!]
const back = ([x, y, z, w]: Turn): number[] => [-x!, -y!, -z!, w!]
const plus = (a: Vector, b: Vector, k = 1): number[] => a.map((value, i) => value + k * b[i]!)

/** What belongs to a trait and lies within so many steps of the aerial that all have, such as a strip of cloth at its tip, bends with that one. */
const TIED = 3
/** `Corner::side` of rust/draw/src/enhance_own.rs for each corner of a mesh: a track or a tyre on the left or the right, and whether it is a track (`TRACK` of enhance_drive.rs), or an aerial, how high the corner is over its foot and how long it is (enhance_aerial.rs). */
function sidesOf({ meshes, treads }: OwnModel, mesh: OwnMesh, scale: number): (corner: number) => number {
  const name = named(mesh.name)
  if (!AERIAL.test(name)) {
    const side = name.endsWith('_left') ? 1 : name.endsWith('_right') ? 2 : 0, isTrack = treads.some(({ pattern }) => pattern !== 'tyre')
    return () => (side > 0 && isTrack ? side | 4 : side)
  }
  const along = ({ places }: OwnMesh, axis: number): number[] => Array.from({ length: places.length / 3 }, (_, v) => places[3 * v + axis]! * scale)
  const middleOf = (mesh: OwnMesh): number[] => [0, 1].map(axis => along(mesh, axis).reduce((sum, value, _, { length }) => sum + value / length, 0)), [x, y] = middleOf(mesh) as [number, number]
  const isNear = (other: OwnMesh): boolean => { const [there, beside] = middleOf(other) as [number, number]; return Math.hypot(there - x, beside - y) < TIED }
  const stem = mesh.trait === null ? mesh : meshes.find(other => other.trait === null && named(other.name) === name && isNear(other)) ?? mesh
  const heights = along(mesh, 2), ends = along(stem, 2), foot = Math.min(...ends), parts = (high: number): number => Math.min(32767, Math.max(0, Math.round(64 * high))), long = parts(Math.max(...ends) - foot)
  return long === 0 ? () => 0 : v => (3 | (parts(heights[v]! - foot) << 2) | (long << 17)) >>> 0
}

/** Which bone each of the file's hangs on in the drawing, and for one of our men where all of his lie at rest. */
interface Laid { bone(number: number, mesh: string): number; rest: { turn: number[]; place: number[] }[] | null; size: number }

/** For each bone of ours the number of the game's that has its name, or -1, and whether that one lies somewhere else */
function findBones({ bones }: OwnModel, { scale, bones: theirs }: Theirs): { at: number; name: string; isBeside: boolean }[] {
  const numberOf = new Map(theirs.map(({ name }, i) => [inGame(name), i] as const).reverse())
  return bones.map(({ name, place }) => {
    const at = numberOf.get(name.toLowerCase()) ?? -1, there = theirs[at]?.place
    return { at, name, isBeside: there !== undefined && Math.hypot(...place.map((value, k) => value * scale - there[k]!)) > BESIDE * scale }
  })
}
/** The cloths of ours that hang still on this model of the game's, because it lacks one of their bones, or has it somewhere else, as by night. A cloth hangs on several bones that wave it, and is called as one of them: no body is. */
export function stillOn(own: OwnModel, theirs: Theirs): OwnMesh[] {
  const found = findBones(own, theirs)
  return own.carries ? [] : own.meshes.filter(({ name, links, weights }) => {
    const on = [...new Set(links?.filter((_, i) => weights![i]! > 0))].map(bone => found[bone]!)
    return on.length > 1 && on.some(bone => plainName(bone.name) === plainName(name)) && on.some(({ at, isBeside }) => at < 0 || isBeside)
  })
}

function layOnTheirs(own: OwnModel, theirs: Theirs, isOther: boolean): Laid {
  const boneOf = findBones(own, theirs)
  return { rest: null, size: theirs.scale, bone(number, mesh) {
    const { at, name, isBeside } = boneOf[number]!
    if (isOther) return Math.max(0, at)
    if (at < 0) throw new Error(`'${mesh}' hangs on the bone ${name}, which the game's model does not have.`)
    if (isBeside) throw new Error(`The bone ${name} lies somewhere else in the game's model.`)
    return at
  } }
}

function layOnMen({ bones }: OwnModel, { bones: men }: Men, scale: number): Laid {
  const rest: { turn: number[]; place: number[] }[] = []
  for (const { parent, turn, place } of men) {
    const on = rest[parent]
    rest.push(on ? { turn: turned(on.turn, turn), place: plus(on.place, rotate(on.turn, place)) } : { turn: [...turn], place: [...place] })
  }
  const numberOf = new Map(men.map(({ name }, i) => [name, i])), ownOf = new Map(bones.map(({ name }, i) => [plainName(name), i])), hips = bones[ownOf.get('hips') ?? -1]
  if (!hips) throw new Error('He has no bone with the name hips, and so not the skeleton of our men.')
  /** Larger and smaller men have all places times one number. */
  const size = hips.place[2]! / rest[numberOf.get('hips')!]!.place[2]!
  men.forEach(({ name }, i) => {
    const place = bones[ownOf.get(name) ?? -1]?.place.map(value => value / size)
    if (!place) return
    if (HIS_OWN.includes(name)) rest[i]!.place = place
    else if (Math.hypot(...plus(place, rest[i]!.place, -1)) > BESIDE) throw new Error(`The bone ${name} does not lie where our men have it.`)
  })
  return { rest, size: size * scale, bone(number) {
    // Bones of his own that no movement knows go with the one that they hang on.
    for (let at = number, steps = 0; at >= 0 && steps <= bones.length; at = bones[at]!.parent, steps++) {
      const found = numberOf.get(plainName(bones[at]!.name))
      if (found !== undefined) return found
    }
    return 0
  } }
}

/** All that belongs to a piece has its name, and what throws the shadow `shadow` behind it. */
const PIECE_SHADOW = / shadow$/
/** A bridge, put together of the pieces in the file. It hangs on the one bone that it has, and nothing of the game's is left. */
export function putTogether(own: OwnModel, pieces: readonly Piece[]): OwnModel {
  const made = pieces.flatMap(({ name, way }) => own.meshes.filter(mesh => plainName(mesh.name).replace(PIECE_SHADOW, '') === name).map((mesh): OwnMesh => {
    const places = new Float32Array(mesh.places.length), normals = new Float32Array(mesh.normals.length), row = (i: number): number[] => way.slice(4 * i, 4 * i + 3)
    // A way that makes longer and leans turns a normal otherwise than a place: as the cross products of its rows do.
    const across = [0, 1, 2].map(i => { const [a, b, c] = row((i + 1) % 3) as [number, number, number], [d, e, f] = row((i + 2) % 3) as [number, number, number]; return [b * f - c * e, c * d - a * f, a * e - b * d] })
    for (let v = 0; v < places.length; v += 3) {
      const at = mesh.places.subarray(v, v + 3), up = mesh.normals.subarray(v, v + 3), by = (row: number[], to: Float32Array): number => row[0]! * to[0]! + row[1]! * to[1]! + row[2]! * to[2]!
      const normal = across.map(row => by(row, up)), long = Math.hypot(...normal) || 1
      for (let i = 0; i < 3; i++) {
        places[v + i] = by(row(i), at) + way[4 * i + 3]!
        normals[v + i] = normal[i]! / long
      }
    }
    return { ...mesh, name: PIECE_SHADOW.test(plainName(mesh.name)) ? 'shadow' : 'bridge', places, normals, links: null, weights: null, bone: 0 }
  }))
  for (const name of new Set(pieces.map(({ name }) => name))) if (!own.meshes.some(mesh => plainName(mesh.name) === name)) throw new Error(`It has no ${name}, of which the bridge is put together.`)
  return { ...own, without: ['solid'], keep: [], carries: '', bones: [{ name: 'root', place: [0, 0, 0], parent: -1 }], meshes: made }
}

/** Ours laid on theirs, as the crate takes it (`Words::read` of rust/draw/src/enhance_own.rs). `skins` are the numbers that the crate has for our pictures. `men`: the skeleton and the movements of our men, for one of them.
 * `isOfPack`: whoever made it need not know how the game's models are made. What hangs on no bone stands on the root, and when the file does not say what it leaves out it is all that is solid.
 * `madeFor`: it was made for another model of the same thing, with these parts, and stands for this one for a moment, as a whole tank for one that was hit, whose chassis has another name. Whatever has no place on it stands on the root, and what is solid and was not
 * there before is not seen. */
export function fitOwnModel(own: OwnModel, theirs: Theirs, skins: readonly number[], men: Men | null = null, isOfPack = false, madeFor: readonly string[] | null = null): Uint32Array {
  if (theirs.pieces) own = putTogether(own, theirs.pieces)
  else if (own.tree) own = asThing(own, theirs)
  const model = own, { meshes, traits, keep, carries } = own, without = isOfPack && own.without.length === 0 && !carries ? ['solid'] : own.without, { scale, parts } = theirs, materials = meshes.some(isShadow) ? [...own.materials, SHADOW] : own.materials
  // The shadow comes behind all that is seen.
  const materialOf = (mesh: OwnMesh): number => (isShadow(mesh) ? own.materials.length : mesh.material)
  if (carries && !men) throw new Error('The movements of our men are not there.')
  const laid = carries ? layOnMen(own, men!, scale) : layOnTheirs(own, theirs, madeFor !== null), still = stillOn(own, theirs)
  const partOf = (name: string): number => parts.findIndex(part => inGame(part.name) === name)
  const gone = new Uint32Array(PARTS_WITH_A_BIT / 32)
  const leave = (part: number): void => { if (part >= 0 && part < PARTS_WITH_A_BIT) gone[part >> 5]! |= 1 << (part & 31) }
  without.forEach(name => leave(partOf(name)))
  if (without.includes('solid')) parts.forEach(({ name, isSolid }, i) => { if (isSolid && !keep.includes(inGame(name))) leave(i) })
  if (madeFor) parts.forEach(({ name, isSolid }, i) => { if (isSolid && !madeFor.includes(name)) leave(i) })

  // One shape in several paints, each that of a choice, lies there once, and who is drawn brings the shift of the one that he wears. Only our men have a row for that: of all else each has corners of its own.
  const shapes = new Map<Float32Array, OwnMesh[]>()
  if (laid.rest) for (const mesh of meshes) if (mesh.trait !== null) shapes.set(mesh.places, [...(shapes.get(mesh.places) ?? []), mesh])
  for (const [places, paints] of shapes) if (paints.every(({ shift }) => !shift[0] && !shift[1]) && paints.length === 1) shapes.delete(places)
  const shifting = [...shapes.values()].filter(paints => paints.some(({ shift }) => shift[0] || shift[1])), most = Math.max(0, ...shifting.map(paints => new Set(paints.map(({ shift }) => shift.join())).size))
  if (shifting.length > SHIFTED || most > SHIFTS) throw new Error(`${shifting.length} of its shapes come in other paint, one of them in ${most}. ${SHIFTED} shapes and ${SHIFTS} paints are the most.`)
  const isShared = (mesh: OwnMesh): boolean => mesh.trait !== null && shapes.has(mesh.places), once = meshes.filter(mesh => !isShared(mesh) || shapes.get(mesh.places)![0] === mesh)
  const sorted = once.sort((a, b) => materialOf(a) - materialOf(b)), corners = sorted.reduce((sum, { places }) => sum + places.length / 3, 0), triangles = sorted.map(({ corners }) => corners.length / 3)
  // Some of the game's models have a knife or a case as a skin beside the man.
  const faces = triangles.reduce((sum, count) => sum + count, 0), skin = parts.reduce((best, { isSkin, isSeen, size }, i) => (isSkin && isSeen && size > (parts[best]?.size ?? 0) ? i : best), -1)
  const bodyOf = (own: OwnMesh): number => {
    const part = partOf(plainName(own.name)), body = part >= 0 && parts[part]!.isSeen ? part : skin
    return body >= 0 && body < PARTS_WITH_A_BIT ? body : ALWAYS_SEEN
  }
  // What belongs to a trait is a part of its own, behind those of the game's: then the crate hides it as it hides a part that the game does not show.
  const numbers = new Map<string, number>(), worn: number[] = []
  const numberOf = (own: OwnMesh): number => {
    if (own.trait === null) return bodyOf(own)
    const body = bodyOf(own), key = isShared(own) ? `shape ${[...shapes.keys()].indexOf(own.places)}` : `${own.trait} ${body}`, known = numbers.get(key)
    if (known !== undefined) return known
    const number = parts.length + numbers.size
    if (number >= PARTS_WITH_A_BIT) throw new Error(`Its traits have more meshes than there is room for: ${PARTS_WITH_A_BIT} with the ${parts.length} parts of the game's model.`)
    numbers.set(key, number)
    for (const { name, trait: wanted, shift } of isShared(own) ? shapes.get(own.places)! : [{ ...own, shift: [0, 0] }]) {
      const trait = traits.findIndex(one => keyOf(one) === wanted)
      if (trait < 0) throw new Error(`'${name}' belongs to ${wanted}, and there is no such trait.`)
      worn.push(number | (body << 8) | (trait << 16), ((Math.round(shift[0]! * 4096) & 0xffff) | (Math.round(shift[1]! * 4096) << 16)) >>> 0)
    }
    return number
  }
  const meshOf = sorted.map(numberOf), drawn = wordsOfTraits(own, worn, partOf)
  const HEAD = 5 + gone.length, MATERIAL = 17, words = new Uint32Array(HEAD + drawn.length + MATERIAL * materials.length + corners * (3 + 3 + 2 + 1 + 1 + 1 + 1) + 3 * faces), floats = new Float32Array(words.buffer), bytes = new Uint8Array(words.buffer)
  let at = HEAD + drawn.length
  const row = (count: number): number => (at += count) - count
  materials.forEach(({ isArmy, isTwoSided, isSoft, holes, colour, metal, rough, shade, bend, lies, glow, always = 0, pictures }, number) => {
    const from = row(MATERIAL)
    words.set([...pictures.map(picture => skins[picture] ?? 0), (isArmy ? 1 : 0) | (isTwoSided ? 2 : 0) | (lies ? 4 : 0) | (number === own.materials.length ? 8 : 0) | (isSoft ? 16 : 0) | (Math.round(255 * always) << 24), sorted.reduce((sum, mesh, i) => sum + (materialOf(mesh) === number ? triangles[i]! : 0), 0)], from)
    floats.set([colour[0]!, colour[1]!, colour[2]!, metal, rough, shade, bend, holes, glow[0]!, glow[1]!, glow[2]!], from + 6)
  })
  const [places, normals, coordinates, links, weights, mesh, sides, order] = [3, 3, 2, 1, 1, 1, 1].map(wide => row(wide * corners)).concat(row(3 * faces)) as [number, number, number, number, number, number, number, number]
  let first = 0, done = 0
  for (const [at, own] of sorted.entries()) {
    const name = plainName(own.name), part = partOf(name), count = own.places.length / 3, isPart = part >= 0 && parts[part]!.isSeen, isStill = still.includes(own)
    if (isPart) leave(part)
    else if (!isShadow(own) && !isStill) parts.forEach(({ isSkin, isSeen }, i) => { if (isSkin && isSeen) leave(i) })
    const stiff = own.links ? 0 : own.bone >= 0 ? laid.bone(own.bone, own.name) : isPart && !laid.rest ? parts[part]!.bone : isShadow(own) || isOfPack || madeFor ? 0 : -1
    if (stiff < 0) throw new Error(`'${own.name}' hangs on no bone.`)
    for (let i = 0; i < 3 * count; i++) floats[places + 3 * first + i] = own.places[i]! * scale
    floats.set(own.normals, normals + 3 * first)
    floats.set(isShared(own) || !own.shift.some(Boolean) ? own.coordinates : own.coordinates.map((value, i) => value + own.shift[i % 2]!), coordinates + 2 * first)
    const sideOf = laid.rest ? () => 0 : sidesOf(model, own, scale)
    for (let v = 0; v < count; v++) {
      for (let k = 0; k < 4; k++) {
        const weight = own.weights && !isStill ? own.weights[4 * v + k]! : k === 0 ? 255 : 0
        bytes[4 * (weights + first + v) + k] = weight
        bytes[4 * (links + first + v) + k] = weight === 0 ? 0 : own.links && !isStill ? laid.bone(own.links[4 * v + k]!, own.name) : stiff
      }
      words[mesh + first + v] = meshOf[at]!
      // The colour of a corner, as leaves have it, stands where else its side does. 0 is none, so black is nearly so.
      words[sides + first + v] = model.tree && own.colours ? ((own.colours[4 * v]! | (own.colours[4 * v + 1]! << 8) | (own.colours[4 * v + 2]! << 16)) || 1) << 8 : sideOf(v)
    }
    for (let i = 0; i < own.corners.length; i++) words[order + done + i] = own.corners[i]! + first
    first += count
    done += own.corners.length
  }
  const man = laid.rest ? wordsOfMan(own, laid, theirs, men!) : new Uint32Array(0), all = new Uint32Array(words.length + man.length)
  words.set([corners, faces, materials.length, ...gone, man.length, drawn.length, ...drawn])
  all.set(words)
  all.set(man, words.length)
  return all
}

const amountOf = (when: readonly Condition[], name: Condition['name']): number => Number(when.find(one => one.name === name)?.value ?? 0)
const secondsAndMarks = (when: readonly Condition[]): number[] => [amountOf(when, 'stood'), (['snow', 'near'] as const).reduce((marks, name, at) => (when.some(one => one.name === name) ? marks | (1 << at) : marks), 0), Math.round(1000 * amountOf(when, 'blink'))]
/** `When` of rust/draw/src/waits.rs: what of the row has to be so, and of which parts of the game's one is shown, or is not. Who waits for a part that the model has not waits for ever. */
function wordsOfWhen(when: readonly Condition[], asks: readonly Condition[], partOf: (name: string) => number): number[] {
  const shown = [0, 0, 0], gone = [0, 0, 0], parts = partsOf(when).map(({ name, isShown }) => ({ part: partOf(name), isShown }))
  for (const { part, isShown } of parts) if (part >= 0 && part < PARTS_WITH_A_BIT) (isShown ? shown : gone)[part >> 5]! |= 1 << (part & 31)
  return [bitsOfAsks(when, asks), parts.length > 0 && !parts.some(({ part, isShown }) => part < 0 && !isShown) ? 1 : 0, ...shown, ...gone, ...secondsAndMarks(when)].map(word => word >>> 0)
}
/** `Traits::read` of rust/draw/src/traits.rs, and behind them the numbers of their meshes, each with the part of the game's with which it goes, and its trait */
function wordsOfTraits({ traits, asks }: OwnModel, parts: readonly number[], partOf: (name: string) => number): number[] {
  const bits = (names: readonly string[]): number[] => [0, 32].map(from => names.map(name => traits.findIndex(one => one.name === name) - from).reduce((all, bit) => (bit >= 0 && bit < 32 ? all | (1 << bit) : all), 0) >>> 0)
  return traits.length === 0 ? [] : [TRAITS_FORM + traits.length, ...traits.flatMap(({ letter, shares, needs, excludes, from, ends, when }) => [letter.charCodeAt(0), shares.length === 0 ? 1 : 0, ...bits(needs), ...bits(excludes), from, ...ends, ...wordsOfWhen(when, asks, partOf)]), ...parts]
}

/** The way to carry something of this name. `hat` is that of everybody who holds a hat, and of who carries a bayonet it is `bayonet_hat`. */
export const wayOf = (carries: string, way: string, { movements }: Pick<Men, 'movements'>): string => (movements.some(({ name }) => name.startsWith(`${carries}_${way}/`)) ? `${carries}_${way}` : way)

/** `When` of rust/draw/src/enhance_men.rs. So many more for what he wears that has its way only by night. */
const ARMED = 0xffffffff, BY_NIGHT = 64
/** The one way that somebody has only by night, `rifle_night` of who carries a rifle */
const NIGHTLY = /^(\w+_)?night$/
/** `Man::read` of rust/draw/src/enhance_men.rs: how he carries what he has, and what brings him another way, his bones at rest, and which parts of the game's model hang at the end of his barrel, and how. */
function wordsOfMan({ carries, brings, together, traits, without }: OwnModel, { rest, size }: Laid, { bones, parts }: Theirs, men: Men): Uint32Array {
  const named = bones.filter(({ name }) => MUZZLE.test(name)), ends = named.filter(({ name }) => /\d/.test(name) && !/FX/i.test(name)), far = (a: ArrayLike<number>, b: ArrayLike<number>): number => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!)
  // Of several weapons in one model each flash belongs to the barrel that it lies at
  const endOf = ({ place }: (typeof bones)[number]) => (ends.length ? ends : named).reduce((best, end) => (far(end.place, place) < far(best.place, place) ? end : best))
  const hung = named.length ? parts.flatMap(({ name, bone, isSeen, isSkin }, i) => (isSeen && !isSkin && MUZZLE.test(name) && !without.includes(name.toLowerCase()) ? [{ part: i, on: bones[bone]!, end: endOf(bones[bone]!) }] : [])) : []
  const poses = [
    ...rest!.map(({ turn, place }) => [...turn, ...place, 1]),
    // From the bone that it hangs on in the game to the end of the barrel, whose X is that of the barrel in both
    ...hung.map(({ on, end }) => [...turned(back(end.turn), on.turn), ...rotate(back(end.turn), plus(on.place, end.place, -1)), 1]),
  ]
  const bitOf = (by: string, way: string): number => {
    const bit = traits.findIndex(one => keyOf(one) === by)
    return bit >= 0 && NIGHTLY.test(way) ? bit + BY_NIGHT : bit
  }
  const others = brings.map(({ by, carries }) => ({ by: by === 'armed' ? ARMED : bitOf(by, carries), carries })).filter(({ by }) => by >= 0)
  const behind = traits.flatMap(({ behind }, bit) => (behind > 0 ? [bit, new Uint32Array(Float32Array.of(behind).buffer)[0]!] : []))
  const words = [...wordsOfText(carries), others.length, ...others.flatMap(({ by, carries: way }) => [by, ...wordsOfText(wayOf(carries, way, men))]), together ? 1 : 0, behind.length / 2, ...behind, rest!.length, men.bones.findIndex(({ name }) => name === 'muzzle'), hung.length, ...hung.map(({ part }) => part)]
  const all = new Uint32Array(words.length + 1 + 8 * poses.length), numbers = new Float32Array(all.buffer)
  all.set(words)
  numbers[words.length] = size
  numbers.set(poses.flat(), words.length + 1)
  return all
}
