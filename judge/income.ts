/**
 * What an army lives on besides its supplies, counted while a game is played: node judge/port.ts ... --income FILE. What pays (drop zones, black markets, hackers, buildings of the map), when each one came, how it was guarded, how it went,
 * what it brought, and what part of all attacks went for it. A thing is told by what it is for and not by its name.
 *
 * Each line of the file is an event, with its frame as f: start, min (once a minute, what each army has and what it got since the last), born, done, own (somebody else has it now), gone, kill, order (an attack that somebody has ordered), quit, out.
 * Army is the number of its player. Names of people are in none of them: keep it so.
 */
import {
  AutoDepositUpdate, type Coord3D, type DamageInfo, G, type GameMessage, GameMessage_Type as T, HackInternetAIUpdate, HackInternetState, KindOfType as K, Money, Object as Thing, ObjectStatusTypes, type Player, PlayerType, Player as Army, MoneyCrateCollide,
  Region3D, Relationship, SpecialAbilityUpdate, CashHackSpecialPower, BuildAssistant, ProductionUpdate, SupplyCenterDockUpdate, SupplyWarehouseDockUpdate, type VictoryConditions, WeaponAntiMaskType,
} from '../src/engine/all.ts'

const SECOND = 30, MINUTE = 60 * SECOND
/** So far what guards a place may stand from it. */
const NEAR = 300

const depositOf = (thing: Thing): AutoDepositUpdate | undefined => thing.m_behaviors.find(module => module instanceof AutoDepositUpdate) as AutoDepositUpdate | undefined
const pays = (thing: Thing): boolean => (depositOf(thing)?.getAutoDepositUpdateModuleData().m_depositAmount ?? 0) > 0
const warehouseOf = (thing: Thing): SupplyWarehouseDockUpdate | undefined => thing.m_behaviors.find(module => module instanceof SupplyWarehouseDockUpdate) as SupplyWarehouseDockUpdate | undefined

const ROLES: [K, string][] = [
  [K.KINDOF_FS_FAKE, 'fake'], [K.KINDOF_REBUILD_HOLE, 'hole'], [K.KINDOF_FS_SUPPLY_DROPZONE, 'drop'], [K.KINDOF_FS_BLACK_MARKET, 'market'], [K.KINDOF_FS_INTERNET_CENTER, 'net'], [K.KINDOF_MONEY_HACKER, 'hacker'],
  [K.KINDOF_FS_SUPPLY_CENTER, 'centre'], [K.KINDOF_COMMANDCENTER, 'command'], [K.KINDOF_FS_SUPERWEAPON, 'super'], [K.KINDOF_FS_BASE_DEFENSE, 'defence'], [K.KINDOF_FS_POWER, 'power'], [K.KINDOF_FS_FACTORY, 'factory'],
  [K.KINDOF_FS_BARRACKS, 'factory'], [K.KINDOF_FS_WARFACTORY, 'factory'], [K.KINDOF_FS_AIRFIELD, 'factory'],
]
/** They bring money without supplies, or house who does. */
const SIDE = new Set(['drop', 'market', 'net', 'hacker', 'derrick'])
const WATCHED = new Set([...SIDE, 'centre', 'tech', 'super', 'command'])

function roleOf(thing: Thing): string {
  if (thing.isKindOf(K.KINDOF_TECH_BUILDING)) return pays(thing) ? 'derrick' : 'tech'
  for (const [kind, role] of ROLES) if (thing.isKindOf(kind)) return role
  if (thing.isKindOf(K.KINDOF_STRUCTURE)) return 'building'
  if (thing.isKindOf(K.KINDOF_DOZER)) return 'dozer'
  if (thing.isKindOf(K.KINDOF_HARVESTER)) return 'truck'
  return thing.isKindOf(K.KINDOF_AIRCRAFT) ? 'plane' : 'army'
}

const shoots = (thing: Thing): boolean => thing.m_weaponSet.hasAnyDamageWeapon() || thing.isKindOf(K.KINDOF_SPAWNS_ARE_THE_WEAPONS)
const round = (place: Coord3D): [number, number] => [Math.round(place.x), Math.round(place.y)]
const ATTACKS = new Map<number, [name: string, target: number]>([
  [T.MSG_DO_ATTACK_OBJECT, ['attack', 0]], [T.MSG_DO_FORCE_ATTACK_OBJECT, ['attack', 0]], [T.MSG_DO_WEAPON_AT_OBJECT, ['attack', 1]], [T.MSG_COMBATDROP_AT_OBJECT, ['drop in', 0]], [T.MSG_DO_SPECIAL_POWER_AT_OBJECT, ['power', 1]],
  [T.MSG_DO_SPECIAL_POWER_AT_LOCATION, ['power at', 1]], [T.MSG_DO_FORCE_ATTACK_GROUND, ['ground', 0]], [T.MSG_DO_ATTACKMOVETO, ['advance', 0]],
])

interface Known { role: string; army: number; done: boolean }

export class Income {
  private declare readonly write: (event: object) => void
  private readonly known = new Map<number, Known>()
  private armies: Player[] = []
  private readonly out = new Set<number>()
  /** What brings the money that is paid in right now. */
  private source = ''
  private got = new Map<string, number>()
  private hits = new Map<string, number>()
  private readonly why = new Map<number, object>()

  constructor(write: (text: string) => void) {
    this.write = event => write(`${JSON.stringify(event)}\n`)
  }

  private get f(): number { return G.TheGameLogic!.getFrame() }
  private armyOf(player: Player | null): number { return player ? this.armies.indexOf(player) : -1 }

  /** Around a method of the engine: what it does is done as before. */
  private around<A extends unknown[], R>(at: object, name: string, before: (self: never, ...rest: A) => void, after?: (self: never, ...rest: A) => void): void {
    const holder = at as Record<string, (...rest: A) => R>, method = holder[name]!
    holder[name] = function (this: never, ...rest: A): R {
      before(this, ...rest)
      try { return method.apply(this, rest) } finally { after?.(this, ...rest) }
    }
  }

  private begin(): void {
    this.armies = (G.TheVictoryConditions as VictoryConditions).m_players.filter(player => player !== null)
    const inside = <Self>(at: object, name: string, source: (self: Self) => string): void => {
      const outer: string[] = []
      this.around(at, name, self => { outer.push(this.source); this.source = source(self as Self) }, () => this.source = outer.pop()!)
    }
    inside(SupplyCenterDockUpdate.prototype, 'action', () => 'supplies')
    for (const name of ['update', 'awardInitialCaptureBonus']) inside<AutoDepositUpdate>(AutoDepositUpdate.prototype, name, self => roleOf(self.getObject()!))
    inside<HackInternetState>(HackInternetState.prototype, 'update', self => self.getMachineOwner()!.getContainedBy() ? 'hacker inside' : 'hacker')
    inside<MoneyCrateCollide>(MoneyCrateCollide.prototype, 'executeCrateBehavior', self => `crate ${self.getObject()!.getTemplate()!.getName()}`)
    inside(Army.prototype, 'doBountyForKill', () => 'bounty')
    inside(SpecialAbilityUpdate.prototype, 'triggerAbilityEffect', () => 'stolen')
    inside(CashHackSpecialPower.prototype, 'doSpecialPowerAtObject', () => 'stolen')
    inside(BuildAssistant.prototype, 'update', () => 'sold')
    for (const name of ['cancelUpgrade', 'removeFromProductionQueue', 'cancelUnitCreate']) if (name in ProductionUpdate.prototype) inside(ProductionUpdate.prototype, name, () => 'back')
    this.around<[number], void>(Money.prototype, 'deposit', (self: Money, amount) => {
      const army = this.armies.findIndex(one => one.getMoney() === self), key = `${army} ${this.source || 'other'}`
      if (army >= 0) this.got.set(key, (this.got.get(key) ?? 0) + amount)
    })
    this.around<[DamageInfo], void>(Thing.prototype, 'attemptDamage', () => {}, (self: Thing, info) => {
      const by = this.armyOf(G.ThePlayerList!.getPlayerFromMask(info.in.m_sourcePlayerMask)), to = this.armyOf(self.getControllingPlayer()), most = self.getBodyModule()?.getMaxHealth() ?? 0
      if (by < 0 || to < 0 || by === to || !(most > 0) || !(info.out.m_actualDamageClipped > 0)) return
      const key = `${by} ${to} ${roleOf(self)}`
      this.hits.set(key, (this.hits.get(key) ?? 0) + info.out.m_actualDamageClipped / most * this.priceOf(self))
    })
    this.around<[DamageInfo], void>(Thing.prototype, 'onDie', (self: Thing, info) => {
      const by = this.armyOf(G.ThePlayerList!.getPlayerFromMask(info.in.m_sourcePlayerMask)), to = this.armyOf(self.getControllingPlayer()), killer = G.TheGameLogic!.findObjectByID(info.in.m_sourceID), role = roleOf(self)
      const how = { by, with: killer && killer !== self ? roleOf(killer) : '', thing: killer?.getTemplate()!.getName() ?? '', death: info.in.m_deathType }
      if (this.known.has(self.getID())) this.why.set(self.getID(), how)
      if (to >= 0 && by !== to) this.write({ e: 'kill', f: this.f, of: to, role, at: round(self.getPosition()!), price: this.priceOf(self), half: self.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION), ...how })
    })
    this.around<[GameMessage, unknown], void>(G.TheGameLogic!, 'logicMessageDispatcher', (_self, order) => this.order(order))
    const land = new Region3D()
    G.TheTerrainLogic!.getExtent(land)
    this.write({ e: 'start', armies: this.armies.map((army, i) => ({ army: i, side: army.getSide(), person: army.getPlayerType() === PlayerType.PLAYER_HUMAN, allies: this.armies.flatMap((other, j) => j !== i && this.allied(army, other) ? [j] : []) })), land: [...round(land.lo), ...round(land.hi)] })
  }

  private allied(a: Player, b: Player): boolean { return a === b || a.getRelationship(b.getDefaultTeam()) === Relationship.ALLIES }
  /** A hole out of which a building grows again has a price that nobody is meant to pay. */
  private priceOf(thing: Thing): number { return thing.isKindOf(K.KINDOF_REBUILD_HOLE) ? 0 : thing.getTemplate()!.calcCostToBuild(thing.getControllingPlayer()) }

  private order(order: GameMessage): void {
    const type = order.getType(), by = this.armyOf(G.ThePlayerList!.getNthPlayer(order.getPlayerIndex()))
    if (by < 0) return
    if (type === T.MSG_SELF_DESTRUCT) return this.write({ e: 'quit', f: this.f, by, gives: order.getArgument(0)!.boolean })
    const attack = ATTACKS.get(type)
    if (!attack) return
    const [name, place] = attack, argument = order.getArgument(place)!
    const chosen = G.ThePlayerList!.getNthPlayer(order.getPlayerIndex())!.getCurrentSelection()?.getLiveObjects() ?? []
    const event = { e: 'order', f: this.f, by, type: name, n: chosen.length, planes: chosen.filter(one => one.isKindOf(K.KINDOF_AIRCRAFT)).length, ...name.startsWith('power') ? { power: G.TheSpecialPowerStore!.findSpecialPowerTemplateByID(order.getArgument(0)!.integer >>> 0)?.getSpecialPowerType() } : {} }
    if (name.endsWith('at') || name === 'ground' || name === 'advance') {
      const at = argument.location, hit: Record<string, number> = {}
      for (const thing of this.things()) {
        const of = this.armyOf(thing.getControllingPlayer())
        if (of < 0 || this.allied(this.armies[of]!, this.armies[by]!) || Math.hypot(thing.getPosition()!.x - at.x, thing.getPosition()!.y - at.y) > 200) continue
        const role = roleOf(thing)
        hit[role] = (hit[role] ?? 0) + 1
      }
      return this.write({ ...event, at: round(at), hit })
    }
    const target = G.TheGameLogic!.findObjectByID(argument.objectID)
    if (target) this.write({ ...event, of: this.armyOf(target.getControllingPlayer()), role: roleOf(target), target: target.getID(), at: round(target.getPosition()!) })
  }

  private *things(): Generator<Thing> {
    for (let thing = G.TheGameLogic!.getFirstObject(); thing; thing = thing.getNextObject()) if (!thing.isEffectivelyDead()) yield thing
  }

  frame(): void {
    const frame = this.f
    if (!G.TheGameLogic!.isInGame() || frame === 0) return
    if (this.armies.length === 0) this.begin()
    if (frame % SECOND === 0 || frame === 1) this.look(frame)
    if (frame % MINUTE === 0) this.minute(frame)
  }

  /** What has come and gone in this second. */
  private look(frame: number): void {
    const seen = new Set<number>()
    for (const thing of this.things()) {
      const id = thing.getID(), role = this.known.get(id)?.role ?? roleOf(thing)
      if (!WATCHED.has(role)) continue
      seen.add(id)
      const army = this.armyOf(thing.getControllingPlayer()), done = !thing.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION), known = this.known.get(id)
      if (!known) {
        this.known.set(id, { role, army, done })
        this.write({ e: 'born', f: frame, id, role, army, done, at: round(thing.getPosition()!) })
        continue
      }
      if (done && !known.done) this.write({ e: 'done', f: frame, id, role, army })
      if (army !== known.army) this.write({ e: 'own', f: frame, id, role, was: known.army, army })
      known.done = done
      known.army = army
    }
    for (const [id, { role, army, done }] of this.known) if (!seen.has(id)) {
      this.write({ e: 'gone', f: frame, id, role, army, done, ...this.why.get(id) ?? { sold: true } })
      this.known.delete(id)
    }
    for (const [i, army] of this.armies.entries()) if (!this.out.has(i) && G.TheVictoryConditions!.hasSinglePlayerBeenDefeated(army)) {
      this.out.add(i)
      this.write({ e: 'out', f: frame, army: i })
    }
  }

  private minute(frame: number): void {
    const all = [...this.things()], guards = all.filter(shoots), stores = all.filter(thing => (warehouseOf(thing)?.m_boxesStored ?? 0) > 0)
    const rows = this.armies.map(army => ({ money: army.getMoney()!.countMoney(), buildings: 0, units: 0, armed: 0, worth: 0, trucks: 0, dozers: 0, factories: 0, home: [0, 0], inside: 0, side: [] as object[], centres: [] as object[], from: {} as Record<string, number> }))
    const core: [army: number, x: number, y: number][] = []
    for (const thing of all) {
      const army = this.armyOf(thing.getControllingPlayer()), row = rows[army]
      if (!row || thing.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) continue
      const role = roleOf(thing), at = thing.getPosition()!
      if (thing.isKindOf(K.KINDOF_STRUCTURE)) {
        ++row.buildings
        if (['command', 'factory', 'power', 'super', 'building'].includes(role)) core.push([army, ...round(at)])
      }
      else if (!thing.isKindOf(K.KINDOF_PROJECTILE) && this.priceOf(thing) > 0) {
        ++row.units
        if (shoots(thing)) { ++row.armed; row.worth += this.priceOf(thing) }
        if (thing.getAIUpdateInterface()?.getSupplyTruckAIInterface()) ++row.trucks
        if (thing.isKindOf(K.KINDOF_DOZER)) ++row.dozers
      }
      if (role === 'factory') ++row.factories
      if (role === 'centre') row.centres.push({ at: round(at), left: stores.reduce((sum, store) => sum + (this.far(store, thing) < 2 * NEAR ? warehouseOf(store)!.m_boxesStored : 0), 0) })
      if (!SIDE.has(role)) continue
      if (role === 'hacker' && thing.getContainedBy()) { ++row.inside; continue }
      const near = guards.filter(guard => guard !== thing && this.far(guard, thing) < NEAR && this.armyOf(guard.getControllingPlayer()) >= 0 && this.allied(this.armies[army]!, guard.getControllingPlayer()!))
      const fixed = near.filter(guard => guard.isKindOf(K.KINDOF_STRUCTURE))
      const works = role === 'hacker' ? (thing.getAIUpdateInterface() as HackInternetAIUpdate).isHackingPackingOrUnpacking() : undefined
      row.side.push({ id: thing.getID(), role, at: round(at), fixed: fixed.length, moving: near.length - fixed.length, air: near.filter(guard => guard.m_weaponSet.m_totalAntiMask & WeaponAntiMaskType.WEAPON_ANTI_AIRBORNE_VEHICLE).length, works })
    }
    for (const [army, row] of rows.entries()) {
      const its = core.filter(one => one[0] === army)
      if (its.length) row.home = [1, 2].map(axis => Math.round(its.reduce((sum, one) => sum + one[axis]!, 0) / its.length))
    }
    for (const [key, sum] of this.got) { const at = key.indexOf(' '); rows[Number(key.slice(0, at))]!.from[key.slice(at + 1)] = sum }
    this.write({ e: 'min', f: frame, minute: frame / MINUTE, rows, hits: Object.fromEntries([...this.hits].map(([key, sum]) => [key, Math.round(sum)])), stores: stores.map(store => [...round(store.getPosition()!), warehouseOf(store)!.m_boxesStored]), free: all.filter(thing => roleOf(thing) === 'derrick' && this.armyOf(thing.getControllingPlayer()) < 0).length })
    this.got = new Map()
    this.hits = new Map()
  }

  private far(a: Thing, b: Thing): number { return Math.hypot(a.getPosition()!.x - b.getPosition()!.x, a.getPosition()!.y - b.getPosition()!.y) }
}
