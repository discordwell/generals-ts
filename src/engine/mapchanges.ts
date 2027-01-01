// Not in the C++. The map.ini of a map writes over some of the rules in place, and no reset() gives them back: they hold for all games that come after it in this program. In a game over a network one player may have
// played such a map before and the other one not, so such a game begins with the rules as they are in the files.
import {
  ArmorTemplate, AudioEventInfo, AudioEventRTS, G, Handicap, Money, MultiplayerColorDefinition, MultiplayerSettings, ObjectCreationList, PlayerTemplate, RGBColor, TerrainRoadCollection, TerrainRoadType, TerrainType,
  TerrainTypeCollection, UpgradeCenter, UpgradeTemplate, WeaponBonus, WeaponBonusSet,
} from './all.ts'

/** Each thing, and what it held. */
export type KeptRules = Map<object, object>

function keep(thing: unknown, kinds: Set<unknown>, kept: KeptRules): void {
  if (typeof thing !== 'object' || thing === null || kept.has(thing)) return
  if (thing instanceof Map) kept.set(thing, new Map(thing))
  else if (Array.isArray(thing)) kept.set(thing, thing.slice())
  else if (kinds.has(thing.constructor)) kept.set(thing, { ...thing })
  else return
  for (const part of thing instanceof Map ? thing.values() : Object.values(thing)) keep(part, kinds, kept)
}

/** Before the first map.ini is read */
export function keepRules(): void {
  const engine = G.TheGameEngine!
  if (engine.m_rulesOfFiles) return
  const kept: KeptRules = (engine.m_rulesOfFiles = new Map())
  const kinds = new Set<unknown>([
    ArmorTemplate, AudioEventInfo, AudioEventRTS, Handicap, Money, MultiplayerColorDefinition, MultiplayerSettings, ObjectCreationList, PlayerTemplate, RGBColor, TerrainRoadCollection, TerrainRoadType, TerrainType,
    TerrainTypeCollection, UpgradeCenter, UpgradeTemplate, WeaponBonus, WeaponBonusSet,
  ])
  for (const rules of [
    G.TheArmorStore!.m_armorTemplates, G.TheObjectCreationListStore!.m_ocls, G.ThePlayerTemplateStore!.m_playerTemplates, G.TheUpgradeCenter, G.TheMultiplayerSettings, G.TheTerrainTypes, G.TheTerrainRoads,
    G.TheAudio!.m_allAudioEventInfo, G.TheWritableGlobalData!.m_weaponBonusSet, ...G.TheWeaponStore!.m_weaponTemplateVector.map(({ m_extraBonus }) => m_extraBonus),
  ]) keep(rules, kinds, kept)
  // A recording has the numbers of what the map brings along, and shall play in an engine that has played nothing before.
  kept.set(G.TheThingFactory!, { m_nextTemplateID: G.TheThingFactory!.m_nextTemplateID })
  kept.set(G.TheSpecialPowerStore!, { m_nextSpecialPowerID: G.TheSpecialPowerStore!.m_nextSpecialPowerID })
}

function putBack(kept: KeptRules): void {
  for (const [thing, before] of kept) {
    if (thing instanceof Map) {
      thing.clear()
      for (const [key, value] of before as typeof thing) thing.set(key, value)
    } else if (Array.isArray(thing)) thing.splice(0, thing.length, ...before as unknown[])
    else Object.assign(thing, before)
  }
}
/** At the start of a game over a network */
export function giveBackRules(): void { putBack(G.TheGameEngine!.m_rulesOfFiles ?? new Map()) }

/** What is worked out from the numbers of the files, as a balance set is, must not depend on which maps somebody has played before. Afterwards all is again as they have left it. */
export function withRulesOfFiles<T>(act: () => T): T {
  const files = G.TheGameEngine?.m_rulesOfFiles
  if (!files) return act()
  const now: KeptRules = new Map()
  for (const [thing, before] of files) now.set(thing, thing instanceof Map ? new Map(thing) : Array.isArray(thing) ? thing.slice() : Object.fromEntries(Object.keys(before).map(name => [name, (thing as Record<string, unknown>)[name]])))
  putBack(files)
  try {
    return act()
  } finally {
    putBack(now)
  }
}
