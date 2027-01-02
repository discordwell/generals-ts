/** People who give orders, whose choices follow from a seed: judge/orders.ts writes them into a recording, judge/netplay.ts sends them over a line. What can be ordered is read from the CommandSets of the game at run time. */
import {
  AbleToAttackType, BuildAssistant_LocalLegalToBuildOptions, CanAttackResult, CanEnterType, CanMakeType, CommandOption, CommandSourceType, type CommandButton, Coord3D, G, GameMessage, GameMessageArgumentDataType,
  GameMessage_Type, GUICommandType, GuardMode, KindOfType, LegalBuildCode, MAX_COMMANDS_PER_SET, type Object as GameObject, ObjectStatusTypes, type Player, Region3D,
  ProductionType, RTS, Relationship, ScienceType, SpecialPowerType, patternOf,
} from '../src/engine/all.ts'
import type { Dice } from './dice.ts'

const T = GameMessage_Type
const A = GameMessageArgumentDataType
const FROM_PLAYER = CommandSourceType.CMD_FROM_PLAYER

export type Argument = [kind: GameMessageArgumentDataType, value: number | boolean | Coord3D]
const int = (n: number): Argument => [A.ARGUMENTDATATYPE_INTEGER, n | 0]
const real = (x: number): Argument => [A.ARGUMENTDATATYPE_REAL, Math.fround(x)]
const flag = (b: boolean): Argument => [A.ARGUMENTDATATYPE_BOOLEAN, b]
const id = (o: GameObject | number): Argument => [A.ARGUMENTDATATYPE_OBJECTID, typeof o === 'number' ? o : o.getID()]
const at = (c: Coord3D): Argument => [A.ARGUMENTDATATYPE_LOCATION, c]
/** Generals does not say how a building stands that a power puts there. */
const turned = (angle: number): Argument[] => (RTS.GENERALS ? [] : [real(angle)])
const letter = (c: number): Argument => [A.ARGUMENTDATATYPE_WIDECHAR, c]

const has = (button: CommandButton, option: number): boolean => (button.getOptions() & option) !== 0

export function buttonsOf(set: string): CommandButton[] {
  const commandSet = set ? G.TheControlBar!.findCommandSet(set) : null
  const buttons: CommandButton[] = []
  if (commandSet) {
    for (let i = 0; i < MAX_COMMANDS_PER_SET; i++) {
      const button = commandSet.getCommandButton(i)
      if (button && !has(button, CommandOption.SCRIPT_ONLY)) buttons.push(button)
    }
  }
  return buttons
}

/** What each person sees of the world in this frame. */
export interface World { all: GameObject[]; kinds: Map<string, GameObject[]>; extent: Region3D }

export function byKind(objects: GameObject[]): Map<string, GameObject[]> {
  const kinds = new Map<string, GameObject[]>()
  for (const o of objects) {
    const name = o.getTemplate()!.getName(), same = kinds.get(name)
    if (same) same.push(o)
    else kinds.set(name, [o])
  }
  return kinds
}

/** What somebody is like: how many orders he gives in a frame, the part of them that makes no sense, and the frame in which he gives up. Who tries every button takes first those that he has never pressed, and sells only from this frame on. */
export interface Habits { pace: number; wild: number; leaves: number; triesAllUntil?: number }
export type Give = (player: Player, type: GameMessage_Type, args: Argument[]) => void

/** Somebody who gives orders, whose choices follow from the dice. */
export class Person {
  private declare readonly player: Player
  private declare readonly dice: Dice
  private readonly made = new Map<string, number>()
  private declare readonly habits: Habits
  private declare readonly giveTo: Give
  private productions = 1
  /** Whether what he does now makes no sense. */
  private odd = false
  /** The buttons that he has pressed, each with its set, for who tries them all. */
  readonly pressed = new Set<string>()
  readonly seen = new Set<string>()
  /** He has never pressed the one that he looks at now. */
  private isFresh = false
  /** Who is on his way to somebody, and until when he is left alone. */
  private readonly errands = new Map<number, number>()
  private declare world: World
  private mine: GameObject[] = []
  private enemies: GameObject[] = []
  private home: Coord3D | null = null

  constructor(player: Player, dice: Dice, habits: Habits, give: Give) {
    this.player = player
    this.dice = dice
    this.habits = habits
    this.giveTo = give
  }

  private give(type: GameMessage_Type, ...args: Argument[]): void { this.giveTo(this.player, type, args) }

  /** How far he has come: rank, sciences, upgrades, and how many of what he has. */
  toString(): string {
    let upgrades = 0
    for (let u = G.TheUpgradeCenter!.firstUpgradeTemplate(); u; u = u.friend_getNext()) if (this.player.hasUpgradeComplete(u)) upgrades++
    return `rank ${this.player.getRankLevel()}, ${this.player.m_sciences.length} sciences, ${upgrades} upgrades, money ${this.player.getMoney()!.countMoney()}, made ${[...this.made].map(([name, n]) => `${name} ${n}`).join(', ')}; has ${[...byKind(this.mine)].map(([name, same]) => `${name} ${same.length}`).join(', ')}`
  }

  frame(world: World): void {
    if (G.TheGameLogic!.getFrame() === this.habits.leaves) this.give(T.MSG_SELF_DESTRUCT, flag(this.dice.chance(0.5)))
    if (!this.dice.chance(this.habits.pace)) return
    // A page that is told all anew, or whose match is over, knows of nobody for a moment.
    if (world.all.length === 0 || this.player.getPlayerTemplate() === null) return
    this.world = world
    this.mine = world.all.filter(o => o.getControllingPlayer() === this.player && !o.isKindOf(KindOfType.KINDOF_PROJECTILE))
    this.enemies = world.all.filter(o => o.getControllingPlayer() !== null && this.player.getRelationship(o.getTeam()) === Relationship.ENEMIES)
    const center = this.mine.find(o => o.isKindOf(KindOfType.KINDOF_COMMANDCENTER)) ?? this.mine.find(o => o.isKindOf(KindOfType.KINDOF_STRUCTURE)) ?? this.mine[0]
    if (center) this.home = center.getPosition()!.clone()
    if (!this.home) return
    this.odd = this.dice.chance(this.habits.wild)
    const what = this.dice.real()
    if (what < 0.03) this.science()
    else if (what < 0.08) this.shortcut()
    else if (what < 0.1) this.team()
    else if (what < 0.103) this.beacon()
    else if (what < 0.12) this.load()
    else if (what < 0.13) this.bridge()
    else if (what < 0.17) this.steal()
    else if (what < 0.171) this.give(T.MSG_ENABLE_RETALIATION_MODE, int(this.player.getPlayerIndex()), flag(this.dice.chance(0.5)))
    else this.act()
  }

  private science(): void {
    const can: ScienceType[] = [], later: ScienceType[] = []
    G.TheScienceStore!.getPurchasableSciences(this.player, can, later)
    const payable = can.filter(s => this.player.isCapableOfPurchasingScience(s))
    if (payable.length) this.give(T.MSG_PURCHASE_SCIENCE, int(this.dice.one(payable)))
    else if (later.length && this.odd) this.give(T.MSG_PURCHASE_SCIENCE, int(this.dice.one(later)))
  }

  /** The row of special powers at the edge of the screen. */
  private shortcut(): void {
    const buttons = buttonsOf(this.player.getPlayerTemplate()!.getSpecialPowerShortcutCommandSet())
    for (const button of this.dice.some(buttons, buttons.length)) {
      const power = button.getSpecialPowerTemplate()
      if (!power) continue
      const source = this.player.findMostReadyShortcutSpecialPowerOfType(power.getSpecialPowerType())
      if (source && this.specialPower(button, [source], source)) return
    }
  }

  private team(): void {
    const n = this.dice.below(10)
    const what = this.dice.below(3)
    const members = this.dice.some(this.mine.filter(o => o.isSelectable()), 1 + this.dice.below(8))
    if (what === 0) this.give((T.MSG_CREATE_TEAM0 + n) as GameMessage_Type, ...members.map(id))
    else this.give(((what === 1 ? T.MSG_SELECT_TEAM0 : T.MSG_ADD_TEAM0) + n) as GameMessage_Type)
  }

  private beacon(): void {
    const beacons = this.mine.filter(o => o.getTemplate()!.getName() === this.player.getPlayerTemplate()!.getBeaconTemplate())
    if (!beacons.length || this.dice.chance(0.5)) return this.give(T.MSG_PLACE_BEACON, at(this.place()))
    this.select([this.dice.one(beacons)])
    if (this.dice.chance(0.5)) this.give(T.MSG_REMOVE_BEACON)
    else this.give(T.MSG_SET_BEACON_TEXT, ...Array.from('go', c => letter(c.charCodeAt(0))), letter(0))
  }

  /** Fills a transport, a bunker or a tunnel with those who fit. */
  private load(): void {
    const container = this.dice.one(this.dice.one([...byKind(this.mine.filter(o => o.getContain() !== null)).values(), []]))
    if (!container) return
    const who = this.dice.some(this.mine.filter(o => o !== container && this.free(o) && G.TheActionManager!.canEnterObject(o, container, FROM_PLAYER, CanEnterType.CHECK_CAPACITY)), 1 + this.dice.below(6))
    if (!who.length) return
    this.select(who)
    this.give(T.MSG_ENTER, id(0), id(container))
    this.leaveAlone([...who, container])
  }

  /** Hijackers, saboteurs and those who make a bomb of a car. */
  private steal(): void {
    const actions = G.TheActionManager!
    for (const [thief] of this.dice.some([...byKind(this.mine.filter(o => o.isKindOf(KindOfType.KINDOF_INFANTRY) && this.free(o))).values()], 12)) {
      const prey = this.find(o => actions.canHijackVehicle(thief!, o, FROM_PLAYER) || actions.canConvertObjectToCarBomb(thief!, o, FROM_PLAYER) || actions.canSabotageBuilding(thief!, o, FROM_PLAYER))
      if (!prey) continue
      this.select([thief!])
      this.give(T.MSG_ENTER, id(0), id(prey))
      return this.leaveAlone([thief!])
    }
  }

  /** Many shoot at a bridge. Without judge/world.ts none can be harmed. */
  private bridge(): void {
    const parts = this.world.all.filter(o => o.isKindOf(KindOfType.KINDOF_BRIDGE_TOWER) || o.isKindOf(KindOfType.KINDOF_BRIDGE))
    if (!parts.length) return
    const target = this.dice.one(parts)
    const who = this.dice.some(this.mine.filter(o => this.free(o) && o.getAbleToAttackSpecificObject(AbleToAttackType.ATTACK_NEW_TARGET_FORCED, target, FROM_PLAYER) >= CanAttackResult.ATTACKRESULT_POSSIBLE_AFTER_MOVING), 20)
    if (!who.length) return
    this.select(who)
    this.give(T.MSG_DO_FORCE_ATTACK_OBJECT, id(target))
    this.leaveAlone(who)
  }

  private select(who: GameObject[]): void {
    this.give(this.dice.chance(0.5) ? T.MSG_CREATE_SELECTED_GROUP : T.MSG_CREATE_SELECTED_GROUP_NO_SOUND, flag(true), ...who.map(id))
    if (this.dice.chance(0.03)) this.give(T.MSG_REMOVE_FROM_SELECTED_GROUP, id(who[0]!))
  }

  /** Chooses somebody, first a kind and then one of them, so that what is rare gets as many orders as what is common. */
  private act(): void {
    const kinds = byKind(this.mine.filter(o => o.isSelectable() && this.free(o)))
    if (!kinds.size) return
    const ofBuildings = [...kinds].filter(([, them]) => them[0]!.isKindOf(KindOfType.KINDOF_STRUCTURE)), ofOthers = [...kinds].filter(([, them]) => !them[0]!.isKindOf(KindOfType.KINDOF_STRUCTURE))
    for (let tries = 0; tries < 3; tries++) {
      const some = this.dice.chance(0.4) ? ofBuildings : ofOthers
      if (!some.length) continue
      const same = this.dice.one(some)[1]
      const one = this.dice.one(same)
      const ai = one.getAIUpdateInterface()
      const busy = one.isKindOf(KindOfType.KINDOF_STRUCTURE) ? one.getProductionUpdateInterface()?.firstProduction() != null : ai !== null && (!ai.isIdle() || ai.getDozerAIInterface()?.isAnyTaskPending())
      if (busy && !this.dice.chance(one.isKindOf(KindOfType.KINDOF_DOZER) ? 0.01 : 0.15)) continue
      let who = [one]
      if (!one.isKindOf(KindOfType.KINDOF_STRUCTURE) && !one.isKindOf(KindOfType.KINDOF_DOZER)) {
        const kind = this.dice.real()
        if (kind < 0.4) who = this.dice.some(same, 1 + this.dice.below(10))
        else if (kind < 0.5) who = this.dice.some(ofOthers.flatMap(([, them]) => them).filter(o => o.getAIUpdateInterface() && !o.isKindOf(KindOfType.KINDOF_DOZER)), 1 + this.dice.below(20))
        if (!who.length) continue
      }
      if (who.length && this.command(who)) return
    }
  }

  private command(who: GameObject[]): boolean {
    const one = who[0]!
    const led = this.overridable(one)
    if (led !== null && this.dice.chance(0.5)) {
      this.select([one])
      this.give(T.MSG_DO_SPECIAL_POWER_OVERRIDE_DESTINATION, at(this.place()), int(led), id(one))
      return true
    }
    if (one.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) {
      if (!this.dice.chance(0.003)) return false
      this.select([one])
      this.give(T.MSG_DOZER_CANCEL_CONSTRUCT)
      return true
    }
    const production = one.getProductionUpdateInterface()?.firstProduction()
    if (production && this.dice.chance(0.1)) {
      this.select([one])
      if (production.getProductionType() === ProductionType.PRODUCTION_UPGRADE) this.give(T.MSG_CANCEL_UPGRADE, int(production.getProductionUpgrade()!.getUpgradeNameKey()))
      else this.give(T.MSG_CANCEL_UNIT_CREATE, int(production.getProductionID()))
      return true
    }
    const set = one.getCommandSetString(), buttons = buttonsOf(set)
    if (buttons.length && this.dice.chance(one.isKindOf(KindOfType.KINDOF_STRUCTURE) || one.isKindOf(KindOfType.KINDOF_DOZER) ? 0.9 : 0.45)) {
      const keyOf = (button: CommandButton): string => `${set} ${button.getName()}`, order = this.dice.some(buttons, buttons.length)
      for (const button of buttons) this.seen.add(keyOf(button))
      if (this.habits.triesAllUntil) order.sort((a, b) => Number(this.pressed.has(keyOf(a))) - Number(this.pressed.has(keyOf(b))))
      for (const button of order) {
        this.isFresh = !!this.habits.triesAllUntil && !this.pressed.has(keyOf(button)) && (button.getCommandType() !== GUICommandType.GUI_COMMAND_SELL || G.TheGameLogic!.getFrame() > this.habits.triesAllUntil)
        if (!this.press(button, who)) continue
        this.pressed.add(keyOf(button))
        return true
      }
    }
    return this.click(who)
  }

  /** A button of the control bar, and the click on the ground or on somebody that it asks for. */
  private press(button: CommandButton, who: GameObject[]): boolean {
    const one = who[0]!, { dice, player, odd } = this, often = (share: number): boolean => this.isFresh || dice.chance(share)
    const C = GUICommandType
    const thing = button.getThingTemplate()
    const upgrade = button.getUpgradeTemplate()
    if (has(button, CommandOption.NEED_UPGRADE) && upgrade && !odd && !player.hasUpgradeComplete(upgrade) && !one.hasUpgrade(upgrade)) return false
    switch (button.getCommandType()) {
      case C.GUI_COMMAND_DOZER_CONSTRUCT: {
        if (!thing || (!odd && G.TheBuildAssistant!.canMakeUnit(one, thing) !== CanMakeType.CANMAKE_OK)) return false
        const owned = this.mine.filter(o => o.getTemplate() === thing).length
        // Without power nothing of the rest works.
        const dark = !player.getEnergy()!.hasSufficientPower(), power = thing.isKindOf(KindOfType.KINDOF_FS_POWER)
        if (dark !== power && dark ? !dice.chance(0.2) : owned > 0 && !(dark && power) && !often(0.4 / owned)) return false
        const angle = dice.chance(0.5) ? thing.getPlacementViewAngle() : dice.between(-3, 3)
        const place = this.site(one, thing, angle, odd)
        if (!place) return false
        this.select([one])
        if (G.TheBuildAssistant!.isLineBuildTemplate(thing) || (odd && dice.chance(0.2))) this.give(T.MSG_DOZER_CONSTRUCT_LINE, int(thing.getTemplateID()), at(place), real(angle), at(this.near(place, 200)))
        else this.give(T.MSG_DOZER_CONSTRUCT, int(thing.getTemplateID()), at(place), real(angle))
        return true
      }
      case C.GUI_COMMAND_UNIT_BUILD: {
        if (!thing || (!odd && G.TheBuildAssistant!.canMakeUnit(one, thing) !== CanMakeType.CANMAKE_OK)) return false
        const made = this.made.get(thing.getName()) ?? 0
        if (made > 6 && !often(6 / made)) return false
        this.made.set(thing.getName(), made + 1)
        this.select([one])
        for (let n = dice.chance(0.3) ? 3 : 1; n; n--) this.give(T.MSG_QUEUE_UNIT_CREATE, int(thing.getTemplateID()), int(this.productions++))
        return true
      }
      case C.GUI_COMMAND_PLAYER_UPGRADE:
      case C.GUI_COMMAND_OBJECT_UPGRADE: {
        if (!upgrade) return false
        if (!odd && (!G.TheUpgradeCenter!.canAffordUpgrade(player, upgrade) || one.hasUpgrade(upgrade) || player.hasUpgradeComplete(upgrade) || player.hasUpgradeInProduction(upgrade))) return false
        this.select(who)
        this.give(T.MSG_QUEUE_UPGRADE, id(one), int(upgrade.getUpgradeNameKey()))
        return true
      }
      case C.GUI_COMMAND_ATTACK_MOVE:
        this.select(who)
        this.give(T.MSG_DO_ATTACKMOVETO, at(this.place()))
        return true
      case C.GUI_COMMAND_STOP:
        if (!often(0.3)) return false
        this.select(who)
        this.give(T.MSG_DO_STOP)
        return true
      case C.GUI_COMMAND_GUARD:
        return this.guard(who, GuardMode.GUARDMODE_NORMAL)
      case C.GUI_COMMAND_GUARD_WITHOUT_PURSUIT:
        return this.guard(who, GuardMode.GUARDMODE_GUARD_WITHOUT_PURSUIT)
      case C.GUI_COMMAND_GUARD_FLYING_UNITS_ONLY:
        return this.guard(who, GuardMode.GUARDMODE_GUARD_FLYING_UNITS_ONLY)
      case C.GUI_COMMAND_WAYPOINTS:
        return this.waypoints(who)
      case C.GUI_COMMAND_EXIT_CONTAINER: {
        const inside = one.getContain()?.getContainedItemsList()
        if (!inside?.length || !often(0.3)) return false
        this.select([one])
        this.give(T.MSG_EXIT, id(dice.one(inside)!))
        return true
      }
      case C.GUI_COMMAND_EVACUATE:
        if (!odd && !one.getContain()?.getContainCount()) return false
        if (!often(0.5)) return false
        this.select(who)
        if (has(button, CommandOption.NEED_TARGET_POS)) this.give(T.MSG_EVACUATE, at(this.place()))
        else this.give(T.MSG_EVACUATE)
        return true
      case C.GUI_COMMAND_EXECUTE_RAILED_TRANSPORT:
        this.select(who)
        this.give(T.MSG_EXECUTE_RAILED_TRANSPORT)
        return true
      case C.GUI_COMMAND_SET_RALLY_POINT:
        if (!often(0.3)) return false
        this.select([one])
        this.give(T.MSG_SET_RALLY_POINT, id(one), at(dice.chance(0.7) ? this.near(one.getPosition()!, 400) : this.place()))
        return true
      case C.GUI_COMMAND_SELL:
        if (!often(one.isKindOf(KindOfType.KINDOF_COMMANDCENTER) ? 0.005 : 0.03)) return false
        this.select([one])
        this.give(T.MSG_SELL)
        return true
      case C.GUI_COMMAND_TOGGLE_OVERCHARGE:
        if (!often(0.2)) return false
        this.select([one])
        this.give(T.MSG_TOGGLE_OVERCHARGE)
        return true
      case C.GUI_COMMAND_HACK_INTERNET:
        this.select(who)
        this.give(T.MSG_INTERNET_HACK)
        return true
      case C.GUI_COMMAND_SWITCH_WEAPON:
        this.select(who)
        this.give(T.MSG_SWITCH_WEAPONS, int(button.getWeaponSlot()))
        return true
      case C.GUI_COMMAND_FIRE_WEAPON:
        if (one.isKindOf(KindOfType.KINDOF_DOZER) && !often(0.1)) return false
        return this.fire(button, who)
      case C.GUI_COMMAND_COMBATDROP: {
        if (!odd && !one.getContain()?.getContainCount()) return false
        const target = dice.chance(0.6) ? this.find(o => G.TheActionManager!.canEnterObject(one, o, FROM_PLAYER, CanEnterType.COMBATDROP_INTO)) : null
        this.select(who)
        if (target) this.give(T.MSG_COMBATDROP_AT_OBJECT, id(target))
        else this.give(T.MSG_COMBATDROP_AT_LOCATION, at(this.place()))
        return true
      }
      case C.GUICOMMANDMODE_HIJACK_VEHICLE:
        return this.enter(who, o => G.TheActionManager!.canHijackVehicle(one, o, FROM_PLAYER))
      case C.GUICOMMANDMODE_CONVERT_TO_CARBOMB:
        return this.enter(who, o => G.TheActionManager!.canConvertObjectToCarBomb(one, o, FROM_PLAYER))
      case C.GUICOMMANDMODE_SABOTAGE_BUILDING:
        return this.enter(who, o => G.TheActionManager!.canSabotageBuilding(one, o, FROM_PLAYER))
      case C.GUI_COMMAND_SPECIAL_POWER:
      case C.GUI_COMMAND_SPECIAL_POWER_CONSTRUCT:
        return this.specialPower(button, who, null)
      case C.GUI_COMMAND_SPECIAL_POWER_FROM_SHORTCUT:
      case C.GUI_COMMAND_SPECIAL_POWER_CONSTRUCT_FROM_SHORTCUT:
        return this.specialPower(button, who, one)
      default:
        return false
    }
  }

  private specialPower(button: CommandButton, who: GameObject[], source: GameObject | null): boolean {
    const one = who[0]!, { dice, odd } = this
    const power = button.getSpecialPowerTemplate()
    if (!power) return false
    const module = one.getSpecialPowerModule(power)
    const science = power.getRequiredScience()
    if (!module || (!odd && (!module.isReady() || (science !== ScienceType.SCIENCE_INVALID && !this.player.hasScience(science))))) return false
    const options = int(button.getOptions()), power_ = int(power.getID()), from = id(source ?? 0)
    if (!source) this.select(who)
    const objects = CommandOption.NEED_TARGET_ENEMY_OBJECT | CommandOption.NEED_TARGET_NEUTRAL_OBJECT | CommandOption.NEED_TARGET_ALLY_OBJECT
    const thing = button.getThingTemplate()
    if (thing && button.getCommandType() !== GUICommandType.GUI_COMMAND_SPECIAL_POWER) {
      const angle = dice.between(-3, 3)
      this.give(T.MSG_DO_SPECIAL_POWER_AT_LOCATION, power_, at(this.site(one, thing, angle, odd) ?? this.place()), ...turned(angle), id(0), options, from)
    } else if (has(button, objects | CommandOption.CONTEXTMODE_COMMAND) && (!has(button, CommandOption.NEED_TARGET_POS) || dice.chance(0.5))) {
      const target = odd ? dice.one(this.world.all) : this.find(o => G.TheActionManager!.canDoSpecialPowerAtObject(one, o, FROM_PLAYER, power, button.getOptions(), false))
      if (target) {
        this.give(T.MSG_DO_SPECIAL_POWER_AT_OBJECT, power_, id(target), options, from)
        this.leaveAlone(who)
      } else if (has(button, CommandOption.NEED_TARGET_POS)) this.give(T.MSG_DO_SPECIAL_POWER_AT_LOCATION, power_, at(this.place()), ...turned(-100), id(0), options, from)
      else return false
    } else if (has(button, CommandOption.NEED_TARGET_POS | CommandOption.CONTEXTMODE_COMMAND)) {
      const place = this.place()
      const near = dice.chance(0.2) ? this.find(o => o.isKindOf(KindOfType.KINDOF_STRUCTURE)) : null
      this.give(T.MSG_DO_SPECIAL_POWER_AT_LOCATION, power_, at(near ? near.getPosition()!.clone() : place), ...turned(-100), id(near ?? 0), options, from)
    } else this.give(T.MSG_DO_SPECIAL_POWER, power_, options, from)
    if (odd && dice.chance(0.2)) this.give(T.MSG_DO_SPECIAL_POWER_OVERRIDE_DESTINATION, at(this.place()), int(power.getSpecialPowerType()), from)
    return true
  }

  private fire(button: CommandButton, who: GameObject[]): boolean {
    const one = who[0]!, slot = button.getWeaponSlot(), shots = int(button.getMaxShotsToFire())
    if (has(button, CommandOption.NEED_TARGET_POS)) {
      this.select(who)
      if (has(button, CommandOption.USES_MINE_CLEARING_WEAPONSET)) this.give(T.MSG_SET_MINE_CLEARING_DETAIL)
      this.give(T.MSG_DO_WEAPON_AT_LOCATION, int(slot), at(this.place()), shots, id(0))
    } else if (has(button, CommandOption.NEED_TARGET_ENEMY_OBJECT | CommandOption.NEED_TARGET_NEUTRAL_OBJECT | CommandOption.NEED_TARGET_ALLY_OBJECT)) {
      const target = this.odd ? this.dice.one(this.world.all) : this.find(o => button.isValidObjectTarget(this.player, o) && G.TheActionManager!.canFireWeaponAtObject(one, o, FROM_PLAYER, slot))
      if (!target) return false
      this.select(who)
      this.give(T.MSG_DO_WEAPON_AT_OBJECT, int(slot), id(target), shots)
    } else {
      this.select(who)
      this.give(T.MSG_DO_WEAPON, int(slot), shots)
    }
    return true
  }

  private guard(who: GameObject[], mode: GuardMode): boolean {
    this.select(who)
    const target = this.dice.chance(0.4) ? this.dice.one(this.dice.one([...(this.dice.chance(0.8) ? byKind(this.mine) : this.world.kinds).values()])) : null
    if (target) this.give(T.MSG_DO_GUARD_OBJECT, id(target), int(mode))
    else this.give(T.MSG_DO_GUARD_POSITION, at(this.place()), int(mode))
    return true
  }

  private waypoints(who: GameObject[]): boolean {
    this.select(who)
    for (let n = 1 + this.dice.below(5); n; n--) this.give(T.MSG_ADD_WAYPOINT, at(this.place()))
    return true
  }

  private enter(who: GameObject[], can: (o: GameObject) => boolean): boolean {
    const target = this.odd ? this.dice.one(this.world.all) : this.find(can)
    if (!target) return false
    this.select(who)
    this.give(T.MSG_ENTER, id(0), id(target))
    this.leaveAlone(who)
    return true
  }

  /** A click without a button: what the cursor offers over somebody, or on the ground. */
  private click(who: GameObject[]): boolean {
    const one = who[0]!, dice = this.dice, player = this.player, actions = G.TheActionManager!
    if (!one.getAIUpdateInterface()) return false
    const body = one.getBodyModule()
    if (body && body.getHealth() < body.getMaxHealth() && dice.chance(0.3)) {
      const depot = this.find(o => actions.canGetRepairedAt(one, o, FROM_PLAYER))
      if (depot) {
        this.select(who)
        this.give(T.MSG_GET_REPAIRED, id(depot))
        return true
      }
    }
    if (dice.chance(0.6)) {
      const offers: [GameMessage_Type, (o: GameObject) => boolean][] = [
        [T.MSG_GET_REPAIRED, o => actions.canGetRepairedAt(one, o, FROM_PLAYER)],
        [T.MSG_DOCK, o => actions.canDockAt(one, o, FROM_PLAYER)],
        [T.MSG_GET_HEALED, o => actions.canGetHealedAt(one, o, FROM_PLAYER)],
        [T.MSG_DO_REPAIR, o => actions.canRepairObject(one, o, FROM_PLAYER)],
        [T.MSG_RESUME_CONSTRUCTION, o => actions.canResumeConstructionOf(one, o, FROM_PLAYER)],
        [T.MSG_ENTER, o => actions.canEnterObject(one, o, FROM_PLAYER, CanEnterType.CHECK_CAPACITY)],
        [T.MSG_DO_SALVAGE, o => o.isKindOf(KindOfType.KINDOF_CRATE)],
        [T.MSG_DO_ATTACK_OBJECT, o => player.getRelationship(o.getTeam()) === Relationship.ENEMIES && one.getAbleToAttackSpecificObject(AbleToAttackType.ATTACK_NEW_TARGET, o, FROM_PLAYER) >= CanAttackResult.ATTACKRESULT_POSSIBLE_AFTER_MOVING],
        [T.MSG_DO_FORCE_ATTACK_OBJECT, o => one.getAbleToAttackSpecificObject(AbleToAttackType.ATTACK_NEW_TARGET_FORCED, o, FROM_PLAYER) >= CanAttackResult.ATTACKRESULT_POSSIBLE_AFTER_MOVING],
      ]
      for (const [type, can] of dice.some(offers, offers.length)) {
        const target = this.odd ? dice.one(this.world.all) : this.find(can)
        if (!target) continue
        this.select(who)
        if (type === T.MSG_ENTER) this.give(type, id(0), id(target))
        else if (type === T.MSG_DO_SALVAGE) this.give(type, at(target.getPosition()!.clone()))
        else this.give(type, id(target))
        this.leaveAlone(who)
        return true
      }
    }
    this.select(who)
    const what = dice.real()
    if (what < 0.25) this.give(T.MSG_DO_MOVETO, at(this.place()))
    else if (what < 0.35) this.give(T.MSG_DO_FORCEMOVETO, at(this.place()))
    else if (what < 0.65) this.give(T.MSG_DO_ATTACKMOVETO, at(this.place()))
    else if (what < 0.75) this.give(T.MSG_DO_FORCE_ATTACK_GROUND, at(this.place()))
    else if (what < 0.8) this.give(T.MSG_DO_SCATTER)
    else if (what < 0.85) {
      this.give(T.MSG_CREATE_FORMATION)
      this.give(T.MSG_DO_MOVETO, at(this.place()))
    } else if (what < 0.88) this.give(T.MSG_DO_CHEER)
    else if (what < 0.9) this.give(T.MSG_EVACUATE)
    else if (what < 0.95) this.guard(who, dice.below(3) as GuardMode)
    else this.waypoints(who)
    return true
  }

  /** The special power of this object that is at work and can be led elsewhere. */
  private overridable(one: GameObject): SpecialPowerType | null {
    for (const button of buttonsOf(one.getCommandSetString())) {
      const kind = button.getSpecialPowerTemplate()?.getSpecialPowerType()
      if (kind !== undefined && one.findSpecialPowerWithOverridableDestinationActive(kind)) return kind
    }
    return one.findSpecialPowerWithOverridableDestinationActive(SpecialPowerType.SPECIAL_INVALID) ? SpecialPowerType.SPECIAL_INVALID : null
  }

  /** Somebody that this can be done to. All kinds have the same chance. */
  private find(can: (o: GameObject) => boolean): GameObject | null {
    const kinds = [...this.world.kinds.values()]
    for (const same of this.dice.some(kinds, kinds.length)) for (const o of this.dice.some(same, 3)) if (!o.isEffectivelyDead() && can(o)) return o
    return null
  }

  private leaveAlone(who: GameObject[]): void {
    if (this.dice.chance(0.8)) for (const o of who) this.errands.set(o.getID(), G.TheGameLogic!.getFrame() + 1500)
  }

  private free(o: GameObject): boolean { return !(this.errands.get(o.getID())! > G.TheGameLogic!.getFrame()) }

  private near(c: Coord3D, radius: number): Coord3D {
    const angle = this.dice.between(-Math.PI, Math.PI), far = radius * Math.sqrt(this.dice.real())
    return this.ground(c.x + far * Math.cos(angle), c.y + far * Math.sin(angle))
  }

  private ground(x: number, y: number): Coord3D {
    const c = new Coord3D()
    c.x = Math.fround(x)
    c.y = Math.fround(y)
    c.z = G.TheTerrainLogic!.getGroundHeight(c.x, c.y)
    return c
  }

  /** Where somebody might click: at home, among the enemies, at anything, anywhere. */
  private place(): Coord3D {
    const dice = this.dice, { lo, hi } = this.world.extent, what = dice.real()
    if (this.odd && dice.chance(0.3)) return this.ground(dice.between(lo.x - 500, hi.x + 500), dice.between(lo.y - 500, hi.y + 500))
    if (what < 0.25) return this.near(this.home!, 500)
    if (what < 0.65 && this.enemies.length) return this.near(dice.one(this.enemies).getPosition()!, dice.chance(0.6) ? 20 : 200)
    if (what < 0.8) return this.near(dice.one(dice.one([...this.world.kinds.values()])).getPosition()!, 60)
    return this.ground(dice.between(lo.x, hi.x), dice.between(lo.y, hi.y))
  }

  private site(builder: GameObject, thing: NonNullable<ReturnType<CommandButton['getThingTemplate']>>, angle: number, odd: boolean): Coord3D | null {
    const L = BuildAssistant_LocalLegalToBuildOptions
    if (odd) return this.place()
    // Some build beside the enemy, so that hijackers, saboteurs and those who capture have a short way.
    const middle = this.enemies.length && this.dice.chance(0.2) ? this.dice.one(this.enemies).getPosition()!.clone() : this.home!
    for (let tries = 0; tries < 12; tries++) {
      const c = this.near(middle, 150 + tries * 50)
      if (G.TheBuildAssistant!.isLocationLegalToBuild(c, thing, angle, L.TERRAIN_RESTRICTIONS | L.CLEAR_PATH | L.NO_OBJECT_OVERLAP | L.SHROUD_REVEALED | L.IGNORE_STEALTHED, builder, this.player) === LegalBuildCode.LBC_OK) return c
    }
    return null
  }
}

/** The world as everybody sees it in this frame. */
export function worldNow(): World {
  const all: GameObject[] = [], extent = new Region3D()
  G.TheTerrainLogic!.getExtent(extent)
  for (let o = G.TheGameLogic!.getFirstObject(); o; o = o.getNextObject()) all.push(o)
  return { all, kinds: byKind(all), extent }
}

/** An order that is well formed and makes no sense: any kind of order with anything that may stand in it, as somebody would send who means ill. The numbers of what goes by its name are those of the engine here. */
export function nonsense(player: Player, dice: Dice, world: World): GameMessage {
  const types = Object.values(T).filter(type => patternOf(type))
  const type = dice.one(types), { lo, hi } = world.extent
  const pattern = patternOf(type)!.source.slice(1, -1).replace('[bo]', 'o').replace(/{.*}/, '*').replace(/(.)([?*])/g, (_, kind: string, how: string) => kind.repeat(dice.below(how === '?' ? 2 : 6)))
  const place = (): Coord3D => {
    const far = dice.chance(0.2) ? 90000 : dice.chance(0.3) ? 1500 : 0
    return new Coord3D(dice.between(lo.x - far, hi.x + far), dice.between(lo.y - far, hi.y + far), dice.chance(0.5) ? 0 : dice.between(-far, far + 100))
  }
  const powers = G.TheSpecialPowerStore!.m_specialPowerTemplates
  const upgrades: number[] = []
  for (let upgrade = G.TheUpgradeCenter!.firstUpgradeTemplate(); upgrade; upgrade = upgrade.friend_getNext()) upgrades.push(upgrade.getUpgradeNameKey())
  const things: number[] = []
  for (let thing = G.TheThingFactory!.firstTemplate(); thing; thing = thing.friend_getNextTemplate()) things.push(thing.getTemplateID())
  const argument = (kind: string): Argument => {
    switch (kind) {
      case 'l': return at(place())
      case 'o': return id(dice.chance(0.8) ? dice.one(world.all) : dice.one([0, -1, 1, 0x7fffffff, dice.below(5000)]))
      case 'r': return real(dice.between(-100, 100))
      case 'b': return flag(dice.chance(0.5))
      case 'w': return letter(dice.below(65536))
      case 'S': return int(dice.one(G.TheScienceStore!.m_sciences).m_science)
      case 'U': return int(dice.one(upgrades))
      case 'T': return int(dice.one(things))
      case 'P': return int(dice.one(powers).getID())
      default: return int(dice.chance(0.6) ? dice.below(8) : dice.one([-1, 100, 0x7fffffff, -0x80000000, dice.below(100000)]))
    }
  }
  return messageOf(player, type, Array.from(pattern, argument))
}

/** The message of an order, as the client would make it. */
export function messageOf(player: Player, type: GameMessage_Type, args: Argument[]): GameMessage {
  const msg = new GameMessage(type)
  msg.friend_setPlayerIndex(player.getPlayerIndex())
  for (const [kind, value] of args) {
    if (value instanceof Coord3D) msg.appendLocationArgument(value)
    else if (kind === A.ARGUMENTDATATYPE_INTEGER) msg.appendIntegerArgument(value as number)
    else if (kind === A.ARGUMENTDATATYPE_REAL) msg.appendRealArgument(value as number)
    else if (kind === A.ARGUMENTDATATYPE_BOOLEAN) msg.appendBooleanArgument(value as boolean)
    else if (kind === A.ARGUMENTDATATYPE_WIDECHAR) msg.appendWideCharArgument(value as number)
    else msg.appendObjectIDArgument(value as number)
  }
  return msg
}

/** The folder of a map. A number is the place among all maps, by name, on which so many can play. */
export function mapFor(map: string, players: number): string {
  if (!/^\d+$/.test(map)) return map
  const all = [...G.TheMapCache!].filter(([, about]) => about.m_isMultiplayer && about.m_isOfficial && about.m_numPlayers >= players), least = Math.min(...all.map(([, about]) => about.m_numPlayers))
  const maps = all.filter(([, about]) => about.m_numPlayers === least).map(([path]) => path.split('\\').at(-2)!).sort()
  return maps[(Number(map) - 1) % maps.length] ?? map
}
