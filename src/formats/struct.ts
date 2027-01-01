/**
 * Structures of C++ inside a file: a table says where each field lies, and one function reads any of them into a plain object.
 * The tables are written by tools that ask the compiler for sizes and offsets.
 */
const kinds = { u8: Uint8Array, u16: Uint16Array, u32: Uint32Array, i32: Int32Array, f32: Float32Array }
type Kind = keyof typeof kinds
/** Kind, offset, and the length if the field is an array. An array of `char` is a string that ends at its first zero. */
type Field = readonly [kind: Kind | 'char' | Struct, offset: number, length?: number]
export interface Struct {
  readonly size: number
  readonly fields: Readonly<Record<string, Field>>
}
type Value<F> = F extends readonly ['char', number, number] ? string
  : F extends readonly [infer K extends Kind, number, number] ? InstanceType<(typeof kinds)[K]>
  : F extends readonly [Kind, number] ? number
  : F extends readonly [infer S extends Struct, number] ? StructOf<S>
  : never
export type StructOf<S extends Struct> = { -readonly [N in keyof S['fields']]: Value<S['fields'][N]> }

export const struct = <const F extends Record<string, Field>>(size: number, fields: F): { readonly size: number; readonly fields: F } => ({ size, fields })

/** Up to the first zero. Made in one go: letter by letter the engine would keep a chain of pieces, one for each letter. */
export function text(bytes: Uint8Array): string {
  const end = bytes.indexOf(0)
  const chars = end < 0 ? bytes : bytes.subarray(0, end)
  let s = ''
  for (let i = 0; i < chars.length; i += 4096) s += String.fromCharCode.apply(null, chars.subarray(i, i + 4096) as unknown as number[])
  return s
}

/** Copies, so that the numbers lie where a typed array may begin. */
export function numbers<K extends Kind>(kind: K, bytes: Uint8Array): InstanceType<(typeof kinds)[K]> {
  return new kinds[kind](bytes.slice().buffer) as InstanceType<(typeof kinds)[K]>
}

const BLOCK = 1 << 16
let block = new ArrayBuffer(BLOCK), used = 0
/**
 * So many numbers, all 0, that stay as long as what they are a part of, as those of a model and its movements do. An array with a buffer of its own costs a browser some 250 bytes beside its numbers, and the models of two armies have a
 * hundred thousand small ones. So many of them lie in one buffer, which nobody may take for theirs alone.
 */
export function lasting<K extends Kind>(kind: K, count: number): InstanceType<(typeof kinds)[K]> {
  const bytes = count * kinds[kind].BYTES_PER_ELEMENT
  if (bytes > BLOCK >> 3) return new kinds[kind](count) as InstanceType<(typeof kinds)[K]>
  if (used + bytes > BLOCK) [block, used] = [new ArrayBuffer(BLOCK), 0]
  const at = used
  used = (used + bytes + 3) & ~3
  return new kinds[kind](block, at, count) as InstanceType<(typeof kinds)[K]>
}
/** `numbers` that stay */
export function lastingNumbers<K extends Kind>(kind: K, bytes: Uint8Array): InstanceType<(typeof kinds)[K]> {
  const from = numbers(kind, bytes), to = lasting(kind, from.length)
  to.set(from)
  return to
}

export function readStruct<S extends Struct>(s: S, bytes: Uint8Array, at = 0): StructOf<S> {
  const view = new DataView(bytes.buffer, bytes.byteOffset + at, s.size)
  const out: Record<string, unknown> = {}
  for (const [name, [kind, offset, length]] of Object.entries(s.fields)) {
    if (typeof kind === 'object') out[name] = readStruct(kind, bytes, at + offset)
    else if (kind === 'char') out[name] = text(bytes.subarray(at + offset, at + offset + length!))
    else if (length !== undefined) out[name] = numbers(kind, bytes.subarray(at + offset, at + offset + length * kinds[kind].BYTES_PER_ELEMENT))
    else if (kind === 'u8') out[name] = view.getUint8(offset)
    else if (kind === 'u16') out[name] = view.getUint16(offset, true)
    else if (kind === 'u32') out[name] = view.getUint32(offset, true)
    else if (kind === 'i32') out[name] = view.getInt32(offset, true)
    else out[name] = view.getFloat32(offset, true)
  }
  return out as StructOf<S>
}
