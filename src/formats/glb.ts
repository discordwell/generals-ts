// glTF 2.0 in one file (.glb): the JSON and the bytes behind it, as far as models of our own need it. Whatever does not fit together is an error in words.

/** As the format names them. Only what is read here. */
export interface Gltf {
  asset: { version: string; generator?: string; extras?: unknown }
  scene?: number
  scenes?: { name?: string; nodes?: number[]; extras?: unknown }[]
  nodes?: GltfNode[]
  meshes?: { name?: string; primitives: GltfPrimitive[] }[]
  skins?: { name?: string; joints: number[]; inverseBindMatrices?: number; skeleton?: number }[]
  materials?: GltfMaterial[]
  textures?: { source?: number; sampler?: number; extensions?: { EXT_texture_webp?: { source: number } } }[]
  images?: { name?: string; bufferView?: number; mimeType?: string; uri?: string }[]
  samplers?: { magFilter?: number; minFilter?: number; wrapS?: number; wrapT?: number }[]
  accessors?: GltfAccessor[]
  bufferViews?: { buffer: number; byteOffset?: number; byteLength: number; byteStride?: number }[]
  buffers?: { byteLength: number; uri?: string }[]
  animations?: { name?: string; channels: { sampler: number; target: { node?: number; path: string } }[]; samplers: { input: number; output: number; interpolation?: string }[] }[]
  extensionsUsed?: string[]
  extensionsRequired?: string[]
}
export interface GltfNode {
  name?: string
  children?: number[]
  mesh?: number
  skin?: number
  matrix?: number[]
  translation?: number[]
  rotation?: number[]
  scale?: number[]
  extras?: unknown
}
export interface GltfPrimitive { attributes: Record<string, number>; indices?: number; material?: number; mode?: number }
export interface GltfMaterial {
  name?: string
  pbrMetallicRoughness?: { baseColorFactor?: number[]; baseColorTexture?: GltfTexture; metallicFactor?: number; roughnessFactor?: number; metallicRoughnessTexture?: GltfTexture }
  normalTexture?: GltfTexture & { scale?: number }
  occlusionTexture?: GltfTexture & { strength?: number }
  emissiveFactor?: number[]
  emissiveTexture?: GltfTexture
  alphaMode?: string
  alphaCutoff?: number
  doubleSided?: boolean
  extras?: unknown
}
export interface GltfTexture { index: number; texCoord?: number; extensions?: Record<string, unknown> }
interface GltfAccessor { bufferView?: number; byteOffset?: number; componentType: number; count: number; type: string; normalized?: boolean; sparse?: unknown; min?: number[]; max?: number[] }

const MAGIC = 0x46546c67, JSON_CHUNK = 0x4e4f534a, BIN_CHUNK = 0x004e4942
const COUNT: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }
/** componentType: bytes, the largest whole number, and how one is read */
const KINDS: Record<number, { size: number; most: number; read: (view: DataView, at: number) => number }> = {
  5120: { size: 1, most: 127, read: (view, at) => view.getInt8(at) },
  5121: { size: 1, most: 255, read: (view, at) => view.getUint8(at) },
  5122: { size: 2, most: 32767, read: (view, at) => view.getInt16(at, true) },
  5123: { size: 2, most: 65535, read: (view, at) => view.getUint16(at, true) },
  5125: { size: 4, most: 1, read: (view, at) => view.getUint32(at, true) },
  5126: { size: 4, most: 1, read: (view, at) => view.getFloat32(at, true) },
}

export class Glb {
  readonly json: Gltf
  private readonly bytes: Uint8Array

  constructor(file: Uint8Array) {
    const view = new DataView(file.buffer, file.byteOffset, file.byteLength)
    if (file.length < 20 || view.getUint32(0, true) !== MAGIC) throw new Error('This is no .glb file.')
    if (view.getUint32(4, true) !== 2) throw new Error('This is no glTF 2.0.')
    if (view.getUint32(8, true) !== file.length) throw new Error('The file is cut off, or has something behind its end.')
    let json: Uint8Array | null = null, bytes: Uint8Array | null = null
    for (let at = 12; at + 8 <= file.length;) {
      const length = view.getUint32(at, true), kind = view.getUint32(at + 4, true)
      if (at + 8 + length > file.length) throw new Error('The file is cut off.')
      const chunk = file.subarray(at + 8, at + 8 + length)
      if (kind === JSON_CHUNK) json ??= chunk
      else if (kind === BIN_CHUNK) bytes ??= chunk
      at += 8 + length
    }
    if (!json) throw new Error('The file has no description in it.')
    const read = JSON.parse(new TextDecoder().decode(json)) as unknown
    if (typeof read !== 'object' || read === null) throw new Error('The description in the file is none.')
    this.json = read as Gltf
    this.bytes = bytes ?? new Uint8Array(0)
    const required = this.json.extensionsRequired?.filter(name => name !== 'EXT_texture_webp') ?? []
    if (required.length > 0) throw new Error(`The file needs ${required.join(', ')}, which is not read here: export it without (no Draco, no meshopt).`)
  }

  /** The bytes of a bufferView. */
  piece(number: number | undefined): Uint8Array {
    const piece = this.json.bufferViews?.[number ?? -1]
    if (!piece || piece.buffer !== 0 || this.json.buffers?.[0]?.uri !== undefined) throw new Error('Something does not lie in the file itself.')
    const from = piece.byteOffset ?? 0
    if (!(from >= 0 && piece.byteLength >= 0 && from + piece.byteLength <= this.bytes.length)) throw new Error('The file is cut off.')
    return this.bytes.subarray(from, from + piece.byteLength)
  }

  /** All numbers of an accessor, close together. Whole ones that stand for parts of 1 come as those. */
  numbers(number: number, type: string): { count: number; values: Float64Array } {
    const accessor = this.json.accessors?.[number], kind = accessor && KINDS[accessor.componentType]
    if (!accessor || !kind || accessor.type !== type || accessor.sparse !== undefined) throw new Error(`The numbers ${number} are not as they should be (${type}).`)
    const piece = this.piece(accessor.bufferView), { count, normalized } = accessor, wide = COUNT[type]!
    const stride = this.json.bufferViews![accessor.bufferView!]!.byteStride || wide * kind.size, from = accessor.byteOffset ?? 0
    if (!(Number.isInteger(count) && count >= 0 && Number.isInteger(stride) && stride >= wide * kind.size && from >= 0 && from + (count ? (count - 1) * stride + wide * kind.size : 0) <= piece.length)) throw new Error('The file is cut off.')
    const view = new DataView(piece.buffer, piece.byteOffset, piece.byteLength), values = new Float64Array(count * wide)
    for (let i = 0; i < count; i++) {
      for (let k = 0; k < wide; k++) {
        const value = kind.read(view, from + i * stride + k * kind.size)
        if (!Number.isFinite(value)) throw new Error('There is a number in the file that is none.')
        values[i * wide + k] = normalized ? Math.max(value / kind.most, -1) : value
      }
    }
    return { count, values }
  }
}

/** Puts a file together. */
export class GlbWriter {
  readonly json: Gltf
  private readonly pieces: Uint8Array[] = []
  private length = 0

  constructor(json: Gltf) {
    this.json = json
    Object.assign(json, { accessors: json.accessors ?? [], bufferViews: json.bufferViews ?? [] })
  }
  /** The number of its bufferView */
  bytes(bytes: Uint8Array): number {
    this.json.bufferViews!.push({ buffer: 0, byteOffset: this.length, byteLength: bytes.length })
    const room = (bytes.length + 3) & ~3
    this.pieces.push(bytes, new Uint8Array(room - bytes.length))
    this.length += room
    return this.json.bufferViews!.length - 1
  }
  /** The number of its accessor */
  numbers(values: Float32Array | Uint8Array | Uint32Array, type: string, normalized = false): number {
    const wide = COUNT[type]!, count = values.length / wide, bounds: { min?: number[]; max?: number[] } = {}
    if (values instanceof Float32Array && wide < 4) {
      bounds.min = Array.from({ length: wide }, (_, k) => values.reduce((least, value, i) => (i % wide === k && value < least ? value : least), Infinity))
      bounds.max = Array.from({ length: wide }, (_, k) => values.reduce((most, value, i) => (i % wide === k && value > most ? value : most), -Infinity))
    }
    const componentType = values instanceof Float32Array ? 5126 : values instanceof Uint32Array ? 5125 : 5121
    this.json.accessors!.push({ bufferView: this.bytes(new Uint8Array(values.buffer, values.byteOffset, values.byteLength)), componentType, count, type, ...(normalized && { normalized }), ...bounds })
    return this.json.accessors!.length - 1
  }
  end(): Uint8Array {
    this.json.buffers = [{ byteLength: this.length }]
    let text = new TextEncoder().encode(JSON.stringify(this.json))
    const wide = (text.length + 3) & ~3
    text = Uint8Array.from({ length: wide }, (_, i) => text[i] ?? 0x20)
    const file = new Uint8Array(12 + 8 + wide + 8 + this.length), view = new DataView(file.buffer)
    ;[MAGIC, 2, file.length, wide, JSON_CHUNK].forEach((word, i) => view.setUint32(4 * i, word, true))
    file.set(text, 20)
    view.setUint32(20 + wide, this.length, true)
    view.setUint32(24 + wide, BIN_CHUNK, true)
    let at = 28 + wide
    for (const piece of this.pieces) {
      file.set(piece, at)
      at += piece.length
    }
    return file
  }
}
