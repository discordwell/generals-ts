// Ours and not translated: what the rules of prorules.ts forbid. The translated functions ask here at the place where the original decides, so an order that is forbidden does nothing, whoever gives it and however.
// What a rule speaks of is recognised by its modules, kinds and powers, and only where they do not tell it by its name. What a balance set bans and limits (`Bans` in changes.ts, docs/balance.md) is asked at the same places.

import {
  Bans, type CommandButton, type DamageInfo, G, GUICommandType, KindOfType, LOGICFRAMES_PER_SECOND, LocomotorSetType, type Object, ObjectID, OpenContainModuleData, type Player, Pro, type ProRule, JetAIUpdateModuleData, ProductionType, RebuildHoleBehavior, Relationship,
  ReplaceObjectUpgrade, type ScienceType, SpecialPowerModuleData, thingOf, SpecialPowerType, type Coord3D, ICoord3D, type Limit, PolygonTrigger, readLimit, REAL_TO_INT, sayLimit, type SpecialPowerTemplate, type ThingTemplate, type UpgradeTemplate,
} from './all.ts'

const T = SpecialPowerType

/** Things that a rule speaks of, as bits: one thing can be several of them. */
const CANNON = 1, SILO = 2, OTHER_SUPERWEAPON = 4, AURORA = 8, TERRORIST = 0x10, CAPTURER = 0x20, COMBAT_CHINOOK = 0x40, HUMVEE = 0x80, BATTLE_BUS = 0x100, NUKE_CANNON = 0x200, HACKER = 0x400, BLACK_MARKET = 0x800,
  DROP_ZONE = 0x1000, AIRCRAFT = 0x2000, UNIT = 0x4000

/** Those of which a rule says how many a player may have. */
export const COUNTED: readonly [number, ProRule][] = [
  [COMBAT_CHINOOK, 'combatChinooks'], [HUMVEE, 'humvees'], [BATTLE_BUS, 'battleBuses'], [NUKE_CANNON, 'nukeCannons'], [HACKER, 'hackers'], [BLACK_MARKET, 'blackMarkets'], [DROP_ZONE, 'dropZones'], [UNIT, 'units'],
]

export const UPGRADES_OF_RULES = new Map<string, ProRule>([
  ['Demo_Upgrade_SuicideBomb', 'noDemolitions'], ['Upgrade_ChinaTacticalNukeMig', 'noNukeMigs'], ['Upgrade_ChinaNeutronShells', 'noNeutron'], ['Upgrade_ChinaEMPMines', 'noNeutron'],
  ['AirF_Upgrade_StealthComanche', 'noStealthComanches'],
])

function kindOfPower(power: SpecialPowerTemplate): number {
  switch (power.getSpecialPowerType()) {
    case T.SPECIAL_PARTICLE_UPLINK_CANNON:
    case T.SUPW_SPECIAL_PARTICLE_UPLINK_CANNON:
    case T.LAZR_SPECIAL_PARTICLE_UPLINK_CANNON:
      return CANNON
    case T.SPECIAL_NEUTRON_MISSILE:
    case T.NUKE_SPECIAL_NEUTRON_MISSILE:
    case T.SUPW_SPECIAL_NEUTRON_MISSILE:
      return SILO
    case T.SPECIAL_SCUD_STORM:
    case T.SUPR_SPECIAL_CRUISE_MISSILE:
      return OTHER_SUPERWEAPON
    case T.SPECIAL_INFANTRY_CAPTURE_BUILDING:
      return CAPTURER
    default:
      return 0
  }
}

let known = new WeakMap<ThingTemplate, number>()
/** A balance set gives things other modules, and takes them back: what they were called in the game before says nothing any more, and somebody else in the room may not have played that one. */
export const forgetKinds = (): void => void (known = new WeakMap())
/** 0 for a thing that no rule speaks of */
export function kindsOf(thing: ThingTemplate): number {
  const template = thing.getFinalOverride() as ThingTemplate
  let kinds = known.get(template)
  if (kinds !== undefined) return kinds

  kinds = 0
  const modules = template.getBehaviorModuleInfo(), names = new Set<string>()
  let passengersFire = false
  for (let i = 0; i < modules.getCount(); i++) {
    const data = modules.getNthData(i)
    names.add(modules.getNthName(i))
    if (data instanceof SpecialPowerModuleData && data.m_specialPowerTemplate) kinds |= kindOfPower(data.m_specialPowerTemplate)
    if (data instanceof JetAIUpdateModuleData && data.m_attackingLoco === LocomotorSetType.LOCOMOTORSET_SUPERSONIC) kinds |= AURORA
    if (data instanceof OpenContainModuleData && data.m_passengersAllowedToFire) passengersFire = true
  }
  const isCombatChinook = names.has('ChinookAIUpdate') && passengersFire && template.isKindOf(KindOfType.KINDOF_HARVESTER)
  if (isCombatChinook) kinds |= COMBAT_CHINOOK
  if (names.has('ConvertToCarBombCrateCollide')) kinds |= TERRORIST
  if (names.has('HackInternetAIUpdate')) kinds |= HACKER
  if (names.has('UndeadBody') && passengersFire) kinds |= BATTLE_BUS
  if (names.has('DeployStyleAIUpdate') && !template.isKindOf(KindOfType.KINDOF_DRONE)) kinds |= NUKE_CANNON
  if (template.isKindOf(KindOfType.KINDOF_FS_TECHNOLOGY)) kinds |= (names.has('AutoDepositUpdate') ? BLACK_MARKET : 0) | (names.has('OCLUpdate') ? DROP_ZONE : 0)
  if (template.getName().endsWith('AmericaVehicleHumvee')) kinds |= HUMVEE
  // Those that only gather supplies are no aircraft here: without them there would be no money.
  if (template.isKindOf(KindOfType.KINDOF_AIRCRAFT) && (isCombatChinook || !template.isKindOf(KindOfType.KINDOF_HARVESTER))) kinds |= AIRCRAFT
  const is = (kind: KindOfType): boolean => template.isKindOf(kind), K = KindOfType
  if ((is(K.KINDOF_INFANTRY) || is(K.KINDOF_VEHICLE) || is(K.KINDOF_AIRCRAFT)) && (isCombatChinook || !(is(K.KINDOF_DOZER) || is(K.KINDOF_HARVESTER) || is(K.KINDOF_DRONE) || is(K.KINDOF_IGNORED_IN_GUI)))) kinds |= UNIT
  known.set(template, kinds)
  return kinds
}

const mayHaveCannon = (player: Player): boolean => Pro.oneCannon !== 0 && player.getSide() === 'AmericaSuperWeaponGeneral'
const mayHaveSilo = (player: Player): boolean => (Pro.silos === 2 ? player.getBaseSide() === 'China' : Pro.silos === 1 && (player.getSide() === 'China' || player.getSide() === 'ChinaTankGeneral'))

/** Whether anything is forbidden in this game */
export const isRuled = (): boolean => Pro.on || Bans.on

/** What a player may never build */
export function isForbidden(player: Player | null, thing: ThingTemplate | null): boolean {
  if (!isRuled() || !player || !thing) return false
  if (Bans.things.size > 0 && Bans.things.has(thing.getFinalOverride())) return true
  const kinds = kindsOf(thing)
  if (Pro.noSuperweapons && ((kinds & OTHER_SUPERWEAPON) !== 0 || ((kinds & CANNON) !== 0 && !mayHaveCannon(player)) || ((kinds & SILO) !== 0 && !mayHaveSilo(player)))) return true
  return (Pro.noAuroras !== 0 && (kinds & AURORA) !== 0) || (Pro.noAircraft !== 0 && (kinds & AIRCRAFT) !== 0)
}

/** What an upgrade makes of a building: of a fake one the real one */
export function replacementOf(object: Object, upgrade: UpgradeTemplate | null): ThingTemplate | null {
  if (!upgrade) return null
  for (const module of object.getBehaviorModules()) {
    if (module instanceof ReplaceObjectUpgrade && module.isTriggeredBy(upgrade.getUpgradeName())) return G.TheThingFactory!.findTemplate(module.getReplaceObjectUpgradeModuleData().m_replaceObjectName)
  }
  return null
}

/** Whether a building rises again beside its hole. Then it counts, and the hole does not. */
function isBeingRebuilt(hole: Object): boolean {
  const building = G.TheGameLogic!.findObjectByID(RebuildHoleBehavior.getRebuildHoleBehaviorInterfaceFromObject(hole)?.getReconstructedBuildingID() ?? ObjectID.INVALID_ID)
  return building !== null && !building.isEffectivelyDead()
}

const counted = { is: (_thing: ThingTemplate): boolean => false, count: 0 }
const countThing = (thing: ThingTemplate | null): void => { if (thing && counted.is(thing)) ++counted.count }
function countKind(object: Object): void {
  if (object.isEffectivelyDead()) return
  if (!object.isKindOf(KindOfType.KINDOF_REBUILD_HOLE) || !isBeingRebuilt(object)) countThing(thingOf(object))
  const factory = object.getProductionUpdateInterface()
  if (!factory) return
  for (let entry = factory.firstProduction(); entry; entry = factory.nextProduction(entry)) {
    countThing(entry.getProductionType() === ProductionType.PRODUCTION_UNIT ? entry.getProductionObject() : replacementOf(object, entry.getProductionUpgrade()))
  }
}
/** What the player has of a kind, also under construction, ordered in a factory, or about to rise from a hole */
function countOf(player: Player, is: (thing: ThingTemplate) => boolean): number {
  counted.is = is
  counted.count = 0
  player.iterateObjects(countKind, undefined)
  return counted.count
}

/** Whether a player has as many of such a thing as he may have */
export function hasEnough(player: Player | null, thing: ThingTemplate | null): boolean {
  if (!isRuled() || !player || !thing) return false
  const kinds = kindsOf(thing), isOf = (kind: number) => (it: ThingTemplate): boolean => (kindsOf(it) & kind) !== 0
  if (Pro.noSuperweapons && (kinds & (CANNON | SILO)) !== 0 && countOf(player, isOf(kinds & (CANNON | SILO))) >= 1) return true
  return COUNTED.some(([kind, rule]) => (kinds & kind) !== 0 && Pro[rule] !== 0 && countOf(player, isOf(kind)) >= Pro[rule]) ||
    Bans.limits.some(({ most, things }) => things.has(thing.getFinalOverride()) && countOf(player, it => things.has(it.getFinalOverride())) >= most)
}

const KIND_OF_LIMITED: Record<Limit['what'], KindOfType> = { defences: KindOfType.KINDOF_FS_BASE_DEFENSE, superweapons: KindOfType.KINDOF_FS_SUPERWEAPON, buildings: KindOfType.KINDOF_STRUCTURE }
function isIn(area: PolygonTrigger, { x, y }: Coord3D): boolean {
  const at = new ICoord3D()
  at.x = REAL_TO_INT(x)
  at.y = REAL_TO_INT(y)
  return area.pointInTrigger(at)
}
/** The limit of a place of the map that he has reached there, or null. This is for the picture at his pointer: whether he builds is the business of the engine in Rust (isPlaceFull in rust/economy/src/countforbidden.rs), which alone plays with this rule. */
export function fullPlace(player: Player | null, thing: ThingTemplate, at: Coord3D): Limit | null {
  if (!Pro.placedDefences || !player) return null
  for (let area = PolygonTrigger.getFirstPolygonTrigger(); area; area = area.getNext()) {
    const limit = readLimit(area.getTriggerName())
    if (!limit || !thing.isKindOf(KIND_OF_LIMITED[limit.what]) || !isIn(area, at)) continue
    let count = 0
    player.iterateObjects(object => {
      if (object.isEffectivelyDead() || (object.isKindOf(KindOfType.KINDOF_REBUILD_HOLE) && isBeingRebuilt(object))) return
      if (thingOf(object)?.isKindOf(KIND_OF_LIMITED[limit.what]) && isIn(area, object.getPosition()!)) ++count
    }, undefined)
    if (count >= limit.most) return limit
  }
  return null
}

/** What he reads at his pointer who wants to build where he has enough, or '' */
export function whyFull(builder: Object | null, thing: ThingTemplate | null, at: Coord3D | null): string {
  const limit = builder && thing && at ? fullPlace(builder.getControllingPlayer(), thing, at) : null
  return limit ? sayLimit(limit) : ''
}

/** For computer players, who leave out what they cannot get, and for whatever comes without being built */
export const isOutOfReach = (player: Player | null, thing: ThingTemplate | null): boolean => isForbidden(player, thing) || hasEnough(player, thing)
/** An upgrade that would give a real building where no more may be had */
export const isReplacementOutOfReach = (object: Object, upgrade: UpgradeTemplate | null): boolean => isRuled() && isOutOfReach(object.getControllingPlayer(), replacementOf(object, upgrade))

export function isUpgradeForbidden(upgrade: UpgradeTemplate | null): boolean {
  if (!isRuled() || !upgrade) return false
  if (Bans.upgrades.has(upgrade)) return true
  const rule = UPGRADES_OF_RULES.get(upgrade.getUpgradeName())
  return rule !== undefined && Pro[rule] !== 0
}

const older = { than: 0, isThere: false }
function lookForOlderCannon(object: Object): void {
  if (object.getID() < older.than && (kindsOf(object.getTemplate()!) & CANNON) !== 0 && !object.isEffectivelyDead()) older.isThere = true
}

/** A superweapon that its owner may not fire, wherever he has it from. Of several cannons that one may have been captured only the oldest fires. */
export function isPowerForbidden(object: Object | null, power: SpecialPowerTemplate | null): boolean {
  if (!object || !power) return false
  if (Bans.powers.size > 0 && Bans.powers.has(power.getFinalOverride())) return true
  if (!Pro.noSuperweapons) return false
  const kind = kindOfPower(power)
  if ((kind & (CANNON | SILO | OTHER_SUPERWEAPON)) === 0) return false
  const player = object.getControllingPlayer()
  if (kind !== CANNON || !player || !mayHaveCannon(player)) return true
  older.than = object.getID()
  older.isThere = false
  player.iterateObjects(lookForOlderCannon, undefined)
  return older.isThere
}

/** A science that nobody may have, or that the player's rank does not allow yet */
export function isScienceTooEarly(player: Player | null, science: ScienceType): boolean {
  if (Bans.sciences.has(science)) return true
  return Pro.carpetBombing !== 0 && player !== null && player.getRankLevel() < Pro.carpetBombing &&
    G.TheSpecialPowerStore!.m_specialPowerTemplates.some(power => power.getSpecialPowerType() === T.AIRF_SPECIAL_CARPET_BOMB && power.getRequiredScience() === science)
}

export const isRiderForbidden = (rider: ThingTemplate | null): boolean => Pro.noDemoBikes !== 0 && rider !== null && (kindsOf(rider) & TERRORIST) !== 0

/** Who comes with a cycle instead: the one of its riders who can capture buildings, or else the first who may */
export function findRiderInstead(names: readonly string[]): ThingTemplate | null {
  const riders = names.map(name => G.TheThingFactory!.findTemplate(name)).filter(rider => rider !== null && !isRiderForbidden(rider))
  return riders.find(rider => (kindsOf(rider!) & CAPTURER) !== 0) ?? riders[0] ?? null
}

/** Seconds until the truce is over */
export const truceLeft = (): number => (Pro.truce === 0 ? 0 : Math.max(0, Pro.truce * 60 - Math.floor(G.TheGameLogic!.getFrame() / LOGICFRAMES_PER_SECOND)))

/** Whether two have to leave each other alone: both play, and they are no allies. Who belongs to the map may be fought. */
export function isTruce(one: Player | null, other: Player | null): boolean {
  return Pro.truce !== 0 && one !== null && other !== null && one !== other && truceLeft() > 0 && one.isPlayableSide() && other.isPlayableSide() && one.getRelationship(other.getDefaultTeam()) !== Relationship.ALLIES
}
/** During the truce enemies are neutral to each other, so nobody aims at another by himself. */
export const orTruce = (relationship: Relationship, one: Player | null, other: Player | null): Relationship =>
  relationship === Relationship.ENEMIES && truceLeft() > 0 && one !== other && one?.isPlayableSide() && other?.isPlayableSide() ? Relationship.NEUTRAL : relationship

/** For the voice that warns of superweapons: during the truce an enemy is one all the same. */
export const isNoEnemy = (player: Player, object: Object): boolean => player.getRelationship(object.getTeam()) !== Relationship.ENEMIES && !isTruce(player, object.getControllingPlayer())

export function isHarmForbidden(victim: Object, { in: { m_sourceID, m_sourcePlayerMask } }: DamageInfo): boolean {
  const source = G.TheGameLogic!.findObjectByID(m_sourceID)
  return isTruce(source ? source.getControllingPlayer() : G.ThePlayerList!.getPlayerFromMask(m_sourcePlayerMask), victim.getControllingPlayer())
}

export function isCommandForbidden(player: Player, object: Object, command: CommandButton): boolean {
  if (!isRuled()) return false
  switch (command.getCommandType()) {
    case GUICommandType.GUI_COMMAND_DOZER_CONSTRUCT:
    case GUICommandType.GUI_COMMAND_UNIT_BUILD:
      return isForbidden(player, command.getThingTemplate())
    case GUICommandType.GUI_COMMAND_PLAYER_UPGRADE:
    case GUICommandType.GUI_COMMAND_OBJECT_UPGRADE:
      return isUpgradeForbidden(command.getUpgradeTemplate())
    case GUICommandType.GUI_COMMAND_SPECIAL_POWER:
    case GUICommandType.GUI_COMMAND_SPECIAL_POWER_FROM_SHORTCUT:
      return isPowerForbidden(object, command.getSpecialPowerTemplate())
    default:
      return false
  }
}
