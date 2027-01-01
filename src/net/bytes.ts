// Values as bytes. A layout is written down once, as a Field, and says how to write a value and how to read it, so the two sides cannot disagree. Reading trusts nothing: what does not fit is Malformed.

export class Malformed extends Error {}

export class Writer {
  private bytes = new Uint8Array(64)
  private length = 0

  private room(size: number): void {
    if (this.length + size <= this.bytes.length) return
    const larger = new Uint8Array(Math.max(this.bytes.length * 2, this.length + size))
    larger.set(this.bytes)
    this.bytes = larger
  }
  byte(value: number): void {
    this.room(1)
    this.bytes[this.length++] = value
  }
  put(bytes: Uint8Array): void {
    this.room(bytes.length)
    this.bytes.set(bytes, this.length)
    this.length += bytes.length
  }
  taken(): Uint8Array {
    return this.bytes.slice(0, this.length)
  }
}

export class Reader {
  private readonly bytes: Uint8Array
  private at: number = 0

  constructor(bytes: Uint8Array) {
    this.bytes = bytes
  }
  get isAtEnd(): boolean {
    return this.at === this.bytes.length
  }
  byte(): number {
    if (this.isAtEnd) throw new Malformed('too short')
    return this.bytes[this.at++]!
  }
  /** A view, not a copy. */
  take(size: number): Uint8Array {
    if (size > this.bytes.length - this.at) throw new Malformed('too short')
    return this.bytes.subarray(this.at, this.at += size)
  }
}

export interface Field<T> {
  write(to: Writer, value: T): void
  read(from: Reader): T
}
export type ValueOf<F> = F extends Field<infer T> ? T : never

export function toBytes<T>(field: Field<T>, value: T): Uint8Array {
  const writer = new Writer()
  field.write(writer, value)
  return writer.taken()
}
/** The bytes hold this value and nothing behind it. */
export function fromBytes<T>(field: Field<T>, bytes: Uint8Array): T {
  const reader = new Reader(bytes)
  const value = field.read(reader)
  if (!reader.isAtEnd) throw new Malformed('too long')
  return value
}

/** 0 to 2^32 - 1, small numbers in few bytes: seven bits in each, the lowest first. */
export const uint: Field<number> = {
  write(to, value) {
    for (; value > 127; value = Math.floor(value / 128)) to.byte(value % 128 + 128)
    to.byte(value)
  },
  read(from) {
    let value = 0
    for (let scale = 1, byte = 128; byte > 127; scale *= 128) {
      byte = from.byte()
      value += byte % 128 * scale
      if (value > 0xFFFFFFFF || (byte === 0 && scale > 1)) throw new Malformed('number')
    }
    return value
  },
}
export const toHex = (bytes: Uint8Array): string => Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')

export function joined(parts: readonly Uint8Array[]): Uint8Array {
  const bytes = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0))
  let at = 0
  for (const part of parts) {
    bytes.set(part, at)
    at += part.length
  }
  return bytes
}
/** A block of a stream: its length and its bytes. */
export function withLength(bytes: Uint8Array): Uint8Array {
  const writer = new Writer()
  uint.write(writer, bytes.length)
  writer.put(bytes)
  return writer.taken()
}
/** Always four bytes. */
export const word: Field<number> = {
  write(to, value) {
    for (let shift = 0; shift < 32; shift += 8) to.byte(value >>> shift & 255)
  },
  read: from => (from.byte() | from.byte() << 8 | from.byte() << 16 | from.byte() << 24) >>> 0,
}
export const upTo = (most: number): Field<number> => ({
  write: uint.write,
  read(from) {
    const value = uint.read(from)
    if (value > most) throw new Malformed('number')
    return value
  },
})
export const oneOf = <const T>(...values: readonly T[]): Field<T> => ({
  write: (to, value) => to.byte(values.indexOf(value)),
  read(from) {
    const at = from.byte()
    if (at >= values.length) throw new Malformed('choice')
    return values[at]!
  },
})
export const flag: Field<boolean> = oneOf(false, true)

export const exactly = (size: number): Field<Uint8Array> => ({ write: (to, value) => to.put(value), read: from => from.take(size) })
/** What is read is a view of the packet: copy it to keep it. */
export const blob = (most: number): Field<Uint8Array> => {
  const size = upTo(most)
  return {
    write(to, value) {
      if (value.length > most) throw new RangeError(`${value.length} bytes, at most ${most}`)
      size.write(to, value.length)
      to.put(value)
    },
    read: from => from.take(size.read(from)),
  }
}
const encoder = new TextEncoder()
const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })
/** At most so many characters. What is longer is cut off. */
export const text = (most: number): Field<string> => {
  const bytes = blob(most * 3)
  return {
    write: (to, value) => bytes.write(to, encoder.encode(value.slice(0, most))),
    read(from) {
      let value: string
      try {
        value = decoder.decode(bytes.read(from))
      } catch {
        throw new Malformed('text')
      }
      if (value.length > most) throw new Malformed('text')
      return value
    },
  }
}
export const list = <T>(of: Field<T>, most: number): Field<T[]> => {
  const size = upTo(most)
  return {
    write(to, values) {
      size.write(to, values.length)
      for (const value of values) of.write(to, value)
    },
    read: from => Array.from({ length: size.read(from) }, () => of.read(from)),
  }
}

export type Fields = { [name: string]: Field<any> }
export type RecordOf<S extends Fields> = { -readonly [K in keyof S]: ValueOf<S[K]> }
export const record = <const S extends Fields>(fields: S): Field<RecordOf<S>> => {
  const all = Object.entries(fields)
  return {
    write(to, value) {
      for (const [name, field] of all) field.write(to, value[name])
    },
    read(from) {
      const value: Record<string, unknown> = {}
      for (const [name, field] of all) value[name] = field.read(from)
      return value as RecordOf<S>
    },
  }
}
/** At most eight parts, each of which may be missing. A byte in front says which are there. */
export const parts = <const S extends Fields>(fields: S): Field<Partial<RecordOf<S>>> => {
  const all = Object.entries(fields)
  return {
    write(to, value) {
      to.byte(all.reduce((flags, [name], bit) => value[name] === undefined ? flags : flags | 1 << bit, 0))
      for (const [name, field] of all) if (value[name] !== undefined) field.write(to, value[name])
    },
    read(from) {
      const flags = from.byte()
      if (flags >> all.length !== 0) throw new Malformed('parts')
      const value: Record<string, unknown> = {}
      for (const [bit, [name, field]] of all.entries()) if (flags >> bit & 1) value[name] = field.read(from)
      return value as Partial<RecordOf<S>>
    },
  }
}
export type MessageOf<S extends { [kind: string]: Fields }> = { [K in keyof S]: { kind: K } & RecordOf<S[K]> }[keyof S]
/** One of several records. A byte in front says which. */
export const message = <const S extends { [kind: string]: Fields }>(kinds: S): Field<MessageOf<S>> => {
  const kind = oneOf(...Object.keys(kinds))
  const records = new Map(Object.entries(kinds).map(([name, fields]) => [name, record(fields)]))
  return {
    write(to, value) {
      kind.write(to, value.kind as string)
      records.get(value.kind as string)!.write(to, value)
    },
    read(from) {
      const name = kind.read(from)
      return { kind: name, ...records.get(name)!.read(from) } as MessageOf<S>
    },
  }
}
