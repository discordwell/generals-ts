/** What there is to be measured, read from the player's own files by the engine in TypeScript: every thing that can fight, move, be built or be bought, in both games. It only says what is worth a scene; all numbers come from playing. */
import {
  ArmorSetType, type ArmorTemplate, type CommandButton, type DamageType, G, KEYNAME, KindOfType as K, LocomotorSetType, type ModuleData, type PlayerTemplate, SpawnBehaviorModuleData, type SpecialPowerTemplate, SpecialPowerModuleData, type ThingTemplate, type UpgradeMuxData, type UpgradeTemplate,
  UpgradeType, WeaponSetType, type WeaponTemplate,
} from '../../src/engine/all.ts'
import { buttonsOf } from '../people.ts'

const LOGIC = 30

export interface WeaponKind { name: string; slot: number; range: number; least: number; anti: number; /** Seconds until it has fired twice and loaded once. */ cycle: number; radius: number; projectile: ThingTemplate | null; damage: DamageType }
export interface Kind {
  /** Ours: the place in the list. */
  number: number
  name: string
  side: string
  template: ThingTemplate
  is: (...kinds: K[]) => boolean
  radius: number
  /** By the conditions under which it has them. */
  weapons: { when: string; weapons: WeaponKind[] }[]
  range: number
  /** How far it shoots or looks for somebody. */
  sight: number
  moves: boolean
  flies: boolean
  /** Above the ground, when it stands still in the air. */
  height: number
  /** Lists of upgrades that change it, each list to be given at once. */
  upgrades: string[][]
  modules: { name: string; data: ModuleData }[]
  powers: SpecialPowerTemplate[]
  /** What can be clicked on it. */
  buttons: CommandButton[]
  /** Who has a button for it. */
  makers: string[]
}
export interface Offer { kind: Kind; maker: Kind }
export interface Faction { name: string; side: string; template: PlayerTemplate }

/** Those that somebody can begin with. */
export const factions = (): Faction[] => G.ThePlayerTemplateStore!.m_playerTemplates.filter(t => t.isPlayableSide() && t.getStartingBuilding() !== '' && (G.TheChallengeGenerals?.getGeneralByTemplateName(t.getName())?.isStartingEnabled() ?? true)).map(t => ({ name: t.getName(), side: t.getSide(), template: t }))

function* templates(): Generator<ThingTemplate> { for (let t = G.TheThingFactory!.firstTemplate(); t; t = t.friend_getNextTemplate()) yield t }
export function* allUpgrades(): Generator<UpgradeTemplate> { for (let u = G.TheUpgradeCenter!.firstUpgradeTemplate(); u; u = u.friend_getNext()) yield u }

const weaponOf = (weapon: WeaponTemplate, slot: number): WeaponKind => ({
  name: weapon.getName(), slot, range: weapon.getUnmodifiedAttackRange(), least: weapon.m_minimumAttackRange, anti: weapon.getAntiMask(), projectile: weapon.getProjectileTemplate(), radius: Math.max(weapon.m_primaryDamageRadius, weapon.m_secondaryDamageRadius),
  damage: weapon.m_damageType, cycle: (2 * weapon.m_maxDelayBetweenShots + Math.max(0, Math.min(weapon.getClipSize(), 60) - 1) * weapon.m_maxDelayBetweenShots + weapon.m_clipReloadTime + weapon.m_preAttackDelay) / LOGIC,
})

/** Names of the sets of flags, for `when`. */
const SETS = Object.entries(WeaponSetType).filter(([name]) => name.startsWith('WEAPONSET_') && !name.endsWith('_COUNT')).map(([name, bit]) => [name.replace('WEAPONSET_', ''), bit] as const)

export function listKinds(): Kind[] {
  // First what can be had in a game, from the first building on, then the rest that fights, moves or has a price: what powers send, what stands on maps.
  const order = new Set<ThingTemplate>(), makers = new Map<ThingTemplate, Set<string>>(), waiting: ThingTemplate[] = []
  const meet = (t: ThingTemplate | null, maker = ''): void => {
    if (!t) return
    if (maker) makers.get(t)?.add(maker) ?? makers.set(t, new Set([maker]))
    if (!order.has(t)) {
      order.add(t)
      waiting.push(t)
    }
  }
  const find = (name: string): ThingTemplate | null => (name ? G.TheThingFactory!.findTemplate(name) : null)
  for (const { template } of factions()) {
    meet(find(template.getStartingBuilding()))
    for (const name of template.m_startingUnits) meet(find(name))
    while (waiting.length) {
      const t = waiting.shift()!
      for (const button of buttonsOf(t.friend_getCommandSetString())) meet(button.getThingTemplate(), t.getName())
      for (const { second } of t.getBehaviorModuleInfo().m_info) if (second instanceof SpawnBehaviorModuleData) for (const name of second.m_spawnTemplateNameData) meet(find(name))
    }
  }
  const sides = new Set(factions().map(({ side }) => side))
  const isWorth = (t: ThingTemplate): boolean => !t.isKindOf(K.KINDOF_PROJECTILE) && (t.m_weaponTemplateSets.some(set => set.hasAnyWeapons()) || t.isBuildableItem() || (t.friend_getAIModuleInfo()?.m_locomotorTemplates.size ?? 0) > 0)
  for (const t of templates()) if (isWorth(t) && sides.has(t.getDefaultOwningSide())) order.add(t)
  for (const t of templates()) if (isWorth(t)) order.add(t)

  return [...order].map((template, number) => kindOf(template, number, [...makers.get(template) ?? []]))
}

/** The upgrades that a module waits for, each list to be given at once. */
function upgradesOf(data: ModuleData): string[][] {
  const mux = (data as { m_upgradeMuxData?: UpgradeMuxData }).m_upgradeMuxData
  if (!mux) return []
  const names = [...new Set([...mux.m_activationUpgradeNames, ...mux.m_triggerUpgradeNames])].sort()
  return (mux.m_requiresAllTriggers ? [names] : names.map(name => [name])).filter(list => list.length > 0)
}

export function kindOf(template: ThingTemplate, number: number, makers: string[] = []): Kind {
  const is = (...kinds: K[]): boolean => kinds.every(kind => template.isKindOf(kind)), modules = template.getBehaviorModuleInfo().m_info.map(({ first, second }) => ({ name: first, data: second }))
  const weapons = template.m_weaponTemplateSets.map(set => ({ when: SETS.filter(([, bit]) => set.m_types.test(bit)).map(([name]) => name).join(' '), weapons: set.m_template.flatMap((weapon, slot) => (weapon ? [weaponOf(weapon, slot)] : [])) })).filter(set => set.weapons.length > 0)
  const upgrades = new Map<string, string[]>()
  for (const { data } of modules) for (const list of upgradesOf(data)) upgrades.set(list.join(), list)
  // And those that change whoever belongs to it, as the men of a mob, when its player has them.
  for (const { data } of modules) if (data instanceof SpawnBehaviorModuleData) for (const name of data.m_spawnTemplateNameData) for (const { second } of G.TheThingFactory!.findTemplate(name)?.getBehaviorModuleInfo().m_info ?? []) for (const list of upgradesOf(second)) if (list.every(isPlayers)) upgrades.set(list.join(), list)
  const locomotors = template.friend_getAIModuleInfo()?.m_locomotorTemplates.get(LocomotorSetType.LOCOMOTORSET_NORMAL) ?? []
  return {
    number, name: template.getName(), side: template.getDefaultOwningSide(), template, is, radius: template.getTemplateGeometryInfo().getBoundingCircleRadius(), weapons, range: Math.max(0, ...weapons.flatMap(set => set.weapons.map(weapon => weapon.range))),
    sight: Math.max(100, template.m_visionRange, ...weapons.flatMap(set => set.weapons.map(weapon => Math.min(weapon.range, 1000)))), buttons: buttonsOf(template.friend_getCommandSetString()), moves: locomotors.length > 0 && !is(K.KINDOF_IMMOBILE), flies: is(K.KINDOF_AIRCRAFT), height: Math.max(0, ...locomotors.map(locomotor => locomotor?.m_preferredHeight ?? 0)), upgrades: [...upgrades.values()], modules,
    powers: modules.flatMap(({ data }) => (data instanceof SpecialPowerModuleData && data.m_specialPowerTemplate ? [data.m_specialPowerTemplate] : [])), makers,
  }
}

export const upgradeNamed = (name: string): UpgradeTemplate | null => G.TheUpgradeCenter!.findUpgrade(name)
export const isPlayers = (name: string): boolean => upgradeNamed(name)?.getUpgradeType() === UpgradeType.UPGRADE_TYPE_PLAYER

/** What a thing needs so that it has one of its other armours. */
export interface Wearing { rank?: number; upgrades?: readonly string[]; salvage?: number }
/** One thing for each kind of armour, the first that has it, and with what it has it. */
export function armours(kinds: readonly Kind[]): { armour: string; kind: Kind; wearing: Wearing }[] {
  const found = new Map<ArmorTemplate, { kind: Kind; wearing: Wearing }>()
  for (const kind of kinds) {
    if (!kind.modules.some(({ data }) => /Body/.test(data.constructor.name)) || kind.is(K.KINDOF_MOB_NEXUS)) continue
    for (const { m_types: when, m_template: armour } of kind.template.m_armorTemplateSets) {
      if (!armour || found.has(armour)) continue
      const upgrades = kind.modules.filter(({ name }) => name === 'ArmorUpgrade').flatMap(({ data }) => upgradesOf(data).flat())
      if (!when.any()) found.set(armour, { kind, wearing: {} })
      else if (when.test(ArmorSetType.ARMORSET_PLAYER_UPGRADE) && upgrades.length) found.set(armour, { kind, wearing: { upgrades } })
      else if (when.test(ArmorSetType.ARMORSET_CRATE_UPGRADE_TWO)) found.set(armour, { kind, wearing: { salvage: 2 } })
      else if (when.test(ArmorSetType.ARMORSET_CRATE_UPGRADE_ONE)) found.set(armour, { kind, wearing: { salvage: 1 } })
      else if (when.test(ArmorSetType.ARMORSET_HERO)) found.set(armour, { kind, wearing: { rank: 3 } })
      else if (when.test(ArmorSetType.ARMORSET_ELITE)) found.set(armour, { kind, wearing: { rank: 2 } })
      else if (when.test(ArmorSetType.ARMORSET_VETERAN)) found.set(armour, { kind, wearing: { rank: 1 } })
    }
  }
  return [...found].map(([armour, one]) => ({ armour: nameOfArmour(armour), ...one }))
}
function nameOfArmour(armour: ArmorTemplate): string {
  for (const [key, template] of G.TheArmorStore!.m_armorTemplates) if (template === armour) return G.TheNameKeyGenerator!.keyToName(key as never)
  return '?'
}

/** What a side can have, each thing with the first who makes it. */
export function offers(faction: Faction, kinds: readonly Kind[]): Offer[] {
  const named = new Map(kinds.map(kind => [kind.name, kind])), found = new Map<Kind, Kind>(), waiting = [faction.template.getStartingBuilding(), ...faction.template.m_startingUnits].flatMap(name => named.get(name) ?? []), seen = new Set(waiting)
  while (waiting.length) {
    const maker = waiting.shift()!
    for (const button of maker.buttons) {
      const kind = named.get(button.getThingTemplate()?.getName() ?? '')
      if (!kind) continue
      if (!found.has(kind)) found.set(kind, maker)
      if (!seen.has(kind)) {
        seen.add(kind)
        waiting.push(kind)
      }
    }
  }
  return [...found].map(([kind, maker]) => ({ kind, maker }))
}

/** What has to stand and to be known before something may be built, and before that. */
export function needs(kind: Kind, kinds: readonly Kind[], done = { things: new Set<Kind>(), sciences: new Set<string>() }): typeof done {
  for (const { m_prereqUnits, m_prereqSciences } of kind.template.m_prereqInfo) {
    for (const science of m_prereqSciences) done.sciences.add(KEYNAME(science as never))
    const [unit] = m_prereqUnits, needed = kinds.find(({ template }) => template === unit?.unit)
    if (needed && !done.things.has(needed)) {
      done.things.add(needed)
      needs(needed, kinds, done)
    }
  }
  return done
}
