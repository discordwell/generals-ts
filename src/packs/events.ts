// The events of a pack (docs/events.md): "when this happens, do that", in words that one can read, become scripts of the original with the conditions and actions that its maps have (deeds.ts), as plain lines of the list of changes. Names, seconds
// and growing numbers are settled here, once, before the game; what hangs on who plays and on the map both engines fill in when a game begins (src/engine/events.ts).

import { type Change, G, PACK_ARMY, UpgradeType } from '../engine/all.ts'
import type { ActionName, ConditionName } from './deeds.ts'
import { distance, type Entry, Mistake, type Node } from './json5.ts'
import type { Found } from './names.ts'
import { tidy } from './words.ts'

/** What a word is for, for docs/events.md. `as` is an example. */
export interface EventWordSays { says: string; as: string }
const says = (says: string, as: string): EventWordSays => ({ says, as })

/** Beside the events themselves */
export const SETTINGS = {
  places: says('Places of the map by names of one\'s own: a way point of the map, `["25%", "75%"]` of the map from its left and lower edge, or `[1200, 800]` in its own measure. With `wide` it is an area so wide. A list of places is a way', '{ gate: "Gate", hill: { at: ["50%", "50%"], wide: 140 }, road: ["Gate", "Bend", "Home"] }'),
  counters: says('Numbers with a name, and what they begin with. With `each: "player"` everybody has his own', '{ lives: 20, points: { each: "player", begins: 0 } }'),
  show: says('Which of them stand on the screen, and with which words', '["lives"]` or `{ lives: "Lives left"'),
  army: says('Who belongs to nobody: everybody\'s enemy. His name may stand wherever somebody is meant', '{ name: "The dead", color: "#5f7f6f" }'),
  beaten: says('When somebody has lost: `"buildings"` as in every game, `"units"`, `"all"` when nothing at all is left to him, or `"events"` when only an event says so', '"events"'),
} as const satisfies Record<string, EventWordSays>

/** When it happens, and for whom */
export const TIMES = {
  at: says('Seconds after the beginning. With `every` the first time', '180'),
  every: says('Again after so many seconds. If its `when` does not hold then, it waits for the next time', '120'),
  times: says('So many times at most', '10'),
  when: says('What has to hold, all of it. A list of several: one of them. Without `every` it happens once, as soon as it holds', '{ money: 5000 }'),
  again: says('As `when`, but not once: each time that it holds, and then not for so many seconds', '30'),
  after: says('The deeds come so many seconds later', '5'),
  for: says('`"each player"`, `"each human"`, `"each computer"`: it is there for each of them, and "him" and "his" mean that one. `"the game"`: once for all. Without it that follows from `when`', '"each player"'),
  shows: says('The time until it happens stands on the screen behind these words', '"The next wave in"'),
  do: says('The deeds, one or a list. One alone may stand beside `at` and `when`', '[{ say: "They come" }, { give: 500 }]'),
} as const satisfies Record<string, EventWordSays>

/** What can be asked in `when` and, of a deed, in `if`. A number is that many at least, and 0 none: `"< 5"`, `"<= 5"`, `"= 5"`, `"> 5"` say it otherwise. */
export const ASKS = {
  has: says('He has units or buildings of this kind that are finished', '"Barracks"` or `{ "Gold Wizard": 8 }'),
  loses: says('One of this kind is gone from him: dead, sold or taken', '"War Factory"'),
  money: says('His money', '5000'),
  power: says('Whether he has enough power', 'false'),
  buildings: says('He has so many buildings at most, without walls and the like', '3'),
  captured: says('So many things that he has captured', '2'),
  garrisoned: says('So many of his buildings with somebody in them', '1'),
  points: says('So many points to spend as a general. A counter of this name goes before', '3'),
  in: says('One of his units is in this place', '"hill"'),
  outside: says('None of his is there', '"hill"'),
  alone: says('One of his is there and nobody of another side', '"hill"'),
  brings: says('So many of a kind are in a place', '{ "Ranger": 5, to: "hill" }'),
  upgrade: says('He has just finished this upgrade', '"Flashbang Grenades"'),
  science: says('He has chosen this for his points', '"Paradrop"'),
  fires: says('He uses this power', '"Particle Cannon"'),
  beaten: says('He has nothing left', 'true'),
  last: says('None of his enemies has anything left', 'true'),
  dies: says('One of a kind that events have made for the army dies, or `"any"`. It happens for each of them, and `it` is the one', '"Ghost King"'),
  enters: says('One of these comes into a place. It happens for each of them, and `it` is the one', '"home"'),
  gone: says('Nobody of the army is left, or none of this kind', '"the dead"'),
  happened: says('The event of this name has happened', '"The dead rise"'),
} as const satisfies Record<string, EventWordSays>

/** What can be done. `to`, `for` or `of` says to whom: "him", "his enemies", "his allies", "everybody", or for what dies "the killer". */
export const DOES = {
  say: says('Words on the screen, for everybody or for `to`. `{player}`, `{killer}` and the names of counters in them are filled in', '"Night {night}: the dead rise"'),
  spawn: says('Units or a building appear. `count`: so many, also growing: `"3 + 2 * night"`. `at`: where. `owner`: whose, him without it. `go`: a way, a place, `"hunt"`, or `"hunt for ever"`: also each time that he has nothing to do; `attack` or `guard`: a place. `most`: no more when he has so many of them. `apart`: so many seconds between two. `rows: true`: they stand in lines from north to south, and not in a heap', '"Ghost", count: 5, at: "gate", owner: "the dead", attack: "his start"'),
  give: says('Money, or `{ money: 500, upgrade: "Flashbang Grenades", science: "Paradrop", experience: 200 }`', '500'),
  take: says('Money, as far as he has it', '500'),
  add: says('To counters', '{ lives: -1 }'),
  set: says('Counters', '{ lives: 20 }'),
  win: says('`"him"`: his enemies lose all that they have. `"everybody"`: the game is won for all', '"him"'),
  lose: says('The same the other way round', '"everybody"'),
  remove: says('`"it"`, the one that died or came in; or `"everything"` that he began with', '"it"'),
  reveal: says('A place on the map, or `"everything"`', '"hill"'),
  may: says('Whether he may build and train', '{ build: false, train: true }'),
  sound: says('A sound of the game', '"SoundName"'),
} as const satisfies Record<string, EventWordSays>
const OF_DEED = ['if', 'for', 'to', 'of', 'owner', 'count', 'at', 'go', 'attack', 'guard', 'most', 'apart', 'wide', 'rows'] as const

/** What keeps the game from breaking */
export const ENDS = { events: 200, seconds: 3600, count: 100, most: 500, atOnce: 400, text: 300, counter: 1000000 } as const

type Line = Extract<Change, { words: readonly string[] }>
type Words = readonly [name: ConditionName | ActionName | typeof WAITING, ...words: (string | number)[]]
/** In its place stand conditions for all who are still to come, when these are known. */
const WAITING = 'WAITING'
const DYING = 'Dying'
type Write = (name: string, clauses: Clauses, does: readonly Words[], whose: string, isOfKiller: boolean) => void
/** All of them have to hold: one of these is enough. */
type Clauses = Words[][]
/** Whom something is about: 'me' in a script for each player, 'enemy', 'ally', 'player' for each of these, or the army. null: the game */
type Whom = 'me' | 'enemy' | 'ally' | 'player' | 'army' | null
const sideOf = (whom: Whom): string => (whom === 'army' ? PACK_ARMY : `player<${whom}>`)

const LESS = 0, AT_MOST = 1, EQUAL = 2, AT_LEAST = 3, MORE = 4
const HOW: Record<string, number> = { '<': LESS, '<=': AT_MOST, '=': EQUAL, '==': EQUAL, '>=': AT_LEAST, '>': MORE }
/** Both orders of surface: on the ground and in the air */
const ANY_SURFACE = 3
/** So long is a row at most. */
const ROW = 900
/** Who comes one after the other comes at so many places in turn. */
const SPOTS = 5
const turnsOf = (seconds: number): number => Math.max(1, Math.round(seconds * 30))

interface Place { where: string; wide: number | null; line: number }
interface Way { path: readonly string[]; line: number }
interface Counter { begins: number; isEach: boolean }
/** An event that is being written */
interface Event {
  name: string
  id: string
  /** '' or 'player', 'human', 'computer' */
  whose: string
  me: Whom
  /** Its scripts hang on a team: what dies or comes in */
  isOfTeam: boolean
  /** Somebody has died, and somebody has done it. */
  isDeath: boolean
  /** Its deeds come after a while, when nobody knows any more who it was. */
  isLater: boolean
  scripts: number
}

const wrong = (line: number, text: string): never => { throw new Mistake(line, text) }
const near = (word: string, all: Iterable<string>): string => {
  const far = (one: string): number => distance(one.toLowerCase(), word.toLowerCase(), 3), it = [...all].sort((a, b) => far(a) - far(b))[0]
  return it !== undefined && far(it) < 3 ? `: ${it}?` : ''
}
const textIn = (node: Node, what: string, most = 60): string => {
  const text = node.is === 'text' ? tidy(node.text) : ''
  return text !== '' && text.length <= most ? text : wrong(node.line, `${what} is a short text in quotes`)
}
const numberIn = (node: Node, [least, most]: readonly [number, number], what: string, isWhole = false): number =>
  (node.is === 'number' && node.number >= least && node.number <= most && (!isWhole || Number.isInteger(node.number)) ? node.number : wrong(node.line, `${what} is a ${isWhole ? 'whole ' : ''}number from ${least} to ${most}`))
const groupIn = (node: Node, what: string): readonly Entry[] => (node.is === 'group' ? node.all : wrong(node.line, `${what} stands in { }`))
/** One, or a list of them */
const eachOf = (node: Node): readonly Node[] => (node.is === 'list' ? node.all : [node])
const plainName = (text: string): string => text.toLowerCase().replace(/^the /, '').trim()

/** Places of each map */
const KNOWN = new Map([['middle', 'map:50:50'], ['center', 'map:50:50'], ['middle of the map', 'map:50:50'], ['north', 'map:50:94'], ['south', 'map:50:6'], ['west', 'map:6:50'], ['east', 'map:94:50']])
const FOR_WHOM = new Map([['each player', 'player'], ['everybody', 'player'], ['each human', 'human'], ['each computer', 'computer'], ['the game', '']])

/** Counted anew each time: what asks for units alone keeps its answer for as long as nobody goes in or out in that very turn. */
const inArea = (side: string, how: number, n: number, area: string): Words => ['PLAYER_HAS_COMPARISON_UNIT_KIND_IN_TRIGGER_AREA', side, how, n, 'SELECTABLE', area]
const isIn = (side: string, area: string): Words => inArea(side, AT_LEAST, 1, area), isOut = (side: string, area: string): Words => inArea(side, EQUAL, 0, area)

class Compiler {
  private readonly find: (line: number, name: string) => readonly Found[]
  private readonly tell: (mistake: Mistake) => void
  private readonly places = new Map<string, Place>()
  private readonly ways = new Map<string, Way>()
  private readonly counters = new Map<string, Counter>()
  private readonly shown = new Map<string, string>()
  private army: { name: string; color: string } | null = null
  private beaten = ''

  private readonly events: Event[] = []
  /** In the order in which the engines read them: what is made, and then the scripts */
  private readonly ground = new Map<string, Line>()
  private readonly texts: Change[] = []
  private readonly first: Line[] = []
  private readonly scripts: Line[] = []
  /** Lists of kinds that mean the same for an author: the Barracks of each side */
  private readonly lists = new Map<string, string>()
  /** What can be asked only once in a turn: a flag says it to all. */
  private readonly flags = new Map<string, string>()
  /** The kinds of teams, with the things in them. `calls`: what the death of one of the army calls. `waiting`: the counter of those who are still to come */
  private readonly teams: { name: string; whose: string; isArmy: boolean; things: readonly string[]; born: string; idle: string; calls: string[]; waiting: string | null }[] = []
  /** What comes of events that look at the army, when all of its teams are known */
  private readonly later: (() => void)[] = []
  private atOnce = 0

  constructor(find: (line: number, name: string) => readonly Found[], tell: (mistake: Mistake) => void) {
    this.find = find
    this.tell = tell
  }
  private try(act: () => void): void {
    try {
      act()
    } catch (error) {
      if (!(error instanceof Mistake)) throw error
      this.tell(error)
    }
  }

  compile(files: readonly (readonly Entry[])[]): Change[] {
    const events: Entry[] = []
    for (const entry of files.flat()) this.try(() => {
      if (entry.name === 'places') for (const one of groupIn(entry.value, 'places')) this.try(() => this.place(one))
      else if (entry.name === 'counters') for (const one of groupIn(entry.value, 'counters')) this.try(() => this.counter(one))
      else if (entry.name === 'show') this.show(entry.value)
      else if (entry.name === 'army') this.armyIs(entry.value)
      else if (entry.name === 'beaten') this.beaten = ['buildings', 'units', 'all', 'events'].find(word => entry.value.is === 'text' && word === entry.value.text) ?? wrong(entry.line, 'beaten is "buildings", "units", "all" or "events"')
      else events.push(entry)
    })
    for (const name of this.shown.keys()) if (!this.counters.has(name)) this.tell(new Mistake(1, `show: there is no counter "${name}"${near(name, this.counters.keys())}`))
    if (events.length > ENDS.events) this.tell(new Mistake(events[ENDS.events]!.line, `a pack has ${ENDS.events} events at most`))
    const names = new Set(events.map(({ name }) => name))
    for (const { value } of events) this.owners(value)
    for (const [i, { name, line, value }] of events.slice(0, ENDS.events).entries()) this.try(() => this.event(`Pack.e${i + 1}`, name, line, groupIn(value, `behind "${name}"`), names))
    for (const act of this.later) this.try(act)
    if (this.atOnce > ENDS.atOnce) this.tell(new Mistake(1, `${this.atOnce} units could come in the same moment, and ${ENDS.atOnce} are the most`))
    if (events.length === 0) return []
    this.begin()
    const teams = this.teams.map(({ name, whose, isArmy, things, born, idle, calls }): Line => {
      // In what a script asks nobody is "this team", so the one that dies has a state of its own for as long as that.
      const died = calls.length === 0 ? '' : this.script(`${name}.died`, whose, 'called', [[['CONDITION_TRUE']]], [['TEAM_SET_STATE', '<This Team>', DYING], ...calls.map((call): Words => ['CALL_SUBROUTINE', call.replace('<me>', '<player>')]), ['TEAM_SET_STATE', '<This Team>', 'Dead']])
      return { does: 'team', words: [name, whose, isArmy ? PACK_ARMY : 'player<me>', things.join(' '), isArmy || born !== '' ? '0' : '1', born, died, idle] }
    })
    const waiting = this.teams.flatMap(({ waiting }): Line[] => (waiting === null ? [] : [{ does: 'if', words: ['COUNTER', waiting.replace('<me>', '<player>'), String(AT_MOST), '0'] }]))
    const army = this.army ?? { name: 'Nobody', color: '5f7f6f' }
    return [
      ...events.map(({ name }): Line => ({ does: 'event', words: [tidy(name).slice(0, 60).trim() || 'Event'] })), { does: 'army', words: [army.name, army.color] }, ...(this.beaten === '' ? [] : [{ does: 'beaten', words: [this.beaten] } as const]),
      ...this.texts, ...this.ground.values(), ...teams, ...[...this.first, ...this.scripts].flatMap(line => (line.words[0] === WAITING ? waiting : [line])),
    ]
  }

  /** Whoever gives units to "the dead" has an army of this name. */
  private owners(node: Node): void {
    if (node.is === 'list') for (const one of node.all) this.owners(one)
    if (node.is !== 'group') return
    for (const { name, value } of node.all) {
      if (name !== 'owner') this.owners(value)
      else if (value.is === 'text' && /^the (?!player$|owner$|enemy$|killer$)/i.test(value.text)) {
        this.army ??= { name: value.text.slice(0, 60), color: '5f7f6f' }
        if (plainName(this.army.name) !== plainName(value.text)) this.tell(new Mistake(value.line, `there is one army for all events, and it is "${this.army.name}"`))
      }
    }
  }

  // ---- what stands beside the events

  private where(node: Node): string {
    if (node.is === 'list' && node.all.length === 2) {
      const [x, y] = node.all as [Node, Node]
      if (x.is === 'number' && y.is === 'number') return `at:${Math.round(numberIn(x, [0, 50000], 'a place'))}:${Math.round(numberIn(y, [0, 50000], 'a place'))}`
      const [a, b] = [x, y].map(one => /^(\d{1,3})%$/.exec(one.is === 'text' ? one.text : '')?.[1])
      if (a !== undefined && b !== undefined && Number(a) <= 100 && Number(b) <= 100) return `map:${Number(a)}:${Number(b)}`
    }
    if (node.is !== 'text') return wrong(node.line, 'a place is the name of a way point of the map, as "Gate", or ["25%", "75%"], or [1200, 800]')
    const own = this.places.get(node.text), known = own?.where ?? this.known(node.text, null)
    return known === null ? `way:${textIn(node, 'a place', 100)}` : known.includes('<') ? wrong(node.line, `"${node.text}" is another place for each player, and has its name already`) : known
  }
  private place({ name, line, value }: Entry): void {
    if (value.is === 'list' && (value.all.length > 2 || value.all.some(one => one.is === 'text' && !/%$/.test(one.text)))) this.ways.set(name, { path: value.all.map(one => this.where(one)), line })
    else if (value.is !== 'group') this.places.set(name, { where: this.where(value), wide: null, line })
    else {
      const at = value.all.find(one => one.name === 'at')?.value ?? wrong(line, `${name} has to say where it is: { at: ["50%", "50%"], wide: 100 }`), wide = value.all.find(one => one.name === 'wide')?.value
      for (const one of value.all) if (one.name !== 'at' && one.name !== 'wide') wrong(one.line, `a place has at and wide, and no ${one.name}`)
      this.places.set(name, { where: this.where(at), wide: wide ? numberIn(wide, [10, 4000], 'wide') : null, line })
    }
  }
  private counter({ name, line, value }: Entry): void {
    if (!/^[A-Za-z][A-Za-z\d_]{0,30}$/.test(name) || name === 'player' || name === 'killer') wrong(line, 'a counter has a name of letters and digits, and not player or killer')
    const range = [-ENDS.counter, ENDS.counter] as const
    if (value.is !== 'group') return void this.counters.set(name, { begins: numberIn(value, range, name, true), isEach: false })
    const each = value.all.find(one => one.name === 'each')?.value, begins = value.all.find(one => one.name === 'begins')?.value
    if (each && (each.is !== 'text' || each.text !== 'player')) wrong(each.line, 'each: "player"')
    this.counters.set(name, { begins: begins ? numberIn(begins, range, name, true) : 0, isEach: each !== undefined })
  }
  private show(node: Node): void {
    if (node.is === 'group') for (const { name, value } of node.all) this.shown.set(name, textIn(value, 'what stands before a counter'))
    else for (const one of eachOf(node)) {
      const name = textIn(one, 'the name of a counter')
      this.shown.set(name, name[0]!.toUpperCase() + name.slice(1))
    }
  }
  private armyIs(node: Node): void {
    const all = node.is === 'text' ? [{ name: 'name', line: node.line, value: node }] : groupIn(node, 'army'), name = all.find(one => one.name === 'name')?.value, color = all.find(one => one.name === 'color')?.value
    this.army = { name: name ? textIn(name, 'the name of the army') : 'Nobody', color: color ? /^#([\da-f]{6})$/i.exec(color.is === 'text' ? color.text : '')?.[1] ?? wrong(color.line, 'color is as "#5f7f6f"') : '5f7f6f' }
  }
  /** Before all others: counters begin, and stand on the screen. */
  private begin(): void {
    for (const isEach of [false, true]) {
      const its = [...this.counters].filter(([, counter]) => counter.isEach === isEach)
      if (its.length > 0) this.script(`Pack.begin${isEach ? '.<me>' : ''}`, isEach ? 'player' : '', 'once', [[['CONDITION_TRUE']]], its.flatMap(([name, { begins }]) => [['SET_COUNTER', this.counterOf(name, 'me'), begins] as const, ...this.showing(name, 'me')]), this.first)
    }
    // Together against the army nobody is left to win when all are beaten.
    if (this.beaten !== 'events') this.script('Pack.end.<me>', 'alone', 'once', [[['PLAYER_ALL_DESTROYED', 'player<player>']]], [['DEFEAT']])
  }

  // ---- lines

  private script(name: string, whose: string, how: 'once' | 'again' | 'called', when: Clauses, does: readonly Words[], to: Line[] = this.scripts, otherwise: readonly Words[] = []): string {
    const line = (word: 'if' | 'do' | 'else') => (words: Words): Line => ({ does: word, words: words.map(String) })
    to.push({ does: 'script', words: [name, whose, how] }, ...when.flatMap((clause, i): Line[] => [...(i > 0 ? [{ does: 'or', words: [] } as const] : []), ...clause.map(line('if'))]), ...does.map(line('do')), ...otherwise.map(line('else')))
    return name
  }
  private nextScript(event: Event, me = event.me): string { return `${event.id}.${++event.scripts}${me === 'me' ? '.<me>' : ''}` }
  private text(text: string, line: number): string {
    if (text.length > ENDS.text) wrong(line, `a text has ${ENDS.text} letters at most`)
    const label = `PACK:Event${this.texts.length + 1}`
    this.texts.push({ does: "'", label, text })
    return label
  }
  private counterOf(name: string, me: Whom): string { return `Pack.c.${name}${this.counters.get(name)!.isEach ? `.<${me}>` : ''}` }
  /** It stands on the screen, or stands there anew: who plays at a machine that is told only what he may see hears of a number when it is shown. */
  private showing(name: string, me: Whom): Words[] {
    const words = this.shown.get(name)
    if (words === undefined) return []
    const label = this.labels.get(name) ?? this.text(words, 1), { isEach } = this.counters.get(name)!
    this.labels.set(name, label)
    return [['DISPLAY_COUNTER', this.counterOf(name, me), `${label}${isEach ? ` to=<${me}>` : ''} n=${this.counterOf(name, me)}`]]
  }
  private readonly labels = new Map<string, string>()

  // ---- words for somebody, for a place, for a thing

  private isArmy(text: string): boolean {
    return this.army !== null && plainName(text) === plainName(this.army.name)
  }
  /** `me`: whom "him" means there, if anybody */
  private whom(node: Node, me: Whom): Whom {
    const text = textIn(node, 'somebody'), word = text.toLowerCase()
    if (['him', 'his', 'he', 'me', 'player', 'the player', 'its owner', 'the owner', 'himself'].includes(word)) return me ?? wrong(node.line, `who is "${text}"? For that the event says for: "each player"`)
    if (['everybody', 'all', 'each player', 'all players'].includes(word)) return 'player'
    if (['his enemies', 'enemies', 'each enemy', 'the enemy', 'enemy'].includes(word)) return me === 'me' ? 'enemy' : wrong(node.line, 'whose enemies? For that the event says for: "each player"')
    if (['his allies', 'allies', 'each ally'].includes(word)) return me === 'me' ? 'ally' : wrong(node.line, 'whose allies? For that the event says for: "each player"')
    if (this.isArmy(text)) return 'army'
    return wrong(node.line, `"${text}" is nobody: "him", "his enemies", "his allies", "everybody"${this.army ? ` or "${this.army.name}"` : ', or an army of its own, as "the dead"'}`)
  }
  /** Places that each map has */
  private known(text: string, me: Whom): string | null {
    const word = text.toLowerCase().replace(/^(at|to|near) /, '').replace(/^the /, ''), his = (kind: string): string => `${kind}:Player_<${me} start>_Start`
    if (/^(?:his|its|their) (?:start|base)$/.test(word)) return his('way')
    if (/^(?:in front of|before) (?:his|its|their) base$/.test(word)) return his('front:220')
    if (/^edge (?:near|behind|of) (?:his|its|their) (?:start|base)$/.test(word)) return his('edge')
    return KNOWN.get(word) ?? null
  }
  /** Where that is, with the distance of its edge from the middle */
  private placeOf(node: Node, me: Whom): { where: string; half: number; isHis: boolean } {
    if (node.is === 'list') return { where: this.where(node), half: 50, isHis: false }
    const text = textIn(node, 'a place'), own = this.places.get(text), known = own ? null : this.known(text, me)
    if (own) return { where: own.where, half: (own.wide ?? 100) / 2, isHis: false }
    if (known === null) return wrong(node.line, `there is no place "${text}"${near(text, [...this.places.keys(), ...this.ways.keys()])}. places: { ${/^\w+$/.test(text) ? text : `"${text}"`}: ["50%", "50%"] } says where one is`)
    const isHis = known.includes('<')
    if (isHis && (me === null || me === 'army')) wrong(node.line, `whose? "${text}" is known in an event or a deed with for: "each player"`)
    return { where: known, half: 250, isHis }
  }
  /** A line of the ground once, however many speak of it. Its name there, and here: with the number of the place where somebody begins. */
  private made(does: 'area' | 'way' | 'place', key: string, isHis: boolean, me: Whom, words: (name: string) => string[]): string {
    const full = `${does} ${key}`, name = this.ground.get(full)?.words[0] ?? `Pack.${does}${this.ground.size + 1}${isHis ? '.<start>' : ''}`
    if (!this.ground.has(full)) this.ground.set(full, { does, words: [name, ...words(name)] })
    return name.replace('<start>', `<${me} start>`)
  }
  private areaOf(node: Node, me: Whom): string {
    const { where, half, isHis } = this.placeOf(node, me), there = where.replace(`<${me} start>`, '<start>')
    return this.made('area', `${there} ${half}`, isHis, me, () => [there, String(Math.round(half))])
  }
  /** So many way points around a place, far enough from each other for a thing of this size, and no farther than `half` from the middle, if that is said */
  private spotsOf(node: Node, me: Whom, count: number, size: number, half: number | null, isInRows = false): string {
    const { where, isHis } = this.placeOf(node, me), there = where.replace(`<${me} start>`, '<start>')
    if (isInRows) {
      const apart = Math.max(12, Math.ceil(size * 2.4)), line = Math.max(1, Math.min(count, Math.floor(ROW / apart))), deep = Math.ceil(count / line), offset = (i: number, all: number): number => Math.round((i - (all - 1) / 2) * apart)
      // Whoever cannot stand in his place has one in a line behind the others.
      const spots = Array.from({ length: Math.min(390, (deep + 2) * line) }, (_, i) => (its => `${offset(Math.floor(i / line), deep)},${offset(i % line, its)}`)(Math.min(line, i < count ? count - Math.floor(i / line) * line : line)))
      return this.made('place', `${there} ${count} in rows ${apart}`, isHis, me, () => [there, String(count), ...spots])
    }
    const apart = half === null ? [14, 20, 30, 45, 70, 110].find(step => step >= size * 2.2) ?? 160 : Math.max(10, half / Math.sqrt(count)), room = [10, 30, 60, 100].find(room => room >= count)!
    // Where each player gets some at one and the same place they stand beside each other.
    const isShared = me !== null && !isHis, key = `${there} ${half === null ? apart : `${half} wide`}${isShared ? ' for each' : ''}`, spots = (): string[] => Array.from({ length: isShared ? Math.min(390, room * 8) : room * 2 }, (_, i) => {
      const far = apart * Math.sqrt(i), turn = i * 2.39996323
      return `${Math.round(far * Math.cos(turn))},${Math.round(far * Math.sin(turn))}`
    })
    return this.made('place', `${key} ${room}`, isHis || isShared, me, () => [there, String(room), ...spots()])
  }
  private things(line: number, name: string): Found[] {
    const all = this.find(line, name).filter(({ kind }) => kind === 'Object')
    return all.length > 0 ? all : wrong(line, `${name} is no unit and no building`)
  }
  /** One name for all that an author means by one */
  private kindOf(line: number, name: string): string {
    const all = this.things(line, name).map(found => found.name)
    if (all.length === 1) return all[0]!
    const key = [...all].sort().join(' '), list = this.lists.get(key) ?? `Pack.list${this.lists.size + 1}`
    if (!this.lists.has(key)) this.script(`${list}.begin`, '', 'once', [[['CONDITION_TRUE']]], all.map(thing => ['OBJECTLIST_ADDOBJECTTYPE', list, thing] as const), this.first)
    this.lists.set(key, list)
    return list
  }

  // ---- what is asked

  private compared(node: Node, what: string): { how: number; n: number } {
    if (node.is === 'number') return node.number === 0 ? { how: AT_MOST, n: 0 } : { how: AT_LEAST, n: numberIn(node, [-ENDS.counter, ENDS.counter], what, true) }
    const [, how, n] = /^(<=|>=|==|<|>|=)\s*(-?\d{1,7})$/.exec(node.is === 'text' ? node.text.trim() : '') ?? []
    return how !== undefined ? { how: HOW[how]!, n: Number(n) } : wrong(node.line, `${what} is a number, as 5, or "< 5", "<= 5", "= 5", "> 5"`)
  }
  /**
   * What is true for one turn, or can be asked once, is asked once for all: a flag says what one script has heard. So is what wants to be asked in each turn: who of a kind is in a place the original looks up anew only
   * when somebody goes in or out in the turn in which it is asked, and whoever asks now and then would never hear of him. `more`: behind the player.
   */
  private flagFor(kind: 'PLAYER_LOST_OBJECT_TYPE' | 'PLAYER_ACQUIRED_SCIENCE' | 'PLAYER_BUILT_UPGRADE' | 'PLAYER_TRIGGERED_SPECIAL_POWER' | 'PLAYER_HAS_COMPARISON_UNIT_TYPE_IN_TRIGGER_AREA', more: readonly (string | number)[], me: Whom): string {
    const mine = more.map(word => String(word).replace(`<${me} start>`, '<me start>')), key = [kind, ...mine].join(' '), flag = this.flags.get(key) ?? `Pack.f${this.flags.size + 1}`
    if (!this.flags.has(key)) {
      // What he has he keeps.
      const isKept = kind === 'PLAYER_ACQUIRED_SCIENCE' || kind === 'PLAYER_BUILT_UPGRADE'
      this.script(`${flag}.look.<me>`, 'player', 'again', [[[kind, 'player<me>', ...mine]]], [['SET_FLAG', `${flag}.<me>`, 1]], this.first, isKept ? [] : [['SET_FLAG', `${flag}.<me>`, 0]])
    }
    this.flags.set(key, flag)
    return `${flag}.<${me}>`
  }
  /** Of one word what it comes to: each of these clauses is enough. */
  private ask({ name, line, value }: Entry, me: Whom, names: ReadonlySet<string>): Clauses {
    const counter = this.counters.get(name)
    if (counter) {
      if (counter.isEach && me === null) wrong(line, `whose ${name}? For that the event says for: "each player"`)
      return eachOf(value).map(one => {
        const { how, n } = value.is === 'list' && one.is === 'number' ? { how: EQUAL, n: one.number } : this.compared(one, name)
        return [['COUNTER', this.counterOf(name, me), how, n]]
      })
    }
    if (name === 'happened') {
      const which = textIn(value, 'the name of an event'), at = this.events.find(event => event.name === which)
      if (!names.has(which)) wrong(line, `there is no event "${which}"${near(which, names)}`)
      if (!at) return wrong(line, `"${which}" has to stand before this event in the file`)
      if (at.me === 'me' && me === null) wrong(line, `"${which}" is there for each player, and this event is not`)
      return [[['FLAG', `${at.id}.done${at.me === 'me' ? `.<${me}>` : ''}`, 1]]]
    }
    if (name === 'gone') {
      const text = textIn(value, 'who is gone')
      // Who is still to come is not gone.
      if (this.isArmy(text)) return [[['PLAYER_ALL_DESTROYED', PACK_ARMY], [WAITING]]]
      return [[['PLAYER_HAS_OBJECT_COMPARISON', PACK_ARMY, EQUAL, 0, this.kindOf(line, text)]]]
    }
    if (!Object.hasOwn(ASKS, name)) return wrong(line, `nobody can ask for "${name}"${near(name, [...Object.keys(ASKS), ...this.counters.keys()])}. There are ${Object.keys(ASKS).join(', ')}${this.counters.size > 0 ? `, and the counters ${[...this.counters.keys()].join(', ')}` : ''}`)
    if (me === null) return wrong(line, `whose ${name}? For that the event says for: "each player"`)
    const his = sideOf(me), isSo = (what: string): boolean => (value.is === 'yes' ? value.yes : wrong(line, `${what} is true or false`))
    const named = (kind: Found['kind']): string => this.find(value.line, textIn(value, name)).find(found => found.kind === kind)?.name ?? wrong(line, `${(value as { text: string }).text} is no ${kind === 'Upgrade' ? 'upgrade' : kind === 'Science' ? 'choice of a general' : 'power'}`)
    switch (name as keyof typeof ASKS) {
      case 'has': {
        const all = value.is === 'group' ? value.all : eachOf(value).map((one): Entry => ({ name: textIn(one, 'a unit or a building'), line: one.line, value: { line: one.line, is: 'number', number: 1 } }))
        return [all.map(one => {
          const { how, n } = this.compared(one.value, one.name)
          return ['PLAYER_HAS_OBJECT_COMPARISON', his, how, Math.max(0, n), this.kindOf(one.line, one.name)]
        })]
      }
      case 'loses': return [[['FLAG', this.flagFor('PLAYER_LOST_OBJECT_TYPE', [this.kindOf(line, textIn(value, 'a unit or a building'))], me), 1]]]
      case 'money': {
        // The original asks the other way round: so many, compared with what he has.
        const { how, n } = this.compared(value, name)
        return [[['PLAYER_HAS_CREDITS', Math.max(0, n), { [LESS]: MORE, [AT_MOST]: AT_LEAST, [AT_LEAST]: AT_MOST, [MORE]: LESS }[how] ?? how, his]]]
      }
      case 'power': return [[[isSo(name) ? 'PLAYER_HAS_POWER' : 'PLAYER_HAS_NO_POWER', his]]]
      case 'buildings': return [[['PLAYER_HAS_N_OR_FEWER_FACTION_BUILDINGS', his, numberIn(value, [0, 1000], name, true)]]]
      case 'captured': case 'garrisoned': {
        const { how, n } = this.compared(value, name)
        return [[[name === 'captured' ? 'SKIRMISH_PLAYER_HAS_COMPARISON_CAPTURED_UNITS' : 'SKIRMISH_PLAYER_HAS_COMPARISON_GARRISONED', his, how, Math.min(1000, Math.max(0, n))]]]
      }
      case 'points': return [[['PLAYER_HAS_SCIENCEPURCHASEPOINTS', his, numberIn(value, [1, 1000], name, true)]]]
      case 'in': return [[isIn(his, this.areaOf(value, me))]]
      case 'outside': return [[isOut(his, this.areaOf(value, me))]]
      case 'alone': {
        const area = this.areaOf(value, me)
        return [[isIn(his, area), isOut('player<enemy>', area), isOut(PACK_ARMY, area)]]
      }
      case 'brings': {
        const all = groupIn(value, name), to = all.find(one => one.name === 'to')?.value ?? wrong(line, 'brings says what and to: "hill"'), area = this.areaOf(to, me)
        return [all.filter(one => one.name !== 'to').map(one => {
          const { how, n } = this.compared(one.value, one.name)
          return ['FLAG', this.flagFor('PLAYER_HAS_COMPARISON_UNIT_TYPE_IN_TRIGGER_AREA', [how, Math.min(1000, Math.max(0, n)), this.kindOf(one.line, one.name), area], me), 1]
        })]
      }
      case 'upgrade': return [[['FLAG', this.flagFor('PLAYER_BUILT_UPGRADE', [named('Upgrade')], me), 1]]]
      case 'science': return [[['FLAG', this.flagFor('PLAYER_ACQUIRED_SCIENCE', [named('Science')], me), 1]]]
      case 'fires': return [[['FLAG', this.flagFor('PLAYER_TRIGGERED_SPECIAL_POWER', [named('SpecialPower')], me), 1]]]
      case 'beaten': return isSo(name) ? [[['PLAYER_ALL_DESTROYED', his]]] : wrong(line, 'beaten: true')
      case 'last': return isSo(name) ? [[['PLAYER_ALL_DESTROYED', 'player<enemy>']]] : wrong(line, 'last: true')
      case 'dies': case 'enters': return wrong(line, `${name} stands in the when of an event, and alone or beside what has to hold then`)
    }
    return wrong(line, name)
  }
  /** All words of one { } together, of a list one of them */
  private asks(node: Node, me: Whom, names: ReadonlySet<string>, without: readonly string[] = []): Clauses {
    return eachOf(node).flatMap(one => groupIn(one, 'what is asked').filter(({ name }) => !without.includes(name)).reduce((all: Clauses, entry) => {
      const more = this.ask(entry, me, names), both = all.flatMap(a => more.map(b => [...a, ...b]))
      return both.length > 20 ? wrong(entry.line, 'too many ways in which this may hold') : both
    }, [[]]))
  }

  // ---- an event

  /** Whether something in it is about a player, when it does not say for whom it is */
  private isAboutPlayers(when: Node): boolean {
    return eachOf(when).some(one => one.is === 'group' && one.all.some(({ name }) => this.counters.get(name)?.isEach ?? (Object.hasOwn(ASKS, name) && !['dies', 'enters', 'gone', 'happened'].includes(name))))
  }
  private event(id: string, name: string, line: number, all: readonly Entry[], names: ReadonlySet<string>): void {
    const of = (word: string): Node | undefined => all.find(one => one.name === word)?.value
    for (const { name: word, line } of all) if (!Object.hasOwn(TIMES, word) && !Object.hasOwn(DOES, word) && !(OF_DEED as readonly string[]).includes(word)) wrong(line, `an event has no "${word}"${near(word, [...Object.keys(TIMES), ...Object.keys(DOES), ...OF_DEED])}`)
    const when = of('when') ?? of('if'), [at, every, after, again] = (['at', 'every', 'after', 'again'] as const).map(word => {
      // Beside a deed it can be a place.
      const node = word === 'at' && of('spawn') && !isSeconds(all) ? undefined : of(word)
      return node && numberIn(node, [word === 'at' ? 0 : word === 'after' ? 0.1 : 1, ENDS.seconds], `${word}, in seconds,`)
    }), times = of('times') && numberIn(of('times')!, [1, 10000], 'times', true)
    if (when === undefined && at === undefined && every === undefined) wrong(line, `"${name}" has to say at which second, every how many seconds or when it happens`)
    const isOfTeam = when?.is === 'group' && when.all.some(one => one.name === 'enters' || one.name === 'dies')
    const said = of('for'), whose = !said ? (when && !isOfTeam && this.isAboutPlayers(when) ? 'player' : '') : FOR_WHOM.get(textIn(said, 'for')) ?? wrong(said.line, 'for is "each player", "each human", "each computer" or "the game"')
    const me: Whom = whose === '' ? null : 'me', event: Event = { name, id, whose, me, isOfTeam, isDeath: isOfTeam && eachOf(when!).some(one => one.is === 'group' && one.all.some(({ name }) => name === 'dies')), isLater: after !== undefined, scripts: 0 }, own = me === 'me' ? '.<me>' : '', go = `${id}.go${own}`, clock = `${id}.clock${own}`
    this.events.push(event)
    const goes: Words = ['FLAG', go, 1], starts: Words[] = [['SET_FLAG', go, 1], ['SET_FLAG', `${id}.done${own}`, 1]]

    if (isOfTeam) {
      if (every !== undefined || at !== undefined) wrong(line, 'what hangs on a unit that dies or comes in has no every and no at')
      return this.ofTeam(event, when as Extract<Node, { is: 'group' }>, all, after, times, names)
    }
    const shows = of('shows') && this.text(textIn(of('shows')!, 'shows', ENDS.text), line), clockShown = (): Words[] => (shows ? [['DISPLAY_COUNTDOWN_TIMER', clock, `${shows}${me === 'me' ? ' to=<me>' : ''} n=${clock}`]] : [])
    if (shows && every === undefined && at === undefined) wrong(line, 'shows stands beside at or every')
    const held: Clauses = when ? this.asks(when, me, names) : [[]], clauses = (...more: Words[]): Clauses => held.map(clause => (more.length + clause.length === 0 ? [['CONDITION_TRUE']] : [...more, ...clause]))
    const count = times === undefined ? [] : [['COUNTER', `${id}.times${own}`, LESS, times] as const], counted: Words[] = times === undefined ? [] : [['INCREMENT_COUNTER', 1, `${id}.times${own}`]]
    // What is done goes by a flag: several scripts do it, and only they know of each other.
    const begins: Words[] = after === undefined ? starts : [['SET_TIMER', `${id}.after${own}`, turnsOf(after)]]
    if (at !== undefined || every !== undefined) this.script(this.nextScript(event), whose, 'once', [[['CONDITION_TRUE']]], [['SET_TIMER', clock, turnsOf(at ?? every!)], ...clockShown()])
    if (every !== undefined) {
      this.script(this.nextScript(event), whose, 'again', clauses(['TIMER_EXPIRED', clock], ...count), [...begins, ...counted])
      const isLast: Words[] = [['STOP_TIMER', clock], ...(shows ? [['HIDE_COUNTDOWN_TIMER', clock] as const] : [])]
      if (times !== undefined) this.script(this.nextScript(event), whose, 'again', [[['TIMER_EXPIRED', clock], ['COUNTER', `${id}.times${own}`, AT_LEAST, times]]], isLast)
      this.script(this.nextScript(event), whose, 'again', [[['TIMER_EXPIRED', clock]]], [['SET_TIMER', clock, turnsOf(every)], ...clockShown()])
    } else if (again !== undefined) {
      const pause = `${id}.pause${own}`
      this.script(this.nextScript(event), whose, 'once', at === undefined ? [[['CONDITION_TRUE']]] : [[['TIMER_EXPIRED', clock]]], [['SET_TIMER', pause, 1], ...(shows ? [['HIDE_COUNTDOWN_TIMER', clock] as const] : [])])
      this.script(this.nextScript(event), whose, 'again', clauses(['TIMER_EXPIRED', pause], ...count), [...begins, ...counted, ['SET_TIMER', pause, turnsOf(again)]])
    } else this.script(this.nextScript(event), whose, 'once', clauses(...(at === undefined ? [] : [['TIMER_EXPIRED', clock] as const])), [...begins, ...(shows ? [['HIDE_COUNTDOWN_TIMER', clock] as const] : [])])
    if (after !== undefined) this.script(this.nextScript(event), whose, 'again', [[['TIMER_EXPIRED', `${id}.after${own}`]]], [['STOP_TIMER', `${id}.after${own}`], ...starts])
    this.deeds(event, all, goes, names, (name, clauses, does, whose) => this.script(name, whose, 'again', clauses, does))
    this.script(this.nextScript(event), whose, 'again', [[goes]], [['SET_FLAG', go, 0]])
  }

  /** For each unit of the army that dies or comes into a place: all of it is called by the team of that one. */
  private ofTeam(event: Event, when: Extract<Node, { is: 'group' }>, all: readonly Entry[], after: number | undefined, times: number | undefined, names: ReadonlySet<string>): void {
    const { id, whose, me } = event, own = me === 'me' ? '.<me>' : ''
    const what = when.all.find(one => one.name === 'dies' || one.name === 'enters')!, who = when.all.find(one => one.name === 'who' || one.name === 'owner')
    if (who && !this.isArmy(textIn(who.value, 'who'))) {
      if (what.name === 'dies' || me === null) wrong(who.line, 'who is the army of the events, as "the dead". For what a player loses there is loses, for where he is in')
    }
    if (me !== null) wrong(what.line, `${what.name} happens to one of the army, and for the game: for stands with the deeds`)
    const any = what.name === 'enters' || (what.value.is === 'text' && ['any', 'anybody'].includes(what.value.text.toLowerCase()) ), kinds = any ? null : this.things(what.line, textIn(what.value, 'who dies')).map(found => found.name)
    const held = this.asks(when, me, names, ['dies', 'enters', 'who', 'owner']), go = `${id}.go`, goes: Words = ['FLAG', go, 1]
    /** In their order: what the team calls. Who is asked for as the killer is asked of each kind of team by its name. */
    const calls: ((team: string, number: number) => string)[] = []
    const call = (name: string, clauses: Clauses, does: readonly Words[], whose = '', isOfKiller = false): void => {
      if (!isOfKiller) this.script(name, whose, 'called', clauses, does)
      calls.push((team, number) => (isOfKiller ? this.script(name.replace(/(\.<me>)?$/, `k${number}$1`), whose, 'called', clauses.map(clause => [['TEAM_STATE_IS', team, DYING], ['TEAM_ATTACKED_BY_PLAYER', team, 'player<me>'], ...clause]), does) : name))
    }
    const starts: Words[] = [['SET_FLAG', go, 1], ['SET_FLAG', `${id}.done`, 1]], count: Words[] = times === undefined ? [] : [['COUNTER', `${id}.times`, LESS, times]]
    call(this.nextScript(event), held.map(clause => (clause.length + count.length === 0 ? [['CONDITION_TRUE']] : [...count, ...clause])), [...(after === undefined ? starts : [['SET_TIMER', `${id}.after`, turnsOf(after)] as const]), ...(times === undefined ? [] : [['INCREMENT_COUNTER', 1, `${id}.times`] as const])])
    const isIt = (deed: readonly Entry[]): boolean => deed.some(({ name, value }) => name === 'remove' && value.is === 'text' && value.text === 'it'), list = of(all, 'do'), isLater = after !== undefined
    const removes = isIt(all) || (list !== undefined && eachOf(list).some(deed => deed.is === 'group' && isIt(deed.all)))
    if (isLater) this.script(this.nextScript(event), whose, 'again', [[['TIMER_EXPIRED', `${id}.after`]]], [['STOP_TIMER', `${id}.after`], ...starts])
    this.deeds(event, all, goes, names, (name, clauses, does, whose, isOfKiller) => (isLater ? void this.script(name, whose, 'again', clauses, does) : call(name, clauses, does, whose, isOfKiller)))
    if (isLater) this.script(this.nextScript(event), '', 'again', [[goes]], [['SET_FLAG', go, 0]])
    else call(this.nextScript(event), [[goes]], [['SET_FLAG', go, 0]])
    if (removes && what.name === 'dies') wrong(what.line, 'who dies goes by himself: remove "it" is for who comes in')
    const area = what.name === 'enters' ? this.areaOf(what.value, null) : null
    // When all teams are known: also those of events that stand behind this one.
    this.later.push(() => {
      const its = this.teams.filter(({ isArmy, things }) => isArmy && (kinds === null || things.some(thing => kinds.includes(thing))))
      if (its.length === 0) wrong(what.line, kinds === null ? 'nobody belongs to the army: no event has spawn with owner: "the dead"' : `no event brings a ${(what.value as { text: string }).text} for the army. For what a player loses there is loses`)
      for (const [i, team] of its.entries()) {
        const names = calls.map(name => name(team.name, i + 1))
        if (area === null) team.calls.push(...names)
        else this.script(this.nextScript(event, null), '', 'again', [[['TEAM_ENTERED_AREA_PARTIALLY', team.name, area, ANY_SURFACE]]], [...names.map((name): Words => ['CALL_SUBROUTINE', name.replace('<me>', '<player>')]), ...(removes ? [['TEAM_DELETE', '<This Team>'] as const] : [])])
      }
    })
  }

  // ---- what is done

  private deeds(event: Event, all: readonly Entry[], goes: Words, names: ReadonlySet<string>, write: Write): void {
    const list = of(all, 'do'), beside = all.filter(({ name }) => Object.hasOwn(DOES, name))
    if (!list && beside.length === 0) wrong(all[0]?.line ?? 1, `"${event.name}" does nothing: do: [{ say: "..." }]`)
    // What stands beside `at` and `when` is a deed too. `for` and `if` are then the event's.
    const deeds = [...(beside.length > 0 ? [all.filter(({ name }) => Object.hasOwn(DOES, name) || (OF_DEED as readonly string[]).includes(name) && !['for', 'if', 'at'].includes(name) || (name === 'at' && !isSeconds(all)))] : []), ...(list ? eachOf(list).map(one => groupIn(one, 'a deed')) : [])]
    for (const deed of deeds) this.try(() => this.deed(event, deed, goes, names, write))
  }
  private deed(event: Event, deed: readonly Entry[], goes: Words, names: ReadonlySet<string>, write: Write): void {
    for (const { name, line } of deed) if (!Object.hasOwn(DOES, name) && !(OF_DEED as readonly string[]).includes(name)) wrong(line, `a deed has no "${name}"${near(name, [...Object.keys(DOES), ...OF_DEED])}`)
    const line = deed[0]?.line ?? 1, target = (['for', 'to', 'of'] as const).map(word => deed.find(one => one.name === word)).find(one => one !== undefined)
    let whose = event.whose, me = event.me, whom: Whom = me
    const isKiller = target?.value.is === 'text' && target.value.text.toLowerCase() === 'the killer', says = of(deed, 'say'), speaksOfKiller = says?.is === 'text' && says.text.includes('{killer}')
    const isOfKiller = isKiller || speaksOfKiller
    if (isOfKiller) {
      if (!event.isDeath || event.isLater) wrong(line, 'there is a killer only when somebody dies, and not any more after a while')
      // There is one script for each player, and only his who did it does something.
      ;[whose, me, whom] = ['player', 'me', isKiller ? 'me' : target ? this.whom(target.value, null) : 'player']
    } else if (target) {
      whom = this.whom(target.value, me)
      if (me === null && whom === 'player' && target.name === 'for') [whose, me, whom] = ['player', 'me', 'me']
    }
    const asked = of(deed, 'if'), held = asked ? this.asks(asked, me, names) : [[]], does: Words[] = []
    const script = (clause: readonly Words[], does: readonly Words[]): void => write(this.nextScript(event, me), held.map(other => [goes, ...clause, ...other]), does, whose, isOfKiller)
    const needs = (what: string): Exclude<Whom, null> => whom ?? wrong(line, `to whom? ${what} says to: "everybody", or the event for: "each player"`)
    for (const { name, line, value } of deed) {
      if (!Object.hasOwn(DOES, name)) continue
      switch (name as keyof typeof DOES) {
        case 'say': if (whom === 'army' && !isKiller) wrong(line, `nobody reads what is said to ${this.army!.name}`)
          does.push(['DISPLAY_TEXT', this.said(value, me, target && !speaksOfKiller && !isKiller && whom !== 'player' ? whom : isKiller ? 'me' : null)]); break
        case 'give': {
          const his = sideOf(needs(name))
          if (value.is === 'number') does.push(['PLAYER_GIVE_MONEY', his, numberIn(value, [0, 1000000], name, true)])
          else for (const one of groupIn(value, name)) does.push(...this.gift(one, his))
          break
        }
        case 'take': does.push(['PLAYER_GIVE_MONEY', sideOf(needs(name)), -numberIn(value, [0, 1000000], name, true)]); break
        case 'add': case 'set': for (const one of groupIn(value, name)) {
          const counter = this.counters.get(one.name) ?? wrong(one.line, `there is no counter "${one.name}"${near(one.name, this.counters.keys())}. counters: { ${one.name}: 0 } makes one`), n = numberIn(one.value, [-ENDS.counter, ENDS.counter], one.name, true)
          const its = counter.isEach ? needs(name) : me
          if (counter.isEach && its === 'army') wrong(one.line, `only players have ${one.name}, and not ${this.army!.name}`)
          does.push(name === 'add' ? ['INCREMENT_COUNTER', n, this.counterOf(one.name, its)] : ['SET_COUNTER', this.counterOf(one.name, its), n], ...this.showing(one.name, its))
        } break
        case 'win': case 'lose': {
          const all = value.is === 'text' && ['everybody', 'all'].includes(value.text.toLowerCase()), who = all ? null : value.is === 'yes' ? needs(name) : this.whom(value, me)
          if (all) does.push([name === 'win' ? 'VICTORY' : 'DEFEAT'])
          else if (name === 'lose') does.push(['PLAYER_KILL', sideOf(who)])
          else if (who !== 'me') wrong(line, 'win is "him", in an event for each player, or "everybody"')
          else {
            does.push(['PLAYER_KILL', 'player<enemy>'])
            // Who has no enemy but the army wins against that.
            write(this.nextScript(event, me), held.map(other => [goes, ...other]), [['VICTORY']], 'alone', isOfKiller)
          }
          break
        }
        case 'remove': {
          const what = textIn(value, name)
          if (what === 'it') { if (!event.isOfTeam) wrong(line, 'who is "it"? That is for who comes into a place') }
          else if (what === 'everything') does.push(['TEAM_DELETE', `<${whom === 'army' ? wrong(line, 'of a player') : needs(name)} team>`])
          else wrong(line, 'remove is "it" or "everything"')
          break
        }
        case 'reveal': {
          const his = sideOf(needs(name))
          if (value.is === 'text' && value.text === 'everything') does.push(['MAP_REVEAL_ALL', his])
          else does.push(['MAP_REVEAL_AT_WAYPOINT', `${this.spotsOf(value, me, 1, 10, null)} 1`, Math.round(of(deed, 'wide') ? numberIn(of(deed, 'wide')!, [10, 4000], 'wide') / 2 : Math.max(150, this.placeOf(value, me).half)), his])
          break
        }
        case 'may': for (const one of groupIn(value, name)) {
          const is = one.value.is === 'yes' ? one.value.yes : wrong(one.line, `${one.name} is true or false`), his = sideOf(needs(name))
          if (one.name === 'build') does.push([is ? 'PLAYER_ENABLE_BASE_CONSTRUCTION' : 'PLAYER_DISABLE_BASE_CONSTRUCTION', his])
          else if (one.name === 'train') does.push([is ? 'PLAYER_ENABLE_UNIT_CONSTRUCTION' : 'PLAYER_DISABLE_UNIT_CONSTRUCTION', his])
          else wrong(one.line, 'may says build and train')
        } break
        case 'sound': {
          const sound = textIn(value, name)
          if (!/^[\w.-]+$/.test(sound) || !(G.TheAudio?.findAudioEventInfo(sound) ?? true)) wrong(line, `the game has no sound "${sound}"`)
          does.push(['PLAY_SOUND_EFFECT', sound])
          break
        }
        case 'spawn': break
      }
    }
    if (does.length > 0) script([], does)
    const spawn = deed.find(one => one.name === 'spawn')
    if (spawn) this.spawn(event, deed, spawn, me, whom, whose, script)
  }
  private gift({ name, line, value }: Entry, his: string): Words[] {
    if (name === 'money') return [['PLAYER_GIVE_MONEY', his, numberIn(value, [0, 1000000], name, true)]]
    if (name === 'experience') return [['PLAYER_ADD_SKILLPOINTS', his, numberIn(value, [0, 100000], name, true)]]
    if (name !== 'upgrade' && name !== 'science') return wrong(line, `nobody can give "${name}": money, upgrade, science or experience`)
    return eachOf(value).map((one): Words => {
      const text = textIn(one, name), found = this.find(one.line, text).find(({ kind }) => kind === (name === 'upgrade' ? 'Upgrade' : 'Science')) ?? wrong(one.line, `${text} is no ${name === 'upgrade' ? 'upgrade' : 'choice of a general'}`)
      if (name === 'upgrade' && G.TheUpgradeCenter!.findUpgrade(found.name)!.getUpgradeType() !== UpgradeType.UPGRADE_TYPE_PLAYER) wrong(one.line, `${text} belongs to one unit, and not to a player`)
      return name === 'upgrade' ? ['PLAYER_RECEIVE_UPGRADE', his, found.name] : ['PLAYER_GRANT_SCIENCE', his, found.name]
    })
  }
  /** The label, and behind it what the page needs to fill in: whom it is for, and which counters stand in it. */
  private said(node: Node, me: Whom, to: Whom): string {
    const text = textIn(node, 'say', ENDS.text), words: string[] = []
    for (const [, word] of text.matchAll(/\{(\w+)\}/g)) {
      const counter = this.counters.get(word!)
      if ((word === 'player' || word === 'killer') && me !== null) words.push(`${word}=<${me}>`)
      else if (!counter) wrong(node.line, `{${word}} is no counter${word === 'player' ? ', and who is meant is known in an event with for: "each player"' : near(word!, this.counters.keys())}`)
      else if (counter.isEach && me === null) wrong(node.line, `whose {${word}}? For that the event says for: "each player"`)
      else words.push(`${word}=${this.counterOf(word!, me)}`)
    }
    return [this.text(text, node.line), ...(to === null ? [] : [`to=<${to}>`]), ...new Set(words)].join(' ')
  }

  private spawn(event: Event, deed: readonly Entry[], { line, value }: Entry, me: Whom, whom: Whom, whose: string, script: (clause: readonly Words[], does: readonly Words[]) => void): void {
    const name = textIn(value, 'spawn'), things = this.things(line, name), owner = of(deed, 'owner')
    const his: Whom = owner ? this.whom(owner, me) : whom ?? wrong(line, `whose ${name}? owner: "him", "everybody" or "the dead" says it, or for: "each player"`), isArmy = his === 'army'
    const at = of(deed, 'at') ?? wrong(line, `where? at: "his start", "in front of his base", "middle", or one of places`), apart = of(deed, 'apart') && numberIn(of(deed, 'apart')!, [0.1, 60], 'apart')
    const most = of(deed, 'most') ? numberIn(of(deed, 'most')!, [1, ENDS.most], 'most', true) : 200, { first, times, counter } = this.growing(of(deed, 'count'), me)
    const size = Math.max(...things.map(({ name }) => G.TheThingFactory!.findTemplate(name, false)!.getTemplateGeometryInfo().getMajorRadius())), id = `${event.id}.t${++event.scripts}`, known = things.map(found => found.name)
    // Somebody else's: one kind of team for each player, by his number
    const team = `${id}${isArmy ? '' : `.<${his}>`}`, born: Words[] = [], goes = of(deed, 'go'), [attack, guard] = [of(deed, 'attack'), of(deed, 'guard')]
    if ([goes, attack, guard].filter(Boolean).length > 1) wrong(line, 'one of go, attack and guard')
    // Everybody who gets some goes where his own places are.
    const its: Whom = isArmy ? me : 'me'
    if (attack) born.push(['TEAM_ATTACK_AREA', '<This Team>', this.areaOf(attack, its)])
    if (guard) born.push(['TEAM_GUARD_AREA', '<This Team>', this.areaOf(guard, its)])
    const way = goes?.is === 'text' ? this.ways.get(goes.text) : undefined
    const isForEver = goes?.is === 'text' && goes.text === 'hunt for ever'
    if (isForEver || goes?.is === 'text' && goes.text === 'hunt') born.push(['TEAM_HUNT', '<This Team>'])
    else if (way) born.push(['TEAM_FOLLOW_WAYPOINTS', '<This Team>', this.made('way', way.path.join(' '), false, null, () => [...way.path]), 0])
    else if (goes) born.push(['MOVE_TEAM_TO', '<This Team>', `${this.spotsOf(goes, its, 1, 10, null)} 1`])
    // Some of the army go for one player's base and some for another's: then each hears it where he is made, and not from his kind of team.
    const ordersHere = isArmy && born.some(words => words.some(word => String(word).includes('<me'))) ? born.map(([name, , ...more]): Words => [name, team, ...more]) : []
    const teamWhose = isArmy ? '' : 'player', suffix = isArmy ? '' : '.<me>', own = me === 'me' ? '.<me>' : ''
    const waiting = apart === undefined ? null : `${id}.left${own}`
    this.teams.push({
      name: `${id}${suffix}`, whose: teamWhose, isArmy, things: known, calls: [], waiting: isArmy ? waiting : null,
      born: born.length > 0 && ordersHere.length === 0 ? this.script(`${id}.born${suffix}`, teamWhose, 'called', [[['CONDITION_TRUE']]], born) : '', idle: isForEver || isArmy && !guard ? this.idle() : '',
    })

    const room: Words = ['PLAYER_HAS_OBJECT_COMPARISON', sideOf(his), LESS, isArmy && me === 'me' ? `${most}*<players>` : most, this.kindOf(line, name)]
    const highest = Math.min(ENDS.count, most), wide = of(deed, 'wide'), count = (w: number): number => Math.max(0, Math.min(highest, first + times * w))
    const rows = of(deed, 'rows'), isInRows = rows !== undefined && (rows.is === 'yes' ? rows.yes : wrong(rows.line, 'rows is true or false'))
    const spots = this.spotsOf(at, isArmy ? me : his, apart !== undefined ? 10 : counter === null ? count(0) : highest, size, wide ? numberIn(wide, [10, 4000], 'wide') / 2 : null, isInRows)
    /** What comes for each height of the counter beside what came for the one below it */
    const steps = function* (): Generator<[clause: Words[], from: number, to: number]> {
      let has = count(0)
      if (has > 0) yield [[], 0, has]
      if (counter !== null) for (let w = 1; has < highest; w++) {
        if (count(w) > has) yield [[['COUNTER', counter, AT_LEAST, w]], has, count(w)]
        has = count(w)
      }
    }
    if (apart === undefined) {
      this.atOnce += counter === null ? count(0) : highest
      for (const [clause, from, to] of steps()) script([room, ...clause], Array.from({ length: to - from }, (_, i): Words[] => [['CREATE_REINFORCEMENT_TEAM', team, `${spots} ${from + i + 1}`], ...ordersHere]).flat())
      return
    }
    // One after the other: a counter has how many are still to come.
    const left = waiting!, clock = `${id}.next${own}`, spot = `${id}.spot${own}`
    script([], [['SET_TIMER', clock, 1]])
    for (const [clause, from, to] of steps()) script(clause, [['INCREMENT_COUNTER', to - from, left]])
    for (let i = 1; i <= SPOTS; i++) {
      this.script(`${id}.next${i}${own}`, whose, 'again', [[['TIMER_EXPIRED', clock], ['COUNTER', left, MORE, 0], room, ['COUNTER', spot, EQUAL, i - 1]]],
        [['CREATE_REINFORCEMENT_TEAM', team, `${spots} ${i}`], ...ordersHere, ['SET_TIMER', clock, turnsOf(apart)], ['INCREMENT_COUNTER', -1, left], i === SPOTS ? ['SET_COUNTER', spot, 0] : ['INCREMENT_COUNTER', 1, spot]])
    }
  }
  /** "3 + 2 * night": so many, and so many more for each that the counter has */
  private growing(node: Node | undefined, me: Whom): { first: number; times: number; counter: string | null } {
    if (!node) return { first: 1, times: 0, counter: null }
    if (node.is === 'number') return { first: numberIn(node, [1, ENDS.count], 'count', true), times: 0, counter: null }
    const text = node.is === 'text' ? node.text.replaceAll(/\s/g, '') : ''
    const [, a, times1, name1, , times2, name2, b] = /^(?:(-?\d{1,3})\+)?(?:(\d{1,3})\*)?([A-Za-z]\w*)$|^()(?:(\d{1,3})\*)?([A-Za-z]\w*)([+-]\d{1,3})$/.exec(text) ?? [], name = name1 ?? name2
    if (name === undefined) return wrong(node.line, 'count is a number, or one that grows: "3 + 2 * night", with the name of a counter')
    const counter = this.counters.get(name) ?? wrong(node.line, `there is no counter "${name}"${near(name, this.counters.keys())}`)
    if (counter.isEach && me === null) wrong(node.line, `whose ${name}? For that the event says for: "each player"`)
    const times = Number(times1 ?? times2 ?? 1)
    return times < 1 ? wrong(node.line, 'then it does not grow') : { first: Number(a ?? b ?? 0), times, counter: this.counterOf(name, me) }
  }
  /** Who belongs to the army and has nothing to do looks for somebody. */
  private idle(): string {
    if (!this.hasIdle) this.script('Pack.idle', '', 'called', [[['CONDITION_TRUE']]], [['TEAM_HUNT', '<This Team>']], this.first)
    this.hasIdle = true
    return 'Pack.idle'
  }
  private hasIdle = false
}
const of = (all: readonly Entry[], name: string): Node | undefined => all.find(one => one.name === name)?.value
/** Beside a deed `at` can be a second or a place. */
const isSeconds = (all: readonly Entry[]): boolean => of(all, 'at')?.is === 'number'

/** The lines for the list, of all files of events together. `find`: what a name of the game means. Every mistake goes to `tell`. */
export function compileEvents(files: readonly (readonly Entry[])[], find: (line: number, name: string) => readonly Found[], tell: (mistake: Mistake) => void): Change[] {
  return new Compiler(find, tell).compile(files)
}
