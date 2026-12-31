/**
 * Invents a recording: people who give orders, whose choices follow from a seed. The port plays the game, and each order is written down in the frame in which it is given, as
 * Recorder.cpp does it. What can be ordered is read from the CommandSets of the game at run time.
 *
 *   node judge/orders.ts <folder of Zero Hour, with Generals in ZH_Generals> <out.rep> <map> [--seed 1] [--last 9000] [--slots H,1,2:CM,-1,3] [--money 1000000] [--pace 0.5] [--wild 0.1] [--rank 0]
 *   node judge/orders.ts <folder> <out.rep> 3 --slots H:H:H:H         the third of the game's maps for so many players
 *   node judge/orders.ts --generals <folder of Generals> ...   the first game, in which everybody has the money of its rules
 *   node judge/orders.ts <folder> <out> "<campaign> <mission> <level>" --mission   ("map <level> <path>" without a campaign) the player of a mission. The file has his orders only, for judge/port.ts --orders and GENERALS_JUDGE_ORDERS
 *
 * Slots, with : between them: H for a person (H0.1 for one with a pace of his own), CE, CM or CH for a computer player, then template (-1 any), start position (-1 any) and team (-1 none).
 * judge/world.ts makes a hurried world for <folder>, in which there is more to order than in the game.
 * --rank gives each person so many points of experience at the start, as a mission does, for the powers of a general.
 * --pace is how many orders a person gives in a frame, --wild the part of them that makes no sense, --leave 1 lets everybody give up shortly before the end.
 */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import {
  AbleToAttackType, BuildAssistant_LocalLegalToBuildOptions, CanAttackResult, CanEnterType, CanMakeType, CommandOption, CommandSourceType, type CommandButton, Coord3D, G, GAME_SINGLE_PLAYER, GAME_SKIRMISH, GameMessage, GameMessageArgumentDataType,
  GameMessage_Type, GUICommandType, GuardMode, HeadlessGameEngine, KindOfType, LegalBuildCode, MAX_COMMANDS_PER_SET, NAMEKEY, type Object as GameObject, ObjectStatusTypes, type Player, RecorderModeType, Region3D,
  ProductionType, Relationship, ScienceType, SpecialPowerType, mountFolder, playGenerals, setStringInRegistry, Version,
} from '../src/engine/all.ts'
import { Dice } from './dice.ts'
import { nodeFolder } from './disk.ts'
import { start as begin } from './start.ts'

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    generals: { type: 'boolean', default: false },
    seed: { type: 'string', default: '1' }, last: { type: 'string', default: '9000' }, slots: { type: 'string', default: 'H:H' }, money: { type: 'string', default: '1000000' },
    pace: { type: 'string', default: '0.5' }, wild: { type: 'string', default: '0.1' }, leave: { type: 'string', default: '0' }, rank: { type: 'string', default: '0' }, mission: { type: 'boolean', default: false },
  },
})
const [game, out, map] = positionals
if (!game || !out || !map) throw new Error('usage: node judge/orders.ts <folder of Zero Hour> <out.rep> <map> [--seed 1] [--last 9000] [--slots H,1,2:CM,-1,3] [--money 1000000] [--pace 0.5] [--wild 0.1] [--leave 0] [--rank 0]')
const seed = Number(values.seed), last = Number(values.last), pace = Number(values.pace), wild = Number(values.wild)
const slots = values.slots.split(':').map(s => s.split(','))

const T = GameMessage_Type
const A = GameMessageArgumentDataType
const FROM_PLAYER = CommandSourceType.CMD_FROM_PLAYER

type Argument = [kind: GameMessageArgumentDataType, value: number | boolean | Coord3D]
const int = (n: number): Argument => [A.ARGUMENTDATATYPE_INTEGER, n | 0]
const real = (x: number): Argument => [A.ARGUMENTDATATYPE_REAL, Math.fround(x)]
const flag = (b: boolean): Argument => [A.ARGUMENTDATATYPE_BOOLEAN, b]
const id = (o: GameObject | number): Argument => [A.ARGUMENTDATATYPE_OBJECTID, typeof o === 'number' ? o : o.getID()]
const at = (c: Coord3D): Argument => [A.ARGUMENTDATATYPE_LOCATION, c]
/** Generals does not say how a building stands that a power puts there. */
const turned = (angle: number): Argument[] => (values.generals ? [] : [real(angle)])
const letter = (c: number): Argument => [A.ARGUMENTDATATYPE_WIDECHAR, c]

class Bytes {
  private parts: Buffer[] = []
  byte(...n: number[]): this { this.parts.push(Buffer.from(n)); return this }
  int(n: number): this { const b = Buffer.alloc(4); b.writeInt32LE(n | 0); this.parts.push(b); return this }
  real(x: number): this { const b = Buffer.alloc(4); b.writeFloatLE(x); this.parts.push(b); return this }
  short(n: number): this { const b = Buffer.alloc(2); b.writeUInt16LE(n & 0xffff); this.parts.push(b); return this }
  ascii(s: string): this { this.parts.push(Buffer.from(s + '\0', 'latin1')); return this }
  wide(s: string): this { this.parts.push(Buffer.from(s + '\0', 'utf16le')); return this }
  order(frame: number, type: GameMessage_Type, player: number, args: Argument[]): this {
    this.int(frame).int(type).int(player)
    const runs: [number, number][] = []
    for (const [kind] of args) {
      const run = runs.at(-1)
      if (run && run[0] === kind) run[1]++
      else runs.push([kind, 1])
    }
    this.byte(runs.length)
    for (const run of runs) this.byte(...run)
    for (const [kind, value] of args) {
      if (value instanceof Coord3D) this.real(value.x).real(value.y).real(value.z)
      else if (kind === A.ARGUMENTDATATYPE_REAL) this.real(value as number)
      else if (kind === A.ARGUMENTDATATYPE_BOOLEAN) this.byte(value ? 1 : 0)
      else if (kind === A.ARGUMENTDATATYPE_WIDECHAR) this.short(value as number)
      else this.int(value as number)
    }
    return this
  }
  all(): Buffer { return Buffer.concat(this.parts) }
}

/** The start of the file, up to the first order. */
function head(options: string): Buffer {
  const b = new Bytes().byte(...Buffer.from('GENREP')).int(0).int(0).int(0).byte(0, 0).byte(...new Array<number>(8).fill(0)).wide('orders')
  for (let i = 0; i < 8; i++) b.short(0) // the date
  b.wide('').wide('').int(0).int(0).int(0).ascii(options).ascii('0')
  // Difficulty, the kind of game, points of experience, pictures in a second. Only a game for one player gives the points, and the kind changes little else in a recording.
  const rank = Number(values.rank)
  return b.int(1).int(rank ? GAME_SINGLE_PLAYER : GAME_SKIRMISH).int(rank).int(30).all()
}

const orders = new Bytes()
let counted = 0
const kinds = new Map<string, number>()
const nameOf = new Map(Object.entries(T).map(([name, n]) => [n as number, name]))

/** Gives an order in this frame and writes it down. */
function order(player: Player, type: GameMessage_Type, ...args: Argument[]): void {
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
  G.TheCommandList!.appendMessage(msg)
  orders.order(G.TheGameLogic!.getFrame(), type, player.getPlayerIndex(), args)
  counted++
  const name = nameOf.get(type)!
  kinds.set(name, (kinds.get(name) ?? 0) + 1)
}

const has = (button: CommandButton, option: number): boolean => (button.getOptions() & option) !== 0

function buttonsOf(set: string): CommandButton[] {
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
interface World { all: GameObject[]; kinds: Map<string, GameObject[]>; extent: Region3D }

function byKind(objects: GameObject[]): Map<string, GameObject[]> {
  const kinds = new Map<string, GameObject[]>()
  for (const o of objects) {
    const name = o.getTemplate()!.getName(), same = kinds.get(name)
    if (same) same.push(o)
    else kinds.set(name, [o])
  }
  return kinds
}

class Person {
  private declare readonly player: Player
  private declare readonly dice: Dice
  private readonly made = new Map<string, number>()
  private declare readonly leaves: number
  private declare readonly pace: number
  private productions = 1
  /** Whether what he does now makes no sense. */
  private odd = false
  /** Who is on his way to somebody, and until when he is left alone. */
  private readonly errands = new Map<number, number>()
  private declare world: World
  private mine: GameObject[] = []
  private enemies: GameObject[] = []
  private home: Coord3D | null = null

  constructor(player: Player, dice: Dice, own: number) {
    this.player = player
    this.dice = dice
    this.pace = own || pace
    this.leaves = Number(values.leave) ? Math.floor(last * dice.between(0.7, 1)) : Infinity
  }

  /** How far he has come: rank, sciences, upgrades, and how many of what he has. */
  toString(): string {
    let upgrades = 0
    for (let u = G.TheUpgradeCenter!.firstUpgradeTemplate(); u; u = u.friend_getNext()) if (this.player.hasUpgradeComplete(u)) upgrades++
    return `rank ${this.player.getRankLevel()}, ${this.player.m_sciences.length} sciences, ${upgrades} upgrades, money ${this.player.getMoney()!.countMoney()}, made ${[...this.made].map(([name, n]) => `${name} ${n}`).join(', ')}; has ${[...byKind(this.mine)].map(([name, same]) => `${name} ${same.length}`).join(', ')}`
  }

  frame(world: World): void {
    if (G.TheGameLogic!.getFrame() === this.leaves) order(this.player, T.MSG_SELF_DESTRUCT, flag(this.dice.chance(0.5)))
    if (!this.dice.chance(this.pace)) return
    this.world = world
    this.mine = world.all.filter(o => o.getControllingPlayer() === this.player && !o.isKindOf(KindOfType.KINDOF_PROJECTILE))
    this.enemies = world.all.filter(o => o.getControllingPlayer() !== null && this.player.getRelationship(o.getTeam()) === Relationship.ENEMIES)
    const center = this.mine.find(o => o.isKindOf(KindOfType.KINDOF_COMMANDCENTER)) ?? this.mine.find(o => o.isKindOf(KindOfType.KINDOF_STRUCTURE)) ?? this.mine[0]
    if (center) this.home = center.getPosition()!.clone()
    if (!this.home) return
    this.odd = this.dice.chance(wild)
    const what = this.dice.real()
    if (what < 0.03) this.science()
    else if (what < 0.08) this.shortcut()
    else if (what < 0.1) this.team()
    else if (what < 0.103) this.beacon()
    else if (what < 0.12) this.load()
    else if (what < 0.13) this.bridge()
    else if (what < 0.17) this.steal()
    else if (what < 0.171) order(this.player, T.MSG_ENABLE_RETALIATION_MODE, int(this.player.getPlayerIndex()), flag(this.dice.chance(0.5)))
    else this.act()
  }

  private science(): void {
    const can: ScienceType[] = [], later: ScienceType[] = []
    G.TheScienceStore!.getPurchasableSciences(this.player, can, later)
    const payable = can.filter(s => this.player.isCapableOfPurchasingScience(s))
    if (payable.length) order(this.player, T.MSG_PURCHASE_SCIENCE, int(this.dice.one(payable)))
    else if (later.length && this.odd) order(this.player, T.MSG_PURCHASE_SCIENCE, int(this.dice.one(later)))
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
    if (what === 0) order(this.player, (T.MSG_CREATE_TEAM0 + n) as GameMessage_Type, ...members.map(id))
    else order(this.player, ((what === 1 ? T.MSG_SELECT_TEAM0 : T.MSG_ADD_TEAM0) + n) as GameMessage_Type)
  }

  private beacon(): void {
    const beacons = this.mine.filter(o => o.getTemplate()!.getName() === this.player.getPlayerTemplate()!.getBeaconTemplate())
    if (!beacons.length || this.dice.chance(0.5)) return order(this.player, T.MSG_PLACE_BEACON, at(this.place()))
    this.select([this.dice.one(beacons)])
    if (this.dice.chance(0.5)) order(this.player, T.MSG_REMOVE_BEACON)
    else order(this.player, T.MSG_SET_BEACON_TEXT, ...Array.from('go', c => letter(c.charCodeAt(0))), letter(0))
  }

  /** Fills a transport, a bunker or a tunnel with those who fit. */
  private load(): void {
    const container = this.dice.one(this.dice.one([...byKind(this.mine.filter(o => o.getContain() !== null)).values(), []]))
    if (!container) return
    const who = this.dice.some(this.mine.filter(o => o !== container && this.free(o) && G.TheActionManager!.canEnterObject(o, container, FROM_PLAYER, CanEnterType.CHECK_CAPACITY)), 1 + this.dice.below(6))
    if (!who.length) return
    this.select(who)
    order(this.player, T.MSG_ENTER, id(0), id(container))
    this.leaveAlone([...who, container])
  }

  /** Hijackers, saboteurs and those who make a bomb of a car. */
  private steal(): void {
    const actions = G.TheActionManager!
    for (const [thief] of this.dice.some([...byKind(this.mine.filter(o => o.isKindOf(KindOfType.KINDOF_INFANTRY) && this.free(o))).values()], 12)) {
      const prey = this.find(o => actions.canHijackVehicle(thief!, o, FROM_PLAYER) || actions.canConvertObjectToCarBomb(thief!, o, FROM_PLAYER) || actions.canSabotageBuilding(thief!, o, FROM_PLAYER))
      if (!prey) continue
      this.select([thief!])
      order(this.player, T.MSG_ENTER, id(0), id(prey))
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
    order(this.player, T.MSG_DO_FORCE_ATTACK_OBJECT, id(target))
    this.leaveAlone(who)
  }

  private select(who: GameObject[]): void {
    order(this.player, this.dice.chance(0.5) ? T.MSG_CREATE_SELECTED_GROUP : T.MSG_CREATE_SELECTED_GROUP_NO_SOUND, flag(true), ...who.map(id))
    if (this.dice.chance(0.03)) order(this.player, T.MSG_REMOVE_FROM_SELECTED_GROUP, id(who[0]!))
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
      order(this.player, T.MSG_DO_SPECIAL_POWER_OVERRIDE_DESTINATION, at(this.place()), int(led), id(one))
      return true
    }
    if (one.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) {
      if (!this.dice.chance(0.003)) return false
      this.select([one])
      order(this.player, T.MSG_DOZER_CANCEL_CONSTRUCT)
      return true
    }
    const production = one.getProductionUpdateInterface()?.firstProduction()
    if (production && this.dice.chance(0.1)) {
      this.select([one])
      if (production.getProductionType() === ProductionType.PRODUCTION_UPGRADE) order(this.player, T.MSG_CANCEL_UPGRADE, int(production.getProductionUpgrade()!.getUpgradeNameKey()))
      else order(this.player, T.MSG_CANCEL_UNIT_CREATE, int(production.getProductionID()))
      return true
    }
    const buttons = buttonsOf(one.getCommandSetString())
    if (buttons.length && this.dice.chance(one.isKindOf(KindOfType.KINDOF_STRUCTURE) || one.isKindOf(KindOfType.KINDOF_DOZER) ? 0.9 : 0.45)) {
      for (const button of this.dice.some(buttons, buttons.length)) if (this.press(button, who)) return true
    }
    return this.click(who)
  }

  /** A button of the control bar, and the click on the ground or on somebody that it asks for. */
  private press(button: CommandButton, who: GameObject[]): boolean {
    const one = who[0]!, { dice, player, odd } = this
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
        if (dark !== power && dark ? !dice.chance(0.2) : owned > 0 && !(dark && power) && !dice.chance(0.4 / owned)) return false
        const angle = dice.chance(0.5) ? thing.getPlacementViewAngle() : dice.between(-3, 3)
        const place = this.site(one, thing, angle, odd)
        if (!place) return false
        this.select([one])
        if (G.TheBuildAssistant!.isLineBuildTemplate(thing) || (odd && dice.chance(0.2))) order(player, T.MSG_DOZER_CONSTRUCT_LINE, int(thing.getTemplateID()), at(place), real(angle), at(this.near(place, 200)))
        else order(player, T.MSG_DOZER_CONSTRUCT, int(thing.getTemplateID()), at(place), real(angle))
        return true
      }
      case C.GUI_COMMAND_UNIT_BUILD: {
        if (!thing || (!odd && G.TheBuildAssistant!.canMakeUnit(one, thing) !== CanMakeType.CANMAKE_OK)) return false
        const made = this.made.get(thing.getName()) ?? 0
        if (made > 6 && !dice.chance(6 / made)) return false
        this.made.set(thing.getName(), made + 1)
        this.select([one])
        for (let n = dice.chance(0.3) ? 3 : 1; n; n--) order(player, T.MSG_QUEUE_UNIT_CREATE, int(thing.getTemplateID()), int(this.productions++))
        return true
      }
      case C.GUI_COMMAND_PLAYER_UPGRADE:
      case C.GUI_COMMAND_OBJECT_UPGRADE: {
        if (!upgrade) return false
        if (!odd && (!G.TheUpgradeCenter!.canAffordUpgrade(player, upgrade) || one.hasUpgrade(upgrade) || player.hasUpgradeComplete(upgrade) || player.hasUpgradeInProduction(upgrade))) return false
        this.select(who)
        order(player, T.MSG_QUEUE_UPGRADE, id(one), int(upgrade.getUpgradeNameKey()))
        return true
      }
      case C.GUI_COMMAND_ATTACK_MOVE:
        this.select(who)
        order(player, T.MSG_DO_ATTACKMOVETO, at(this.place()))
        return true
      case C.GUI_COMMAND_STOP:
        if (!dice.chance(0.3)) return false
        this.select(who)
        order(player, T.MSG_DO_STOP)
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
        if (!inside?.length || !dice.chance(0.3)) return false
        this.select([one])
        order(player, T.MSG_EXIT, id(dice.one(inside)!))
        return true
      }
      case C.GUI_COMMAND_EVACUATE:
        if (!odd && !one.getContain()?.getContainCount()) return false
        if (!dice.chance(0.5)) return false
        this.select(who)
        if (has(button, CommandOption.NEED_TARGET_POS)) order(player, T.MSG_EVACUATE, at(this.place()))
        else order(player, T.MSG_EVACUATE)
        return true
      case C.GUI_COMMAND_EXECUTE_RAILED_TRANSPORT:
        this.select(who)
        order(player, T.MSG_EXECUTE_RAILED_TRANSPORT)
        return true
      case C.GUI_COMMAND_SET_RALLY_POINT:
        if (!dice.chance(0.3)) return false
        this.select([one])
        order(player, T.MSG_SET_RALLY_POINT, id(one), at(dice.chance(0.7) ? this.near(one.getPosition()!, 400) : this.place()))
        return true
      case C.GUI_COMMAND_SELL:
        if (!dice.chance(one.isKindOf(KindOfType.KINDOF_COMMANDCENTER) ? 0.005 : 0.03)) return false
        this.select([one])
        order(player, T.MSG_SELL)
        return true
      case C.GUI_COMMAND_TOGGLE_OVERCHARGE:
        if (!dice.chance(0.2)) return false
        this.select([one])
        order(player, T.MSG_TOGGLE_OVERCHARGE)
        return true
      case C.GUI_COMMAND_HACK_INTERNET:
        this.select(who)
        order(player, T.MSG_INTERNET_HACK)
        return true
      case C.GUI_COMMAND_SWITCH_WEAPON:
        this.select(who)
        order(player, T.MSG_SWITCH_WEAPONS, int(button.getWeaponSlot()))
        return true
      case C.GUI_COMMAND_FIRE_WEAPON:
        if (one.isKindOf(KindOfType.KINDOF_DOZER) && !dice.chance(0.1)) return false
        return this.fire(button, who)
      case C.GUI_COMMAND_COMBATDROP: {
        if (!odd && !one.getContain()?.getContainCount()) return false
        const target = dice.chance(0.6) ? this.find(o => G.TheActionManager!.canEnterObject(one, o, FROM_PLAYER, CanEnterType.COMBATDROP_INTO)) : null
        this.select(who)
        if (target) order(player, T.MSG_COMBATDROP_AT_OBJECT, id(target))
        else order(player, T.MSG_COMBATDROP_AT_LOCATION, at(this.place()))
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
      order(this.player, T.MSG_DO_SPECIAL_POWER_AT_LOCATION, power_, at(this.site(one, thing, angle, odd) ?? this.place()), ...turned(angle), id(0), options, from)
    } else if (has(button, objects | CommandOption.CONTEXTMODE_COMMAND) && (!has(button, CommandOption.NEED_TARGET_POS) || dice.chance(0.5))) {
      const target = odd ? dice.one(this.world.all) : this.find(o => G.TheActionManager!.canDoSpecialPowerAtObject(one, o, FROM_PLAYER, power, button.getOptions(), false))
      if (target) {
        order(this.player, T.MSG_DO_SPECIAL_POWER_AT_OBJECT, power_, id(target), options, from)
        this.leaveAlone(who)
      } else if (has(button, CommandOption.NEED_TARGET_POS)) order(this.player, T.MSG_DO_SPECIAL_POWER_AT_LOCATION, power_, at(this.place()), ...turned(-100), id(0), options, from)
      else return false
    } else if (has(button, CommandOption.NEED_TARGET_POS | CommandOption.CONTEXTMODE_COMMAND)) {
      const place = this.place()
      const near = dice.chance(0.2) ? this.find(o => o.isKindOf(KindOfType.KINDOF_STRUCTURE)) : null
      order(this.player, T.MSG_DO_SPECIAL_POWER_AT_LOCATION, power_, at(near ? near.getPosition()!.clone() : place), ...turned(-100), id(near ?? 0), options, from)
    } else order(this.player, T.MSG_DO_SPECIAL_POWER, power_, options, from)
    if (odd && dice.chance(0.2)) order(this.player, T.MSG_DO_SPECIAL_POWER_OVERRIDE_DESTINATION, at(this.place()), int(power.getSpecialPowerType()), from)
    return true
  }

  private fire(button: CommandButton, who: GameObject[]): boolean {
    const one = who[0]!, slot = button.getWeaponSlot(), shots = int(button.getMaxShotsToFire())
    if (has(button, CommandOption.NEED_TARGET_POS)) {
      this.select(who)
      if (has(button, CommandOption.USES_MINE_CLEARING_WEAPONSET)) order(this.player, T.MSG_SET_MINE_CLEARING_DETAIL)
      order(this.player, T.MSG_DO_WEAPON_AT_LOCATION, int(slot), at(this.place()), shots, id(0))
    } else if (has(button, CommandOption.NEED_TARGET_ENEMY_OBJECT | CommandOption.NEED_TARGET_NEUTRAL_OBJECT | CommandOption.NEED_TARGET_ALLY_OBJECT)) {
      const target = this.odd ? this.dice.one(this.world.all) : this.find(o => button.isValidObjectTarget(this.player, o) && G.TheActionManager!.canFireWeaponAtObject(one, o, FROM_PLAYER, slot))
      if (!target) return false
      this.select(who)
      order(this.player, T.MSG_DO_WEAPON_AT_OBJECT, int(slot), id(target), shots)
    } else {
      this.select(who)
      order(this.player, T.MSG_DO_WEAPON, int(slot), shots)
    }
    return true
  }

  private guard(who: GameObject[], mode: GuardMode): boolean {
    this.select(who)
    const target = this.dice.chance(0.4) ? this.dice.one(this.dice.one([...(this.dice.chance(0.8) ? byKind(this.mine) : this.world.kinds).values()])) : null
    if (target) order(this.player, T.MSG_DO_GUARD_OBJECT, id(target), int(mode))
    else order(this.player, T.MSG_DO_GUARD_POSITION, at(this.place()), int(mode))
    return true
  }

  private waypoints(who: GameObject[]): boolean {
    this.select(who)
    for (let n = 1 + this.dice.below(5); n; n--) order(this.player, T.MSG_ADD_WAYPOINT, at(this.place()))
    return true
  }

  private enter(who: GameObject[], can: (o: GameObject) => boolean): boolean {
    const target = this.odd ? this.dice.one(this.world.all) : this.find(can)
    if (!target) return false
    this.select(who)
    order(this.player, T.MSG_ENTER, id(0), id(target))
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
        order(player, T.MSG_GET_REPAIRED, id(depot))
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
        if (type === T.MSG_ENTER) order(player, type, id(0), id(target))
        else if (type === T.MSG_DO_SALVAGE) order(player, type, at(target.getPosition()!.clone()))
        else order(player, type, id(target))
        this.leaveAlone(who)
        return true
      }
    }
    this.select(who)
    const what = dice.real()
    if (what < 0.25) order(player, T.MSG_DO_MOVETO, at(this.place()))
    else if (what < 0.35) order(player, T.MSG_DO_FORCEMOVETO, at(this.place()))
    else if (what < 0.65) order(player, T.MSG_DO_ATTACKMOVETO, at(this.place()))
    else if (what < 0.75) order(player, T.MSG_DO_FORCE_ATTACK_GROUND, at(this.place()))
    else if (what < 0.8) order(player, T.MSG_DO_SCATTER)
    else if (what < 0.85) {
      order(player, T.MSG_CREATE_FORMATION)
      order(player, T.MSG_DO_MOVETO, at(this.place()))
    } else if (what < 0.88) order(player, T.MSG_DO_CHEER)
    else if (what < 0.9) order(player, T.MSG_EVACUATE)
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

const list = slots.map(([kind = 'H', template = '-1', start = '-1', team = '-1'], i) =>
  kind.startsWith('H') ? `H${'ABCDEFGH'[i]},0,0,TT,${i},${template},${start},${team},1` : `${kind},${i},${template},${start},${team}`)
while (list.length < 8) list.push('X')
mountFolder('', nodeFolder(resolve(game)))
if (values.generals) playGenerals()
else {
  mountFolder('ZH_Generals', nodeFolder(resolve(game, 'ZH_Generals')))
  setStringInRegistry('HKEY_LOCAL_MACHINE', 'SOFTWARE\\Electronic Arts\\EA Games\\Generals', 'InstallPath', 'ZH_Generals\\')
}
// Generals records its missions too, and the recording says which version it is of.
if (values.generals) {
  G.TheVersion = new Version()
  G.TheVersion.setVersion(1, 8, 0, 0, '', '', '', '')
}
const engine = new HeadlessGameEngine()
G.TheGameEngine = engine
engine.init_int_char(2, ['port', '-headless'])
/** The map's folder. A number is the place among all maps, by name, on which so many can play. */
function mapName(): string {
  if (!/^\d+$/.test(map!)) return map!
  const maps = [...G.TheMapCache!].filter(([, about]) => about.m_isMultiplayer && about.m_isOfficial && about.m_numPlayers === slots.length).map(([path]) => path.split('\\').at(-2)!).sort()
  return maps[(Number(map) - 1) % maps.length] ?? map!
}
const start = head(`${values.generals ? '' : 'US=0;'}M=07maps/${mapName()};MC=0;MS=0;SD=${seed};C=100;${values.generals ? '' : `SR=0;SC=${values.money};O=N;`}S=${list.join(':')}:;`)
const folder = mkdtempSync(join(tmpdir(), 'orders-'))
const END = (frame: number): Buffer => new Bytes().order(frame, T.MSG_CLEAR_GAME_DATA, 2, []).all()
writeFileSync(join(folder, 'orders.rep'), Buffer.concat([start, END(last + 1)]))
const recorder = G.TheRecorder!
if (values.mission) begin(map.startsWith('map ') ? map : `mission ${map}`)
else {
  mountFolder(recorder.getReplayDir(), nodeFolder(folder))
  if (!recorder.playbackFile('orders.rep')) throw new Error('the recording cannot be opened')
}
rmSync(folder, { recursive: true })
G.TheMessageStream!.propagateMessages()

// The people speak where the recorder hands over the orders of a frame.
let people: Person[] | null = null
const hand = values.mission ? 'updateRecord' : 'updatePlayback'
const update = recorder[hand]
recorder[hand] = function () {
  update.call(this)
  if (G.TheGameLogic!.getFrame() < 2) return
  people ??= values.mission ? [new Person(G.ThePlayerList!.getLocalPlayer()!, new Dice(seed * 1000), pace)] : slots.flatMap(([kind], i) => kind!.startsWith('H') ? [new Person(G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(`player${i}`))!, new Dice(seed * 1000 + i), Number(kind!.slice(1)))] : [])
  const all: GameObject[] = [], extent = new Region3D()
  G.TheTerrainLogic!.getExtent(extent)
  for (let o = G.TheGameLogic!.getFirstObject(); o; o = o.getNextObject()) all.push(o)
  const world: World = { all, kinds: byKind(all), extent }
  for (const person of people) person.frame(world)
}
try {
  let updates = 0
  while ((values.mission ? updates++ === 0 || G.TheGameLogic!.isInGame() : recorder.m_mode === RecorderModeType.RECORDERMODETYPE_PLAYBACK) && G.TheGameLogic!.getFrame() <= last) {
    G.TheGameClient!.updateHeadless()
    if (values.mission) G.TheMessageStream!.propagateMessages()
    G.TheGameLogic!.UPDATE()
  }
} finally {
  writeFileSync(out, values.mission ? orders.all() : Buffer.concat([start, orders.all(), END(last + 50)]))
  console.log(`${counted} orders until frame ${G.TheGameLogic?.getFrame()}: ${[...kinds].sort((a, b) => b[1] - a[1]).map(([name, n]) => `${name.slice(4)} ${n}`).join(', ')}`)
  for (const person of people ?? []) console.log(String(person))
}
