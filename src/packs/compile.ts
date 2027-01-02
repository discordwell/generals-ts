// A balance set as somebody writes it becomes the plain list that both engines understand (src/engine/changes.ts). This happens once, before the game and outside of it, with the numbers and the words of the player's own copy. So
// names, languages and shares are settled by then. docs/balance.md is the chapter.

import { applyChanges, type Change, G, type Kind, MOST, type PackMark, readPro, RTS, withRulesOfFiles, writeChanges } from '../engine/all.ts'
import { isAsset, isLook, type Look, LOOKS, type Sort } from './assets.ts'
import { Births, isNew, isOwnPicture, NEW } from './births.ts'
import { compileEvents } from './events.ts'
import { type Cell, cellsOfNew, moduleOf, settled } from './cells.ts'
import { type Block, BLOCKS, type Field, SLOTS, type Unit, WEAPON } from './fields.ts'
import { distance, type Entry, Mistake, type Node, readJson5 } from './json5.ts'
import { cellsOfFound, type Found, Names, simple } from './names.ts'
import { FILE_IN_SET } from './pack.ts'
import { isLikeTheirs, tidy } from './words.ts'

/** The pack in which a set stands, and its files below assets/ */
export interface InPack { mark: PackMark; files: ReadonlySet<string>; names?: ReadonlyMap<string, readonly string[]> }
/** Something that its writer should know, with the line of the file */
export interface Word { line: number; text: string }
export interface Compiled {
  name: string
  version: string
  by: string
  /** For the settings of a game: writeChanges. '' where no number is another one and nothing is banned. */
  list: string
  /** writeProRules */
  pro: string
  /** With one of these the set cannot be played. */
  mistakes: Word[]
  notes: Word[]
  /** What the names in it have meant here, for whoever has the game in another language: namesFile of pack.ts */
  names: ReadonlyMap<string, readonly string[]>
}

const ABOUT = ['name', 'version', 'by', 'about', 'for'] as const

/** Nobody reads more mistakes or notes at once, and a file of 64 KB can have ten thousand. */
const MOST_WORDS = 100, LONGEST_WORD = 300
/** So many names behind one word: each side has one of its own at most. */
const MOST_NAMES = 20
/** Each word once, and the first ones of many */
function tell(all: Word[], line: number, text: string): void {
  const short = text.length > LONGEST_WORD ? `${text.slice(0, LONGEST_WORD)}…` : text
  if (all.length < MOST_WORDS && !all.some(it => it.line === line && it.text === short)) all.push({ line, text: short })
}

/** As people read it */
export function say(n: number, unit: Unit): string {
  const number = String(unit === '%' ? Number((n * 100).toPrecision(4)) : Number(n.toPrecision(4)))
  return unit === '$' ? (n < 0 ? `-$${number.slice(1)}` : `$${number}`) : unit === 's' ? `${number} s` : `${number}${unit}`
}

/** A new number, or so many times the game's own */
type Value = { set: readonly number[] } | { times: number }
function valueOf(node: Node, { name, unit, row }: Field): Value {
  const wrong = (): never => {
    const example = unit === '%' ? '"50%"' : row ? `[${Array.from({ length: row }, (_, i) => i * 100).join(', ')}]` : '8'
    throw new Mistake(node.line, `${name} is a number, as ${example}, or a share of the game's own: "+25%", "-50%", "x2"`)
  }
  if (node.is === 'list') {
    const all = node.all.map(it => (it.is === 'number' ? it.number : wrong()))
    return row === all.length ? { set: all } : wrong()
  }
  if (node.is === 'number' && !row) return { set: [unit === '%' ? node.number / 100 : node.number] }
  if (node.is !== 'text') return wrong()
  const text = node.text.replace(/\s/g, ''), [, sign, share] = /^([+-]?)(\d+(?:\.\d+)?)%$/.exec(text) ?? [], [, times] = /^[x×*](\d+(?:\.\d+)?)$/i.exec(text) ?? []
  // Of none there are none, however many times: not so for a number that has no end.
  if (Number(share ?? times ?? 0) > 1e9) return wrong()
  if (share !== undefined) {
    const n = Number(share) / 100
    return sign === '+' ? { times: 1 + n } : sign === '-' ? { times: Math.max(0, 1 - n) } : unit === '%' ? { set: [n] } : { times: n }
  }
  if (times !== undefined) return { times: Number(times) }
  const [, number] = (unit === '$' ? /^\$?(-?\d+(?:\.\d+)?)$/ : unit === 's' ? /^(-?\d+(?:\.\d+)?)s?$/ : /^(-?\d+(?:\.\d+)?)$/).exec(text) ?? []
  return number !== undefined && !row ? { set: [Number(number)] } : wrong()
}

/** What is another than before in one thing */
class Work {
  /** What it does from now on, before any line of it is another one */
  readonly modules: Change[] = []
  /** Of the thing itself and its modules */
  readonly lines = new Map<string, Extract<Change, { does: '=' }>>()
  /** Of its weapons, its armor, and the ways it moves, by the template that it has now */
  readonly shared = new Map<string, { kind: Kind; name: string; lines: Map<string, [ini: string, value: string]> }>()
}
const isShared = (kind: Kind): boolean => kind === 'Weapon' || kind === 'Armor' || kind === 'Locomotor'

class Compiler {
  readonly mistakes: Word[]
  readonly notes: Word[]
  /** What each name has meant that is none of the inner ones */
  readonly meant: Map<string, Set<string>>
  private readonly names: Names
  private readonly work = new Map<string, Work>()
  private readonly cells = new Map<string, Cell[]>()
  private readonly bans: Change[] = []
  private readonly banned = new Set<string>()
  /** What has been looked for once. A name that is a part of others is compared with all that there are. */
  private readonly known = new Map<string, Found[] | string>()
  /** Of what a thing does only now: nobody has to hear that a number of it is the usual one. */
  private readonly fresh = new Set<Cell>()
  private readonly changed = new Set<Cell>()
  private readonly pack: InPack | null
  /** Who is seen or heard by a file of the pack, and shells that only look otherwise. */
  private readonly looks: Change[] = []
  private readonly shells: Change[] = []

  /** `before` has read a part of the set already, with fewer names. */
  constructor(names: Names, pack: InPack | null, before?: Compiler) {
    this.names = names
    this.pack = pack
    this.mistakes = before?.mistakes ?? []
    this.notes = before?.notes ?? []
    this.meant = before?.meant ?? new Map()
  }
  births(): Births { return new Births(this.names, (line, name) => this.find(line, name), (line, text) => tell(this.notes, line, text)) }

  /** Does as much as it can, so that somebody hears of all his mistakes at once. */
  try(act: () => void): void {
    if (this.mistakes.length >= MOST_WORDS) return
    try {
      act()
    } catch (error) {
      if (!(error instanceof Mistake)) throw error
      tell(this.mistakes, error.line, error.message)
    }
  }
  private find(line: number, name: string): Found[] {
    const found = this.known.get(name) ?? this.names.find(name)
    if (typeof found !== 'string' && found[0]!.name !== name) this.meant.set(simple(name), new Set([...this.meant.get(simple(name)) ?? [], ...found.map(({ name }) => name)]))
    this.known.set(name, found)
    if (typeof found === 'string') throw new Mistake(line, found)
    this.longer(line, name, found)
    return found
  }
  /** Whoever has written a part of a name hears whom it has found. */
  private longer(line: number, name: string, found: readonly Found[]): void {
    const titles = [...new Set(found.map(({ title }) => title))]
    if (!name.includes(':') && titles.some(title => title.length > name.length && title.toLowerCase().includes(name.toLowerCase()))) tell(this.notes, line, `${name}: ${titles.join(', ')}`)
  }
  private cellsOf(found: Found): Cell[] {
    const key = `${found.kind} ${found.name}`
    let cells = this.cells.get(key)
    if (!cells) this.cells.set(key, (cells = cellsOfFound(found)))
    return cells
  }

  // ---- things

  /** `made`: the inner names of what this entry has made itself, when it is a new thing. It is meant alone, whoever else is called so. */
  entry({ name, line, value }: Entry, made?: readonly string[]): void {
    if (value.is !== 'group') throw new Mistake(line, `behind "${name}" belongs what is another with it, as { price: 700 }`)
    const all = made?.flatMap(inner => this.find(line, inner)) ?? this.find(line, name)
    for (const one of value.all) if (!made || !(NEW as readonly string[]).includes(one.name) || isOwnPicture(one)) this.try(() => this.change(name, all, one, ''))
  }
  private change(title: string, all: readonly Found[], { name, line, value }: Entry, before: string): void {
    if (before === '') {
      if (name === 'sounds' || isLook(name)) return this.look(title, all, { name, line, value })
      // The second thing of a kind that it does has a number, as heals2.
      const isGroup = (SLOTS as readonly string[]).includes(name) || name === 'armor' || BLOCKS.some(block => block.name === name.replace(/\d+$/, ''))
      if (isGroup) {
        if (value.is !== 'group') throw new Mistake(line, `behind ${name} belongs a { }`)
        const block = BLOCKS.find(block => block.name === name)
        if (block && !block.isFixed) for (const found of all) if (found.kind === 'Object') this.give(found, block)
        for (const one of value.all) this.try(() => this.change(title, all, one, `${name}.`))
        return
      }
      if (name === 'needs') return this.needs(title, all, line, value)
      if (name === 'atOnce') return this.limit(all, line, value)
    }
    if (name === 'throws') return this.throws(title, all, line, value, before)
    const path = `${before}${name.replaceAll('_', ' ')}`
    // Without a word of which weapon is meant it is all of them.
    const isMeant = (cell: Cell): boolean => cell.path === path || (before === '' && WEAPON.includes(cell.field) && cell.field.name === name) || (path === 'armor.all' && cell.path.startsWith(before))
    const has = all.map(found => [found, this.cellsOf(found).filter(isMeant)] as const).filter(([, cells]) => cells.length > 0), bought = has.filter(([{ kind }]) => kind !== 'Science')
    // A general chooses some units for points before he can train them, by the same name. A price is what somebody pays.
    const meant = name === 'price' && bought.length > 0 ? bought : has
    if (meant.length === 0) throw new Mistake(line, this.hasNone(title, all, path))
    const wanted = valueOf(value, meant[0]![1][0]!.field)
    let isSame = true
    for (const [found, cells] of meant) for (const [cell, numbers] of this.numbersFor(title, line, cells, wanted)) {
      // An entry before this one may have said something else.
      if (numbers.every((n, i) => n === cell.now[i]) && !this.changed.has(cell)) continue
      isSame = false
      this.changed.add(cell)
      this.put(found, cell, numbers)
    }
    if (isSame && !this.fresh.has(meant[0]![1][0]!)) tell(this.notes, line, `${title}: ${name} is ${meant[0]![1][0]!.now.map(n => say(n, meant[0]![1][0]!.field.unit)).join(', ')} already`)
  }
  /** The name of a file of the pack */
  private file(node: Node, name: string, sort: Sort): string {
    if (node.is !== 'text' || !isAsset(node.text, sort)) throw new Mistake(node.line, `${name} is a file in assets, as "wizard.${{ model: 'glb', picture: 'png', sound: 'ogg' }[sort]}"`)
    if (!this.pack) throw new Mistake(node.line, `${name}: a set by itself has no files. A pack has, docs/packs.md`)
    const { files } = this.pack, { text } = node, near = [...files].find(it => it.toLowerCase().endsWith(text.toLowerCase()) || distance(it.toLowerCase(), text.toLowerCase(), 3) < 3)
    if (!files.has(text)) throw new Mistake(node.line, `there is no ${text} in assets${near ? `: ${near}?` : ''}`)
    return text
  }
  /** `model: "wizard.glb"`, or `sounds: { select: ["yes.ogg", "what.ogg"] }` */
  private look(title: string, all: readonly Found[], { name, line, value }: Entry): void {
    const things = all.filter(({ kind }) => kind === 'Object')
    if (things.length === 0) throw new Mistake(line, `${title} is nothing that one sees`)
    const put = (what: Look, node: Node): void => {
      const { sort } = LOOKS[what], nodes = sort === 'sound' && node.is === 'list' ? node.all : [node]
      if (nodes.length === 0 || nodes.length > 10) throw new Mistake(node.line, `${what} is one file, or a list of 10 at most`)
      for (const file of nodes.map(one => this.file(one, what, sort))) for (const { kind, name } of things) this.looks.push({ does: '^', kind, name, what, file })
    }
    if (name !== 'sounds') return put(name as Look, value)
    if (value.is !== 'group') throw new Mistake(line, 'sounds is a { }, as { select: "yes.ogg" }')
    for (const one of value.all) this.try(() => {
      if (!isLook(one.name) || LOOKS[one.name].sort !== 'sound') throw new Mistake(one.line, `sounds has ${Object.entries(LOOKS).flatMap(([what, { sort }]) => (sort === 'sound' ? [what] : [])).join(', ')}, and no ${one.name}`)
      put(one.name, one.value)
    })
  }
  /** Its weapon has a shell like the old one, with another look. */
  private throws(title: string, all: readonly Found[], line: number, value: Node, before: string): void {
    const file = this.file(value, 'throws', 'model')
    let isDone = false
    for (const found of all) for (const weapon of new Set(this.cellsOf(found).filter(({ kind, path }) => kind === 'Weapon' && path.startsWith(before)).map(({ name }) => name))) {
      const shell = G.TheWeaponStore!.findWeaponTemplate(weapon)!.m_projectileName
      if (shell === '') continue
      isDone = true
      const own = `Pack.Shell${this.shells.length + 1}`
      this.shells.push({ does: '+', kind: 'Object', name: own, like: shell })
      this.looks.push({ does: '^', kind: 'Object', name: own, what: 'model', file })
      this.lineOf(found, 'Weapon', weapon, 'ProjectileObject', own)
    }
    if (!isDone) throw new Mistake(line, `the weapon of ${title} throws nothing that one sees. With shoots: "Tank Hunter" it has one that does`)
  }
  /** What a thing has not done by itself so far it does from now on. */
  private give(found: Found, block: Block): void {
    const cells = this.cellsOf(found)
    if (cells.some(({ path }) => path.startsWith(`${block.name}.`))) return
    const waiting = block.isSingle ? moduleOf(found.name, block.of) : null, tag = waiting ?? `Pack_${block.name}`
    this.workOf(found).modules.push(...(waiting === null ? [{ does: '#', thing: found.name, class: block.of, tag } as const] : []), ...block.begins!.map(([field, value]): Change => ({ does: '=', kind: 'Object', name: found.name, module: tag, field, value })))
    const fresh = cellsOfNew(block, found.name, tag)
    cells.push(...fresh)
    for (const cell of fresh) this.fresh.add(cell)
  }
  private workOf({ kind, name }: Pick<Found, 'kind' | 'name'>): Work {
    const key = `${kind} ${name}`, work = this.work.get(key) ?? new Work()
    this.work.set(key, work)
    return work
  }
  private hasNone(title: string, all: readonly Found[], path: string): string {
    const has = [...new Set(all.flatMap(found => this.cellsOf(found)).map(cell => cell.path))]
    const last = path.replace(/.*\./, ''), near = has.find(it => distance(it.replace(/.*\./, '').toLowerCase(), last.toLowerCase(), 3) < 3)
    const words = [...new Set(has.map(it => it.replace(/\..*/, '')))]
    return has.length === 0 ? `Nothing of ${title} can be changed` : `${title} has no ${path}${near ? `: ${near}?` : `. It has ${words.join(', ')}`}`
  }
  /** What comes of a wish for each of the numbers that it means in one thing */
  private *numbersFor(title: string, line: number, cells: readonly Cell[], wanted: Value): Generator<[Cell, number[]]> {
    const { field } = cells[0]!, first = cells.filter(cell => !cell.isLater), base = first[0] ?? cells[0]!
    if ('set' in wanted && !base.path.startsWith('armor.') && first.some(cell => cell.path !== base.path && cell.now.some((n, i) => n !== base.now[i]))) {
      throw new Mistake(line, `${title} has several weapons: ${first.map(cell => `${cell.path} ${say(cell.now[0]!, field.unit)}`).join(', ')}. Say which, as ${first[0]!.path.split('.')[0]}: { ${field.name}: ${wanted.set[0]} }, or a share for all, as "+25%"`)
    }
    for (const cell of cells) {
      const own = first.find(it => it.path === cell.path) ?? base, { form } = field.places[0] ?? { form: 'whole' as const }
      const numbers = cell.now.map((old, i) => {
        if ('times' in wanted) return old * wanted.times
        const n = wanted.set[i]!, before = own.now[i]!
        return !cell.isLater || before === old ? n : before === 0 ? old : old * n / before
      })
      for (const [i, n] of numbers.entries()) {
        const { least, most, unit } = field
        // Zero stays zero, whatever its ends are: "no magazine" times two is none.
        const isWithin = n >= least - 1e-9 && n <= most + 1e-9 || ('times' in wanted && cell.now[i] === 0)
        if (!isWithin && !cell.isLater) throw new Mistake(line, `${title}: ${field.name} would be ${say(n, unit)}, and ${n < least ? `${say(least, unit)} is the least` : `${say(most, unit)} the most`}`)
        numbers[i] = settled(form, isWithin ? n : Math.min(most, Math.max(least, n)))
      }
      yield [cell, numbers]
    }
  }
  private put(found: Found, cell: Cell, numbers: readonly number[]): void {
    // The last word is the game's own number, which may lie beyond the ends, as a range of 0: nothing is said of it.
    const isOwn = numbers.every((n, i) => n === cell.now[i])
    for (const [ini, value] of cell.lines(numbers)) {
      if (isShared(cell.kind)) this.lineOf(found, cell.kind, cell.name, ini, value, isOwn)
      else if (isOwn) this.workOf(found).lines.delete(`${cell.module} ${ini}`)
      else this.workOf(found).lines.set(`${cell.module} ${ini}`, { does: '=', kind: cell.kind, name: cell.name, module: cell.module, field: ini, value })
    }
  }
  /** Of the weapon, the armor or the way to move that this thing has from now on for itself */
  private lineOf(found: Found, kind: Kind, name: string, ini: string, value: string, isOwn = false): void {
    const { shared } = this.workOf(found), key = `${kind} ${name}`, its = shared.get(key) ?? { kind, name, lines: new Map<string, [string, string]>() }
    shared.set(key, its)
    // Of armor each kind of damage has a line of this name.
    const line = kind === 'Armor' ? value.split(' ')[0]! : ini
    isOwn ? its.lines.delete(line) : its.lines.set(line, [ini, value])
  }
  private needs(title: string, all: readonly Found[], line: number, value: Node): void {
    const wanted = value.is === 'list' ? value.all : [value]
    if (wanted.length > MOST_NAMES) throw new Mistake(line, `needs has ${MOST_NAMES} names at most`)
    for (const { kind, name, side } of all) {
      if (kind !== 'Object') throw new Mistake(line, `${title} is nothing that needs a building`)
      const lines = wanted.flatMap(node => {
        if (node.is !== 'text') throw new Mistake(node.line, 'needs is a list of names, as ["War Factory"]')
        const found = this.find(node.line, node.text), things = found.filter(it => it.kind === 'Object'), his = things.filter(it => it.side === side), which = his.length > 0 ? his : things
        return which.length > 0 ? [`Object = ${which.map(it => it.name).join(' ')}`] : found.filter(it => it.kind === 'Science').slice(0, 1).map(it => `Science = ${it.name}`)
      })
      this.workOf({ kind, name }).lines.set(' Prerequisites', { does: '=', kind: 'Object', name, module: '', field: 'Prerequisites', value: lines.join(',') })
    }
  }
  private limit(all: readonly Found[], line: number, value: Node): void {
    const things = all.filter(({ kind }) => kind === 'Object').map(({ name }) => name)
    if (things.length === 0) throw new Mistake(line, 'only units and buildings can be counted')
    if (value.is !== 'number' || !Number.isInteger(value.number) || value.number < 0 || value.number > 999) throw new Mistake(value.line, 'so many at once: a number from 0 to 999')
    this.bans.push(...(value.number === 0 ? things.map((name): Change => ({ does: '-', kind: 'Object', name })) : [{ does: '<', most: value.number, things } as const]))
  }

  // ---- what stands beside the things

  ban(node: Node): void {
    if (node.is !== 'list') throw new Mistake(node.line, 'ban is a list of names, as ["Aurora"]')
    for (const one of node.all) this.try(() => {
      if (one.is !== 'text') throw new Mistake(one.line, 'a name belongs here, in quotes')
      for (const { kind, name } of this.find(one.line, one.text)) {
        const key = `${kind} ${name}`
        if (!this.banned.has(key)) this.bans.push({ does: '-', kind, name })
        this.banned.add(key)
      }
    })
  }
  limits(node: Node): void {
    if (node.is !== 'group') throw new Mistake(node.line, 'limit says how many of each, as { "Combat Chinook": 2 }')
    for (const { name, line, value } of node.all) this.try(() => this.limit(this.find(line, name), line, value))
  }
  events(files: readonly (readonly Entry[])[]): void {
    if (files.length > 0) this.bans.push(...compileEvents(files, (line, name) => this.find(line, name), ({ line, message }) => this.mistakes.push({ line, text: message })))
  }
  pro(node: Node): string { return readPro(node, ({ line, message }) => tell(this.mistakes, line, message)) }

  /** The list. Whoever has the same weapon and gets the same numbers shares it again. */
  changes(): Change[] {
    const all: Change[] = [...this.shells], made = new Map<string, string>(), counts = new Map<string, number>()
    for (const [key, { modules, lines, shared }] of this.work) {
      const thing = key.slice(key.indexOf(' ') + 1)
      all.push(...modules, ...lines.values())
      for (const { kind, name, lines } of shared.values()) {
        if (lines.size === 0) continue
        const what = JSON.stringify([kind, name, ...lines.values()])
        let own = made.get(what)
        if (own === undefined) {
          const count = (counts.get(`${kind} ${name}`) ?? 0) + 1
          counts.set(`${kind} ${name}`, count)
          made.set(what, (own = `${name}_${count}b`))
          all.push({ does: '+', kind, name: own, like: name }, ...[...lines.values()].map(([field, value]): Change => ({ does: '=', kind, name: own!, module: '', field, value })))
        }
        all.push({ does: '>', kind, thing, old: name, new: own })
      }
    }
    return [...all, ...this.bans, ...this.looks]
  }
}

const wordIn = (node: Node, name: string): string => {
  const word = node.is === 'text' ? node.text : node.is === 'number' ? String(node.number) : null
  if (word === null || word.length > (name === 'about' ? 500 : MOST.name)) throw new Mistake(node.line, `${name} is a short text`)
  if ((name === 'by' || name === 'name') && isLikeTheirs(word)) throw new Mistake(node.line, 'no set goes by the name of Electronic Arts')
  return tidy(word)
}

const TOO_MUCH = 'it changes more than a set may'
const isTooMuch = (changes: readonly Change[], list: string): boolean => changes.length > MOST.changes || list.length > MOST.list
/** What is there already in the game that runs is taken from it, and what a set makes anew is made for as long as it is read. Of a pack there is always a list: everybody has to know which one it is. */
export const compile = (text: string, pack: InPack | null = null): Compiled => withRulesOfFiles(() => compiled(text, pack))
function compiled(text: string, pack: InPack | null): Compiled {
  const about: Record<string, string> = {}, done: Compiled = { name: '', version: '1', by: '', list: '', pro: '', mistakes: [], notes: [], names: new Map() }
  if (new TextEncoder().encode(text).length > MOST.text) return { ...done, mistakes: [{ line: 1, text: `a set has ${MOST.text >> 10} KB at most` }] }
  let compiler = new Compiler(new Names(pack?.names), pack)
  let pro = ''
  const begun: Change[] = []
  let made: ReadonlyMap<Entry, readonly string[]> = new Map()
  try {
    compiler.try(() => {
      const file = readJson5(text)
      if (file.is !== 'group') throw new Mistake(file.line, 'a set stands in { }')
      // A pack is a set with its files as groups, each under its path.
      const all: Entry[] = [], events: (readonly Entry[])[] = []
      for (const entry of file.all) {
        const isFile = FILE_IN_SET.test(entry.name) || entry.name === 'events'
        if (!isFile) all.push(entry)
        else if (entry.value.is !== 'group') compiler.mistakes.push({ line: entry.line, text: 'it stands in { }' })
        else if (/(^|:)events(\/|$)/.test(entry.name)) events.push(entry.value.all)
        // Whoever makes a folder of his first text has them in rules/.
        else for (const one of entry.value.all) one.name === 'events' && one.value.is === 'group' ? events.push(one.value.all) : all.push(one)
      }
      const born = all.filter(isNew)
      if (born.length > 0) {
        const births = compiler.births()
        for (const entry of born) compiler.try(() => births.make(entry))
        compiler.try(() => births.finish())
        if (compiler.mistakes.length === 0) {
          begun.push(...births.changes)
          made = births.made
          const list = writeChanges({ name: '', version: '', all: begun, text: '' })
          if (isTooMuch(begun, list)) throw new Mistake(born[0]!.line, TOO_MUCH)
          applyChanges(list)
          compiler = new Compiler(new Names(pack?.names), pack, compiler)
        }
      }
      for (const entry of all) compiler.try(() => {
        const { name, value } = entry
        if ((ABOUT as readonly string[]).includes(name)) about[name] = wordIn(value, name)
        else if (name === 'pro') pro = compiler.pro(value)
        else if (name === 'ban') compiler.ban(value)
        else if (name === 'limit') compiler.limits(value)
        // Without its new things nobody can say what else is wrong with them.
        else if (!isNew(entry) || begun.length > 0) compiler.entry(entry, made.get(entry))
      })
      if (born.length === 0 || begun.length > 0) compiler.events(events)
    })
  } finally {
    if (begun.length > 0) applyChanges('')
  }
  const { name = '', version = '1', by = '' } = about, { mistakes, notes } = compiler
  if (name === '' && mistakes.length === 0) notes.push({ line: 1, text: 'it has no name yet, as name: "Faster skies"' })
  const game = RTS.GENERALS ? 'Generals' : 'Zero Hour'
  if (about.for !== undefined && ![game, 'both'].some(it => it.toLowerCase() === about.for!.toLowerCase())) mistakes.push({ line: 1, text: `this set is for ${about.for} and not for ${game}` })
  const changes = mistakes.length === 0 ? [...begun, ...compiler.changes()] : []
  const list = changes.length === 0 && !pack ? '' : writeChanges({ name: name || 'Own', version, all: changes, text, pack: pack?.mark ?? null })
  if (isTooMuch(changes, list)) mistakes.push({ line: 1, text: TOO_MUCH })
  mistakes.sort((a, b) => a.line - b.line)
  return { name: name || 'Own', version, by, list: mistakes.length === 0 ? list : '', pro, mistakes, notes, names: new Map([...compiler.meant].map(([name, all]) => [name, [...all].sort()])) }
}
