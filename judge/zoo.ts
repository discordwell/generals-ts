// One of everything that can be built, for each of two players, and something to do for each of them. A battle has hardly any charges, drop zones or formations in it, so what a page is not told of them nobody noticed (judge/twinfields.ts --zoo).

import * as Engine from '../src/engine/all.ts'
import { type CommandButton, type GameMessage, type Object as Thing, type Player, type ThingTemplate } from '../src/engine/all.ts'

const { BuildableStatus, CommandOption: O, CommandSourceType, Coord3D, G, GameMessage_Type: M, GUICommandType: C, KindOfType: K, MAX_COMMANDS_PER_SET, Region3D } = Engine

/** So far apart they stand. */
const STEP = 130
/** These come with others, or have no place on dry land. */
const LEFT_OUT = /Carrier|Battleship|Boat|Hole|Debris|Hulk|Missile$|Shell|Gun$|Crate|Rubble|Cinematic|Dead|Pilot/

const isBuilding = (it: Thing): boolean => it.isKindOf(K.KINDOF_STRUCTURE), isVehicle = (it: Thing): boolean => it.isKindOf(K.KINDOF_VEHICLE)
const away = (a: Thing, b: Thing): number => Math.hypot(a.getPosition()!.x - b.getPosition()!.x, a.getPosition()!.y - b.getPosition()!.y)
const all = (): Thing[] => {
  const things: Thing[] = []
  for (let it = G.TheGameLogic!.getFirstObject(); it; it = it.getNextObject()) things.push(it)
  return things
}

/** How the names of those begin that the three armies and nobody have. What the generals have of their own begins otherwise: SupW_, Tank_, Slth_. */
const USUAL = '(America|China|GLA|Tech)'
function kinds(names: string): ThingTemplate[] {
  const isWanted = new RegExp(`^(${names})`)
  const found: ThingTemplate[] = []
  for (let it = G.TheThingFactory!.firstTemplate(); it; it = it.friend_getNextTemplate()) {
    const name = it.getName(), isTech = name.startsWith('Tech')
    if (!isWanted.test(name) || LEFT_OUT.test(name) || !it.isKindOf(K.KINDOF_SELECTABLE) || it.isKindOf(K.KINDOF_PROJECTILE) || it.isKindOf(K.KINDOF_DRONE)) continue
    if ([K.KINDOF_STRUCTURE, K.KINDOF_INFANTRY, K.KINDOF_VEHICLE].some(kind => it.isKindOf(kind)) && (isTech || it.getBuildable() === BuildableStatus.BSTATUS_YES)) found.push(it)
  }
  return found
}
/** Where nothing stands and everybody can go, the nearest to `home` first */
function places(home: Thing): Engine.Coord3D[] {
  const pathfinder = G.TheAI!.pathfinder()!, terrain = G.TheTerrainLogic!, extent = new Region3D(), found: Engine.Coord3D[] = [], { x: homeX, y: homeY } = home.getPosition()!
  terrain.getExtent(extent)
  const isFree = (x: number, y: number): boolean => {
    const cell = pathfinder.getCell(1, x, y)
    return cell !== null && cell.getType() === 0 && cell.getFlags() === 0
  }
  for (let y = extent.lo.y + STEP; y < extent.hi.y - STEP; y += STEP) for (let x = extent.lo.x + STEP; x < extent.hi.x - STEP; x += STEP) {
    let isRoom = true
    for (let a = -5; a <= 5 && isRoom; a++) for (let b = -5; b <= 5 && isRoom; b++) isRoom = isFree(Math.trunc(x / 10) + a, Math.trunc(y / 10) + b)
    if (isRoom) found.push(new Coord3D(x, y, terrain.getGroundHeight(x, y)))
  }
  return found.sort((a, b) => Math.hypot(a.x - homeX, a.y - homeY) - Math.hypot(b.x - homeX, b.y - homeY))
}

type Argument = ['Integer', number] | ['ObjectID', number] | ['Boolean', boolean] | ['Real', number] | ['Location', Engine.Coord3D]
function order(type: Engine.GameMessage_Type, ...given: Argument[]): void {
  const msg = G.TheMessageStream!.appendMessage_GameMessage_Type(type) as unknown as Record<string, (value: unknown) => GameMessage>
  for (const [kind, value] of given) msg[`append${kind}Argument`]!(value)
}
const choose = (...who: Thing[]): void => order(M.MSG_CREATE_SELECTED_GROUP, ['Boolean', true], ...who.map((it): Argument => ['ObjectID', it.getID()]))

/** What a button of somebody stands for, as an order. Null: nothing that is tried here. */
function pressOf(who: Thing, button: CommandButton, theirs: readonly Thing[], nobodys: readonly Thing[], mine: readonly Thing[], number: number): (() => void) | null {
  const id: Argument = ['ObjectID', who.getID()], upgrade = button.getUpgradeTemplate(), power = button.getSpecialPowerTemplate(), thing = button.getThingTemplate(), options = button.getOptions()
  switch (button.getCommandType()) {
    case C.GUI_COMMAND_PLAYER_UPGRADE:
    case C.GUI_COMMAND_OBJECT_UPGRADE: return upgrade && (() => order(M.MSG_QUEUE_UPGRADE, id, ['Integer', upgrade.getUpgradeNameKey()]))
    case C.GUI_COMMAND_UNIT_BUILD: return thing && (() => order(M.MSG_QUEUE_UNIT_CREATE, ['Integer', thing.getTemplateID()], ['Integer', number]))
    case C.GUI_COMMAND_TOGGLE_OVERCHARGE: return () => order(M.MSG_TOGGLE_OVERCHARGE)
    case C.GUI_COMMAND_HACK_INTERNET: return () => order(M.MSG_INTERNET_HACK)
    case C.GUI_COMMAND_SWITCH_WEAPON: return () => order(M.MSG_SWITCH_WEAPONS, ['Integer', button.getWeaponSlot()])
    case C.GUI_COMMAND_SPECIAL_POWER: {
      if (!power) return null
      const named: Argument = ['Integer', power.getID()], how: Argument = ['Integer', options]
      if (options & (O.NEED_TARGET_ENEMY_OBJECT | O.NEED_TARGET_NEUTRAL_OBJECT | O.NEED_TARGET_ALLY_OBJECT)) return () => {
        const others = (options & O.NEED_TARGET_ENEMY_OBJECT ? theirs : options & O.NEED_TARGET_NEUTRAL_OBJECT ? nobodys : mine).filter(it => it !== who && !it.isDestroyed()).sort((a, b) => away(a, who) - away(b, who))
        const target = others.find(it => G.TheActionManager!.canDoSpecialPowerAtObject(who, it, CommandSourceType.CMD_FROM_PLAYER, power, options, false))
        if (target) order(M.MSG_DO_SPECIAL_POWER_AT_OBJECT, named, ['ObjectID', target.getID()], how, id)
      }
      if (options & O.NEED_TARGET_POS) return () => order(M.MSG_DO_SPECIAL_POWER_AT_LOCATION, named, ['Location', theirs[0]!.getPosition()!.clone()], ['Real', 0], ['ObjectID', 0], how, id)
      return () => order(M.MSG_DO_SPECIAL_POWER, named, how, id)
    }
    default: return null
  }
}

/** Chance in the frame in which it is opened in the first of the two engines: each thing that is made takes some of it, and the second one gets the same. */
let chance: Uint32Array | null = null

/** Puts them there and answers what they shall do, one after the other, by the orders of the first player. `rust`: when the rules are over there. */
function openZoo(rust: { again(): void } | null, names: string): (() => void)[] {
  const { theGameLogicSeed } = Engine.RandomValue
  if (chance) theGameLogicSeed.set(chance)
  else chance = theGameLogicSeed.slice()
  const [me, foe] = Array.from({ length: G.ThePlayerList!.getPlayerCount() }, (_, at) => G.ThePlayerList!.getNthPlayer(at)!).filter(player => player.isPlayableSide()) as [Player, Player]
  const wanted = kinds(names), nobody = G.ThePlayerList!.getNeutralPlayer()!
  for (const player of [me, foe]) {
    player.setRankLevel(G.TheRankInfoStore!.getRankLevelCount())
    player.getMoney()!.deposit(500_000, false)
    const free = places(all().find(it => it.getControllingPlayer() === player && it.isKindOf(K.KINDOF_COMMANDCENTER))!)
    for (const kind of wanted) {
      const place = free.shift()
      if (!place) throw new Error('There is no room for all of them on this map.')
      G.TheThingFactory!.newObject(kind, (kind.getName().startsWith('Tech') ? nobody : player).getDefaultTeam())!.setPosition(place)
    }
  }
  const there = all(), of = (player: Player): Thing[] => there.filter(it => it.getControllingPlayer() === player), mine = of(me), theirs = of(foe), nobodys = there.filter(it => !mine.includes(it) && !theirs.includes(it))
  const orders: (() => void)[] = []
  const give = (who: Thing, act: () => void): void => void orders.push(() => {
    if (who.isDestroyed()) return
    choose(who)
    act()
  })
  for (const who of mine) {
    const set = G.TheControlBar!.findCommandSet(who.getCommandSetString())
    for (let i = 0; set && i < MAX_COMMANDS_PER_SET; i++) {
      const button = set.getCommandButton(i), press = button && pressOf(who, button, theirs, nobodys, mine, orders.length + 1)
      if (press) give(who, press)
    }
  }
  // Somebody into everything that takes somebody in
  const men = mine.filter(it => it.isKindOf(K.KINDOF_INFANTRY)), cars = mine.filter(it => isVehicle(it) && !it.isKindOf(K.KINDOF_DOZER))
  for (const into of [...mine, ...nobodys].filter(it => it.getContain() && (isBuilding(it) || isVehicle(it)))) {
    const who = men.pop()
    if (who) give(who, () => order(M.MSG_ENTER, ['ObjectID', 0], ['ObjectID', into.getID()]))
  }
  orders.push(() => (choose(...cars.slice(0, 5)), order(M.MSG_CREATE_FORMATION)))
  const [walker, guard] = cars.slice(6)
  const beside = (who: Thing, x: number, y: number): Argument => ['Location', new Coord3D(who.getPosition()!.x + x, who.getPosition()!.y + y, who.getPosition()!.z)]
  for (const x of [150, 260, 320]) give(walker!, () => order(M.MSG_ADD_WAYPOINT, beside(walker!, x, x / 2)))
  give(guard!, () => order(M.MSG_DO_GUARD_POSITION, beside(guard!, 90, 0), ['Integer', 0]))
  const plant = mine.find(it => it.isKindOf(K.KINDOF_FS_POWER))
  if (plant) give(plant, () => order(M.MSG_SELL))
  rust?.again()
  return orders
}

/** Before each frame: opens it in the second one, and gives an order in each sixth one from the fortieth on. */
export class Zoo {
  private orders: (() => void)[] | null = null
  private readonly rust: { again(): void } | null
  private readonly names: string
  /** `names`: how those begin that are in it, with | between them */
  constructor(rust: { again(): void } | null, names = USUAL) {
    this.rust = rust
    this.names = names
  }
  visit(frame: number): void {
    if (frame === 2) this.orders ??= openZoo(this.rust, this.names)
    if (frame >= 40 && frame % 6 === 0) this.orders?.shift()?.()
  }
}
