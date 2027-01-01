// New things of a set: `"Wizard": { like: "Hacker", at: "Barracks", ... }`. They are made before anything else in the set is read, so that the rest of it can speak of them as of everything that the game has.

import { type Change, type CommandButton, type CommandSet, type CommandSetUpgradeModuleData, G, GUICommandType, KindOfType, ProductionUpdateModuleData, SpecialPowerModuleData, type SpecialPowerTemplate, type ThingTemplate, TheWeaponSlotTypeNames } from '../engine/all.ts'
import { isAsset } from './assets.ts'
import { type Entry, Mistake } from './json5.ts'
import type { Found, Names } from './names.ts'
import { tidy } from './words.ts'

/** What only a new thing has beside the words of fields.ts */
export const NEW = ['like', 'name', 'about', 'at', 'shoots', 'spells', 'size', 'picture', 'builds'] as const
/** A file of the pack, and not somebody of the game whose picture it is */
export const isOwnPicture = ({ name, value }: Entry): boolean => name === 'picture' && value.is === 'text' && isAsset(value.text, 'picture')
const IN_SPELL = ['like', 'about', 'recharge'] as const

/** The places of a bar where a building has its orders. The last two are for the meeting point and for selling. */
const PLACES = 12
const textOf = ({ line, value }: Entry, most: number): string => {
  const text = value.is === 'text' ? tidy(value.text) : ''
  if (text === '' || text.length > most) throw new Mistake(line, `a text of 1 to ${most} letters belongs here`)
  return text
}
/** One name, or a list of them */
function namesIn(entry: Entry): string[] {
  const { line, value } = entry
  if (value.is === 'list' && value.all.length > 20) throw new Mistake(line, '20 names at most: each side has one of its own')
  return value.is === 'list' ? value.all.map(value => textOf({ ...entry, line: value.line, value }, 60)) : [textOf(entry, 60)]
}
const templateOf = (name: string): ThingTemplate => G.TheThingFactory!.findTemplate(name, false)!.getFinalOverride()
const setNamed = (name: string): CommandSet | null => G.TheControlBar!.findCommandSet(name)?.getFinalOverride() ?? null

/** One that is made: for a side, like `old` */
interface Born { title: string; own: string; old: Found; nameLabel: string; aboutLabel: string; builds: Entry | undefined; line: number }

export class Births {
  readonly changes: Change[] = []
  /** The inner names of what each entry has made. Somebody else may have the same title, also one of the game. */
  readonly made = new Map<Entry, string[]>()
  private readonly names: Names
  /** Each name of a new thing once, without letters that the files do not have */
  private readonly taken = new Set<string>()
  /** Buttons that stand on a bar already: of one bar several new things want a place. */
  private readonly bars = new Map<string, (CommandButton | string | null)[]>()
  private readonly born: Born[] = []
  /** Of those who have a button that makes them */
  private readonly buttons = new Set<string>()
  /** Whose picture of the game somebody has on his button */
  private readonly pictures = new Map<string, string>()
  private readonly find: (line: number, name: string) => Found[]
  private readonly note: (line: number, text: string) => void

  constructor(names: Names, find: (line: number, name: string) => Found[], note: (line: number, text: string) => void) {
    this.names = names
    this.find = find
    this.note = note
  }

  private nameFor(title: string): string {
    const word = title.normalize('NFD').replace(/[^\w]/g, '') || 'New'
    for (let i = 1; ; i++) {
      const name = `Pack_${word}${i === 1 ? '' : i}`
      if (this.taken.has(name) || G.TheThingFactory!.findTemplate(name, false)) continue
      this.taken.add(name)
      return name
    }
  }
  private line(kind: 'Object' | 'CommandButton' | 'CommandSet' | 'SpecialPower', name: string, field: string, value: string, module = ''): void {
    this.changes.push({ does: '=', kind, name, module, field, value })
  }
  private words(label: string, text: string): string {
    this.changes.push({ does: "'", label, text })
    return label
  }

  /** One for each side that has the other one */
  make(entry: Entry): void {
    const { name, line, value } = entry
    if (value.is !== 'group') return
    const its = new Map(value.all.map(entry => [entry.name, entry])), like = its.get('like')!
    // Some sides have two of one name, as those that come by air: the first one does, but a building that only looks like one does not.
    const fits = namesIn(like).flatMap(name => this.find(like.line, name)).filter(({ kind }) => kind === 'Object'), real = fits.filter(({ name }) => !templateOf(name).isKindOf(KindOfType.KINDOF_FS_FAKE)), all = real.length > 0 ? real : fits
    const from = all.filter(({ side }, i) => all.findIndex(other => other.side === side) === i)
    if (from.length === 0) throw new Mistake(like.line, 'a new thing is like a unit or a building')
    const title = textOf(its.get('name') ?? { name, line, value: { line, is: 'text', text: name } }, 60), about = its.has('about') ? textOf(its.get('about')!, 500) : ''
    const first = this.nameFor(title), nameLabel = this.words(`PACK:${first}`, title), aboutLabel = about === '' ? '' : this.words(`${nameLabel}:About`, about)
    const shoots = its.get('shoots'), size = its.get('size'), picture = its.get('picture'), at = its.get('at'), spells = its.get('spells'), builds = its.get('builds')
    if (builds && spells) throw new Mistake(spells.line, 'whoever has a bar of his own by builds has no spells on it')
    // Without a place nobody builds it, and only events bring it.
    const placed = at ? from.map(old => ({ old, bars: this.barsOf(at, old) })).filter(({ bars }) => bars.length > 0) : from.map(old => ({ old, bars: [] }))
    if (at && placed.length === 0) throw new Mistake(at.line, `no ${textOf(at, 60)} of a side that has a ${from[0]!.title} has a place for its button`)
    const made: string[] = []
    this.made.set(entry, made)
    for (const [i, { old, bars }] of placed.entries()) {
      const own = i === 0 ? first : this.nameFor(title), born: Born = { title, own, old, nameLabel, aboutLabel, builds, line }
      this.born.push(born)
      made.push(own)
      this.changes.push({ does: '+', kind: 'Object', name: own, like: old.name })
      this.line('Object', own, 'DisplayName', nameLabel)
      if (size) this.line('Object', own, 'Scale', String(this.size(size)))
      if (shoots) this.line('Object', own, 'WeaponSet', this.weaponsOf(shoots, old))
      if (picture && !isOwnPicture(picture)) this.picture(picture, old, own)
      if (at) for (const bar of bars) this.put(bar, this.buttonOf(born, at.line), at.line)
      if (spells) this.spells(spells, old, own)
    }
  }
  private size({ line, value }: Entry): number {
    if (value.is !== 'number' || value.number < 0.2 || value.number > 5) throw new Mistake(line, 'size is a number from 0.2 to 5')
    return value.number
  }
  /** Somebody else, and the one of this side if it has one */
  private otherOf(entry: Entry, { side }: Found): Found | undefined {
    const all = this.find(entry.line, textOf(entry, 60)).filter(({ kind }) => kind === 'Object')
    return all.find(it => it.side === side) ?? all[0]
  }
  /** He is seen on his button, and below when he is chosen, as somebody else of the game is. */
  private picture(entry: Entry, old: Found, own: string): void {
    const other = this.otherOf(entry, old), it = other && templateOf(other.name), small = it ? it.m_pictureName || it.m_buttonImageName : ''
    if (!it || small === '') throw new Mistake(entry.line, `${other?.title ?? textOf(entry, 60)} has no picture`)
    const large = it.getSelectedPortraitImage()?.m_name ?? it.m_selectedPortraitImageName
    this.pictures.set(own, small)
    this.line('Object', own, 'ButtonImage', small)
    if (large !== '') this.line('Object', own, 'SelectPortrait', large)
  }
  /** All that somebody else shoots with, as he comes out of his factory */
  private weaponsOf(entry: Entry, old: Found): string {
    if (textOf(entry, 60).toLowerCase() === 'nothing') return 'Conditions = None'
    const other = this.otherOf(entry, old)
    const set = other && templateOf(other.name).m_weaponTemplateSets.find(set => set.hasAnyWeapons())
    if (!set) throw new Mistake(entry.line, `${other?.title ?? textOf(entry, 60)} has no weapon`)
    return ['Conditions = None', ...set.m_template.flatMap((weapon, slot) => (weapon ? [`Weapon = ${TheWeaponSlotTypeNames[slot]} ${weapon.getName()}`] : []))].join(',')
  }

  // ---- buttons

  /** The buttons of a bar as they will be */
  private bar(name: string): (CommandButton | string | null)[] | null {
    let bar = this.bars.get(name)
    if (!bar) {
      const set = setNamed(name)
      if (!set) return null
      this.bars.set(name, (bar = [...set.m_command]))
    }
    return bar
  }
  private put(bar: string, button: string, line: number): void {
    const place = this.freeOn(bar)
    if (place < 0) throw new Mistake(line, 'there is no place for one more button')
    this.bar(bar)![place] = button
    this.line('CommandSet', bar, String(place + 1), button)
  }
  /** Each bar that the building of this side can have. None when one of them is full, or there is no such building: then this side goes without. */
  private barsOf(at: Entry, old: Found): string[] {
    const title = textOf(at, 60), buildings = this.find(at.line, title).filter(it => it.kind === 'Object' && it.side === old.side)
    const bars = new Set<string>()
    for (const { name } of buildings) {
      const building = templateOf(name)
      // A fake one makes nothing.
      if (building.isKindOf(KindOfType.KINDOF_FS_FAKE)) continue
      const usual = building.friend_getCommandSetString(), its = setNamed(usual)?.m_command.filter(button => button !== null) ?? []
      bars.add(usual)
      for (const { first, second } of building.getBehaviorModuleInfo().m_info) if (first === 'CommandSetUpgrade') {
        const { m_newCommandSet, m_newCommandSetAlt } = second as unknown as CommandSetUpgradeModuleData
        // In the files one names the bars of somebody else.
        for (const name of [m_newCommandSet, m_newCommandSetAlt]) if (its.filter(button => setNamed(name)?.m_command.includes(button)).length * 2 > its.length) bars.add(name)
      }
    }
    const known = [...bars].filter(name => setNamed(name) !== null)
    if (!known.some(name => this.freeOn(name) < 0)) return known
    const side = this.names.titleOfSide(old.side)
    if (side !== '') this.note(at.line, `${side}: ${title} has no place for one more button`)
    return []
  }
  private freeOn(bar: string): number { return this.bar(bar)!.findIndex((button, i) => button === null && i < PLACES) }
  /** The button that makes the new one is like the one that makes the other. */
  private buttonOf({ own, old, nameLabel, aboutLabel }: Born, line: number): string {
    const button = `${own}_Build`, pattern = this.buttons.has(button) ? null : this.names.buttonThatBuilds(old.name)
    if (this.buttons.has(button)) return button
    if (!pattern) throw new Mistake(line, `nobody builds a ${old.title}, so nothing says how to build one like it`)
    this.buttons.add(button)
    this.changes.push({ does: '+', kind: 'CommandButton', name: button, like: pattern.getName() })
    this.line('CommandButton', button, 'Object', own)
    this.line('CommandButton', button, 'TextLabel', nameLabel)
    if (aboutLabel !== '') this.line('CommandButton', button, 'DescriptLabel', aboutLabel)
    const picture = this.pictures.get(own)
    if (picture !== undefined) this.line('CommandButton', button, 'ButtonImage', picture)
    return button
  }
  /** When all are made: who makes whom, and nobody else. Things of the same set go before those of the game. */
  finish(): void {
    for (const { builds, own, old } of this.born) {
      if (!builds) continue
      const wanted = builds.value.is === 'list' ? builds.value.all : [builds.value], builder = templateOf(old.name)
      if (wanted.length > PLACES) throw new Mistake(builds.line, `a bar has room for ${PLACES}`)
      const isDozer = builder.isKindOf(KindOfType.KINDOF_DOZER), makes = builder.getBehaviorModuleInfo().m_info.some(({ second }) => second instanceof ProductionUpdateModuleData)
      if (!isDozer && !makes) throw new Mistake(builds.line, `${old.title} builds nothing and trains nobody`)
      const bar = `${own}_Bar`, empty = emptySet(builder.isKindOf(KindOfType.KINDOF_STRUCTURE))
      this.changes.push({ does: '+', kind: 'CommandSet', name: bar, like: empty.getName() })
      this.line('Object', own, 'CommandSet', bar)
      this.bars.set(bar, [...empty.m_command])
      for (const node of wanted) {
        const entry = { ...builds, line: node.line, value: node }, title = textOf(entry, 60), new_ = this.born.filter(it => it.title.toLowerCase() === title.toLowerCase())
        const born = new_.find(it => it.old.side === old.side) ?? new_[0], other = born ? born.old : this.otherOf(entry, old)
        if (!other || templateOf(other.name).isKindOf(KindOfType.KINDOF_STRUCTURE) !== isDozer) throw new Mistake(node.line, `${title} is nothing that ${old.title} could ${isDozer ? 'build' : 'train'}`)
        const button = born ? this.buttonOf(born, node.line) : this.names.buttonThatBuilds(other.name)?.getName()
        if (button === undefined) throw new Mistake(node.line, `nobody builds a ${title}`)
        this.put(bar, button, node.line)
      }
    }
  }

  // ---- spells: a power of the game for one unit alone, with a clock of its own

  private spells({ line, value }: Entry, old: Found, own: string): void {
    if (value.is !== 'group') throw new Mistake(line, 'spells is a { } with a name for each, as { Meteor: { like: "Artillery Barrage", recharge: 60 } }')
    const before = templateOf(old.name).friend_getCommandSetString(), bar = `${own}_Bar`, from = setNamed(before)
    if (!from) throw new Mistake(line, `${old.title} has no buttons`)
    this.changes.push({ does: '+', kind: 'CommandSet', name: bar, like: from.getName() })
    this.line('Object', own, 'CommandSet', bar)
    this.bars.set(bar, [...from.m_command])
    value.all.forEach((spell, i) => this.spell(spell, old, own, bar, i + 1))
  }
  private spell({ name, line, value }: Entry, { side }: Found, own: string, bar: string, count: number): void {
    const wrong = value.is === 'group' ? value.all.find(entry => !(IN_SPELL as readonly string[]).includes(entry.name)) : undefined
    if (value.is !== 'group' || wrong) throw new Mistake(wrong?.line ?? line, `a spell has ${IN_SPELL.join(', ')}${wrong ? ` and no ${wrong.name}` : ''}`)
    const its = new Map(value.all.map(entry => [entry.name, entry])), like = its.get('like')
    if (!like) throw new Mistake(line, 'a spell is like a power of the game, as like: "Emergency Repair"')
    const powers = this.find(like.line, textOf(like, 60)).filter(({ kind }) => kind === 'SpecialPower').map(({ name }) => G.TheSpecialPowerStore!.findSpecialPowerTemplate(name)!)
    const found = powers.map(power => ({ power, module: this.moduleOf(power, side), button: this.names.buttonOfPower(power) })).find(({ module, button }) => module && button)
    if (!found) throw new Mistake(like.line, `${textOf(like, 60)} is no power that a unit can have`)
    const { power, module, button } = found, title = textOf({ name, line, value: { line, is: 'text', text: name } }, 60)
    const spell = `${own}_Spell${count}`, label = this.words(`PACK:${spell}`, title), about = its.get('about')
    this.changes.push({ does: '+', kind: 'SpecialPower', name: spell, like: power.getName() })
    const root = G.ThePlayerTemplateStore!.m_playerTemplates.find(it => it.getSide() === side)?.getIntrinsicSciences()[0]
    for (const [field, value] of [['PublicTimer', 'No'], ['SharedSyncedTimer', 'No'], ['ShortcutPower', 'No'], ...(power.getRequiredScience() > 0 && root !== undefined ? [['RequiredScience', G.TheScienceStore!.getInternalNameForScience(root)]] : [])]) this.line('SpecialPower', spell, field!, value!)
    if (its.has('recharge')) this.line('SpecialPower', spell, 'ReloadTime', String(this.seconds(its.get('recharge')!)))
    const tag = `Pack_Spell${count}`
    this.changes.push({ does: '#', thing: own, class: module!.name, tag, from: module!.thing, old: module!.tag })
    this.line('Object', own, 'SpecialPowerTemplate', spell, tag)
    this.line('Object', own, 'StartsPaused', 'No', tag)
    const cast = `${spell}_Cast`
    this.changes.push({ does: '+', kind: 'CommandButton', name: cast, like: button!.getName() })
    this.line('CommandButton', cast, 'SpecialPower', spell)
    this.line('CommandButton', cast, 'TextLabel', label)
    if (about) this.line('CommandButton', cast, 'DescriptLabel', this.words(`${label}:About`, textOf(about, 500)))
    this.put(bar, cast, line)
  }
  private seconds({ line, value }: Entry): number {
    if (value.is !== 'number' || value.number < 1 || value.number > 3600) throw new Mistake(line, 'recharge is a number of seconds from 1 to 3600')
    return Math.round(value.number * 1000)
  }
  /** Who has the module that carries a power out: somebody of this side, or else anybody */
  private moduleOf(power: SpecialPowerTemplate, side: string): { thing: string; name: string; tag: string } | null {
    let any: { thing: string; name: string; tag: string } | null = null
    for (const thing of this.names.things()) {
      const it = thing.getFinalOverride()
      for (const { first, second, m_moduleTag } of it.getBehaviorModuleInfo().m_info) {
        // Whoever does it by himself, as a hacker, has more than one module for it.
        if (!SPELLS.includes(first) || !(second instanceof SpecialPowerModuleData) || second.m_specialPowerTemplate?.getName() !== power.getName()) continue
        const found = { thing: it.getName(), name: first, tag: m_moduleTag }
        if (it.getDefaultOwningSide() === side) return found
        any ??= found
      }
    }
    return any
  }
}
/** A bar of the game with nothing on it but the way to sell a building, or to stop a unit: what one begins with who has a bar of his own */
function emptySet(isStructure: boolean): CommandSet {
  const last = isStructure ? GUICommandType.GUI_COMMAND_SELL : GUICommandType.GUI_COMMAND_STOP
  let found: CommandSet | null = null
  for (let set = G.TheControlBar!.m_commandSets; set; set = set.m_next) {
    const it = set.getFinalOverride(), all = it.m_command.filter(button => button !== null)
    if (all.length > 1 || it.m_command.some((button, i) => button !== null && i < PLACES)) continue
    if (all[0]?.getCommandType() === last) return it
    found ??= it
  }
  return found!
}
/** Modules that carry out a power all by themselves, wherever they are */
export const SPELLS: readonly string[] = ['OCLSpecialPower', 'CashHackSpecialPower', 'SpyVisionSpecialPower', 'CleanupAreaPower', 'FireWeaponPower']
export const isNew = ({ value }: Entry): boolean => value.is === 'group' && value.all.some(({ name }) => name === 'like')
