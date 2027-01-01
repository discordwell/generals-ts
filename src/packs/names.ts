// Whom a balance set means: names as they stand in the game, in the player's language, for all sides or for one ("USA: Raptor"), or the inner names of the files. What a name fits is all meant.

import { type CommandButton, G, GUICommandType, type Kind, type SpecialPowerTemplate, startsLocked, type ThingTemplate } from '../engine/all.ts'
import { type Cell, cellsOf, cellsOfPower, cellsOfScience, cellsOfUpgrade, scienceInfo } from './cells.ts'

export interface Found {
  kind: Extract<Kind, 'Object' | 'Upgrade' | 'Science' | 'SpecialPower'>
  /** The inner name */
  name: string
  /** As a player reads it */
  title: string
  /** The side that it belongs to, as AmericaAirForceGeneral, or '' */
  side: string
}

/** Where two names are the same for people */
const simple = (name: string): string => name.normalize('NFD').replace(/\p{M}|[&"'’.]/gu, '').replace(/[\s_-]+/g, ' ').trim().toLowerCase()
/** What stands on a button without the mark of its key */
const plain = (text: string): string => text.replaceAll('&', '').replace(/\s+/g, ' ').trim()

const { GUI_COMMAND_DOZER_CONSTRUCT, GUI_COMMAND_UNIT_BUILD, GUI_COMMAND_SPECIAL_POWER } = GUICommandType
function* things(): Generator<ThingTemplate> { for (let thing = G.TheThingFactory!.firstTemplate(); thing; thing = thing.friend_getNextTemplate()) yield thing }
function* buttons(): Generator<CommandButton> {
  for (let set = G.TheControlBar!.m_commandSets; set; set = set.friend_getNext()) for (const button of set.getFinalOverride().m_command) if (button) yield button.getFinalOverride()
}

const isBuilding = (button: CommandButton): boolean => button.getCommandType() === GUI_COMMAND_DOZER_CONSTRUCT || button.getCommandType() === GUI_COMMAND_UNIT_BUILD

/** All names of the game that runs, as it has read them. It is made anew for each set, since a map or another set can bring others. */
export class Names {
  private readonly byTitle = new Map<string, Found[]>()
  /** As it stands in the menus, and the side */
  private readonly sides: [name: string, side: string][] = []
  /** Things that somebody can build, and not those of films and wrecks that have the same name */
  private readonly built = new Set<string>()
  private readonly titles = new Set<string>()
  /** By kind and inner name */
  private readonly known = new Map<string, Found>()

  constructor() {
    for (const side of G.ThePlayerTemplateStore!.m_playerTemplates) if (side.isPlayableSide() && !startsLocked(side)) this.sides.push([side.getDisplayName(), side.getSide()])
    const powers = new Map<SpecialPowerTemplate, Set<string>>()
    for (const button of buttons()) {
      const thing = button.getThingTemplate(), power = button.getSpecialPowerTemplate()
      if (thing && isBuilding(button)) this.addBuilt(thing)
      // Some powers have a button for each of their targets or plans, and then none of them is the power's name.
      if (power && button.getTextLabel() !== '') powers.set(power, (powers.get(power) ?? new Set()).add(plain(G.TheGameText!.fetch(button.getTextLabel()))))
    }
    const others: ThingTemplate[] = []
    for (const thing of things()) if (this.built.has(thing.getName())) this.add(this.ofThing(thing)); else others.push(thing)
    const built = new Set(this.byTitle.keys())
    for (const thing of others) if (!built.has(simple(thing.getFinalOverride().getDisplayName()))) this.add(this.ofThing(thing), false)
    for (let upgrade = G.TheUpgradeCenter!.m_upgradeList; upgrade; upgrade = upgrade.friend_getNext()) {
      if (upgrade.getDisplayNameLabel() !== '') this.add({ kind: 'Upgrade', name: upgrade.getUpgradeName(), title: plain(G.TheGameText!.fetch(upgrade.getDisplayNameLabel())), side: '' })
    }
    for (const it of G.TheScienceStore!.m_sciences) {
      const science = it.getFinalOverride(), name = G.TheScienceStore!.getInternalNameForScience(science.m_science)
      if (science.m_name !== '') this.add({ kind: 'Science', name, title: plain(science.m_name), side: '' })
    }
    for (const [power, names] of powers) if (names.size === 1) this.add({ kind: 'SpecialPower', name: power.getName(), title: [...names][0]!, side: '' })
  }
  /** A thing that comes in several forms is made as one of these. */
  private addBuilt(thing: ThingTemplate): void {
    if (this.built.has(thing.getName())) return
    this.built.add(thing.getName())
    for (const name of thing.getBuildVariations()) {
      const other = G.TheThingFactory!.findTemplate(name, false)
      if (other) this.addBuilt(other)
    }
  }
  private ofThing(thing: ThingTemplate): Found {
    const it = thing.getFinalOverride()
    return { kind: 'Object', name: it.getName(), title: it.getDisplayName(), side: it.getDefaultOwningSide() }
  }
  private add(found: Found, isTold = true): void {
    const key = simple(found.title)
    if (key === '') return
    this.byTitle.set(key, [...this.byTitle.get(key) ?? [], found])
    this.known.set(`${found.kind} ${found.name}`, found)
    if (isTold) this.titles.add(found.title)
  }

  things(): Generator<ThingTemplate> { return things() }
  buttonThatBuilds(name: string): CommandButton | null {
    for (const button of buttons()) if (button.getThingTemplate()?.getName() === name && isBuilding(button)) return button
    return null
  }
  /** The one on the bar of whoever has the power, and not the one at the edge of the screen */
  buttonOfPower(power: SpecialPowerTemplate): CommandButton | null {
    for (const button of buttons()) if (button.getSpecialPowerTemplate()?.getName() === power.getName() && button.getCommandType() === GUI_COMMAND_SPECIAL_POWER) return button
    return null
  }

  /** Every thing that somebody can build, and each upgrade, power and general's point */
  all(): Found[] { return [...this.byTitle.values()].flat().filter(({ kind, name }) => kind !== 'Object' || this.built.has(name)) }

  /** What is meant, or a word about what is wrong with it. */
  find(name: string): Found[] | string {
    const inner = this.inner(name)
    if (inner) return [inner]
    const [, before, after] = /^([^:]+):(.+)$/.exec(name) ?? []
    if (before === undefined) return this.titled(name) ?? `There is no "${name}"${this.like(name, this.titles)}`
    const side = this.sideOf(before)
    if (side === null) return `There is no side "${before.trim()}"${this.like(before, this.sides.map(([name]) => name))}`
    const all = this.titled(after!)
    if (!all) return `There is no "${after!.trim()}"${this.like(after!, this.titles)}`
    const his = all.filter(found => found.side === side)
    return his.length > 0 ? his : `"${after!.trim()}" is none of the things of ${before.trim()}`
  }
  /** "Aurora" does for all whose names have this word, where nothing is called so itself. */
  private titled(name: string): Found[] | undefined {
    const said = simple(name), all = this.byTitle.get(said)
    if (all || said.length < 3) return all
    const longer = new Set([...this.titles].map(simple).filter(title => ` ${title} `.includes(` ${said} `)))
    return longer.size === 0 ? undefined : [...longer].flatMap(title => this.byTitle.get(title) ?? [])
  }
  private inner(name: string): Found | null {
    const thing = G.TheThingFactory!.findTemplate(name, false)
    if (thing) return this.ofThing(thing)
    const upgrade = name === '' ? null : G.TheUpgradeCenter!.findUpgrade(name), power = G.TheSpecialPowerStore!.findSpecialPowerTemplate(name), science = scienceInfo(name)
    const kind = upgrade ? 'Upgrade' : power ? 'SpecialPower' : science ? 'Science' : null
    return kind && (this.known.get(`${kind} ${name}`) ?? { kind, name, title: name, side: '' })
  }
  /** As a player calls it, or the inner name of what he never sees */
  titleOf(kind: string, name: string): string { return this.known.get(`${kind} ${name}`)?.title ?? name }
  /** "Tank General" is China's too, as nobody else has one. */
  private sideOf(name: string): string | null {
    const said = simple(name).replaceAll(' ', '')
    for (const isSame of [(it: string) => it === said, (it: string) => it.endsWith(said), (it: string) => it.includes(said)]) {
      const fits = this.sides.filter(([name]) => isSame(simple(name).replaceAll(' ', '')))
      if (fits.length === 1) return fits[0]![1]
    }
    return this.sides.find(([, side]) => side.toLowerCase() === said)?.[1] ?? null
  }
  /** As a player calls the side, '' for none that plays */
  titleOfSide(side: string): string { return this.sides.find(([, it]) => it === side)?.[0] ?? '' }

  get countOfSides(): number { return this.sides.length }

  /** What was meant, when it is only written wrong */
  private like(name: string, all: Iterable<string>): string {
    const said = simple(name), most = Math.max(1, Math.floor(said.length / 4))
    let best = '', least = most + 1
    for (const it of all) {
      const far = distance(said, simple(it), least)
      if (far < least) [best, least] = [it, far]
    }
    // "Crusader Tank" is the Crusader.
    for (const it of best === '' ? all : []) if (simple(it).length > Math.max(3, simple(best).length) && ` ${said} `.includes(` ${simple(it)} `)) best = it
    return best === '' ? '' : `: ${best}?`
  }
}
/** So many letters have to be changed, or `enough` when it is more. */
export function distance(a: string, b: string, enough: number): number {
  if (Math.abs(a.length - b.length) >= enough) return enough
  let row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++) next.push(Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + Number(a[i - 1] !== b[j - 1])))
    row = next
  }
  return Math.min(row[b.length]!, enough)
}

export function cellsOfFound({ kind, name }: Found): Cell[] {
  switch (kind) {
    case 'Object': return cellsOf(G.TheThingFactory!.findTemplate(name, false)!)
    case 'Upgrade': return cellsOfUpgrade(G.TheUpgradeCenter!.findUpgrade(name)!)
    case 'Science': return cellsOfScience(scienceInfo(name)!)
    case 'SpecialPower': return cellsOfPower(G.TheSpecialPowerStore!.findSpecialPowerTemplate(name)!)
  }
}
