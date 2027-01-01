/** The engine in TypeScript, as one of those that answer a scene (scene.ts). By the rules Original it is the original, bit for bit (docs/battles.md). */
import { resolve } from 'node:path'
import {
  type AIUpdateInterface, ArmorSetType, Coord3D, DisabledType, G, GameMessage_Type as T, GameMessageArgumentDataType as A, GuardMode, HeadlessGameEngine, InitGameLogicRandom, KindOfType, LOGICFRAMES_PER_SECOND, MaxHealthChangeType, mountFolder, NAMEKEY, ObjectShroudStatus, ObjectStatusTypes, type Object as Thing, type Player,
  playGenerals, RandomValue, setStringInRegistry, SpecialPowerType, type UpgradeMaskType, UpgradeStatusType, Version, WeaponBonusConditionType, WeaponSetType, WeaponTemplate, WhichTurretType,
} from '../../src/engine/all.ts'
import { nodeFolder } from '../disk.ts'
import { type Argument, messageOf } from '../people.ts'
import { start } from '../start.ts'
import { flatName, mountFlat } from './flat.ts'
import { type Line, type Scene, several, type Word } from './scene.ts'

const int = (n: number): Argument => [A.ARGUMENTDATATYPE_INTEGER, n | 0]
const real = (n: number): Argument => [A.ARGUMENTDATATYPE_REAL, Math.fround(n)]
const flag = (b: boolean): Argument => [A.ARGUMENTDATATYPE_BOOLEAN, b]
const id = (o: Thing | null): Argument => [A.ARGUMENTDATATYPE_OBJECTID, o?.getID() ?? 0]
const at = (c: Coord3D): Argument => [A.ARGUMENTDATATYPE_LOCATION, c]

/** What changes in each step of a fight says nothing. */
const RESTLESS = /_(COUNT|IS_FIRING_WEAPON|IS_AIMING_WEAPON|IS_ATTACKING|BRAKING)$/
const STATES = Object.entries(ObjectStatusTypes).filter(([name, bit]) => bit > 1 && !RESTLESS.test(name)).map(([name, bit]) => [name.replace('OBJECT_STATUS_', ''), bit] as const)
const DISABLED = Object.entries(DisabledType).filter(([name]) => !/_(COUNT|ANY)$/.test(name))

const BONUSES = Object.entries(WeaponBonusConditionType).filter(([name, bit]) => bit >= 0 && !/_(COUNT|VETERAN|ELITE|HERO|CONTINUOUS_FIRE_MEAN|CONTINUOUS_FIRE_FAST)$/.test(name)).map(([name, bit]) => [name.replace('WEAPONBONUSCONDITION_', 'BONUS_'), bit] as const)

/** Of the whole process. `widths` are those of all scenes that will come. */
export function openEngine(game: string, isGenerals: boolean, widths: readonly number[]): void {
  mountFolder('', nodeFolder(resolve(game)))
  if (isGenerals) playGenerals()
  else {
    mountFolder('ZH_Generals', nodeFolder(resolve(game, 'ZH_Generals')))
    setStringInRegistry('HKEY_LOCAL_MACHINE', 'SOFTWARE\\Electronic Arts\\EA Games\\Generals', 'InstallPath', 'ZH_Generals\\')
  }
  mountFlat(widths)
  G.TheVersion = new Version()
  G.TheVersion.setVersion(1, isGenerals ? 8 : 4, 0, 0, '', '', '', '')
  const engine = new HeadlessGameEngine()
  G.TheGameEngine = engine
  engine.init_int_char(2, ['seconds', '-headless'])
}

/** What was last said of a thing, so that only what has changed is said. */
interface Said { thing: Thing; health: number; subdued: number; status: string; owner: number; rank: number; holder: number; built: number; powers: string; upgrades: UpgradeMaskType; ammo: number[]; isSeen: boolean; isDead: boolean }

/** Plays the scene and gives back all that happens. */
export function playInTypeScript({ name, width, factions, seed, end, lines }: Scene, { isGenerals, behind = '', after }: { isGenerals: boolean; behind?: string; /** When all is done, and the game still stands there. */ after?: () => void }): Line[] {
  if (G.TheGameLogic!.isInGame()) G.TheGameLogic!.clearGameData(false)
  const slots = factions.map((faction, i) => `H${'AB'[i]},${i + 1},0,TT,${i},${G.ThePlayerTemplateStore!.getTemplateNumByName(faction)},${i},-1,1`)
  start(`skirmish ${isGenerals ? '' : 'US=1;SR=0;SC=50000;O=N;'}M=07maps/${flatName(width)};MC=0;MS=0;SD=${seed};C=100;S=${slots.join(':')}:X:X:X:X:X:X:${behind};`)
  const step = (): void => {
    G.TheGameClient!.updateHeadless()
    G.TheMessageStream!.propagateMessages()
    G.TheGameLogic!.UPDATE()
  }
  do step(); while (!G.TheGameLogic!.isInGame() || G.TheGameLogic!.getFrame() < 10)
  const players = [G.ThePlayerList!.getNeutralPlayer()!, ...[0, 1].map(i => G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(`player${i}`))!)] as [Player, Player, Player]
  for (const player of players.slice(1)) G.ThePartitionManager!.revealMapForPlayerPermanently(player.getPlayerIndex())

  // What has gone by chance while the map was loaded is this engine's business. From here on two engines draw the same numbers, as long as they do the same.
  InitGameLogicRandom(seed)

  const answer: Line[] = [], rate = LOGICFRAMES_PER_SECOND
  /** The step that is being done begins at this second. */
  let now = 0
  const say = (verb: string, ...words: Word[]): void => void answer.push([now, verb, ...words])

  const numbers = new Map<number, number>(), things = new Map<number, Thing>(), said = new Map<number, Said>(), watched = new Set<number>(), followed = new Set<number>(), minds = new Map<number, number>()
  // Those who were there before the scene are nobody's business.
  for (let o = G.TheGameLogic!.getFirstObject(); o; o = o.getNextObject()) numbers.set(o.getID(), 0)
  const numberOf = (o: Thing | null): number => {
    if (o === null) return 0
    let number = numbers.get(o.getID())
    if (number === undefined) {
      number = 1_000_000 + o.getID()
      enter(number, o)
      const { x, y, z } = o.getPosition()!
      if (followed.has(numbers.get(o.getProducerID()) ?? 0)) watched.add(number)
      if (minds.has(numbers.get(o.getProducerID()) ?? 0)) minds.set(number, -1)
      say('born', number, o.getTemplate()!.getName(), players.indexOf(o.getControllingPlayer()!), x, y, z, numbers.get(o.getProducerID()) ?? 0)
    }
    return number
  }
  function enter(number: number, o: Thing): void {
    numbers.set(o.getID(), number)
    things.set(number, o)
    const body = o.getBodyModule()
    said.set(number, { thing: o, health: body?.getHealth() ?? 0, subdued: 0, status: '', owner: players.indexOf(o.getControllingPlayer()!), rank: o.getVeterancyLevel(), holder: 0, built: -1, powers: '', upgrades: o.getObjectCompletedUpgradeMask().clone(), ammo: [], isSeen: false, isDead: false })
  }
  const thing = (number: Word): Thing => {
    const o = things.get(number as number)
    if (!o) throw new Error(`${name}: there is no thing ${number}`)
    return o
  }
  const spot = (x: Word, y: Word): Coord3D => new Coord3D(Math.fround(x as number), Math.fround(y as number), G.TheTerrainLogic!.getGroundHeight(Math.fround(x as number), Math.fround(y as number)))
  const template = (kind: Word) => G.TheThingFactory!.findTemplate(kind as string)!
  const upgrade = (kind: Word) => G.TheUpgradeCenter!.findUpgrade(kind as string)!
  const order = (type: T, who: Word, ...args: Argument[]): void => {
    const all = several(who).map(number => things.get(number)).filter(o => o && G.TheGameLogic!.findObjectByID(o.getID())) as Thing[]
    if (!all.length) return
    const player = all[0]!.getControllingPlayer()!
    G.TheCommandList!.appendMessage(messageOf(player, T.MSG_CREATE_SELECTED_GROUP, [flag(true), ...all.map(id)]))
    G.TheCommandList!.appendMessage(messageOf(player, type, args))
  }
  const powersOf = (o: Thing) => o.getBehaviorModules().flatMap(m => {
    const power = m.getSpecialPower(), kind = power?.getSpecialPowerTemplate()
    return power && kind ? [{ power, kind, name: kind.getName() }] : []
  })
  const usePower = (who: Word, kind: Word, ...rest: Word[]): void => {
    const o = thing(who), template = G.TheSpecialPowerStore!.findSpecialPowerTemplate(kind as string)!, power = int(template.getID())
    const [a, b, c] = rest as number[]
    if (rest.length === 0 || rest[0] === 'option') order(T.MSG_DO_SPECIAL_POWER, who, power, int(b ?? 0), id(o))
    else if (rest.length === 1) order(T.MSG_DO_SPECIAL_POWER_AT_OBJECT, who, power, id(thing(a!)), int(0), id(o))
    else order(T.MSG_DO_SPECIAL_POWER_AT_LOCATION, who, power, at(spot(a!, b!)), ...(isGenerals ? [] : [real(0)]), id(null), int(c ?? 0), id(o))
  }
  let isDark = false, chance = -1
  const energies = [0, 0, 0], upgrades = players.map(player => player.getCompletedUpgradeMask().clone())
  const sayUpgrades = (who: number, old: UpgradeMaskType, now: UpgradeMaskType): void => {
    if (now.equals(old)) return
    for (let u = G.TheUpgradeCenter!.firstUpgradeTemplate(); u; u = u.friend_getNext()) if (now.testForAll(u.getUpgradeMask()) && !old.testForAll(u.getUpgradeMask())) say('has', who, u.getUpgradeName())
    old.assign(now)
  }

  /** Of somebody who has gone in the meantime nothing is said. */
  const sayWhole = (number: Word): void => {
    const was = said.get(number as number)
    if (was) say('whole', number, was.health = was.thing.getBodyModule()?.getHealth() ?? 0)
  }

  const verbs: Record<string, (...words: Word[]) => void> = {
    put(number, kind, player, x, y, angle, above = 0) {
      const owner = players[player as number]!, o = G.TheThingFactory!.newObject(template(kind), owner.getDefaultTeam())!
      const place = spot(x!, y!)
      place.z = Math.fround(place.z + (above as number))
      o.setPosition(place)
      o.setOrientation(Math.fround(angle as number))
      if (o.isKindOf(KindOfType.KINDOF_STRUCTURE)) {
        G.TheAI!.pathfinder()!.addObjectToPathfindMap(o)
        for (const m of o.getBehaviorModules()) m.getCreate()?.onBuildComplete()
        if (player) owner.onStructureConstructionComplete(null, o, false)
      }
      enter(number as number, o)
      sayWhole(number!)
    },
    rank: (who, rank) => {
      thing(who).getExperienceTracker()?.setVeterancyLevel(rank as 0, false)
      const was = said.get(who as number)
      if (was) was.rank = thing(who).getVeterancyLevel()
      sayWhole(who!)
    },
    health: (who, health) => {
      thing(who).getBodyModule()!.setMaxHealth(Math.fround(health as number), MaxHealthChangeType.FULLY_HEAL)
      sayWhole(who!)
    },
    hurt: (who, part) => {
      const body = thing(who).getBodyModule()!
      body.internalChangeHealth(Math.fround(body.getMaxHealth() * (part as number) - body.getHealth()))
      sayWhole(who!)
    },
    still: who => thing(who).setDisabled(DisabledType.DISABLED_PARALYZED),
    give: (who, kind) => void thing(who).giveUpgrade(upgrade(kind)),
    salvage: (who, count) => {
      const o = thing(who)
      for (const [n, weapon, armour] of [[1, WeaponSetType.WEAPONSET_CRATEUPGRADE_ONE, ArmorSetType.ARMORSET_CRATE_UPGRADE_ONE], [2, WeaponSetType.WEAPONSET_CRATEUPGRADE_TWO, ArmorSetType.ARMORSET_CRATE_UPGRADE_TWO]] as const) if (count === n) {
        o.setWeaponSetFlag(weapon)
        o.getBodyModule()!.setArmorSetFlag(armour)
      }
    },
    take: (number, kind, maker) => {
      const from = [...said].find(([old, { thing: o }]) => old >= 1_000_000 && o.getTemplate()!.getName() === kind && numbers.get(o.getProducerID()) === maker)
      if (!from) return
      const [old, was] = from
      said.delete(old)
      things.delete(old)
      said.set(number as number, was)
      things.set(number as number, was.thing)
      numbers.set(was.thing.getID(), number as number)
      say('taken', number!, old)
    },
    upgrade: (player, kind) => void players[player as number]!.addUpgrade(upgrade(kind), UpgradeStatusType.UPGRADE_STATUS_COMPLETE),
    science: (player, kind) => void players[player as number]!.addScience(NAMEKEY(kind as string) as never),
    money: (player, amount) => {
      const money = players[player as number]!.getMoney()!
      money.withdraw(money.countMoney(), false)
      money.deposit(amount as number, false)
    },
    energy: (player, amount) => players[player as number]!.getEnergy()!.adjustPower(amount as number, true),
    ready: who => {
      for (const { power } of powersOf(thing(who))) power.setReadyFrame(G.TheGameLogic!.getFrame())
    },
    chance: () => { chance = RandomValue.theGameLogicSeed[0]! },
    dark: player => {
      G.ThePartitionManager!.undoRevealMapForPlayerPermanently(players[player as number]!.getPlayerIndex())
      isDark = true
    },
    watch: who => void watched.add(who as number),
    follow: who => void followed.add(who as number),
    mind: who => void minds.set(who as number, -1),
    bonus: (who, name) => thing(who).setWeaponBonusCondition(WeaponBonusConditionType[`WEAPONBONUSCONDITION_${name}` as keyof typeof WeaponBonusConditionType]),
    kill: who => thing(who).kill(),
    clear: () => {
      for (let o = G.TheGameLogic!.getFirstObject(); o; o = o.getNextObject()) if (![...things.values()].includes(o)) G.TheGameLogic!.destroyObject(o)
      // At once, so that whoever comes now has his turn in the same order as on an empty map.
      G.TheGameLogic!.processDestroyList()
      // The path finder looks at the map without them now and not 300 frames later, when it would let everybody wait for his way for one frame.
      const pathfinder = G.TheAI!.pathfinder()!
      pathfinder.m_zoneManager.calculateZones(pathfinder.m_blockOfMapCells!, pathfinder.m_layers, pathfinder.m_extent)
      // Some buildings give whoever has them an upgrade. Nobody has had one.
      for (const player of players.slice(1)) player.deleteUpgradeList()
      for (const mask of upgrades) mask.clear()
      // And nobody has lost who has nothing.
      G.TheVictoryConditions!.setVictoryConditions(0)
    },
    remove: who => {
      const o = things.get(who as number)
      if (o && G.TheGameLogic!.findObjectByID(o.getID())) G.TheGameLogic!.destroyObject(o)
    },

    attack: (who, target) => order(T.MSG_DO_ATTACK_OBJECT, who, id(thing(target))),
    force: (who, target) => order(T.MSG_DO_FORCE_ATTACK_OBJECT, who, id(thing(target))),
    ground: (who, x, y) => order(T.MSG_DO_FORCE_ATTACK_GROUND, who, at(spot(x!, y!))),
    move: (who, x, y) => order(T.MSG_DO_MOVETO, who, at(spot(x!, y!))),
    then: (who, x, y) => order(T.MSG_ADD_WAYPOINT, who, at(spot(x!, y!))),
    scatter: who => order(T.MSG_DO_SCATTER, who),
    form: who => order(T.MSG_CREATE_FORMATION, who),
    march: (who, x, y) => order(T.MSG_DO_ATTACKMOVETO, who, at(spot(x!, y!))),
    disarm: (who, x, y) => {
      order(T.MSG_SET_MINE_CLEARING_DETAIL, who)
      order(T.MSG_DO_WEAPON_AT_LOCATION, who, int(0), at(spot(x!, y!)), int(0x7fffffff))
    },
    guard: (who, x, y) => order(T.MSG_DO_GUARD_POSITION, who, at(spot(x!, y!)), int(GuardMode.GUARDMODE_NORMAL)),
    stop: who => order(T.MSG_DO_STOP, who),
    weapon: (who, slot) => order(T.MSG_SWITCH_WEAPONS, who, int(slot as number)),
    build: (who, kind, x, y, angle) => order(T.MSG_DOZER_CONSTRUCT, who, int(template(kind).getTemplateID()), at(spot(x!, y!)), real(angle as number)),
    make: (who, kind) => order(T.MSG_QUEUE_UNIT_CREATE, who, int(template(kind).getTemplateID()), int(1)),
    research: (who, kind) => order(T.MSG_QUEUE_UPGRADE, who, id(thing(who)), int(upgrade(kind).getUpgradeNameKey())),
    sell: who => order(T.MSG_SELL, who),
    repair: (who, target) => order(T.MSG_DO_REPAIR, who, id(thing(target))),
    mend: (who, target) => order(T.MSG_GET_REPAIRED, who, id(thing(target))),
    heal: (who, target) => order(T.MSG_GET_HEALED, who, id(thing(target))),
    dock: (who, target) => order(T.MSG_DOCK, who, id(thing(target))),
    enter: (who, target) => order(T.MSG_ENTER, who, id(null), id(thing(target))),
    leave: who => order(T.MSG_EVACUATE, who),
    out: (who, from) => order(T.MSG_EXIT, from!, id(thing(who))),
    fire: (who, slot, x, y) => (x === undefined ? order(T.MSG_DO_WEAPON, who, int(slot as number), int(0x7fffffff)) :
      y === undefined ? order(T.MSG_DO_WEAPON_AT_OBJECT, who, int(slot as number), id(thing(x)), int(0x7fffffff)) : order(T.MSG_DO_WEAPON_AT_LOCATION, who, int(slot as number), at(spot(x, y)), int(0x7fffffff))),
    drop: (who, x, y) => (y === undefined ? order(T.MSG_COMBATDROP_AT_OBJECT, who, id(thing(x!))) : order(T.MSG_COMBATDROP_AT_LOCATION, who, at(spot(x!, y)))),
    power: usePower,
    overcharge: who => order(T.MSG_TOGGLE_OVERCHARGE, who),
    gather: (who, x, y) => order(T.MSG_SET_RALLY_POINT, who, id(thing(who)), at(spot(x!, y!))),
    hackmoney: who => order(T.MSG_INTERNET_HACK, who),
    capture: (who, target) => {
      const found = powersOf(thing(who)).find(({ kind }) => /CAPTURE_BUILDING/.test(nameOfPower(kind.getSpecialPowerType())))
      if (found) usePower(who, found.name, target)
    },
  }

  // Each shot is one call of this, whoever fires, also what fires by itself when it dies. Who is too far away or too near is asked in it, and then it gives back 0 and nothing has been made.
  const { prototype } = WeaponTemplate, { fireWeaponTemplate } = prototype
  prototype.fireWeaponTemplate = function (...args) {
    const [source, slot, , victim, place, , isDetonation, , , , isHarmful] = args, before = G.TheGameLogic!.m_nextObjID, where = (victim?.getPosition() ?? place)?.clone()
    // Behind a jet that is too fast to be hit
    const offset = new Coord3D()
    if (victim?.getAI()?.getSneakyTargetingOffset(offset)) where?.add(offset)
    const number = numberOf(source), said = answer.length, when = fireWeaponTemplate.apply(this, args)
    if (source && where && !isDetonation && (when !== 0 || !isHarmful || G.TheGameLogic!.m_nextObjID !== before)) {
      // Before whatever has come of it already.
      say('shot', number, this.getName(), slot, where.x, where.y, where.z)
      answer.splice(said, 0, answer.pop()!)
    }
    return when
  }
  try {
    const waiting = [...lines].sort((a, b) => a[0] - b[0]), last = Math.round(end * rate), money = [0, 0, 0]
    for (let n = 0; n <= last; n++) {
      now = n / rate
      for (; waiting.length && Math.round(waiting[0]![0] * rate) <= n;) {
        const [, verb, ...words] = waiting.shift()!, act = verbs[verb]
        if (!act) throw new Error(`${name}: nobody knows what ${verb} is`)
        // Whoever comes, comes in a step of the logic: only there a model says where its bones are, and the first one of its kind would have none.
        G.TheGameLogic!.m_isInUpdate = true
        act(...words)
        G.TheGameLogic!.m_isInUpdate = false
      }
      step()
      if (!G.TheGameLogic!.isInGame()) throw new Error(`${name}: the game is over at ${now}`)
      for (let o = G.TheGameLogic!.getFirstObject(); o; o = o.getNextObject()) numberOf(o)
      for (const [number, was] of said) {
        const o = was.thing
        if (o.isDestroyed() || G.TheGameLogic!.findObjectByID(o.getID()) !== o) {
          say('gone', number)
          said.delete(number)
          continue
        }
        const body = o.getBodyModule(), health = body?.getHealth() ?? 0, subdued = body?.getCurrentSubdualDamageAmount() ?? 0
        if (health !== was.health) say('health', number, was.health = health)
        if (subdued !== was.subdued) say('subdued', number, was.subdued = subdued)
        const status = [...STATES.filter(([, bit]) => o.testStatus(bit)).map(([name]) => name), ...(o.isDisabled() ? DISABLED.filter(([, type]) => o.isDisabledByType(type)).map(([name]) => name) : []), ...(o.m_weaponBonusCondition ? BONUSES.filter(([, bit]) => o.testWeaponBonusCondition(bit)).map(([name]) => name) : [])].join(' ')
        if (status !== was.status) say('state', number, ...(was.status = status).split(' '))
        const owner = players.indexOf(o.getControllingPlayer()!), rank = o.getVeterancyLevel(), holder = numbers.get(o.getContainedBy()?.getID() ?? -1) ?? 0, built = o.getConstructionPercent()
        if (owner !== was.owner) say('owner', number, was.owner = owner)
        if (rank !== was.rank) say('rank', number, was.rank = rank)
        if (holder !== was.holder) say('in', number, was.holder = holder)
        if (built !== was.built) say('built', number, (was.built = built) < 0 ? 1 : built / 100)
        const powers = powersOf(o).map(({ name, power }) => `${name} ${power.isReady() ? 'ready' : 'waiting'}`)
        if (powers.join() !== was.powers) {
          const old = new Set(was.powers.split(','))
          for (const power of powers) if (!old.has(power)) say('power', number, ...power.split(' '))
          was.powers = powers.join()
        }
        sayUpgrades(number, was.upgrades, o.getObjectCompletedUpgradeMask())
        if (o.isEffectivelyDead() && !was.isDead) {
          was.isDead = true
          say('dead', number)
        }
        if (isDark && was.owner === 2) {
          const seen = o.getShroudedStatus(players[1].getPlayerIndex()) <= ObjectShroudStatus.OBJECTSHROUD_PARTIAL_CLEAR
          if (seen !== was.isSeen) say('seen', number, (was.isSeen = seen) ? 'yes' : 'no')
        }
        const mind = minds.has(number) ? (o.getAI()?.getCurrentStateID() ?? -1) : -1
        if (mind >= 0 && mind !== minds.get(number)) {
          minds.set(number, mind)
          say('mind', number, mind)
        }
        if (watched.has(number)) {
          const { x, y, z } = o.getPosition()!, ai: AIUpdateInterface | null = o.getAIUpdateInterface(), angle = { value: 0 }, pitch = { value: 0 }
          say('place', number, x, y, z, o.getOrientation())
          for (const slot of [0, 1, 2] as const) {
            const ammo = o.getWeaponInWeaponSlot(slot)?.getRemainingAmmo() ?? 0
            if (ammo < 1000 && ammo !== (was.ammo[slot] ?? 0)) say('ammo', number, slot, was.ammo[slot] = ammo)
          }
          if (ai?.getTurretRotAndPitch(WhichTurretType.TURRET_MAIN, angle, pitch)) say('turret', number, angle.value, pitch.value)
        }
      }
      if (chance >= 0 && chance !== RandomValue.theGameLogicSeed[0]) say('chance', chance = RandomValue.theGameLogicSeed[0]!)
      for (const i of [1, 2]) {
        sayUpgrades(i, upgrades[i]!, players[i]!.getCompletedUpgradeMask())
        const has = players[i]!.getMoney()!.countMoney(), energy = players[i]!.getEnergy()!, total = energy.getProduction() * 1e6 + energy.getConsumption()
        if (has !== money[i]) say('money', i, money[i] = has)
        if (total !== energies[i]) {
          energies[i] = total
          say('energy', i, energy.getProduction(), energy.getConsumption())
        }
      }
    }
    after?.()
  } finally {
    prototype.fireWeaponTemplate = fireWeaponTemplate
  }
  return answer
}

const POWERS = new Map<number, string>(Object.entries(SpecialPowerType).map(([name, type]) => [type, name]))
export const nameOfPower = (type: number): string => POWERS.get(type) ?? ''
