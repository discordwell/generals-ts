// A balance set as a form shows it: who of a side there is, and of one of them each number with the game's own beside it. It is worked out of the text each time and keeps nothing. What somebody does in the form goes into the text again (strokes.ts).

import { applyChanges, type CommandButton, G, GUICommandType, type Image, KindOfType, readChanges, type ThingTemplate, withRulesOfFiles } from '../engine/all.ts'
import { isNew } from './births.ts'
import type { Cell } from './cells.ts'
import type { Compiled, InPack, Word } from './compile.ts'
import { BLOCKS, SLOTS } from './fields.ts'
import { type Entry, readJson5 } from './json5.ts'
import { cellsOfFound, type Found, Names, simple } from './names.ts'
import { FILE_IN_SET } from './pack.ts'
import { isEmpty, type Path } from './pen.ts'
import type { Place, Spoken } from './strokes.ts'

export type Sort = 'new' | 'unit' | 'building' | 'upgrade' | 'point' | 'power'
export interface Choice {
  price: number
  kind: Found['kind']
  name: string
  title: string
  sort: Sort
  /** The name of its picture in the game, '' without one */
  picture: string
  /** The set says something of it. */
  isChanged: boolean
}
/** A number that stands in the text as it stands here */
export interface Shown extends Place {
  name: string
  says: string
  unit: string
  isWhole: boolean
  least: number
  most: number
  /** The game's own, or of a new thing that of whom it is a copy. null: there is none */
  own: readonly number[] | null
  now: readonly number[]
}
export interface Part { title: string; /** What people look for first */ isFirst: boolean; numbers: Shown[] }
export interface Chosen {
  kind: Found['kind']
  name: string
  title: string
  picture: string
  sort: Sort
  /** Who builds or trains it */
  maker: string
  /** Who else has one of this name: then somebody can mean all of them, or this side's alone. */
  hasOthers: boolean
  isForAll: boolean
  parts: Part[]
  isBanned: boolean
  /** So many at once. null: any number. undefined: nobody counts such things. */
  most: number | null | undefined
  spoken: Spoken
}
export interface Form {
  /** As long as something is wrong with the text nobody knows its numbers. */
  mistake: Word | null
  choices: Choice[]
  chosen: Chosen | null
  /** Who of that side can shoot */
  foes: Choice[]
}
/** `title`: one of this name, when nobody is called `name` inside: the same one of another side, or one that is new */
export interface Wish { side: string; kind: Found['kind'] | null; name: string; title?: string; isForAll: boolean; /** The side whose units he wants to fight against */ foes?: string }

const FIRST = new Set(['price', 'time', 'health', 'speed', 'sight', 'power', 'rank', 'recharge', 'damage', 'reload', 'range'])
const { GUI_COMMAND_SPECIAL_POWER } = GUICommandType
const keyOf = ({ kind, name }: Pick<Found, 'kind' | 'name'>): string => `${kind} ${name}`
const templateOf = (name: string): ThingTemplate => G.TheThingFactory!.findTemplate(name, false)!.getFinalOverride()

/** What a side can have: whom it builds, what those buy and do, and what its general chooses for his points */
function choicesOf(names: Names, side: string, changed: ReadonlySet<string>, fresh: readonly Found[]): (Choice & { found: Found })[] {
  const all = new Map<string, Choice & { found: Found }>(), known = new Map(names.all().map(found => [keyOf(found), found]))
  const add = (found: Found | undefined, sort: Sort, picture: Image | null): void => {
    // One who comes in several forms is one for people.
    const key = found && `${found.kind} ${simple(found.title)}`
    if (key && !all.has(key)) all.set(key, { kind: found.kind, name: found.name, title: found.title, price: found.kind === 'Object' ? templateOf(found.name).m_buildCost : 0, sort, picture: picture?.getName() ?? '', isChanged: changed.has(keyOf(found)), found })
  }
  const things = names.ofSide(side), buttons = new Set<CommandButton>()
  for (const found of [...things, ...fresh.filter(found => found.side === side && !things.some(it => it.name === found.name))]) {
    const thing = templateOf(found.name)
    add(found, found.name.startsWith('Pack_') ? 'new' : thing.isKindOf(KindOfType.KINDOF_STRUCTURE) ? 'building' : 'unit', thing.getButtonImage() ?? thing.getSelectedPortraitImage())
    for (const button of names.buttonsOf(thing)) buttons.add(button)
  }
  for (const button of buttons) {
    const upgrade = button.getUpgradeTemplate(), power = button.getSpecialPowerTemplate()
    if (upgrade) add(known.get(`Upgrade ${upgrade.getUpgradeName()}`), 'upgrade', upgrade.getButtonImage() ?? button.getButtonImage())
    if (power && button.getCommandType() === GUI_COMMAND_SPECIAL_POWER) add(known.get(`SpecialPower ${power.getName()}`), 'power', button.getButtonImage())
  }
  const general = G.ThePlayerTemplateStore!.m_playerTemplates.find(it => it.getSide() === side)
  for (const bar of general ? [general.getPurchaseScienceCommandSetRank1(), general.getPurchaseScienceCommandSetRank3(), general.getPurchaseScienceCommandSetRank8()] : []) {
    for (const button of G.TheControlBar!.findCommandSet(bar)?.getFinalOverride().m_command ?? []) for (const science of button?.getScienceVec() ?? []) add(known.get(`Science ${G.TheScienceStore!.getInternalNameForScience(science)}`), 'point', button!.getButtonImage())
  }
  return [...all.values()]
}

/** Who of its side has the button for it, a building first */
function makerOf(names: Names, { name, side }: Found): string {
  const all = names.ofSide(side).filter(found => names.buttonsOf(templateOf(found.name)).some(button => button.getThingTemplate()?.getName() === name))
  return (all.find(found => templateOf(found.name).isKindOf(KindOfType.KINDOF_STRUCTURE)) ?? all[0])?.title ?? ''
}

/** The entries of a text, also of one that has files as groups in it, each with its path */
function* entriesOf(text: string): Generator<{ path: Path; entry: Entry }> {
  const all = readJson5(text)
  if (all.is !== 'group') return
  for (const entry of all.all) {
    if (!FILE_IN_SET.test(entry.name) || entry.value.is !== 'group') yield { path: [entry.name], entry }
    else if (!/(^|:)events\//.test(entry.name)) for (const one of entry.value.all) yield { path: [entry.name, one.name], entry: one }
  }
}
const textIn = ({ value }: Entry): string => (value.is === 'text' ? value.text : '')

function spokenOf(text: string, names: Names, found: Found, isForAll: boolean): Spoken & { hasOthers: boolean } {
  const isOurs = found.name.startsWith('Pack_'), title = simple(found.title), meant = (name: string): Found[] => (known => (typeof known === 'string' ? [] : known))(names.find(name))
  const keys = (all: readonly Found[]): Set<string> => new Set(all.map(keyOf)), own = keyOf(found)
  const titled = keys(meant(found.title)), his = `${names.titleOfSide(found.side)}: ${found.title}`, alone = found.side === '' ? new Set<string>() : keys(meant(his)), hasOthers = !isOurs && alone.has(own) && titled.size > alone.size
  const isOfPoints = found.kind === 'Science' && [...titled].some(key => !key.startsWith('Science '))
  const [name, all] = isOurs ? [found.title, titled] : isOfPoints ? [found.name, new Set([own])] : hasOthers && !isForAll ? [his, alone] : titled.has(own) ? [found.title, titled] : [found.name, new Set([own])]
  let into: Path | null = null, files: Path = []
  const same: Path[] = [], wider: { path: Path; isBehind: boolean }[] = [], bans: Spoken['bans'][number][] = [], limits: Path[] = []
  for (const { path, entry } of isEmpty(text) ? [] : entriesOf(text)) {
    if (path.length > 1) files = path.slice(0, -1)
    const isIts = (name: string): boolean => keys(meant(name)).has(own)
    if (entry.name === 'ban' && entry.value.is === 'list') {
      for (const one of entry.value.all) if (one.is === 'text' && isIts(one.text)) {
        const others = meant(one.text).filter(other => !all.has(keyOf(other))), sides = simple(one.text) === title
        bans.push({ path, name: one.text, rest: [...new Set(others.map(other => (sides && other.side !== '' ? `${names.titleOfSide(other.side)}: ${other.title}` : other.title)))] })
      }
    } else if (entry.name === 'limit' && entry.value.is === 'group') {
      for (const one of entry.value.all) if (isIts(one.name)) limits.push([...path, one.name])
    } else if (entry.value.is === 'group') {
      if (isNew(entry) !== isOurs) continue
      const means = isOurs ? (simple(textIn(entry.value.all.find(it => it.name === 'name') ?? entry) || entry.name) === title ? all : new Set<string>()) : keys(meant(entry.name))
      if (!means.has(own) && ![...means].some(it => all.has(it))) continue
      const isWithin = [...means].every(it => all.has(it))
      if (means.has(own) && entry.value.all.some(it => it.name === 'atOnce')) limits.push([...path, 'atOnce'])
      if (!isWithin) wider.push({ path, isBehind: into !== null })
      else if (means.size < all.size) same.push(path)
      else {
        if (into) same.push(into)
        into = path
        for (const other of wider) other.isBehind = false
      }
    }
  }
  return { into: into ?? [...files, name], same, wider, name, bans, limits, hasOthers }
}

/** Two of a kind in the order of people: his first weapon, his second one */
const WEAPONS = ['Weapon', 'Second weapon', 'Third weapon']
function partsOf(cells: readonly Cell[], own: readonly Cell[] | null, hasOneWeapon: boolean): Part[] {
  const parts = new Map<string, Part>(), more: Part = { title: 'More numbers', isFirst: false, numbers: [] }, armor: Part = { title: 'How much of a hit gets through', isFirst: false, numbers: [] }, seen = new Set<string>()
  for (const { path, field, now, isLater } of cells) {
    if (isLater || seen.has(path)) continue // What comes with an upgrade goes along.
    seen.add(path)
    const [group, name] = path.includes('.') ? path.split('.') as [string, string] : ['', path], slot = (SLOTS as readonly string[]).indexOf(group), block = BLOCKS.find(block => block.name === group.replace(/\d+$/, ''))
    const place: Place = slot >= 0 && hasOneWeapon ? { path: [name], alike: [[group, name]], over: [] } : { path: group === '' ? [name] : [group, name], alike: [], over: slot >= 0 ? [[name]] : group === 'armor' ? [[group, 'all']] : [] }
    const { form } = field.places[0] ?? { form: 'whole' }, isFirst = block !== undefined || FIRST.has(name) && !(name === 'power' && now[0] === 0), title = slot >= 0 ? WEAPONS[slot]! : block?.says ?? ''
    const number: Shown = { ...place, name, says: field.says, unit: field.unit, isWhole: form === 'whole', least: field.least, most: field.most, own: own?.find(cell => cell.path === path && !cell.isLater)?.now ?? null, now }
    if (group === 'armor') armor.numbers.push(number)
    else if (!isFirst) more.numbers.push(slot > 0 ? { ...number, name: `${name}, ${title.toLowerCase()}` } : number)
    else {
      const part = parts.get(title) ?? { title, isFirst: true, numbers: [] }
      parts.set(title, part)
      part.numbers.push(number)
    }
  }
  return [...parts.values(), more, armor].filter(({ numbers }) => numbers.length > 0)
}

/** `compiled`: what compile has made of this text. `ofPack`: what the author of a pack means by his names */
export const formOf = (text: string, compiled: Pick<Compiled, 'list' | 'mistakes'>, wish: Wish, ofPack?: InPack['names']): Form => withRulesOfFiles(() => form(text, compiled, wish, ofPack))
function form(text: string, { list, mistakes }: Pick<Compiled, 'list' | 'mistakes'>, { side, kind, name: inner, title, isForAll, foes: foe }: Wish, ofPack?: InPack['names']): Form {
  if (mistakes.length > 0 && !isEmpty(text)) return { mistake: mistakes[0]!, choices: [], chosen: null, foes: [] }
  const changes = list === '' ? [] : readChanges(list)!.all, usual = new Names(ofPack), before = new Map(usual.all().map(found => [keyOf(found), found]))
  const changed = new Set(changes.flatMap(change => ('thing' in change ? [`Object ${change.thing}`] : change.does === '=' || change.does === '-' || change.does === '+' ? [`${change.kind} ${change.name}`] : change.does === '<' ? change.things.map(name => `Object ${name}`) : [])))
  /** Of a new thing the numbers of whom it is a copy, who may be a new one himself */
  const like = (name: string): string => (it => (it ? like(it.like) : name))(changes.find(change => change.does === '+' && change.kind === 'Object' && change.name === name) as { like: string } | undefined)
  let choices: (Choice & { found: Found })[], foes: (Choice & { found: Found })[], picked: (Omit<Chosen, 'parts'> & { cells: Cell[]; hasOneWeapon: boolean }) | null = null
  try {
    if (list !== '') applyChanges(list)
    const names = new Names(ofPack)
    // One that nobody builds is there by its inner name alone.
    const fresh = changes.flatMap(change => (change.does === '+' && change.kind === 'Object' && change.name.startsWith('Pack_') ? names.find(change.name) as Found[] : []))
    choices = choicesOf(names, side, changed, fresh)
    foes = foe === undefined ? [] : choicesOf(names, foe, changed, fresh).filter(({ sort, found }) => (sort === 'unit' || sort === 'new') && names.cellsOf(found).some(({ path }) => path.endsWith('.damage')))
    const choice = choices.find(it => it.kind === kind && it.name === inner) ?? choices.findLast(it => it.kind === kind && simple(it.title) === simple(title ?? ''))
    if (choice) {
      const { found } = choice, { hasOthers, ...spoken } = spokenOf(text, names, found, isForAll), meant = names.find(spoken.name), all = typeof meant === 'string' ? [found] : meant
      const most = changes.flatMap(change => (change.does === '<' && change.things.includes(found.name) ? [change.most] : []))
      picked = {
        kind: found.kind, name: found.name, title: found.title, picture: choice.picture, sort: choice.sort, maker: found.kind === 'Object' ? makerOf(names, found) : '', hasOthers, isForAll: !hasOthers || isForAll, spoken,
        isBanned: changes.some(change => change.does === '-' && change.kind === found.kind && change.name === found.name), most: found.kind === 'Object' ? most.length > 0 ? Math.min(...most) : null : undefined,
        // Of several that one entry means one may have more weapons than the other.
        cells: names.cellsOf(found), hasOneWeapon: all.every(it => new Set(cellsOfFound(it).flatMap(({ path, isLater }) => (isLater ? [] : SLOTS.filter(slot => path.startsWith(`${slot}.`))))).size <= 1),
      }
    }
  } finally {
    if (list !== '') applyChanges('')
  }
  const plain = (all: readonly (Choice & { found: Found })[]): Choice[] => all.map(({ found, ...choice }) => choice), both = { mistake: null, choices: plain(choices), foes: plain(foes) }
  if (!picked) return { ...both, chosen: null }
  const { cells, hasOneWeapon, ...chosen } = picked, old = before.get(`${chosen.kind} ${like(chosen.name)}`)
  return { ...both, chosen: { ...chosen, parts: partsOf(cells, old ? usual.cellsOf(old) : null, hasOneWeapon) } }
}
