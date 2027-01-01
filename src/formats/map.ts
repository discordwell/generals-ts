/**
 * The .map file of the game, read and written. What is read and written again unchanged is the same to the byte.
 *
 * A map here is plain data that nobody changes in place. Whoever moves a tree makes a new map that shares all but this tree with the old one: so a step back is keeping the old one, and what two maps differ in is found without comparing what
 * they share. Each part is described once, for both ways: `f.int(x)` writes x, and without an x it reads one.
 */

import { CompressionManager, LARGEST_UNPACKED } from './compression.ts'

/** Kinds of a value, by their number in the file (Dict::DataType). */
export const Kind = { bool: 0, int: 1, real: 2, ascii: 3, unicode: 4 } as const
export type Kind = (typeof Kind)[keyof typeof Kind]
export interface Property { readonly name: string; readonly kind: Kind; readonly value: boolean | number | string }
export type Properties = readonly Property[]

/** `border` is so many cells on each side on which nobody plays. `heights` has a step of 0.625 for each corner, row by row from the south. Of the sizes the first is what is played on, and scripts may change to another. */
export interface Ground { readonly width: number; readonly height: number; readonly border: number; readonly sizes: readonly Point[]; readonly heights: Uint8Array }
export interface Point { readonly x: number; readonly y: number }
export interface Point3 extends Point { readonly z: number }

/** Where the pieces of a picture lie among all pieces: 64 points wide each, and a cell takes a quarter of one. */
export interface Texture { readonly first: number; readonly count: number; readonly width: number; readonly old: number; readonly name: string }
export interface Blend { readonly tile: number; readonly sides: Uint8Array; readonly edge: number; readonly mark: number }
export interface Cliff { readonly tile: number; readonly corners: readonly number[]; readonly isTurned: number; readonly isBent: number }
/** For each corner the number of its piece, of what runs into it, of a third one and of how it lies on a cliff; and a bit for each cell that is closed. */
export interface Tiles {
  readonly tiles: Int16Array
  readonly blendOf: Int16Array
  readonly extraOf: Int16Array
  readonly cliffOf: Uint16Array
  readonly closed: Uint8Array
  readonly count: number
  readonly textures: readonly Texture[]
  readonly edgeCount: number
  readonly edges: readonly Texture[]
  /** Number 0 means none and is in neither list. */
  readonly blends: readonly Blend[]
  readonly cliffs: readonly Cliff[]
  /** What the file says where it has no cliffs: the number 0, or 1 for the one that means none. */
  readonly noCliffs: number
}

/** A building that a computer player puts up, in this order. */
export interface Building extends Point3 {
  readonly name: string
  readonly template: string
  readonly angle: number
  readonly isThere: boolean
  readonly rebuilds: number
  readonly script: string
  readonly health: number
  readonly whines: boolean
  readonly isUnsellable: boolean
  readonly isRepairable: boolean
}
export interface Side { readonly properties: Properties; readonly buildings: readonly Building[]; readonly scripts: readonly (Script | Group)[] }

export interface Group { readonly name: string; readonly isActive: boolean; readonly isSubroutine: boolean; readonly scripts: readonly Script[] }
export interface Script {
  readonly name: string
  readonly comment: string
  readonly commentWhen: string
  readonly commentThen: string
  readonly isActive: boolean
  readonly isOnce: boolean
  readonly easy: boolean
  readonly medium: boolean
  readonly hard: boolean
  readonly isSubroutine: boolean
  /** Seconds from one look to the next, 0 is each frame. */
  readonly every: number
  /** It goes off when all sentences of one of these are true. */
  readonly when: readonly (readonly Sentence[])[]
  readonly then: readonly Sentence[]
  readonly otherwise: readonly Sentence[]
}
/** A condition or a deed. What counts is its name; its number was another one in older games. */
export interface Sentence { readonly number: number; readonly name: string; readonly blanks: readonly Blank[] }
/** `kind` is a Parameter::ParameterType. Which of the values counts goes by the kind; a place has three numbers and nothing else. */
export type Blank = { readonly kind: number; readonly int: number; readonly real: number; readonly text: string } | { readonly kind: typeof PLACE; readonly at: Point3 }
const PLACE = 16

/** All that stands on a map: units, buildings, trees, way points, ends of roads and bridges (`flags`), lights. `name` is that of a template. The place is in the game's units, ten for a cell. */
export interface Thing extends Point3 { readonly angle: number; readonly flags: number; readonly name: string; readonly properties: Properties }
export interface Area { readonly name: string; readonly layer: string; readonly number: number; readonly isWater: boolean; readonly isRiver: boolean; readonly riverStart: number; readonly points: readonly Point3[] }
/** From one way point to the next, by their numbers. */
export interface Link { readonly from: number; readonly to: number }
/** `hour` is 1 in the morning to 4 in the night. For each of the four: one light for the ground, three for things, and two more for the ground, nine numbers each. */
export interface Lights { readonly hour: number; readonly lights: readonly (readonly number[])[]; readonly shadow: number | null }

export interface GameMap {
  readonly ground: Ground
  readonly tiles: Tiles
  readonly world: Properties
  readonly sides: readonly Side[]
  readonly teams: readonly Properties[]
  readonly things: readonly Thing[]
  readonly areas: readonly Area[]
  readonly lights: Lights
  readonly links: readonly Link[]
  /** How the file is made: its words with their numbers, its parts in their order, and the version of each kind of part. Parts that nobody knows are kept as they are. */
  readonly file: { readonly words: readonly (readonly [word: string, number: number])[]; readonly parts: readonly { readonly name: string; readonly bytes?: Uint8Array }[]; readonly versions: Readonly<Record<string, number>> }
}

/** As Zero Hour writes them. */
const NEWEST: Readonly<Record<string, number>> = {
  HeightMapData: 4, BlendTileData: 8, WorldInfo: 1, SidesList: 3, PlayerScriptsList: 1, ScriptList: 1, ScriptGroup: 2, Script: 2, OrCondition: 1, Condition: 4, ScriptAction: 2, ScriptActionFalse: 2,
  ObjectsList: 3, Object: 3, PolygonTriggers: 4, GlobalLighting: 3, WaypointsList: 1,
}
const PARTS = ['HeightMapData', 'BlendTileData', 'WorldInfo', 'SidesList', 'ObjectsList', 'PolygonTriggers', 'GlobalLighting', 'WaypointsList'] as const
type Part = (typeof PARTS)[number]
const MAGIC = 0x704d6b43 // 'CkMp'

interface Io {
  /** The version of the kind of part that is at hand. */
  readonly versions: Record<string, number>
  int(x?: number): number
  short(x?: number): number
  byte(x?: number): number
  real(x?: number): number
  bytes(length: number, x?: Uint8Array): Uint8Array
  /** One byte a letter */
  ascii(x?: string): string
  unicode(x?: string): string
  /** A word of the file's table, with the kind of what follows. */
  word(x?: string, kind?: number): [word: string, kind: number]
  /** So many as `count` says, or a number before them. */
  list<T>(all: readonly T[] | undefined, each: (one: T | undefined, n: number) => T, count?: number): readonly T[]
  /** Parts inside a part, to its end. */
  parts<T>(all: readonly T[] | undefined, nameOf: (one: T) => string, each: (name: string, one: T | undefined) => T): readonly T[]
}

class Reader implements Io {
  readonly versions: Record<string, number> = {}
  readonly words: [string, number][] = []
  readonly #wordOf = new Map<number, string>()
  readonly #file: Uint8Array
  readonly #view: DataView
  at = 4
  #end: number

  constructor(given: Uint8Array) {
    // A Buffer of Node is a Uint8Array whose slice() is no copy, and then its .buffer is the whole file.
    const file = this.#file = new Uint8Array(given.buffer, given.byteOffset, given.byteLength)
    this.#view = new DataView(file.buffer, file.byteOffset, file.byteLength)
    this.#end = file.length
    if (file.length < 8 || this.#view.getUint32(0, true) !== MAGIC) throw new Error('This is no map of the game.')
    for (let n = this.int(); n > 0; n--) {
      const word = lettersOf(this.#take(this.byte())), number = this.int()
      this.words.push([word, number])
      this.#wordOf.set(number, word)
    }
  }

  #step(length: number): number {
    if (length < 0 || this.at + length > this.#end) throw new Error('The map is broken: a part of it ends too early.')
    this.at += length
    return this.at - length
  }
  #take(length: number): Uint8Array {
    const at = this.#step(length)
    return this.#file.subarray(at, at + length)
  }
  int(): number { return this.#view.getInt32(this.#step(4), true) }
  short(): number { return this.#view.getUint16(this.#step(2), true) }
  byte(): number { return this.#file[this.#step(1)]! }
  real(): number { return this.#view.getFloat32(this.#step(4), true) }
  bytes(length: number): Uint8Array { return this.#take(length).slice() }
  ascii(): string { return lettersOf(this.#take(this.short())) }
  unicode(): string {
    const bytes = this.bytes(this.short() * 2)
    return lettersOf(new Uint16Array(bytes.buffer))
  }
  word(): [string, number] {
    const both = this.int(), word = this.#wordOf.get(both >>> 8)
    if (word === undefined) throw new Error('The map is broken: a word is missing in its table.')
    return [word, both & 0xff]
  }
  list<T>(_all: unknown, each: (one: undefined, n: number) => T, count = this.int()): T[] {
    const all: T[] = []
    for (let n = 0; n < count; n++) all.push(each(undefined, n))
    return all
  }
  parts<T>(_all: unknown, _nameOf: unknown, each: (name: string, one: undefined) => T): T[] {
    const all: T[] = [], end = this.#end
    while (this.at < end) {
      const name = this.#wordOf.get(this.int()) ?? '', version = this.short(), to = this.int() + this.at
      if (to > end || to < this.at) throw new Error(`The map is broken: its part ${name} is larger than what it lies in.`)
      if ((this.versions[name] ??= version) !== version) throw new Error(`The map is broken: its parts ${name} are of several versions.`)
      this.#end = to
      all.push(each(name, undefined))
      if (this.at !== to) throw new Error(`The map is broken: in its part ${name} ${to - this.at} bytes are left.`)
      this.#end = end
    }
    return all
  }
  isDone(): boolean { return this.at === this.#end }
  rest(): Uint8Array { return this.bytes(this.#end - this.at) }
}

class Writer implements Io {
  readonly versions: Record<string, number>
  readonly words: [string, number][]
  readonly #numberOf = new Map<string, number>()
  #file = new Uint8Array(1 << 20)
  #view = new DataView(this.#file.buffer)
  at = 0

  constructor({ words, versions }: GameMap['file']) {
    this.versions = { ...NEWEST, ...versions }
    this.words = words.map(([word, number]) => [word, number])
    for (const [word, number] of words) this.#numberOf.set(word, number)
  }

  #step(length: number): number {
    const at = this.at, to = at + length
    if (to > this.#file.length) {
      const larger = new Uint8Array(Math.max(to, this.#file.length * 2))
      larger.set(this.#file)
      this.#file = larger
      this.#view = new DataView(larger.buffer)
    }
    this.at = to
    return at
  }
  int(x = 0): number { const at = this.#step(4); this.#view.setInt32(at, x, true); return x }
  short(x = 0): number { const at = this.#step(2); this.#view.setUint16(at, x, true); return x }
  byte(x = 0): number { const at = this.#step(1); this.#file[at] = x; return x }
  real(x = 0): number { const at = this.#step(4); this.#view.setFloat32(at, x, true); return x }
  bytes(length: number, x = new Uint8Array(length)): Uint8Array {
    if (x.length !== length) throw new Error(`${x.length} bytes stand where ${length} belong.`)
    const at = this.#step(length)
    this.#file.set(x, at)
    return x
  }
  ascii(x = ''): string {
    if (/[^\0-\xff]/.test(x)) throw new Error(`"${x}" has letters that a name on a map cannot have.`)
    this.#letters(x)
    return x
  }
  #letters(x: string): void {
    this.short(x.length)
    for (let i = 0; i < x.length; i++) this.byte(x.charCodeAt(i))
  }
  unicode(x = ''): string {
    this.short(x.length)
    for (let i = 0; i < x.length; i++) this.short(x.charCodeAt(i))
    return x
  }
  #number(word: string): number {
    const known = this.#numberOf.get(word)
    if (known !== undefined) return known
    const number = this.words.reduce((most, [, n]) => Math.max(most, n), 0) + 1
    this.words.unshift([word, number]) // DataChunkTableOfContents::allocateID puts it before all others.
    this.#numberOf.set(word, number)
    return number
  }
  word(x = '', kind: number = Kind.ascii): [string, number] {
    this.int(this.#number(x) << 8 | kind)
    return [x, kind]
  }
  list<T>(all: readonly T[] = [], each: (one: T, n: number) => T, count?: number): readonly T[] {
    if (count === undefined) this.int(all.length)
    else if (count !== all.length) throw new Error(`${all.length} stand where ${count} belong.`)
    all.forEach(each)
    return all
  }
  parts<T>(all: readonly T[] = [], nameOf: (one: T) => string, each: (name: string, one: T) => T): readonly T[] {
    for (const one of all) {
      const name = nameOf(one)
      this.int(this.#number(name))
      this.short(this.versions[name])
      const from = this.#step(4)
      each(name, one)
      this.#view.setInt32(from, this.at - from - 4, true)
    }
    return all
  }
  done(): Uint8Array {
    const body = this.#file.subarray(0, this.at)
    const head = new Writer({ words: [], parts: [], versions: {} })
    head.int(MAGIC)
    head.int(this.words.length)
    for (const [word, number] of this.words) {
      head.byte(word.length)
      head.bytes(word.length, Uint8Array.from(word, letter => letter.charCodeAt(0)))
      head.int(number)
    }
    head.bytes(body.length, body)
    return head.#file.slice(0, head.at)
  }
}

function lettersOf(numbers: Uint8Array | Uint16Array): string {
  let letters = ''
  for (let i = 0; i < numbers.length; i += 4096) letters += String.fromCharCode(...numbers.subarray(i, i + 4096))
  return letters
}

// ----------------------------------------------------------- the parts

const yes = (f: Io, x?: boolean): boolean => f.byte(x === undefined ? undefined : Number(x)) !== 0
const point = (f: Io, p?: Point): Point => ({ x: f.int(p?.x), y: f.int(p?.y) })
const point3 = (f: Io, p?: Point3): Point3 => ({ x: f.real(p?.x), y: f.real(p?.y), z: f.real(p?.z) })

function properties(f: Io, all?: Properties): Properties {
  return f.list(all, one => {
    const [name, kind] = f.word(one?.name, one?.kind)
    if (kind > Kind.unicode) throw new Error(`The map is broken: nobody knows what ${name} is.`)
    const value = one?.value
    return {
      name, kind: kind as Kind,
      value: kind === Kind.bool ? yes(f, value as boolean) : kind === Kind.int ? f.int(value as number) : kind === Kind.real ? f.real(value as number)
        : kind === Kind.ascii ? f.ascii(value as string) : f.unicode(value as string),
    }
  }, f.short(all?.length))
}

function ground(f: Io, g?: Ground): Ground {
  const version = f.versions.HeightMapData!, width = f.int(g?.width), height = f.int(g?.height), border = version >= 3 ? f.int(g?.border) : 0
  const sizes = version >= 4 ? f.list(g?.sizes, size => point(f, size)) : [{ x: width - 2 * border, y: height - 2 * border }]
  return { width, height, border, sizes, heights: f.bytes(f.int(g?.heights.length), g?.heights) }
}

const bytesOf = (x?: Int16Array | Uint16Array): Uint8Array | undefined => x && new Uint8Array(x.buffer, x.byteOffset, x.byteLength)
const texture = (f: Io, hasOld: boolean) => (t?: Texture): Texture => ({ first: f.int(t?.first), count: f.int(t?.count), width: f.int(t?.width), old: hasOld ? f.int(t?.old) : 0, name: f.ascii(t?.name) })

function tiles(f: Io, { width, height }: Ground, t?: Tiles): Tiles {
  const version = f.versions.BlendTileData!, size = f.int(t?.tiles.length)
  const shorts = (x?: Int16Array): Int16Array => new Int16Array(f.bytes(size * 2, bytesOf(x)).slice().buffer)
  const all = shorts(t?.tiles), blendOf = shorts(t?.blendOf), extraOf = version >= 6 ? shorts(t?.extraOf) : new Int16Array(size)
  const cliffOf = version >= 5 ? new Uint16Array(f.bytes(size * 2, bytesOf(t?.cliffOf)).slice().buffer) : new Uint16Array(size)
  // Version 7 was written with rows that are a byte too short where the width is no multiple of 8.
  const row = version === 7 ? width + 1 >> 3 : width + 7 >> 3, closed = version >= 7 ? f.bytes(row * height, t?.closed) : new Uint8Array(0)
  const count = f.int(t?.count), blendCount = f.int(t && t.blends.length + 1), cliffCount = version >= 5 ? f.int(t && (t.cliffs.length === 0 ? t.noCliffs : t.cliffs.length + 1)) : 1
  const textures = f.list(t?.textures, texture(f, true))
  const edgeCount = version >= 4 ? f.int(t?.edgeCount) : 0, edges = version >= 4 ? f.list(t?.edges, texture(f, false)) : []
  const blends = f.list(t?.blends, b => ({ tile: f.int(b?.tile), sides: f.bytes(version >= 3 ? 6 : 5, b?.sides), edge: version >= 4 ? f.int(b?.edge) : -1, mark: f.int(b?.mark) }), blendCount - 1)
  const cliffs = f.list(t?.cliffs, c => ({ tile: f.int(c?.tile), corners: f.list(c?.corners, x => f.real(x), 8), isTurned: f.byte(c?.isTurned), isBent: f.byte(c?.isBent) }), Math.max(0, cliffCount - 1))
  return { tiles: all, blendOf, extraOf, cliffOf, closed, count, textures, edgeCount, edges, blends, cliffs, noCliffs: Math.min(cliffCount, 1) }
}

function building(f: Io, b?: Building): Building {
  const hasMore = f.versions.SidesList! >= 3
  return {
    name: f.ascii(b?.name), template: f.ascii(b?.template), ...point3(f, b), angle: f.real(b?.angle), isThere: yes(f, b?.isThere), rebuilds: f.int(b?.rebuilds),
    ...hasMore ? { script: f.ascii(b?.script), health: f.int(b?.health), whines: yes(f, b?.whines), isUnsellable: yes(f, b?.isUnsellable), isRepairable: yes(f, b?.isRepairable) }
      : { script: '', health: 100, whines: true, isUnsellable: false, isRepairable: true },
  }
}

function blank(f: Io, b?: Blank): Blank {
  const kind = f.int(b?.kind)
  if (kind === PLACE) return { kind, at: point3(f, b && 'at' in b ? b.at : undefined) }
  const old = b && 'int' in b ? b : undefined
  return { kind, int: f.int(old?.int), real: f.real(old?.real), text: f.ascii(old?.text) }
}

function sentence(f: Io, isNamed: boolean, s?: Sentence): Sentence {
  return { number: f.int(s?.number), name: isNamed ? f.word(s?.name)[0] : '', blanks: f.list(s?.blanks, b => blank(f, b)) }
}

type Inside = { readonly name: 'OrCondition'; readonly all: readonly Sentence[] } | { readonly name: 'ScriptAction' | 'ScriptActionFalse'; readonly one: Sentence }

function script(f: Io, s?: Script): Script {
  const head = {
    name: f.ascii(s?.name), comment: f.ascii(s?.comment), commentWhen: f.ascii(s?.commentWhen), commentThen: f.ascii(s?.commentThen), isActive: yes(f, s?.isActive), isOnce: yes(f, s?.isOnce),
    easy: yes(f, s?.easy), medium: yes(f, s?.medium), hard: yes(f, s?.hard), isSubroutine: yes(f, s?.isSubroutine), every: f.versions.Script! >= 2 ? f.int(s?.every) : 0,
  }
  const inside = s && [
    ...s.when.map((all): Inside => ({ name: 'OrCondition', all })), ...s.then.map((one): Inside => ({ name: 'ScriptAction', one })), ...s.otherwise.map((one): Inside => ({ name: 'ScriptActionFalse', one })),
  ]
  const when: (readonly Sentence[])[] = [], then: Sentence[] = [], otherwise: Sentence[] = []
  f.parts(inside, one => one.name, (name, one): Inside => {
    if (name === 'OrCondition') {
      const all = f.parts(one && 'all' in one ? one.all : undefined, () => 'Condition', (_, s) => sentence(f, f.versions.Condition! >= 4, s))
      when.push(all)
      return { name, all }
    }
    if (name !== 'ScriptAction' && name !== 'ScriptActionFalse') throw new Error(`The map is broken: nobody knows what ${name} is in a script.`)
    const deed = sentence(f, f.versions[name]! >= 2, one && 'one' in one ? one.one : undefined)
    ;(name === 'ScriptAction' ? then : otherwise).push(deed)
    return { name, one: deed }
  })
  return { ...head, when, then, otherwise }
}

const scripts = (f: Io, all?: readonly (Script | Group)[]): readonly (Script | Group)[] =>
  f.parts(all, one => 'scripts' in one ? 'ScriptGroup' : 'Script', (name, one): Script | Group => {
    if (name === 'Script') return script(f, one as Script)
    const g = one as Group | undefined
    return {
      name: f.ascii(g?.name), isActive: yes(f, g?.isActive), isSubroutine: f.versions.ScriptGroup! >= 2 ? yes(f, g?.isSubroutine) : false,
      scripts: f.parts(g?.scripts, () => 'Script', (_, one) => script(f, one)),
    }
  })

type Sides = Pick<GameMap, 'sides' | 'teams'>
function sides(f: Io, all?: Sides): Sides {
  const sides = f.list<Omit<Side, 'scripts'>>(all?.sides, s => ({ properties: properties(f, s?.properties), buildings: f.list(s?.buildings, b => building(f, b)) }))
  const teams = f.versions.SidesList! >= 2 ? f.list(all?.teams, team => properties(f, team)) : []
  const [lists = []] = f.parts<readonly (readonly (Script | Group)[])[]>(all && [all.sides.map(side => side.scripts)], () => 'PlayerScriptsList', (_, lists) => f.parts(lists, () => 'ScriptList', (_, one) => scripts(f, one)))
  if (lists.length !== sides.length) throw new Error(`The map is broken: it has ${sides.length} sides and scripts for ${lists.length}.`)
  return { sides: sides.map((side, n) => ({ ...side, scripts: lists[n]! })), teams }
}

const thing = (f: Io, t?: Thing): Thing =>
  ({ ...point3(f, t), angle: f.real(t?.angle), flags: f.int(t?.flags), name: f.ascii(t?.name), properties: f.versions.Object! >= 2 ? properties(f, t?.properties) : [] })

function area(f: Io, a?: Area): Area {
  const version = f.versions.PolygonTriggers!
  return {
    name: f.ascii(a?.name), layer: version >= 4 ? f.ascii(a?.layer) : '', number: f.int(a?.number), isWater: version >= 2 && yes(f, a?.isWater), isRiver: version >= 3 && yes(f, a?.isRiver),
    riverStart: version >= 3 ? f.int(a?.riverStart) : 0, points: f.list(a?.points, p => ({ ...point(f, p), z: f.int(p?.z) })),
  }
}

function lights(f: Io, l: Lights | undefined, hasShadow: () => boolean): Lights {
  const each = [1, 1, 4, 6][f.versions.GlobalLighting!] ?? 6
  return { hour: f.int(l?.hour), lights: f.list(l?.lights, light => f.list(light, x => f.real(x), 9), each * 4), shadow: hasShadow() ? f.int(l?.shadow ?? 0) : null }
}

// ----------------------------------------------------------- the whole

const NO_TILES: Tiles = {
  tiles: new Int16Array(0), blendOf: new Int16Array(0), extraOf: new Int16Array(0), cliffOf: new Uint16Array(0), closed: new Uint8Array(0), count: 0, textures: [], edgeCount: 0, edges: [], blends: [], cliffs: [], noCliffs: 1,
}

/** Takes the file as it is, packed or not. Whatever is wrong in it ends with an error that says so in a sentence. */
export function readMap(packed: Uint8Array): GameMap {
  const f = new Reader(unpacked(packed))
  const map: { -readonly [P in keyof Omit<GameMap, 'file'>]?: GameMap[P] } = {}
  const parts = f.parts(undefined, undefined, (name): { name: string; bytes?: Uint8Array } => {
    switch (name as Part) {
      case 'HeightMapData': map.ground = ground(f); break
      case 'BlendTileData':
        if (!map.ground) throw new Error('The map is broken: it has pictures for its ground before the ground.')
        map.tiles = tiles(f, map.ground)
        break
      case 'WorldInfo': map.world = properties(f); break
      case 'SidesList': Object.assign(map, sides(f)); break
      case 'ObjectsList': map.things = f.parts(undefined, () => 'Object', () => thing(f)); break
      case 'PolygonTriggers': map.areas = f.list(undefined, () => area(f)); break
      case 'GlobalLighting': map.lights = lights(f, undefined, () => !f.isDone()); break
      case 'WaypointsList': map.links = f.list(undefined, () => ({ from: f.int(), to: f.int() })); break
      default: return { name, bytes: f.rest() }
    }
    return { name }
  })
  if (!map.ground) throw new Error('The map is broken: it has no ground.')
  return { tiles: NO_TILES, world: [], sides: [], teams: [], things: [], areas: [], lights: { hour: 2, lights: [], shadow: null }, links: [], ...map, ground: map.ground, file: { words: f.words, parts, versions: f.versions } }
}

/** The file as it is before it is packed, and the game reads it like that too. Packing as the game does takes seconds and is not done: who passes a map on puts it into a ZIP. Nothing changed means the same bytes as `unpacked` gives. */
export function writeMap(map: GameMap): Uint8Array {
  const f = new Writer(map.file), has = { WorldInfo: map.world, SidesList: map.sides, ObjectsList: map.things, PolygonTriggers: map.areas, GlobalLighting: map.lights.lights, WaypointsList: map.links }
  const parts: { readonly name: string; readonly bytes?: Uint8Array }[] = [...map.file.parts]
  for (const [name, all] of Object.entries(has)) {
    if (all.length === 0 || parts.some(part => part.name === name)) continue
    const before = PARTS.slice(0, PARTS.indexOf(name as Part)) as readonly string[]
    parts.splice(parts.findLastIndex(part => before.includes(part.name)) + 1, 0, { name })
  }
  f.parts(parts, part => part.name, (name, part) => {
    switch (name as Part) {
      case 'HeightMapData': ground(f, map.ground); break
      case 'BlendTileData': tiles(f, map.ground, map.tiles); break
      case 'WorldInfo': properties(f, map.world); break
      case 'SidesList': sides(f, map); break
      case 'ObjectsList': f.parts(map.things, () => 'Object', (_, one) => thing(f, one)); break
      case 'PolygonTriggers': f.list(map.areas, one => area(f, one)); break
      case 'GlobalLighting': lights(f, map.lights, () => map.lights.shadow !== null); break
      case 'WaypointsList': f.list(map.links, one => ({ from: f.int(one!.from), to: f.int(one!.to) })); break
      default: f.bytes(part!.bytes!.length, part!.bytes)
    }
    return part!
  })
  return f.done()
}

export function unpacked(file: Uint8Array): Uint8Array {
  if (!CompressionManager.isDataCompressed(file, file.length)) return file
  const size = CompressionManager.getUncompressedSize(file, file.length)
  if (size < 0 || size > LARGEST_UNPACKED) throw new Error('This map is too large.')
  const plain = new Uint8Array(size)
  if (CompressionManager.decompressData(file, file.length, plain, size) !== size) throw new Error('The map is broken: it cannot be unpacked.')
  return plain
}

// ----------------------------------------------------------- reading and changing properties

export const property = (all: Properties, name: string): Property['value'] | undefined => all.find(one => one.name === name)?.value
/** A text, and '' where there is none. */
export const textOf = (all: Properties, name: string): string => {
  const value = property(all, name)
  return typeof value === 'string' ? value : ''
}
/** With this value in the place of the old one, or behind all others. `undefined` takes it away. */
export function withProperty(all: Properties, name: string, kind: Kind, value: Property['value'] | undefined): Properties {
  if (value === undefined) return all.filter(one => one.name !== name)
  const one: Property = { name, kind, value }
  return all.some(old => old.name === name) ? all.map(old => old.name === name ? one : old) : [...all, one]
}
