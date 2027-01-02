/**
 * A game written down as it is played: who stands where, who shoots at whom, who dies, what was ordered to whom: node judge/port.ts ... --watch FILE. For questions about how people play that nobody has thought of yet: a game is played once and then asked often.
 *
 * Each line of the file is an event, with its frame as f. Army is the number of a player. Names of people are in none of them: keep it so.
 *   start  the armies with their sides and allies, the size of the land
 *   kind   what a sort of thing is, when the first of it comes: n its number here, price, health, speed (a second), seats, reach on the ground and in the air, sight, what it is
 *   new    a thing that an army has, of kind k; half: still being built, done: no longer; own: another army has it now; gone: it is no longer there
 *   s      once a second, of each thing that has changed: [id, x, y, health of 100, inside whom, armies that see it as bits, rank]
 *   fire   shots of this second: [who, at whom, how often, from how far at the last one]
 *   hit    damage of this second: [by whom, to whom, thousandths of its whole health]
 *   kill   who died by whom
 *   do     an order: t its type (GameMessage_Type), n to whom, x what, name of what is to be built, trained or learned
 *   sel    who was chosen
 *   cash   each five seconds: money, power made and used
 */
import { type Coord3D, type DamageInfo, G, type GameMessage, GameMessageArgumentDataType as A, GameMessage_Type as T, KindOfType as K, type Object as Thing, Object as AnyThing, ObjectShroudStatus, ObjectStatusTypes, type Player, PlayerType, Region3D, Relationship, type VictoryConditions, Weapon, WeaponAntiMaskType } from '../src/engine/all.ts'

const SECOND = 30
const IS: [K, string][] = [
  [K.KINDOF_STRUCTURE, 'structure'], [K.KINDOF_INFANTRY, 'infantry'], [K.KINDOF_VEHICLE, 'vehicle'], [K.KINDOF_AIRCRAFT, 'aircraft'], [K.KINDOF_DOZER, 'dozer'], [K.KINDOF_HARVESTER, 'harvester'], [K.KINDOF_TRANSPORT, 'transport'], [K.KINDOF_HERO, 'hero'],
  [K.KINDOF_DRONE, 'drone'], [K.KINDOF_MONEY_HACKER, 'hacker'], [K.KINDOF_COMMANDCENTER, 'command'], [K.KINDOF_FS_SUPPLY_CENTER, 'centre'], [K.KINDOF_FS_POWER, 'power'], [K.KINDOF_FS_BARRACKS, 'barracks'], [K.KINDOF_FS_WARFACTORY, 'warfactory'],
  [K.KINDOF_FS_AIRFIELD, 'airfield'], [K.KINDOF_FS_BASE_DEFENSE, 'defence'], [K.KINDOF_FS_SUPERWEAPON, 'super'], [K.KINDOF_FS_STRATEGY_CENTER, 'strategy'], [K.KINDOF_FS_SUPPLY_DROPZONE, 'drop'], [K.KINDOF_FS_BLACK_MARKET, 'market'],
  [K.KINDOF_FS_INTERNET_CENTER, 'net'], [K.KINDOF_FS_FAKE, 'fake'], [K.KINDOF_REBUILD_HOLE, 'hole'], [K.KINDOF_TECH_BUILDING, 'tech'], [K.KINDOF_SUPPLY_SOURCE, 'supply'], [K.KINDOF_SPAWNS_ARE_THE_WEAPONS, 'spawns'], [K.KINDOF_MINE, 'mine'],
]
/** Orders that say nothing of how somebody plays, and the sums of the machines. */
const SILENT = new Set<number>([T.MSG_LOGIC_CRC, T.MSG_DESTROY_SELECTED_GROUP, T.MSG_AREA_SELECTION, T.MSG_SET_REPLAY_CAMERA])
const SELECTS = new Set<number>([T.MSG_CREATE_SELECTED_GROUP, T.MSG_CREATE_SELECTED_GROUP_NO_SOUND])

interface Seen { army: number; x: number; y: number; health: number; inside: number; seen: number; rank: number; half: boolean }

export class Watch {
  private declare readonly write: (event: object) => void
  private armies: Player[] = []
  private readonly kinds = new Map<string, number>()
  private readonly known = new Map<number, Seen>()
  private shots = new Map<string, [by: number, to: number, times: number, far: number]>()
  private hits = new Map<string, [by: number, to: number, part: number]>()

  constructor(write: (text: string) => void) { this.write = event => write(`${JSON.stringify(event)}\n`) }

  private get f(): number { return G.TheGameLogic!.getFrame() }
  private armyOf(player: Player | null): number { return player ? this.armies.indexOf(player) : -1 }
  private allied(a: Player, b: Player): boolean { return a === b || a.getRelationship(b.getDefaultTeam()) === Relationship.ALLIES }

  /** Behind a method of the engine, which does what it did before. */
  private behind<A extends unknown[]>(at: object, name: string, then: (self: never, ...rest: A) => void, first = false): void {
    const holder = at as Record<string, (...rest: A) => unknown>, method = holder[name]!, call = then as (self: unknown, ...rest: A) => void
    holder[name] = function (this: unknown, ...rest: A): unknown {
      if (first) call(this, ...rest)
      const result = method.apply(this as never, rest)
      if (!first) call(this, ...rest)
      return result
    }
  }

  private begin(): void {
    this.armies = (G.TheVictoryConditions as VictoryConditions).m_players.filter(player => player !== null)
    this.behind<[DamageInfo]>(AnyThing.prototype, 'attemptDamage', (self: Thing, info) => {
      const most = self.getBodyModule()?.getMaxHealth() ?? 0
      if (!(most > 0) || !(info.out.m_actualDamageClipped > 0) || !this.known.has(self.getID())) return
      const by = info.in.m_sourceID, to = self.getID(), key = `${by} ${to}`, sum = this.hits.get(key) ?? [by, to, 0]
      sum[2] += info.out.m_actualDamageClipped / most * 1000
      this.hits.set(key, sum)
    })
    this.behind<[DamageInfo]>(AnyThing.prototype, 'onDie', (self: Thing, info) => {
      if (this.known.has(self.getID())) this.write({ e: 'kill', f: this.f, id: self.getID(), by: info.in.m_sourceID, army: this.armyOf(G.ThePlayerList!.getPlayerFromMask(info.in.m_sourcePlayerMask)), how: info.in.m_damageType })
    }, true)
    this.behind<[Thing | null, Thing | null, Coord3D | null]>(Weapon.prototype, 'privateFireWeapon', (_self, source, target, place) => {
      if (!source || source.isKindOf(K.KINDOF_PROJECTILE)) return
      const at = target?.getPosition() ?? place, from = source.getPosition()
      if (!at || !from) return
      const by = source.getID(), to = target?.getID() ?? 0, key = `${by} ${to}`, sum = this.shots.get(key) ?? [by, to, 0, 0]
      ++sum[2]
      sum[3] = Math.round(Math.hypot(at.x - from.x, at.y - from.y))
      this.shots.set(key, sum)
    }, true)
    this.behind<[GameMessage]>(G.TheGameLogic!, 'logicMessageDispatcher', (_self, order) => this.order(order), true)
    const land = new Region3D()
    G.TheTerrainLogic!.getExtent(land)
    this.write({ e: 'start', armies: this.armies.map((army, i) => ({ army: i, side: army.getSide(), person: army.getPlayerType() === PlayerType.PLAYER_HUMAN, cash: army.getMoney()!.countMoney(), allies: this.armies.flatMap((other, j) => j !== i && this.allied(army, other) ? [j] : []) })), land: [land.lo.x, land.lo.y, land.hi.x, land.hi.y].map(Math.round) })
  }

  private order(order: GameMessage): void {
    const type = order.getType(), player = G.ThePlayerList!.getNthPlayer(order.getPlayerIndex()), by = this.armyOf(player)
    if (by < 0 || type < T.MSG_BEGIN_NETWORK_MESSAGES || SILENT.has(type)) return
    const x = Array.from({ length: order.getArgumentCount() }, (_, i) => {
      const argument = order.getArgument(i)!
      switch (order.getArgumentDataType(i)) {
        case A.ARGUMENTDATATYPE_LOCATION: return [Math.round(argument.location.x), Math.round(argument.location.y)]
        case A.ARGUMENTDATATYPE_OBJECTID: return argument.objectID
        case A.ARGUMENTDATATYPE_BOOLEAN: return argument.boolean ? 1 : 0
        case A.ARGUMENTDATATYPE_REAL: return Math.round(argument.real * 100) / 100
        case A.ARGUMENTDATATYPE_INTEGER: return argument.integer
        default: return null
      }
    })
    if (SELECTS.has(type)) return this.write({ e: 'sel', f: this.f, by, n: x.slice(1), new: x[0] })
    const first = Number(x[0])
    const name = type === T.MSG_DOZER_CONSTRUCT || type === T.MSG_DOZER_CONSTRUCT_LINE || type === T.MSG_QUEUE_UNIT_CREATE ? G.TheThingFactory!.findByTemplateID(first)?.getName()
      : type === T.MSG_QUEUE_UPGRADE ? G.TheUpgradeCenter!.findUpgradeByKey(Number(x[1]))?.getUpgradeName() : type === T.MSG_PURCHASE_SCIENCE ? G.TheScienceStore!.getInternalNameForScience(first)
      : type === T.MSG_DO_SPECIAL_POWER || type === T.MSG_DO_SPECIAL_POWER_AT_LOCATION || type === T.MSG_DO_SPECIAL_POWER_AT_OBJECT ? G.TheSpecialPowerStore!.findSpecialPowerTemplateByID(first >>> 0)?.getName() : undefined
    this.write({ e: 'do', f: this.f, by, t: type, n: (player!.getCurrentSelection()?.getLiveObjects() ?? []).map(one => one.getID()), x, ...name ? { name } : {} })
  }

  private kindOf(thing: Thing): number {
    const template = thing.getTemplate()!, name = template.getName(), known = this.kinds.get(name)
    if (known !== undefined) return known
    const n = this.kinds.size, contain = thing.getContain(), weapons = thing.m_weaponSet.m_weapons.filter(weapon => weapon !== null)
    const reach = (air: boolean): number => Math.max(0, ...weapons.filter(weapon => ((weapon.getAntiMask() & (WeaponAntiMaskType.WEAPON_ANTI_AIRBORNE_VEHICLE | WeaponAntiMaskType.WEAPON_ANTI_AIRBORNE_INFANTRY)) !== 0) === air || (!air && (weapon.getAntiMask() & WeaponAntiMaskType.WEAPON_ANTI_GROUND) !== 0)).map(weapon => Math.round(weapon.getAttackRange(thing))))
    this.kinds.set(name, n)
    this.write({ e: 'kind', f: this.f, n, name, price: template.calcCostToBuild(thing.getControllingPlayer()), health: Math.round(thing.getBodyModule()?.getMaxHealth() ?? 0), speed: Math.round((thing.getAIUpdateInterface()?.getCurLocomotor()?.getMaxSpeedForCondition(0) ?? 0) * SECOND),
      seats: contain && !thing.isKindOf(K.KINDOF_STRUCTURE) ? contain.getContainMax() : 0, reach: reach(false), air: reach(true), sight: Math.round(thing.getVisionRange()), is: IS.filter(([kind]) => thing.isKindOf(kind)).map(([, word]) => word) })
    return n
  }

  frame(): void {
    const frame = this.f
    if (!G.TheGameLogic!.isInGame() || frame === 0) return
    if (this.armies.length === 0) this.begin()
    if (frame % SECOND === 0 || frame === 1) this.look(frame)
    if (frame % (5 * SECOND) === 0) this.write({ e: 'cash', f: frame, rows: this.armies.map(army => [army.getMoney()!.countMoney(), army.getEnergy().getProduction(), army.getEnergy().getConsumption()]) })
  }

  private look(frame: number): void {
    const there = new Set<number>(), changed: number[][] = []
    for (let thing = G.TheGameLogic!.getFirstObject(); thing; thing = thing.getNextObject()) {
      const army = this.armyOf(thing.getControllingPlayer()), id = thing.getID()
      let was = this.known.get(id)
      if (!was && (thing.isKindOf(K.KINDOF_PROJECTILE) || army < 0 && !thing.isKindOf(K.KINDOF_TECH_BUILDING) && !thing.isKindOf(K.KINDOF_SUPPLY_SOURCE))) continue
      if (thing.isEffectivelyDead()) continue
      there.add(id)
      const at = thing.getPosition()!, x = Math.round(at.x), y = Math.round(at.y), most = thing.getBodyModule()?.getMaxHealth() ?? 0, health = most > 0 ? Math.ceil(thing.getBodyModule()!.getHealth() / most * 100) : 100
      const inside = thing.getContainedBy()?.getID() ?? 0, rank = thing.getVeterancyLevel(), half = thing.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)
      let seen = 0
      if (!inside) for (const [i, other] of this.armies.entries()) if (i !== army && thing.getShroudedStatus(other.getPlayerIndex()) <= ObjectShroudStatus.OBJECTSHROUD_PARTIAL_CLEAR) seen |= 1 << i
      if (!was) {
        this.write({ e: 'new', f: frame, id, k: this.kindOf(thing), army, by: thing.getProducerID(), ...half ? { half: 1 } : {} })
        this.known.set(id, was = { army, x: -1e6, y: -1e6, health: -1, inside: 0, seen: 0, rank: 0, half })
      } else if (army !== was.army) this.write({ e: 'own', f: frame, id, was: was.army, army })
      if (was.half && !half) this.write({ e: 'done', f: frame, id })
      was.army = army
      was.half = half
      if (Math.abs(x - was.x) < 4 && Math.abs(y - was.y) < 4 && health === was.health && inside === was.inside && seen === was.seen && rank === was.rank) continue
      changed.push([id, x, y, health, inside, seen, rank])
      Object.assign(was, { x, y, health, inside, seen, rank })
    }
    const gone = [...this.known.keys()].filter(id => !there.has(id))
    for (const id of gone) this.known.delete(id)
    if (changed.length) this.write({ e: 's', f: frame, d: changed })
    if (gone.length) this.write({ e: 'gone', f: frame, n: gone })
    if (this.shots.size) this.write({ e: 'fire', f: frame, d: [...this.shots.values()] })
    if (this.hits.size) this.write({ e: 'hit', f: frame, d: [...this.hits.values()].map(([by, to, part]) => [by, to, Math.round(part)]) })
    this.shots = new Map()
    this.hits = new Map()
  }
}
