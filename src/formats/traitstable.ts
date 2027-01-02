// What the names of the meshes leave open about who of a kind wears what (docs/own-models.md, "No two quite alike"): one readable file, models/traits.json5, in which whoever makes models says how often, what goes with what and which
// movements come with it. What it says goes before the names. A pack brings the same file (docs/packs.md), so it may come from a stranger: all in it has an end, and it is for the picture alone.

import { type Entry, Mistake, type Node, readJson5 } from '../packs/json5.ts'
import { asksOf, type Condition, type ConditionName, CONDITIONS, kindOf, stepsOf } from './conditions.ts'
import type { OwnModel } from './ownmodel.ts'
import { BARE, type Drawn, keyOf, PLAIN as SAYS_NOTHING, settle, wornBy } from './traits.ts'

/** One trait as the table has it. What it does not say is as the names of the meshes have it. */
export interface TraitLine {
  name: string
  /** `BARE`: it has no mesh. Empty: it is no trait but a word for the whole kind, `together`. */
  letter: string
  /** null: all of its letter that have no line of their own. They are called `face 1`, `face 2`. */
  number: number | null
  /** As `Trait.shares`, or null: it does not say. */
  shares: readonly number[] | null
  needs: string[]
  /** What is not there beside it: this one stays, and the others go. */
  excludes: string[]
  movements: string
  /** A piece of the name of the thing, for a model that several things have: whoever is called so has this one of its letter, and everybody else draws. */
  kind: string
  /** While all of these hold it is seen. */
  when: Condition[]
  /** As `Trait.behind` */
  behind: number
  /** Whether the whole kind goes in step, or null: this line does not say it. */
  together: boolean | null
  /** In the file, from 1 on */
  line: number
}
export interface TraitsTable {
  /** The files that a word means, without .glb. Each file is a word as well. */
  kinds: ReadonlyMap<string, { files: ReadonlySet<string>; line: number }>
  /** In the order of the file: who stands further up goes first. */
  traits: readonly { of: string; line: number; lines: TraitLine[] }[]
}
export interface TableSaid { line: number; text: string }

/** What a table may have at most */
const MOST = { kinds: 500, words: 200, lines: 64 }

const wrong = (line: number, text: string): never => { throw new Mistake(line, text) }
const simple = (word: string): string => word.trim().replace(/\s+/g, ' ').toLowerCase()
const groupOf = ({ name, line, value }: Entry, most: number): Entry[] => (value.is !== 'group' ? wrong(line, `behind ${name} stands a { }`) : value.all.length > most ? wrong(line, `${name} has more than ${most} lines`) : value.all)
/** `"a, b"` or `["a", "b"]` */
function wordsOf(value: Node, what: string): string[] {
  const all = (value.is === 'list' ? value.all : [value]).flatMap(one => (one.is === 'text' ? one.text.split(',') : wrong(one.line, `${what} is a word, or several with commas between them`))).map(simple).filter(word => word !== '')
  return all.length > MOST.words ? wrong(value.line, `${what} has more than ${MOST.words} words`) : all
}

/** Conditions that stand behind `when`, and those that are words of their own with something behind them */
const PLAIN = Object.keys(CONDITIONS).filter(name => !kindOf(name)!.form), WITH_VALUE = Object.keys(CONDITIONS).filter(name => kindOf(name)!.form)
function conditionIn(name: ConditionName, value: string, line: number): Condition {
  const { form, says } = kindOf(name)!
  return form!.test(value) ? { name, value } : wrong(line, `${name} ${says}`)
}

export const RANK_NAMES = ['recruit', 'veteran', 'elite', 'heroic']
/** `"in turns"`, `"1 in 12"`, or by rank: `{ veteran: "1 in 12", heroic: "all" }`. A rank that is not named has as many as the one below it, and recruits then have none. */
function sharesIn(value: Node): number[] {
  const share = (one: Node): number => {
    const text = one.is === 'text' ? simple(one.text) : '', [, count] = /^(?:1|one) in (\d{1,3})$/.exec(text) ?? []
    return text === 'all' ? 1 : text === 'never' ? 0 : Number(count) > 0 ? 1 / Number(count) : wrong(one.line, 'often is "in turns", "1 in 12", or by rank { recruit: "never", veteran: "1 in 12", elite: "1 in 4", heroic: "all" }')
  }
  if (value.is !== 'group') return value.is === 'text' && simple(value.text) === 'in turns' ? [] : [share(value)]
  const by = new Map(value.all.map(({ name, line, value }) => [RANK_NAMES.includes(simple(name)) ? simple(name) : wrong(line, `there are the ranks ${RANK_NAMES.join(', ')}, and no ${name}`), share(value)]))
  let last = 0
  return RANK_NAMES.map(name => (last = by.get(name) ?? last))
}
/** A part of a step. Two steps are a round, and behind that he would be with the others again. */
const behindIn = ({ value, line }: Entry): number => (value.is === 'number' && value.number > 0 && value.number < 2 ? value.number : wrong(line, 'behind is how many steps he is behind the others, as .5, and less than 2'))
const LINE: TraitLine = { name: '', letter: '', number: null, shares: null, needs: [], excludes: [], movements: '', kind: '', when: [], behind: 0, together: null, line: 1 }

function readLine({ name, line, value }: Entry): TraitLine {
  if (name === 'together') return value.is === 'yes' ? { ...LINE, name, together: value.yes, line } : wrong(line, 'together is true or false: whether all of this kind go in step')
  if (value.is !== 'group') return wrong(line, `behind ${name} stands a { }, as { mesh: "b:1", often: "1 in 12" }`)
  const own: TraitLine = { ...LINE, name: simple(name), needs: [], excludes: [], when: [], line }
  if (!/^[\p{L}\p{N}][\p{L}\p{N} '-]{0,39}$/u.test(own.name) || /^[a-z]$/.test(own.name)) wrong(line, `a trait has a name of two to forty letters, and not "${name.slice(0, 50)}"`)
  for (const { name: word, line, value: said } of value.all) {
    const text = said.is === 'text' ? simple(said.text) : ''
    if (word === 'mesh') {
      const [, letter, number] = /^([a-z])(?::(\d{1,3}))?$/.exec(text) ?? wrong(line, 'mesh is the letter and the number before the names of its meshes, as "b:1", or a letter alone for all of that letter')
      own.letter = letter!
      own.number = number === undefined ? null : Number(number)
    } else if (word === 'often') own.shares = sharesIn(said)
    else if (word === 'behind') own.behind = behindIn({ name: word, line, value: said })
    else if (word === 'needs' || word === 'excludes') own[word] = wordsOf(said, word)
    else if (word === 'moves') own.movements = /^[a-z][a-z0-9_]{0,23}$/.test(text) ? text : wrong(line, 'moves is one word, as "hat": of who carries a rifle the movements are called rifle_hat/run then')
    else if (word === 'kind') own.kind = /^\w{3,60}$/.test(text) ? text : wrong(line, 'kind is a piece of the name that the thing has in the files of the game, as "Rock"')
    else if (word === 'when') own.when.push(...wordsOf(said, word).map(name => (PLAIN.includes(name) ? { name: name as ConditionName, value: '' } : wrong(line, `when is ${PLAIN.join(', ')}, and not ${name}`))))
    else if (WITH_VALUE.includes(word)) own.when.push(conditionIn(word as ConditionName, said.is === 'number' ? String(said.number) : wordsOf(said, word).join(', '), line))
    else wrong(line, `a trait has mesh, often, needs, excludes, moves, kind, behind, when, ${WITH_VALUE.join(', ')}, and no ${word}`)
  }
  if (own.kind !== '' && own.number === null) wrong(line, 'kind is for one thing with its number, as mesh: "b:1"')
  if (own.letter !== '') return own
  if (own.behind === 0) wrong(line, `${name} does not say which meshes it has, as mesh: "b:1"`)
  return own.shares?.length ? { ...own, letter: BARE } : wrong(line, `${name} has no mesh that would say how often, so it says so itself, as often: "1 in 25"`)
}

/** What is wrong in it is said, each with its line, and the rest counts. */
export function readTraitsTable(text: string): { table: TraitsTable; mistakes: TableSaid[] } {
  const mistakes: TableSaid[] = [], said = new Map<string, { all: string[]; line: number }>(), traits: { of: string; line: number; lines: TraitLine[] }[] = []
  const attempt = (act: () => void): void => {
    try {
      act()
    } catch (error) {
      if (!(error instanceof Mistake)) throw error
      mistakes.push({ line: error.line, text: error.message })
    }
  }
  attempt(() => {
    const all = readJson5(text)
    if (all.is !== 'group') return wrong(all.line, 'it has two parts: kinds: { } and traits: { }')
    for (const entry of all.all) attempt(() => {
      if (entry.name === 'kinds') for (const { name, value } of groupOf(entry, MOST.kinds)) attempt(() => void said.set(simple(name), { all: wordsOf(value, name), line: value.line }))
      else if (entry.name === 'traits') for (const one of groupOf(entry, MOST.kinds)) attempt(() => {
        const lines: TraitLine[] = []
        for (const trait of groupOf(one, MOST.lines)) attempt(() => void lines.push(readLine(trait)))
        traits.push({ of: simple(one.name), line: one.line, lines })
      })
      else wrong(entry.line, `it has kinds and traits, and no ${entry.name}`)
    })
  })
  // A word may mean others, each of them once. So words that mean each other come to an end.
  const kinds = new Map<string, { files: Set<string>; line: number }>()
  for (const [word, { line }] of said) {
    const files = new Set<string>(), seen = new Set([word]), open = [word]
    for (let one; (one = open.pop()) !== undefined;) for (const next of said.get(one)!.all) {
      if (!said.has(next)) files.add(next.replace(/\.glb$/, ''))
      else if (!seen.has(next)) open.push(next), seen.add(next)
    }
    kinds.set(word, { files, line })
  }
  return { table: { kinds, traits }, mistakes }
}

/** All that the table says of this file, those further up first */
export function linesFor({ kinds, traits }: TraitsTable, file: string): TraitLine[] {
  const name = simple(file).replace(/\.glb$/, '')
  return traits.flatMap(({ of, lines }) => ((kinds.get(of)?.files.has(name) ?? of === name) ? lines : []))
}

/** What the names of its meshes say, and over it what the table says of this file. Throws with a word for people. */
export function withTable(meshed: readonly Drawn[], all: readonly TraitLine[]): Drawn[] {
  if (all.length === 0) return [...meshed]
  // What has no mesh is there by its line alone. Of two with one name the upper one counts.
  const bare = all.filter(({ letter, name }, at) => letter === BARE && all.findIndex(other => other.name === name) === at).map((line, at) => ({ ...line, number: at + 1 }))
  const lines = [...all.filter(({ letter }) => letter !== BARE), ...bare], traits = [...meshed, ...bare.map(({ number }): Drawn => ({ ...SAYS_NOTHING, name: `${BARE}:${number}`, letter: BARE, number, from: 0, ends: [] }))]
  const lineOf = new Map<string, TraitLine>(), has = (line: TraitLine): Drawn[] => traits.filter(one => lineOf.get(keyOf(one)) === line)
  // Who is named by its number goes before all of a letter, and who stands further up before the rest.
  for (const line of [...lines.filter(({ number }) => number !== null), ...lines.filter(({ number }) => number === null)]) for (const one of traits) {
    if (one.letter === line.letter && (line.number ?? one.number) === one.number && !lineOf.has(keyOf(one))) lineOf.set(keyOf(one), line)
  }
  const nameOf = (one: Drawn): string => {
    const line = lineOf.get(keyOf(one))
    return line && has(line).length > 1 ? `${line.name} ${one.number}` : line?.name ?? one.name
  }
  /** Of `shot: "1, 3, 6"` the mesh with the lowest number has the first step. Who has one of them has all, one after the other, and if the table does not say how often, everybody does. */
  const stepIn = (one: Drawn, line: TraitLine | undefined): { when: Condition[]; steps: string; shares: readonly number[] | null } => {
    const shot = line?.when.find(({ name }) => name === 'shot'), steps = shot ? stepsOf(shot.value) : []
    if (!line || steps.length < 2) return { when: line?.when ?? [], steps: '', shares: line?.shares ?? null }
    const all = has(line).sort((a, b) => a.number - b.number)
    if (all.length !== steps.length) throw new Error(`${line.name} has ${all.length} meshes, and shot has ${steps.length} steps.`)
    return { when: line.when.map(other => (other === shot ? { ...shot, value: steps[all.indexOf(one)]! } : other)), steps: line.name, shares: line.shares ?? [1] }
  }
  const named = traits.map(one => {
    const line = lineOf.get(keyOf(one)), { when, steps, shares } = stepIn(one, line)
    // What the file says of its needs itself counts where the table says none.
    return { ...one, name: nameOf(one), behind: line?.behind ?? 0, shares: shares ?? one.shares, needs: line?.needs.length ? [] : traits.filter(({ name }) => one.needs.includes(name)).map(nameOf), excludes: [] as string[], movements: line?.movements ?? '', when, steps, line }
  })
  /** A name of this table, `b:1` or `b` */
  const meant = (word: string): typeof named => named.filter(one => one.name === word || one.line?.name === word || keyOf(one) === word || one.letter === word)
  for (const one of named) {
    for (const need of one.line?.needs ?? []) {
      const all = meant(need)
      if (all.length === 0) throw new Error(`${one.name} needs ${need}, and there is none of that name.`)
      one.needs = [...new Set([...one.needs, ...all.map(({ name }) => name)])]
    }
    // The one that says it stays, so it binds the others. What has the same letter is never there beside it anyway.
    for (const word of one.line?.excludes ?? []) for (const other of meant(word)) if (other.letter !== one.letter && !other.excludes.includes(one.name)) {
      if (one.excludes.includes(other.name)) throw new Error(`${one.name} and ${other.name} each exclude the other. Only the one that stays says it.`)
      other.excludes.push(one.name)
    }
  }
  return settle(named.map(({ line: _, from: _from, ends: _ends, ...one }) => one))
}

/** Which of these lines are for a thing of this name: the first one of each letter */
export function linesOfThing(lines: readonly TraitLine[], thing: string): TraitLine[] {
  const name = thing.toLowerCase(), its = lines.filter(({ kind, number }) => kind !== '' && number !== null && name.includes(kind))
  return its.filter(({ letter }, at) => its.findIndex(one => one.letter === letter) === at)
}

/** One of our models with what the table says of it, for a thing of this name. `asks`: what the row of such a thing answers. Of several things that bring movements those further up go first, and only the weapon of an upgrade may stand before them. */
export function byTable<Own extends Pick<OwnModel, 'meshes' | 'traits' | 'brings' | 'asks'>>(whole: Own, lines: readonly TraitLine[], thing = ''): Own {
  if (lines.length === 0) return whole
  const traits = ofThing(withTable(whole.traits, lines), lines, thing), there = new Set(traits.map(keyOf)), said = new Map<string, string>()
  for (const { letter, number, movements } of lines) for (const one of traits) if (movements !== '' && one.movements === movements && one.letter === letter && one.number === (number ?? one.number)) said.set(keyOf(one), movements)
  const rest = whole.brings.filter(({ by }) => !said.has(by)), before = rest[0]?.by === 'armed' ? 1 : 0
  return { ...whole, asks: asksOf(lines), together: lines.find(({ together }) => together !== null)?.together ?? false, meshes: whole.meshes.filter(({ trait }) => trait === null || there.has(trait)), traits, brings: [...rest.slice(0, before), ...[...said].map(([by, carries]) => ({ by, carries })), ...rest.slice(before)] }
}
/** What a thing of this name can have: of a letter in which something is meant for it that alone, and nothing that needs what others have. */
function ofThing(traits: readonly Drawn[], lines: readonly TraitLine[], thing: string): Drawn[] {
  const its = new Map(linesOfThing(lines.filter(({ letter, number }) => traits.some(one => one.letter === letter && one.number === number)), thing).map(({ letter, number }) => [letter, number]))
  if (its.size === 0) return [...traits]
  const gone = new Set<string>(), byName = new Map(traits.map(one => [one.name, one])), isThere = (name: string): boolean => !gone.has(name)
  // Each stands behind those that it needs.
  for (const { name, letter, number, needs } of traits) {
    const lacks = needs.some(need => !needs.some(other => isThere(other) && byName.get(other)!.letter === byName.get(need)!.letter))
    if (lacks || (its.has(letter) && its.get(letter) !== number)) gone.add(name)
  }
  return settle(traits.filter(({ name }) => isThere(name)).map(one => ({ ...one, needs: one.needs.filter(isThere), excludes: one.excludes.filter(isThere), shares: its.has(one.letter) ? [1] : one.shares })))
}

/** So many are asked to see how many wear it: of what is rarest, one in 100 that needs another one in 100, there are ten then. */
const ASKED = 100_000
/** How many of all things of this rank have each of them, as a part of 1, needs and excludes counted */
export function sharesOf(traits: readonly Drawn[], rank = 0): Map<string, number> {
  const counts = new Map(traits.map(({ name }) => [name, 0]))
  // All over the outfits, and not only at their beginning
  for (let i = 0; i < ASKED; i++) for (const { name } of wornBy((i * 0x9e3b) & 0xfffff, traits, rank)) counts.set(name, counts.get(name)! + 1)
  return new Map([...counts].map(([name, count]) => [name, count / ASKED]))
}

/** What nobody ever wears, and why if two that it needs never come together */
export function neverWorn(traits: readonly Drawn[]): string[] {
  const shares = sharesOf(traits, RANK_NAMES.length - 1), by = new Map(traits.map(one => [one.name, one]))
  return traits.filter(({ name }) => shares.get(name) === 0).map(({ name, needs }) => {
    const pair = needs.flatMap(a => needs.filter(b => by.get(a)!.excludes.includes(b)).map(b => `${b} excludes ${a}`))[0]
    return `Nobody ever has ${name}.${needs.length > 0 ? ` It needs ${needs.join(', ')}${pair ? `, and ${pair}` : ''}.` : ''}`
  })
}

const hasMesh = ({ letter }: TraitLine): boolean => letter !== BARE && letter !== ''
/** What the table says of one file, held against the traits that its meshes name: what is wrong, and which of them have no line */
export function checkFile(table: TraitsTable, file: string, traits: readonly Drawn[]): { wrong: TableSaid[]; silent: string[] } {
  const lines = linesFor(table, file), line = lines[0]?.line ?? 1, name = simple(file).replace(/\.glb$/, ''), wrong: TableSaid[] = []
  try {
    const has = (one: TraitLine): boolean => !hasMesh(one) || traits.some(({ letter, number }) => letter === one.letter && number === (one.number ?? number))
    // Of a word for several files not each has everything. checkTable says what none of them has.
    for (const { of, lines } of table.traits) if (of === name || (table.kinds.get(of)?.files.size === 1 && table.kinds.get(of)!.files.has(name))) for (const one of lines) if (!has(one)) wrong.push({ line: one.line, text: `${one.name}: no mesh of ${of} is called ${one.letter}:${one.number ?? 1}` })
    wrong.push(...neverWorn(withTable(traits, lines)).map(text => ({ line, text: `${name}: ${text}` })))
    return { wrong, silent: traits.filter(one => !lines.some(({ letter, number }) => letter === one.letter && (number ?? one.number) === one.number)).map(keyOf) }
  } catch (error) {
    return { wrong: [...wrong, { line, text: `${name}: ${(error as Error).message}` }], silent: [] }
  }
}

/** What does not fit in a table, held against the traits in each file that is there */
export function checkTable(table: TraitsTable, files: ReadonlyMap<string, readonly Drawn[]>): TableSaid[] {
  const said: TableSaid[] = [], found = new Map([...files].map(([name, traits]) => [simple(name).replace(/\.glb$/, ''), traits]))
  for (const [word, { files, line }] of table.kinds) for (const file of files) if (!found.has(file)) said.push({ line, text: `${word}: there is no model ${file}` })
  for (const { of, line, lines } of table.traits) {
    const all = [...(table.kinds.get(of)?.files ?? [of])].filter(file => found.has(file)), there = all.flatMap(file => found.get(file)!)
    if (all.length === 0 && !table.kinds.has(of)) said.push({ line, text: `${of} is no word of kinds and no model` })
    if (all.length > 1) for (const { name, letter, number, line } of lines.filter(hasMesh)) if (!there.some(one => one.letter === letter && one.number === (number ?? one.number))) said.push({ line, text: `${name}: no mesh of ${of} is called ${letter}:${number ?? 1}` })
  }
  for (const [file, traits] of found) if (linesFor(table, file).length > 0) said.push(...checkFile(table, file, traits).wrong)
  return said.sort((a, b) => a.line - b.line)
}
