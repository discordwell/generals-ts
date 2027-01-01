// Each number of a thing that a balance set can change, as people think of it, read from the templates as they stand at this moment, and the line of the files that gives it another one.

import {
  type ArmorTemplate, DamageTypeFlags, type FieldParse, G, type Kind, LocomotorSetType, type LocomotorTemplate, type ModuleData, MultiIniFieldParse, NAMEKEY, scienceFieldParse, type ScienceInfo, type ScienceType, SpecialPowerTemplate,
  type ThingTemplate, type UpgradeTemplate, type WeaponTemplate,
} from '../engine/all.ts'
import { ARMOR, type Block, BLOCKS, BODY, type Field, type Form, type Place, POWER, RANK, SCIENCE, SLOTS, THING, UPGRADE, WAY, WEAPON } from './fields.ts'

const FRAMES = 30
/** Near enough for people: the files have 0.1, and a float has 0.10000000149. */
const near = (n: number): number => Number(n.toPrecision(5))
/** What the engine has, in the units of fields.ts */
const SHOWN: Record<Form, (n: number) => number> = {
  number: near, whole: n => n, time: n => near(n / FRAMES), speed: n => near(n * FRAMES), angle: n => near(n * FRAMES * 180 / Math.PI), share: near,
}
/** What the files have for it. A time that is not 0 has one frame at least. */
const WRITTEN: Record<Form, (n: number) => string> = {
  number: n => String(near(n)), whole: n => String(Math.round(n)), time: n => String(n > 0 ? Math.floor(Math.max(1, Math.round(n * FRAMES)) * 1000 / FRAMES) : 0), speed: n => String(near(n)), angle: n => String(near(n)),
  share: n => `${near(n * 100)}%`,
}
/** As it is when the files have been read */
export const settled = (form: Form, n: number): number => (form === 'time' ? SHOWN.time(Math.ceil(Number(WRITTEN.time(n)) * FRAMES / 1000)) : form === 'whole' ? Math.round(n) : near(n))

type Table = readonly FieldParse<never>[]
/** Under which name the engine keeps what the files call so: its own tables say it. */
function memberOf(tables: readonly Table[], ini: string): string | null {
  for (const table of tables) for (const [name, , , member] of table) if (name === ini && typeof member === 'string') return member
  return null
}
const tablesOfModule = new Map<unknown, Table[]>()
function tablesOf(data: ModuleData): Table[] {
  const kind = data.constructor as unknown as { buildFieldParse(p: MultiIniFieldParse): void }
  let tables = tablesOfModule.get(kind)
  if (!tables) {
    const all = new MultiIniFieldParse()
    kind.buildFieldParse(all)
    tablesOfModule.set(kind, (tables = Array.from({ length: all.getCount() }, (_, i) => all.getNthFieldParse(i) as Table)))
  }
  return tables
}

export interface Cell {
  /** As a set says it: reload, secondary.reload, armor.flame, earns.cash */
  path: string
  field: Field
  /** One number, or one for each rank */
  now: readonly number[]
  /** Where it stands */
  kind: Kind
  name: string
  module: string
  /** Not of the thing as it is made, but behind an upgrade or a rank: it goes along in proportion. */
  isLater: boolean
  /** The lines that give it other numbers, each with what the files have for it */
  lines(numbers: readonly number[]): [ini: string, value: string][]
}
type Where = Pick<Cell, 'kind' | 'name' | 'module' | 'isLater'>

function cellOf(path: string, field: Field, tables: readonly Table[], it: object, where: Where): Cell | null {
  const places = field.places.flatMap(place => {
    const member = memberOf(tables, place.ini), value = member === null ? undefined : (it as Record<string, unknown>)[member]
    return value === undefined ? [] : [{ ...place, now: (Array.isArray(value) ? value as number[] : [value as number]).map(SHOWN[place.form]) }]
  })
  const [first] = places
  if (!first || first.ini !== field.places[0]!.ini) return null
  return {
    path, field, now: first.now, ...where,
    lines: numbers => places.map(({ ini, form, now }) => {
      const others = now.map((old, i) => (ini === first.ini ? numbers[i]! : first.now[i] ? old * numbers[i]! / first.now[i]! : old === first.now[i] ? numbers[i]! : old))
      return [ini, others.map(WRITTEN[form]).join(' ')]
    }),
  }
}
const some = (cells: (Cell | null)[]): Cell[] => cells.filter(cell => cell !== null)

/** A time between two shots may be one by chance between two others. */
function pauseOf(path: string, field: Field, weapon: WeaponTemplate, where: Where): Cell {
  const now = SHOWN.time(weapon.m_minDelayBetweenShots), longest = SHOWN.time(weapon.m_maxDelayBetweenShots), { time } = WRITTEN
  return { path, field, now: [now], ...where, lines: ([n]) => [['DelayBetweenShots', longest === now ? time(n!) : `Min:${time(n!)} Max:${time(now === 0 ? longest : longest * n! / now)}`]] }
}
function cellsOfWeapon(before: string, weapon: WeaponTemplate, isLater: boolean): Cell[] {
  const where: Where = { kind: 'Weapon', name: weapon.getName(), module: '', isLater }, hasMagazine = weapon.m_clipSize > 0
  return some(WEAPON.map(field => {
    const path = `${before}${field.name}`
    if (field.name === 'reload' && !hasMagazine) return pauseOf(path, field, weapon, where)
    if (field.name === 'pause') return hasMagazine ? pauseOf(path, field, weapon, where) : null
    return field.name === 'shots' && !hasMagazine ? null : cellOf(path, field, [weapon.getFieldParse() as Table], weapon, where)
  }))
}
export const wordsOf = (name: string): string => name.toLowerCase().replaceAll('_', ' ')
/** Without those that nobody can be protected from */
const isNoArmor = (kind: string): boolean => kind.includes('UNRESISTABLE')
function cellsOfArmor(armor: ArmorTemplate, name: string, isLater: boolean): Cell[] {
  const cells: Cell[] = []
  for (const [i, kind] of DamageTypeFlags.getBitNames().entries()) {
    if (!kind || isNoArmor(kind) || armor.m_damageCoefficient[i] === undefined) continue
    cells.push({
      path: `armor.${wordsOf(kind)}`, field: ARMOR, now: [near(armor.m_damageCoefficient[i])], kind: 'Armor', name, module: '', isLater, lines: ([n]) => [['Armor', `${kind} ${WRITTEN.share(n!)}`]],
    })
  }
  return cells
}
/** The ways somebody has by himself. On the ground of an airfield and in a free fall nobody changes his speed. */
const WAYS = (set: LocomotorSetType): boolean => set !== LocomotorSetType.LOCOMOTORSET_TAXIING && set !== LocomotorSetType.LOCOMOTORSET_FREEFALL

const armorNames = (): Map<ArmorTemplate, string> => new Map([...G.TheArmorStore!.m_armorTemplates].map(([key, armor]) => [armor, G.TheNameKeyGenerator!.keyToName(key)]))

/** All of a thing. What stands twice, as a weapon with and without an upgrade, comes once. */
export function cellsOf(thing: ThingTemplate): Cell[] {
  const template = thing.getFinalOverride(), name = template.getName(), cells: Cell[] = []
  const own: Where = { kind: 'Object', name, module: '', isLater: false }
  for (const field of THING) cells.push(...some([cellOf(field.name, field, [template.getFieldParse() as Table], template, own)]))

  const counts = new Map<string, number>()
  for (const { first, second, m_moduleTag } of template.getBehaviorModuleInfo().m_info) {
    const where: Where = { ...own, module: m_moduleTag }
    if ('m_maxHealth' in second) cells.push(...some(BODY.map(field => cellOf(field.name, field, tablesOf(second), second, where))))
    for (const block of BLOCKS) if (isOf(block, first) && (block.isOn === undefined || (second as unknown as Record<string, unknown>)[block.isOn] === true)) {
      // The second of a kind has a number: earns2.cash
      const count = (counts.get(block.name) ?? 0) + 1
      counts.set(block.name, count)
      cells.push(...some(block.fields.map(field => cellOf(`${block.name}${count === 1 ? '' : count}.${field.name}`, field, tablesOf(second), second, where))))
    }
  }

  const ai = template.friend_getAIModuleInfo(), ways = new Set<LocomotorTemplate>()
  for (const [set, all] of ai?.m_locomotorTemplates ?? []) if (WAYS(set)) for (const way of all) if (way) ways.add(way)
  const usual = ai?.m_locomotorTemplates.get(LocomotorSetType.LOCOMOTORSET_NORMAL) ?? []
  for (const way of [...ways].sort((a, b) => Number(usual.includes(b)) - Number(usual.includes(a)))) {
    const it = way.getFinalOverride()
    cells.push(...some(WAY.map(field => cellOf(field.name, field, [it.getFieldParse() as Table], it, { kind: 'Locomotor', name: it.m_name, module: '', isLater: way !== usual[0] }))))
  }

  const sets = template.m_weaponTemplateSets, seen = new Set<string>()
  SLOTS.forEach((slot, i) => {
    let isLater = false
    for (const set of sets) {
      const weapon = set.m_template[i]
      if (!weapon || seen.has(weapon.getName())) continue
      seen.add(weapon.getName())
      cells.push(...cellsOfWeapon(`${slot}.`, weapon, isLater))
      isLater = true
    }
  })

  const names = armorNames(), armors = new Set(template.m_armorTemplateSets.map(set => set.m_template).filter(armor => armor !== null))
  let isLater = false
  for (const armor of armors) {
    cells.push(...cellsOfArmor(armor, names.get(armor) ?? '', isLater))
    isLater = true
  }
  return cells
}
/** What a thing will have of a block that it gets now, by the lines with which one begins */
export function cellsOfNew({ name: block, fields, begins = [] }: Block, name: string, module: string): Cell[] {
  const begun = new Map(begins), numberOf = ({ ini, form }: Place): number => {
    const text = begun.get(ini)
    return text === undefined ? 0 : form === 'time' ? Number(text) / 1000 : form === 'share' ? Number(text.replace('%', '')) / 100 : Number(text)
  }
  return fields.map(field => ({
    path: `${block}.${field.name}`, field, now: [numberOf(field.places[0]!)], kind: 'Object', name, module, isLater: false, lines: ([n]) => field.places.map(({ ini, form }) => [ini, WRITTEN[form](n!)]),
  }))
}
/** Some classes are one above the other: a helicopter that carries is one that carries. */
const ALSO: Record<string, readonly string[]> = { TransportContain: ['HelixContain', 'OverlordContain', 'RiderChangeContain', 'InternetHackContain'], SupplyTruckAIUpdate: ['ChinookAIUpdate', 'WorkerAIUpdate'] }
const isOf = (block: Block, kind: string): boolean => kind === block.of || (ALSO[block.of]?.includes(kind) ?? false)
/** The tag of its first module of this class */
export const moduleOf = (thing: string, kind: string): string | null =>
  G.TheThingFactory!.findTemplate(thing, false)!.getFinalOverride().getBehaviorModuleInfo().m_info.find(({ first }) => first === kind)?.m_moduleTag ?? null
/** Of which block the numbers of this class are */
export const blockOfClass = (kind: string): Block | undefined => BLOCKS.find(block => isOf(block, kind))

export function cellsOfUpgrade(upgrade: UpgradeTemplate): Cell[] {
  return some(UPGRADE.map(field => cellOf(field.name, field, [upgrade.getFieldParse() as Table], upgrade, { kind: 'Upgrade', name: upgrade.getUpgradeName(), module: '', isLater: false })))
}
const scienceNamed = (name: string): ScienceType => NAMEKEY(name) as unknown as ScienceType
/** SCIENCE_Rank3 is 3. 0 for another one */
const rankOf = (science: ScienceType): number => Number(/^SCIENCE_Rank(\d+)$/.exec(G.TheScienceStore!.getInternalNameForScience(science))?.[1] ?? 0)
export function cellsOfScience(science: ScienceInfo): Cell[] {
  const store = G.TheScienceStore!, where: Where = { kind: 'Science', name: store.getInternalNameForScience(science.m_science), module: '', isLater: false }
  const others = science.m_prereqSciences.filter(it => rankOf(it) === 0).map(it => store.getInternalNameForScience(it))
  const rank: Cell = {
    path: RANK.name, field: RANK, now: [Math.max(1, ...science.m_prereqSciences.map(rankOf))], ...where,
    lines: ([n]) => [['PrerequisiteSciences', [...others, `SCIENCE_Rank${n}`].join(' ')]],
  }
  return [...some(SCIENCE.map(field => cellOf(field.name, field, [scienceFieldParse as Table], science, where))), ...(science.m_sciencePurchasePointCost > 0 ? [rank] : [])]
}
export const scienceInfo = (name: string): ScienceInfo | null => G.TheScienceStore!.findScienceInfo(scienceNamed(name))
export function cellsOfPower(power: SpecialPowerTemplate): Cell[] {
  const it = power.getFinalOverride()
  return some(POWER.map(field => cellOf(field.name, field, [SpecialPowerTemplate.getFieldParse() as Table], it, { kind: 'SpecialPower', name: it.getName(), module: '', isLater: false })))
}
