// Ours and not translated: what the players of a game have chosen over the files and the map: other numbers, new things, bans and limits. docs/balance.md says how somebody writes it, and how it becomes the plain list that stands
// here. Names, languages and shares are settled by then, so this engine and the one in Rust (rust/rules/src/changes.rs) only do what it says, one line after the other. All of it is taken back when the game is over.

import {
  ArmorTemplate, G, type Image, INI, INILoadType, LocomotorTemplate, ModuleType, type ModuleData, type MultiIniFieldParse, NAMEKEY, type NameKeyType, type ScienceType, SpecialPowerTemplate, type ThingTemplate, type UpgradeTemplate, scienceFieldParse, armorFieldParse,
  forgetKinds, EVENT_WORDS, type EventLine, Events, isEventWord,
} from './all.ts'
import { PACK_ADDRESS, type PackMark } from './packmark.ts'
import { noEvents } from '../packs/deeds.ts'
import { tidy } from '../packs/words.ts'

export const KINDS = ['Object', 'Weapon', 'Armor', 'Locomotor', 'SpecialPower', 'Upgrade', 'Science', 'CommandButton', 'CommandSet'] as const
/** What has numbers of its own, by the word with which its block begins in a file */
export type Kind = (typeof KINDS)[number]

export type Change =
  /** As if the line `field = value` stood in the block of this name. So a value is what the files have there: milliseconds, percent, names. `module`: of an object its module by its tag, '' for what stands in its own block. */
  | { does: '='; kind: Kind; name: string; module: string; field: string; value: string }
  /** A new one, which begins as a copy of one that is there */
  | { does: '+'; kind: Kind; name: string; like: string }
  /** One more module for a thing. Its numbers are at first those of its class, or those that the module `old` of the thing `from` has. */
  | { does: '#'; thing: string; class: string; tag: string; from?: string; old?: string }
  /** This thing has another weapon, armor or locomotor wherever it had the old one. */
  | { does: '>'; kind: Kind; thing: string; old: string; new: string }
  /** What a label says */
  | { does: "'"; label: string; text: string }
  /** Nobody makes, buys or fires it. */
  | { does: '-'; kind: Kind; name: string }
  /** So many of these together a player may have at once. */
  | { does: '<'; most: number; things: readonly string[] }
  /** What is seen or heard of it is a file of the pack (docs/packs.md). No state goes by it: it is for the client alone, `Looks`. */
  | { does: '^'; kind: Kind; name: string; what: string; file: string }
  /** Places, kinds of teams and scripts: events.ts */
  | EventLine

export interface Changes {
  name: string
  version: string
  all: readonly Change[]
  /** What its author has written. It is for people. */
  text: string
  pack?: PackMark | null
}

/** The first word of a list: another form gets another number. */
const FORM = 'B1'
/** What a set can have at most, also one that comes from somebody else. */
export const MOST = { text: 0x10000, list: 0x40000, changes: 5000, name: 60 } as const

const utf8 = new TextEncoder()
/** Stands in the settings of a game behind its slots, so nothing of it means something there or here. */
const plain = (part: string): string => [...utf8.encode(part)].map(c => (/[\w .+/=,()<>&!?-]/.test(String.fromCharCode(c)) && c < 0x80 ? String.fromCharCode(c) : `%${c.toString(16).toUpperCase().padStart(2, '0')}`)).join('')
function again(part: string): string | null {
  // In the settings of a game : and ; would be the end of it, so what is read here would not be what is played: writeChanges writes them in the other form.
  if (/%(?![\dA-F]{2})|[^\x20-\x7e]|[:;]/.test(part)) return null
  try {
    return decodeURIComponent(part)
  } catch {
    return null // No UTF-8
  }
}
const wordsOf = (change: Change): string[] => {
  switch (change.does) {
    case '=': return [change.kind, change.name, change.module, change.field, change.value]
    case '+': return [change.kind, change.name, change.like]
    case '#': return [change.thing, change.class, change.tag, ...(change.from === undefined ? [] : [change.from, change.old!])]
    case '>': return [change.kind, change.thing, change.old, change.new]
    case "'": return [change.label, change.text]
    case '-': return [change.kind, change.name]
    case '<': return [String(change.most), ...change.things]
    case '^': return [change.kind, change.name, change.what, change.file]
    default: return [...change.words]
  }
}
/** As the settings of a game, recordings, saved games and rooms say it, in one line of ASCII. */
export const writeChanges = ({ name, version, all, text, pack }: Changes): string =>
  [[FORM, name, version], ...(pack ? [['@', pack.address, pack.version, pack.sum]] : []), ...(text === '' ? [] : [['~', text]]), ...all.map(change => [change.does, ...wordsOf(change)])].map(words => words.map(plain).join('*')).join('|')

/** null when it is none that this program knows: such a game cannot be played here. Whether what it says can be is another question: `mayBe` in src/packs/check.ts. */
export function readChanges(list: string): Changes | null {
  if (list.length > MOST.list) return null
  const lines = list.split('|').map(line => line.split('*').map(again)), [form, name, version, ...more] = lines.shift()!
  if (form !== FORM || name == null || version == null || more.length > 0 || name.length > MOST.name || version.length > MOST.name || lines.length > MOST.changes + 1) return null
  const all: Change[] = []
  let text = '', pack: PackMark | null = null
  for (const [does, ...words] of lines as string[][]) {
    if (words.some(word => word === null)) return null
    if (isEventWord(does!)) {
      const [least, most] = EVENT_WORDS[does]
      if (words.length < least || words.length > most) return null
      all.push({ does, words })
      continue
    }
    const [a = '', b = '', c = '', d = '', e = ''] = words, kind = a as Kind
    const count = { '=': 5, '+': 3, '#': words.length === 5 ? 5 : 3, '>': 4, "'": 2, '-': 2, '~': 1, '^': 4, '@': 3 }[does!]
    if (does !== '<' && words.length !== count) return null
    if (['=', '+', '>', '-', '^'].includes(does!) && !KINDS.includes(kind)) return null
    if (does === '=') all.push({ does, kind, name: b, module: c, field: d, value: e })
    else if (does === '+') all.push({ does, kind, name: b, like: c })
    else if (does === '#') all.push({ does, thing: a, class: b, tag: c, ...(words.length === 5 ? { from: d, old: e } : {}) })
    else if (does === '>') all.push({ does, kind, thing: b, old: c, new: d })
    else if (does === "'") all.push({ does, label: a, text: b })
    else if (does === '-') all.push({ does, kind, name: b })
    else if (does === '^') all.push({ does, kind, name: b, what: c, file: d })
    else if (does === '~') text = a
    else if (does === '@' && (a === '' || PACK_ADDRESS.test(a)) && /^[\da-f]{64}$/.test(c) && b.length <= MOST.name) pack = { address: a, version: b, sum: c }
    else if (does === '<' && /^\d{1,4}$/.test(a) && words.length > 1) all.push({ does, most: Number(a), things: words.slice(1) })
    else return null
  }
  return { name, version, all, text, pack }
}

/** So that two sets of one name can be told apart: sixteen letters that follow from all that is in it. */
export function signOf(list: string): string {
  let a = 0xdeadbeef, b = 0x41c6ce57
  for (let i = 0; i < list.length; i++) {
    a = Math.imul(a ^ list.charCodeAt(i), 2654435761)
    b = Math.imul(b ^ list.charCodeAt(i), 1597334677)
  }
  const mixed = [Math.imul(a ^ a >>> 16, 2246822507) ^ Math.imul(b ^ b >>> 13, 3266489909), Math.imul(b ^ b >>> 16, 2246822507) ^ Math.imul(a ^ a >>> 13, 3266489909)]
  return mixed.map(part => (part >>> 0).toString(16).padStart(8, '0')).join('')
}
/** What a room says of it: its sign and its name. '' for none */
export const wordOfList = (list: string): string => (list === '' ? '' : `${signOf(list)} ${readChanges(list)?.name ?? ''}`)
/** As people read that, also of a room whose host writes there what he likes */
export const nameOfWord = (word: string): string => tidy(word.slice(17))

/** What nobody may have, and of what nobody may have more, in the game that runs: forbidden.ts asks. The things are the last overrides. */
export const Bans = {
  on: false,
  things: new Set<ThingTemplate>(),
  upgrades: new Set<UpgradeTemplate>(),
  powers: new Set<SpecialPowerTemplate>(),
  sciences: new Set<ScienceType>(),
  limits: [] as { most: number; things: ReadonlySet<ThingTemplate> }[],
}
const noBans = (): void => void Object.assign(Bans, { on: false, things: new Set(), upgrades: new Set(), powers: new Set(), sciences: new Set(), limits: [] })

/** The list of the game that runs, or '' */
export const InForce = { list: '' }
let undo: (() => void)[] = []
/** Things that have weapons, armor and modules for themselves already */
let own = new Set<ThingTemplate>()

/** What it holds now it holds again when the game is over. What is read into it meanwhile goes into lists of its own. */
function keep(it: object): void {
  const old = { ...it }
  for (const [name, value] of Object.entries(it)) {
    if (Array.isArray(value)) Object.assign(it, { [name]: [...value] })
    else if (value instanceof Map) Object.assign(it, { [name]: new Map(value) })
  }
  undo.push(() => void Object.assign(it, old))
}
function found<T>(it: T | null | undefined, name: string): T {
  if (it === null || it === undefined) throw new Error(`INI_INVALID_DATA: there is none of this name: ${name}`)
  return it
}
const isFree = (it: unknown, name: string): void => { if (it) throw new Error(`INI_INVALID_DATA: there is one already: ${name}`) }

/**
 * What the client shows and plays of a pack: src/packs/looks.ts fills it. Without it, and where a file is of no use, the game's own stay, so that everybody can play with everybody.
 * No state of a game goes by any of this, and it makes no name key: whoever has the files counts as far as whoever has not.
 */
export const Looks = {
  /** Gives the way back. */
  put: null as ((look: Extract<Change, { does: '^' }>, pack: PackMark | null) => (() => void) | null) | null,
  /** By the names of things: the sounds that a file of the pack takes the place of, each with the other one */
  sounds: new Map<string, Map<string, string>>(),
  /** What is heard when somebody of this name dies */
  dies: new Map<string, string>(),
  /** A game of the pack with this sum begins: its music plays in the place of the game's. Gives the way back. */
  begin: null as ((pack: PackMark) => (() => void) | null) | null,
  /** What the texts of the pack are in this player's language, where its author has them in it */
  words: null as { sum: string; texts: ReadonlyMap<string, string> } | null,
  /** The title picture of the pack with this sum, behind what the loading screen says */
  title: null as { sum: string; image: Image; width: number; height: number } | null,
}
/** For the game that begins now with this list: as much of the middle as fills the screen */
export function titleOfPack(list: string): Image | null {
  const { title } = Looks
  if (title === null || readChanges(list)?.pack?.sum !== title.sum) return null
  const { lo, hi } = title.image.getUV(), wide = G.TheDisplay!.getWidth() * title.height / (G.TheDisplay!.getHeight() * title.width), x = Math.min(1, wide) / 2, y = Math.min(1, 1 / wide) / 2
  Object.assign(lo, { x: Math.fround(0.5 - x), y: Math.fround(0.5 - y) })
  Object.assign(hi, { x: Math.fround(0.5 + x), y: Math.fround(0.5 + y) })
  return title.image
}
/** The logic names a sound of the game's, and a thing of a pack has another one. */
export const soundOf = (name: string, thing: ThingTemplate | null | undefined): string => (Looks.sounds.size === 0 || !thing ? name : Looks.sounds.get(thing.getName())?.get(name) ?? name)

const thingNamed = (name: string): ThingTemplate => found(G.TheThingFactory!.findTemplate(name, false), name).friend_getFinalOverride()
/**
 * The thing itself, or what a map has put over it, and no override of ours: in the original some ask a thing without looking for its last override, as for how long it takes to build, and a map that changes that changes nothing. What is
 * in its lists and its modules becomes its own.
 */
function thingToChange(name: string): ThingTemplate {
  const it = thingNamed(name)
  if (own.has(it)) return it
  keep(it)
  keep(it.getBehaviorModuleInfo())
  const forget = (): void => {
    it.m_weaponTemplateSetFinder.clear()
    it.m_armorTemplateSetFinder.clear()
  }
  forget()
  undo.push(forget)
  it.m_weaponTemplateSets = it.m_weaponTemplateSets.map(set => set.clone())
  it.m_armorTemplateSets = it.m_armorTemplateSets.map(set => set.clone())
  return withOwnData(it)
}
const copyOf = (data: ModuleData): ModuleData => Object.assign(Object.create(Object.getPrototypeOf(data)), data, Object.fromEntries(Object.entries(data).filter(([, value]) => Array.isArray(value) || value instanceof Map).map(([name, value]) => [name, Array.isArray(value) ? [...value] : new Map(value)])))
function withOwnData(it: ThingTemplate): ThingTemplate {
  const modules = it.getBehaviorModuleInfo()
  modules.m_info = modules.m_info.map(nugget => Object.assign(nugget.clone(), { second: copyOf(nugget.second) }))
  own.add(it)
  return it
}

interface Store { find(name: string): object | null; read(ini: INI, it: never): void; behind?(it: never): void }
/** Each kind but the things: where it is found, and how its lines are read. */
const STORES: Record<Exclude<Kind, 'Object'>, Store> = {
  Weapon: {
    find: name => G.TheWeaponStore!.findWeaponTemplate(name),
    read: (ini, it: NonNullable<ReturnType<typeof weaponNamed>>) => ini.initFromINI(it, it.getFieldParse()),
    behind: (it: NonNullable<ReturnType<typeof weaponNamed>>) => void (it.m_projectileTmpl = it.m_projectileName === '' ? null : G.TheThingFactory!.findTemplate(it.m_projectileName)),
  },
  Armor: { find: name => G.TheArmorStore!.findArmorTemplate(name), read: (ini, it: ArmorTemplate) => ini.initFromINI(it, armorFieldParse) },
  Locomotor: { find: name => wayNamed(name)?.friend_getFinalOverride() ?? null, read: (ini, it: LocomotorTemplate) => ini.initFromINI(it, it.getFieldParse()) },
  SpecialPower: { find: name => powerNamed(name)?.friend_getFinalOverride() ?? null, read: (ini, it: SpecialPowerTemplate) => ini.initFromINI(it, SpecialPowerTemplate.getFieldParse()) },
  Upgrade: { find: name => G.TheUpgradeCenter!.findUpgrade(name), read: (ini, it: UpgradeTemplate) => ini.initFromINI(it, it.getFieldParse()) },
  Science: { find: name => G.TheScienceStore!.findScienceInfo(NAMEKEY(name) as unknown as ScienceType), read: (ini, it: never) => ini.initFromINI(it, scienceFieldParse) },
  CommandButton: {
    find: name => buttonNamed(name),
    read: (ini, it: NonNullable<ReturnType<typeof buttonNamed>>) => ini.initFromINI(it, it.getFieldParse()),
    behind: (it: NonNullable<ReturnType<typeof buttonNamed>>) => it.cacheButtonImage(),
  },
  CommandSet: { find: name => setNamed(name), read: (ini, it: NonNullable<ReturnType<typeof setNamed>>) => ini.initFromINI(it, it.friend_getFieldParse()) },
}
const weaponNamed = (name: string) => G.TheWeaponStore!.findWeaponTemplate(name)
const wayNamed = (name: string) => G.TheLocomotorStore!.findLocomotorTemplate(NAMEKEY(name))
const powerNamed = (name: string) => G.TheSpecialPowerStore!.findSpecialPowerTemplate(name)
const buttonNamed = (name: string) => G.TheControlBar!.findNonConstCommandButton(name)
const setNamed = (name: string) => (G.TheControlBar!.findNonConstCommandSet(name)?.getFinalOverride() ?? null)

/** What has to stand before somebody can build it */
function* thingsOf({ m_prereqInfo }: ThingTemplate): Generator<ThingTemplate> {
  for (const { m_prereqUnits } of m_prereqInfo) for (const { name } of m_prereqUnits) {
    const it = G.TheThingFactory!.findTemplate(name, false)
    if (it) yield it
  }
}
const BLOCKS_OF_THINGS: Record<string, RegExp | undefined> = { Prerequisites: /^(Object|Science) = /, WeaponSet: /^(Conditions|Weapon) = / }
function changeLine({ kind, name, module, field, value }: Extract<Change, { does: '=' }>): void {
  if (/[\n;\0]/.test(field + value)) throw new Error('INI_INVALID_DATA: more than a line')
  // What somebody needs to build a thing, and its weapons, are blocks of their own: their lines stand side by side here, and nothing else is in them.
  const lines = kind === 'Object' && module === '' ? BLOCKS_OF_THINGS[field] : undefined, isBlock = lines !== undefined
  if (isBlock && value !== '' && !value.split(',').every(line => lines.test(line))) throw new Error('INI_INVALID_DATA: something else belongs here')
  const text = isBlock ? `${field}\n${value.replaceAll(',', '\n')}\nEnd\nEnd\n` : `${field} = ${value}\nEnd\n`
  const read = (how: (ini: INI) => void): void => new INI().readText(text, INILoadType.INI_LOAD_CREATE_OVERRIDES, how)
  if (kind !== 'Object') {
    const { find, read: readInto, behind } = STORES[kind], it = found(find(name), name) as never
    keep(it)
    read(ini => readInto(ini, it))
    return behind?.(it)
  }
  const thing = thingToChange(name)
  if (module === '') {
    if (field === 'WeaponSet') thing.m_weaponTemplateSets = [] // In the files each one of them stands beside the others.
    read(ini => ini.initFromINI(thing, thing.getFieldParse()))
    if (field === 'Prerequisites') {
      const others = [...thingsOf(thing)].filter(it => !it.m_isBuildFacility)
      thing.resolveNames()
      undo.push(() => { for (const it of others) it.m_isBuildFacility = false })
    }
    // Its pictures are looked up once, as for what the files have.
    if (field === 'ButtonImage' || field === 'SelectPortrait') thing.resolveNames()
    return
  }
  const data = thing.getBehaviorModuleInfo().m_info.find(({ m_moduleTag, first }) => m_moduleTag === module || first === module)?.second
  if (!data) throw new Error('INI_INVALID_DATA: it has no such module')
  read(ini => ini.initFromINIMultiProc(data, (data.constructor as unknown as { buildFieldParse(p: MultiIniFieldParse): void }).buildFieldParse))
}

function newLike({ kind, name, like }: Extract<Change, { does: '+' }>): void {
  // An override that has copied another one has its place in the row too.
  const alone = { m_nextOverride: null, m_isOverride: false }
  switch (kind) {
    case 'Object': {
      const factory = G.TheThingFactory!, from = thingNamed(like)
      isFree(factory.findTemplate(name, false), name)
      const before = factory.m_nextTemplateID, it = factory.newTemplate(name)
      it.copyFrom(from)
      Object.assign(it, alone, { m_buildVariations: [] })
      for (const set of it.m_weaponTemplateSets) set.m_thingTemplate = it
      undo.push(() => {
        factory.m_firstTemplate = it.friend_getNextTemplate()
        factory.m_templateHashMap.delete(name)
        factory.m_nextTemplateID = before
      })
      return void withOwnData(it)
    }
    case 'Weapon': {
      const store = G.TheWeaponStore!, from = found(weaponNamed(like), like)
      isFree(weaponNamed(name), name)
      const it = store.newWeaponTemplate(name)!, { m_nameKey } = it
      Object.assign(it.set(from), { m_name: name, m_nameKey })
      return void undo.push(() => {
        store.m_weaponTemplateVector.splice(store.m_weaponTemplateVector.indexOf(it), 1)
        store.m_weaponTemplateHashMap.delete(m_nameKey)
      })
    }
    case 'Armor': {
      const all = G.TheArmorStore!.m_armorTemplates, from = found(G.TheArmorStore!.findArmorTemplate(like), like)
      return put(all, name, Object.assign(new ArmorTemplate(), { m_damageCoefficient: [...from.m_damageCoefficient] }))
    }
    case 'Locomotor': {
      const it = Object.assign(new LocomotorTemplate(), found(wayNamed(like), like).friend_getFinalOverride(), alone)
      it.friend_setName(name)
      return put(G.TheLocomotorStore!.m_locomotorTemplates, name, it)
    }
    case 'SpecialPower': {
      const store = G.TheSpecialPowerStore!, from = found(powerNamed(like), like).friend_getFinalOverride()
      isFree(powerNamed(name), name)
      const it = Object.assign(new SpecialPowerTemplate().set(from), alone)
      it.friend_setNameAndID(name, ++store.m_nextSpecialPowerID)
      store.m_specialPowerTemplates.push(it)
      return void undo.push(() => {
        store.m_specialPowerTemplates.splice(store.m_specialPowerTemplates.indexOf(it), 1)
        store.m_nextSpecialPowerID--
      })
    }
    case 'CommandButton': {
      const from = found(buttonNamed(like), like)
      isFree(buttonNamed(name), name)
      const it = G.TheControlBar!.newCommandButton(name), { m_next } = it
      Object.assign(it.set(from), alone, { m_name: name, m_next })
      return void undo.push(() => void (G.TheControlBar!.m_commandButtons = m_next))
    }
    case 'CommandSet': {
      const from = found(setNamed(like), like)
      isFree(setNamed(name), name)
      const it = G.TheControlBar!.newCommandSet(name), { m_next } = it
      Object.assign(it.set(from), alone, { m_name: name, m_next })
      return void undo.push(() => void (G.TheControlBar!.m_commandSets = m_next))
    }
    default: throw new Error('INI_INVALID_DATA: there is no new one of this kind yet')
  }
}
function put<T>(all: Map<NameKeyType, T>, name: string, it: T): void {
  const key = NAMEKEY(name)
  isFree(all.has(key), name)
  all.set(key, it)
  undo.push(() => void all.delete(key))
}

function addModule({ thing: name, class: kind, tag, from, old }: Extract<Change, { does: '#' }>): void {
  const modules = thingToChange(name).getBehaviorModuleInfo(), factory = G.TheModuleFactory!
  if (!factory.findModuleTemplate(kind, ModuleType.MODULETYPE_BEHAVIOR)) throw new Error('INI_INVALID_DATA: there is no such class')
  if (modules.m_info.some(({ m_moduleTag }) => m_moduleTag === tag)) throw new Error('INI_INVALID_DATA: this tag is taken')
  const data = factory.newModuleDataFromINI(null, kind, ModuleType.MODULETYPE_BEHAVIOR, tag)!
  if (from !== undefined) {
    const pattern = thingNamed(from).getBehaviorModuleInfo().m_info.find(({ first, m_moduleTag }) => first === kind && m_moduleTag === old)
    Object.assign(data, copyOf(found(pattern, `${from} ${old}`).second), { m_moduleTagNameKey: NAMEKEY(tag) })
  }
  modules.addModuleInfo(null!, kind, tag, data, factory.findModuleInterfaceMask(kind, ModuleType.MODULETYPE_BEHAVIOR), false)
  undo.push(() => void factory.m_moduleDataList.splice(factory.m_moduleDataList.indexOf(data), 1))
}

function useInstead({ kind, thing: name, old, new: other }: Extract<Change, { does: '>' }>): void {
  const thing = thingToChange(name)
  const instead = <T>(before: T, after: T) => (it: T): T => (it === before ? after : it)
  if (kind === 'Weapon') {
    const swap = instead(found(weaponNamed(old), old), found(weaponNamed(other), other))
    for (const set of thing.m_weaponTemplateSets) set.m_template = set.m_template.map(it => it && swap(it))
  } else if (kind === 'Armor') {
    const swap = instead(found(G.TheArmorStore!.findArmorTemplate(old), old), found(G.TheArmorStore!.findArmorTemplate(other), other))
    for (const set of thing.m_armorTemplateSets) set.m_template = set.m_template && swap(set.m_template)
  } else if (kind === 'Locomotor') {
    const swap = instead(found(wayNamed(old), old), found(wayNamed(other), other)), ai = thing.friend_getAIModuleInfo()
    if (!ai) throw new Error('INI_INVALID_DATA: it does not move')
    ai.m_locomotorTemplates = new Map([...ai.m_locomotorTemplates].map(([set, ways]) => [set, ways.map(way => way && swap(way))]))
  } else throw new Error('INI_INVALID_DATA: no thing has such a one')
}

function ban({ kind, name }: Extract<Change, { does: '-' }>): void {
  if (kind === 'Object') Bans.things.add(thingToChange(name))
  else if (kind === 'Upgrade') Bans.upgrades.add(found(G.TheUpgradeCenter!.findUpgrade(name), name))
  else if (kind === 'SpecialPower') Bans.powers.add(found(powerNamed(name), name).friend_getFinalOverride())
  else if (kind === 'Science') Bans.sciences.add(found(G.TheScienceStore!.findScienceInfo(NAMEKEY(name) as unknown as ScienceType), name).m_science)
  else throw new Error('INI_INVALID_DATA: nobody can ban that')
  Bans.on = true
}

function changeOne(change: Change, pack: PackMark | null): void {
  switch (change.does) {
    case '=': return changeLine(change)
    case '+': return newLike(change)
    case '#': return addModule(change)
    case '>': return useInstead(change)
    case "'": return void G.TheGameText!.m_ownStrings.set(change.label.toLowerCase(), (pack !== null && Looks.words?.sum === pack.sum && Looks.words.texts.get(change.text)) || change.text)
    case '-': return ban(change)
    case '<':
      Bans.limits.push({ most: change.most, things: new Set(change.things.map(thingToChange)) })
      Bans.on = true
      return
    case '^': {
      const back = Looks.put?.(change, pack)
      if (back) undo.push(back)
      return
    }
    default: Events.lines.push(change)
  }
}

/** So many modules a list gives one thing: each block once, and a spell for each place of a bar. */
export const MOST_MODULES = 20
/**
 * What no set says and what would fill the memory or never end: a hundred modules for one thing and a copy of a copy of that, a script that calls itself. Recordings and saved games come from strangers too, and nobody has looked at their
 * lists as closely as a room does (src/packs/check.ts). rust/rules/src/changes.rs refuses the same.
 */
function isModest({ all }: Changes): boolean {
  const made = new Set<string>(), modules = new Map<string, number>()
  for (const change of all) {
    if (change.does === '+') {
      made.add(`${change.kind} ${change.name}`)
      if (made.has(`${change.kind} ${change.like}`)) return false
    } else if (change.does === '#') {
      const count = (modules.get(change.thing) ?? 0) + 1
      modules.set(change.thing, count)
      if (count > MOST_MODULES) return false
    }
  }
  return noEvents(all.filter((change): change is EventLine => isEventWord(change.does))) === null
}
/** The changes of a game, over the files and the map, or with '' back to what these say. An error says which one cannot be, and nothing of it is there then. */
export function applyChanges(list: string): void {
  for (const back of undo.reverse()) back()
  undo = []
  own = new Set()
  noBans()
  forgetKinds()
  Events.lines = []
  InForce.list = ''
  if (list === '') return
  const changes = readChanges(list)
  if (!changes) throw new Error('INI_INVALID_DATA: a list of changes that this program does not know')
  if (!isModest(changes)) throw new Error('INI_INVALID_DATA: a list of changes that nobody could play')
  undo.push(() => G.TheGameText!.m_ownStrings.clear())
  const quiet = changes.pack ? Looks.begin?.(changes.pack) : null
  if (quiet) undo.push(quiet)
  for (const change of changes.all) {
    try {
      changeOne(change, changes.pack ?? null)
    } catch (error) {
      applyChanges('')
      throw new Error(`${[change.does, ...wordsOf(change)].join(' ')}: ${(error as Error).message}`, { cause: error })
    }
  }
  InForce.list = list
}
