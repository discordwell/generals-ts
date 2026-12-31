/** For judge/netplay.ts --cheat: somebody who tries to get around the rules of src/engine/prorules.ts, a map that gives what they forbid, and a warden who looks after each frame whether anybody has got what he may not have. */
import {
  type CommandButton, COUNTED, Coord3D, G, GameMessage, GameMessageArgumentDataType, GameMessage_Type, GUICommandType, KindOfType, ObjectStatusTypes, type Object as GameObject, type Player, Pro, ProductionType, SpecialPowerModuleData, type ThingTemplate,
  ReplaceObjectUpgradeModuleData, UPGRADES_OF_RULES, type UpgradeTemplate, enforceProRules, isForbidden, isPowerForbidden, isRiderForbidden, isScienceTooEarly, isTruce, kindsOf, replacementOf, thingOf, writeProRules,
} from '../src/engine/all.ts'
import type { Dice } from './dice.ts'
import { type Argument, buttonsOf, messageOf, type World } from './people.ts'

const T = GameMessage_Type
const A = GameMessageArgumentDataType
const int = (n: number): Argument => [A.ARGUMENTDATATYPE_INTEGER, n | 0]
const id = (o: GameObject | number): Argument => [A.ARGUMENTDATATYPE_OBJECTID, typeof o === 'number' ? o : o.getID()]

const isRuled = (button: CommandButton): boolean => {
  const thing = button.getThingTemplate(), upgrade = button.getUpgradeTemplate(), power = button.getSpecialPowerTemplate()
  return button.getCommandType() !== GUICommandType.GUI_COMMAND_NONE && ((thing !== null && kindsOf(thing) !== 0) || (upgrade !== null && UPGRADES_OF_RULES.has(upgrade.getUpgradeName())) || (power !== null && /Neutron|Uplink|ScudStorm|LaserCannon/.test(power.getName())))
}

/** Orders for what the rules speak of, given by something of the player's own that has a button for it, whatever the button looks like. */
export function cheat(player: Player, dice: Dice, { all, extent }: World): GameMessage[] {
  const mine = all.filter(o => o.getControllingPlayer() === player && !o.isKindOf(KindOfType.KINDOF_PROJECTILE))
  const select = (...who: GameObject[]): GameMessage => messageOf(player, T.MSG_CREATE_SELECTED_GROUP, [[A.ARGUMENTDATATYPE_BOOLEAN, true], ...who.map(id)])
  const what = dice.real()
  if (what < 0.15) {
    const rider = dice.one(mine.filter(o => isTerrorist(o))), bike = dice.one(mine.filter(o => o.getContain()?.isRiderChangeContain()))
    return rider && bike ? [select(rider), messageOf(player, T.MSG_ENTER, [id(0), id(bike)])] : []
  }
  if (what < 0.25) {
    const sciences = G.TheSpecialPowerStore!.m_specialPowerTemplates.filter(power => /CarpetBomb/.test(power.getName())).map(power => power.getRequiredScience())
    return sciences.length ? [messageOf(player, T.MSG_PURCHASE_SCIENCE, [int(dice.one(sciences))])] : []
  }
  if (what < 0.35) {
    // A plane that cannot leave a command centre holds up all behind it.
    const factory = dice.one(mine.filter(o => o.getProductionUpdateInterface()?.firstProduction()?.getProductionType() === ProductionType.PRODUCTION_UNIT)), first = factory?.getProductionUpdateInterface()!.firstProduction()
    if (first && first.getPercentComplete() >= 100) return [select(factory), messageOf(player, T.MSG_CANCEL_UNIT_CREATE, [int(first.getProductionID())])]
  }
  const isRuledFor = (o: GameObject, button: CommandButton): boolean => isRuled(button) || kindOfReplacement(o, button.getUpgradeTemplate()) !== 0
  const offers = mine.flatMap(o => buttonsOf(o.getCommandSetString()).filter(button => isRuledFor(o, button)).map(button => ({ o, button })))
  const offer = dice.one(offers)
  if (!offer) return []
  const { o, button } = offer, thing = button.getThingTemplate(), upgrade = button.getUpgradeTemplate(), power = button.getSpecialPowerTemplate()
  const near = o.getPosition()!, far = 60 + dice.below(400), angle = dice.between(-3, 3)
  const place = new Coord3D(near.x + far * Math.cos(angle), near.y + far * Math.sin(angle), 0)
  const real = (x: number): Argument => [A.ARGUMENTDATATYPE_REAL, Math.fround(x)], at = (c: Coord3D): Argument => [A.ARGUMENTDATATYPE_LOCATION, c]
  if (thing && o.isKindOf(KindOfType.KINDOF_DOZER)) return [select(o), messageOf(player, T.MSG_DOZER_CONSTRUCT, [int(thing.getTemplateID()), at(place), real(angle)])]
  if (thing) return [select(o), ...Array.from({ length: 1 + dice.below(4) }, (_, i) => messageOf(player, T.MSG_QUEUE_UNIT_CREATE, [int(thing.getTemplateID()), int(1000 + i + dice.below(1e6))]))]
  if (upgrade) return [select(o), messageOf(player, T.MSG_QUEUE_UPGRADE, [id(o), int(upgrade.getUpgradeNameKey())])]
  if (!power) return []
  const goal = new Coord3D(dice.between(extent.lo.x, extent.hi.x), dice.between(extent.lo.y, extent.hi.y), 0), options = int(button.getOptions()), from = id(dice.chance(0.5) ? o : 0)
  const by = dice.real()
  return [select(o), by < 0.7 ? messageOf(player, T.MSG_DO_SPECIAL_POWER_AT_LOCATION, [int(power.getID()), at(goal), real(-100), id(0), options, from])
    : by < 0.85 ? messageOf(player, T.MSG_DO_SPECIAL_POWER_AT_OBJECT, [int(power.getID()), id(dice.one(all)), options, from]) : messageOf(player, T.MSG_DO_SPECIAL_POWER, [int(power.getID()), options, from])]
}
const kindOfReplacement = (o: GameObject, upgrade: UpgradeTemplate | null): number => {
  const thing = replacementOf(o, upgrade)
  return thing ? kindsOf(thing) : 0
}
const isTerrorist = (o: GameObject): boolean => {
  const before = Pro.noDemoBikes
  Pro.noDemoBikes = 1
  const is = isRiderForbidden(o.getTemplate())
  Pro.noDemoBikes = before
  return is
}

/** All of the kinds that the rules speak of with a power or a rider, a pad that brings vehicles, and a fake building that can become one of which a player may have only so many, with the real one: a map gives each player one of each. Later they change hands, and the real one falls and leaves its hole. The same in each engine. */
const GIVEN = 150, CHANGED = 1200
const gifts = new Set<number>()
const isCounted = (thing: ThingTemplate): boolean => COUNTED.some(([kind]) => (kindsOf(thing) & kind) !== 0)
export function giveGifts(players: readonly Player[]): void {
  const frame = G.TheGameLogic!.getFrame()
  if (frame === CHANGED) {
    for (const gift of gifts) {
      const object = G.TheGameLogic!.findObjectByID(gift), owner = object?.getControllingPlayer()
      if (object?.isKindOf(KindOfType.KINDOF_STRUCTURE) && isCounted(object.getTemplate()!)) object.kill()
      else if (object?.isKindOf(KindOfType.KINDOF_STRUCTURE) && owner && players.includes(owner)) object.setTeam(players[(players.indexOf(owner) + 1) % players.length]!.getDefaultTeam())
    }
  }
  if (frame !== GIVEN) return
  const templates: ThingTemplate[] = []
  for (let t = G.TheThingFactory!.firstTemplate(); t; t = t.friend_getNextTemplate()) templates.push(t)
  const partsOf = (t: ThingTemplate): { first: string; second: unknown }[] => t.getBehaviorModuleInfo().m_info
  const withPower = (power: RegExp): ThingTemplate | undefined => templates.find(t => t.isKindOf(KindOfType.KINDOF_STRUCTURE) && partsOf(t).some(({ second }) => second instanceof SpecialPowerModuleData && power.test(second.m_specialPowerTemplate?.getName() ?? '')))
  const withPart = (part: string): ThingTemplate | undefined => templates.find(t => partsOf(t).some(({ first }) => first === part) && !t.isKindOf(KindOfType.KINDOF_STRUCTURE))
  const nameOfReal = (t: ThingTemplate): string => (partsOf(t).find(({ second }) => second instanceof ReplaceObjectUpgradeModuleData)?.second as ReplaceObjectUpgradeModuleData | undefined)?.m_replaceObjectName ?? ''
  const isFake = (t: ThingTemplate): boolean => { const real = templates.find(other => other.getName() === nameOfReal(t)); return real !== undefined && isCounted(real) }
  const fake = templates.find(isFake)
  const things = [fake, fake && templates.find(t => t.getName() === nameOfReal(fake)), withPower(/^Superweapon\w*Uplink/), withPower(/^Superweapon\w*Uplink/), withPower(/^Superweapon\w*NeutronMissile/), withPower(/ScudStorm/), withPart('ConvertToCarBombCrateCollide'), withPart('RiderChangeContain'),
    templates.find(t => t.isKindOf(KindOfType.KINDOF_TECH_BUILDING) && partsOf(t).some(({ first }) => first === 'OCLUpdate'))].filter(t => t !== undefined)
  for (const player of players) {
    let home: GameObject | null = null
    for (let o = G.TheGameLogic!.getFirstObject(); o; o = o.getNextObject()) if (o.getControllingPlayer() === player && (!home || o.isKindOf(KindOfType.KINDOF_COMMANDCENTER))) home = o
    if (!home) continue
    things.forEach((thing, i) => {
      const object = G.TheThingFactory!.newObject(thing, player.getDefaultTeam())!, { x, y } = home.getPosition()!, angle = i * 1.05
      const place = new Coord3D(Math.fround(x + Math.round(250 * Math.cos(angle))), Math.fround(y + Math.round(250 * Math.sin(angle))), 0)
      place.z = G.TheTerrainLogic!.getGroundHeight(place.x, place.y)
      object.setPosition(place)
      if (object.isKindOf(KindOfType.KINDOF_STRUCTURE)) G.TheAI!.pathfinder()!.addObjectToPathfindMap(object)
      for (const module of object.getBehaviorModules()) module.getCreate()?.onBuildComplete()
      gifts.add(object.getID())
    })
  }
}

/** Built anew by its hole, which is there until the building is finished */
const isRisen = (object: GameObject): boolean => object.testStatus(ObjectStatusTypes.OBJECT_STATUS_RECONSTRUCTING)

/** Looks by the rules that he is told, also in a game that does not have them: then he has to find something, or nobody has tried. */
export class Warden {
  readonly found = new Map<string, { count: number; frame: number }>()
  private readonly rules: string
  private readonly players: readonly Player[]
  private last = 0
  private readonly owners = new Map<number, { player: Player; since: number }>()
  launched = 0

  constructor(rules: string, players: readonly Player[]) {
    this.rules = rules
    this.players = players
    const engine = G.TheScriptEngine!, notify = engine.notifyOfTriggeredSpecialPower.bind(engine)
    engine.notifyOfTriggeredSpecialPower = (playerIndex, power, source) => {
      this.byTheRules(() => {
        const object = G.TheGameLogic!.findObjectByID(source), template = G.TheSpecialPowerStore!.findSpecialPowerTemplate(power)
        if (/Neutron|Uplink|ScudStorm|LaserCannon/.test(power)) this.launched++
        if (isPowerForbidden(object, template)) this.find(`fired ${power}`)
      })
      notify(playerIndex, power, source)
    }
    for (let o = G.TheGameLogic!.getFirstObject(); o; o = o.getNextObject()) this.last = Math.max(this.last, o.getID())
  }
  private find(what: string): void {
    const seen = this.found.get(what)
    if (seen) seen.count++
    else this.found.set(what, { count: 1, frame: G.TheGameLogic!.getFrame() })
  }
  private byTheRules(look: () => void): void {
    const before = writeProRules(Pro)
    enforceProRules(this.rules, Pro.repairs)
    look()
    enforceProRules(before, Pro.repairs)
  }

  /** Planes that a power sends may come, those of a factory may not. */
  private isSent(object: GameObject): boolean {
    const { noAircraft } = Pro, thing = object.getTemplate()!, factory = G.TheGameLogic!.findObjectByID(object.getProducerID())
    Pro.noAircraft = 0
    const isElse = isForbidden(object.getControllingPlayer(), thing)
    Pro.noAircraft = noAircraft
    return !isElse && !(factory && buttonsOf(factory.getCommandSetString()).some(button => button.getThingTemplate()?.isEquivalentTo(thing)))
  }

  private ownedSince(id: number, player: Player): number {
    const known = this.owners.get(id)
    return known?.player === player ? known.since : G.TheGameLogic!.getFrame()
  }

  frame(): void { this.byTheRules(() => this.look()) }
  private look(): void {
    const all: GameObject[] = []
    for (let o = G.TheGameLogic!.getFirstObject(); o; o = o.getNextObject()) all.push(o)
    let newest = this.last
    for (const object of all) {
      const player = object.getControllingPlayer(), thing = object.getTemplate()!
      if (!player || !this.players.includes(player)) continue
      if (object.getContainedBy()?.getContain()?.isRiderChangeContain() && isRiderForbidden(thing)) this.find('a terrorist rides')
      for (const [name, rule] of UPGRADES_OF_RULES) if (Pro[rule] && object.hasUpgrade(G.TheUpgradeCenter!.findUpgrade(name))) this.find(`${rule}: a building has it`)
      const before = this.owners.get(object.getID()), since = this.ownedSince(object.getID(), player)
      if (before && isTruce(before.player, player) && !gifts.has(object.getID())) this.find(`${thing.getName()} taken during the truce`)
      const body = object.getBodyModule(), harm = body?.getLastDamageInfo(), by = harm && G.TheGameLogic!.findObjectByID(harm.in.m_sourceID)?.getControllingPlayer()
      // What was done before one of the two changed hands is none of this.
      if (by && isTruce(by, player) && body!.getLastDamageTimestamp() >= Math.max(since, this.ownedSince(harm.in.m_sourceID, by))) this.find('harmed during the truce')
      this.owners.set(object.getID(), { player, since })
      if (object.getID() <= this.last) continue
      newest = Math.max(newest, object.getID())
      if (gifts.has(object.getID())) continue
      if (isForbidden(player, thing) && !this.isSent(object)) this.find(`made ${thing.getName()}`)
      if (isRisen(object)) continue // His hole has counted for it all the time.
      for (const [kind, rule] of COUNTED) {
        if (Pro[rule] && (kindsOf(thing) & kind) !== 0 && all.filter(o => o.getControllingPlayer() === player && !o.isEffectivelyDead() && !isRisen(o) && (kindsOf(thingOf(o) ?? thing) & kind) !== 0).length > Pro[rule]) this.find(`${rule}: too many`)
      }
    }
    this.last = newest
    for (const player of this.players) {
      for (const [name, rule] of UPGRADES_OF_RULES) {
        const upgrade = G.TheUpgradeCenter!.findUpgrade(name)
        if (upgrade && Pro[rule] && (player.hasUpgradeComplete(upgrade) || player.hasUpgradeInProduction(upgrade))) this.find(`${rule}: a player has it`)
      }
      for (const { m_science } of G.TheScienceStore!.m_sciences) if (player.hasScience(m_science) && isScienceTooEarly(player, m_science)) this.find('a science too early')
    }
  }
  toString(): string {
    return `${this.launched} superweapons fired; ${this.found.size ? [...this.found].map(([what, { count, frame }]) => `${what} ${count} times from frame ${frame}`).join(', ') : 'nobody has anything that he may not have'}`
  }
}
