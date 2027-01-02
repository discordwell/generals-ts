// The objects of this engine as twins of those in Rust: what rust/engine/src/twins.rs says of each thing and each player is set on them, and nothing else changes them.

import {
  ActiveBody, type Coord3D, Crate, type BattlePlanStatus, BattlePlanUpdate, ChinookFlightStatus, DozerAIUpdate, type DozerTask, CaveContain, Energy, OpenContain, type ExitDoorType, FlightDeckBehavior, FlightDeckBehavior_FlightDeckInfo, FormationID, G, GameLogic, GarrisonContain, KindOfPercentProductionChange, KindOfType, Matrix3D, ModelConditionFlags, ModelConditionFlagType, Object as Thing, ObjectID, ObjectStatusMaskType, ObjectStatusTypes, OCLUpdate, ParachuteContain, ParkingPlaceBehavior,
  ParkingPlaceBehavior_ParkingPlaceInfo, PassengersFireUpgrade, Player, ProductionEntry, type ProductionID, ProductionType, type ProductionUpdate, REAL_TO_INT, RebuildHoleBehavior, RiderChangeContain, SpawnBehavior, SupplyTruckAIUpdate, SupplyWarehouseDockUpdate, ScienceType, SpecialPowerModule, StickyBombUpdate, type Team, TransportContain, type ThingTemplate, type UpgradeMux, type UpgradeTemplate, type VeterancyLevel, type WeaponLockType,
  type WeaponSlotType, type WeaponStatus, type WeaponTemplate, WorkerAIUpdate,
} from '../engine/all.ts'
import type { AcademyStats } from '../engine/all.ts'
import { seeFlight, seeJet } from './air.ts'
import { seeBlast } from './blast.ts'
import { readDisabled } from './disabled.ts'
import { letSleep } from './eyes.ts'
import { readAccel, readDrives, readSpeed, readTurrets } from './driving.ts'
import { seeWhetherItSwims } from './dying.ts'
import { findLayer } from './layer.ts'
import { readPowers, seeBridge } from './seen.ts'
import { playMisc, seeBonus, seeDisguise, seeStatus } from './small.ts'
import { ofThisGame } from './thisgame.ts'
import type { Words } from './words.ts'

/** Bits of a thing's words: `has` in twins.rs. */
const NEW = 1, PLACE = 2, SPEED = 4, HEALTH = 8, STATUS = 16, CONDITION = 32, TEAM = 64, LEVEL = 128, BUILT = 256, DISABLED = 512, PRODUCTION = 1024, UPGRADES = 2048, DEEDS = 4096, INSIDE = 8192, POWERS = 1 << 20, BONUS = 1 << 21, DISGUISE = 1 << 22,
  WEAPONS = 1 << 23, COMMANDS = 1 << 24, PARKING = 1 << 25, TURRETS = 1 << 26, ACCEL = 1 << 27, DRIVES = 1 << 28, BOXES = 1 << 29, HOLE = 1 << 30, MORE = 1 << 31
/** Of what only few have: `more` there */
const TASK = 1, SPAWNED = 2, SLAVER = 4, HEALED = 8, EXECUTED = 16, COLOR = 128, WAY = 256, BOMB = 512, TIMER = 1024, FORMATION = 2048, STORY = 4096
export const LANDS = 32, HUNTED = 64, AWAKE = 1 << 14

const matrix = new Matrix3D()
const status = new ObjectStatusMaskType()
const gone = new ModelConditionFlags()
const come = new ModelConditionFlags()

const nothing = (): void => {}
/** Whose a twin is says Rust. A building that the last man leaves would give itself back to whom this engine takes for its first owner. Only when it ends it has no team any more. */
function leaveTeam(this: Thing, team: Team | null): void {
  if (team === null) Thing.prototype.setTeam.call(this, null)
}
/** In the place of setTriggerAreaFlagsForChangeInPosition: in which areas of the scripts a twin stands nobody asks. But a tree falls before whoever drives over it, and a bush bends. */
function pushTrees(this: Thing): void {
  if (this.isKindOf(KindOfType.KINDOF_IMMOBILE) || !(this.isKindOf(KindOfType.KINDOF_INFANTRY) || this.isKindOf(KindOfType.KINDOF_VEHICLE))) return
  const { x, y } = this.getPosition()!, toX = REAL_TO_INT(x), toY = REAL_TO_INT(y)
  if (this.m_iPos.x === toX && this.m_iPos.y === toY) return
  this.m_iPos.set_Int_Int_Int(toX, toY, 0)
  G.TheGameClient!.notifyTerrainObjectMoved(this)
}
export function beTwin(thing: Thing): void {
  thing.m_toldStory = 0
  thing.setTriggerAreaFlagsForChangeInPosition = pushTrees
  thing.setTeam = leaveTeam
  thing.updateUpgradeModules = nothing // Its upgrades are done in Rust, which says what is seen of them. At a promotion the page would put a second gun on somebody else's helicopter.
  thing.attemptDamage = nothing // A parachute lets go of its soldier here too, and kills him if he comes down where nobody can walk. This page's map of ways is not Rust's.
  seeWhetherItSwims(thing)
  seeBlast(thing)
  const contain = thing.getContain()
  // Whoever sits in it moves with it in Rust. A parachute hangs above its man by this.
  if (contain && !(contain instanceof ParachuteContain)) contain.containReactToTransformChange = nothing
}
/** For tools, which hand over once more what stands here: those with whom a transport or a bike comes are there already for a twin, and the page does not know it. They would come a second time. */
export function withPayloads(logic: GameLogic, act: () => void): void {
  const all: TransportContain[] = []
  for (let it = logic.getFirstObject(); it; it = it.getNextObject()) {
    const contain = it.getContain()
    if (contain instanceof TransportContain && !contain.m_payloadCreated && Object.hasOwn(it, 'updateUpgradeModules')) all.push(contain)
  }
  for (const contain of all) contain.m_payloadCreated = true
  act()
  for (const contain of all) contain.m_payloadCreated = false
}

/** Only Rust says who goes. What a twin's own modules would take with them stays: riders, slaves, a gun on a roof. */
export function onlyByRust(logic: GameLogic, act: () => void): void {
  logic.destroyObject = nothing
  try {
    act()
  } finally {
    Reflect.deleteProperty(logic, 'destroyObject')
  }
}
/** Before it goes: who is inside comes out, and what becomes of him Rust says too. Whoever is in the same tunnels by another entrance stays there, and Rust has nothing to say of him. */
export function letOut(thing: Thing): void {
  const contain = thing.getContain()
  if (!contain) return
  const people = peopleIn(thing)
  keepPlaces(people, () => {
    if (!contain.isTunnelContain() && !(contain instanceof CaveContain)) return contain.removeAllContained()
    for (const rider of people) if (rider.getContainedBy() === thing) contain.removeFromContain(rider)
  })
}
/** It is still found until the end of the frame, by what is seen of its end. */
export function destroy(logic: GameLogic, thing: Thing): void {
  const draw = thing.getDrawable()
  if (draw?.isLent()) Crate.lender!.end(draw)
  if (logic.m_objectsToDestroy.includes(thing)) return // He goes already, and nobody can go twice.
  // Whom a shot has killed at the end of a frame Rust calls destroyed, and has gone one frame later: here that means somebody who goes already, and he would stand for ever.
  thing.m_status.set(ObjectStatusTypes.OBJECT_STATUS_DESTROYED, false)
  GameLogic.prototype.destroyObject.call(logic, thing)
}
/** Its number is free at once: somebody new may have it in the same frame, and would be gone with this one at the end of it. */
export function remove(logic: GameLogic, thing: Thing): void {
  destroy(logic, thing)
  thing.setID(ObjectID.INVALID_ID)
}
/** What modules make of themselves beside it comes from Rust, if at all. They get numbers behind all others: Rust may have told of the real ones before. */
export function make(logic: GameLogic, id: ObjectID, template: ThingTemplate, team: Team | null): Thing {
  const first = logic.m_objVector.length, next = logic.getObjectIDCounter()
  logic.setObjectIDCounter(first)
  const thing = G.TheThingFactory!.newObject(template, team)!
  for (let extra = first + 1, last = logic.getObjectIDCounter(); extra < last; extra++) {
    const it = logic.findObjectByID(extra)
    if (it) remove(logic, it)
  }
  thing.setID(id)
  logic.m_objVector.length = Math.max(first, id + 1)
  // A saved game says it, and while one is loaded whoever is new gets numbers from there on: nobody may have one of them already. Rust may have made and lost some meanwhile of whom it never told.
  logic.setObjectIDCounter(Math.max(next, logic.m_objVector.length))
  beTwin(thing)
  return thing
}

/** What Rust says by numbers */
export interface Kinds {
  templates: readonly ThingTemplate[]; weapons: readonly (WeaponTemplate | null)[]; upgrades: readonly (UpgradeTemplate | null)[]
  /** What a thing is that has gone here and not in Rust, which says all of it once more behind the next frame. */
  ofLost(id: ObjectID): ThingTemplate | null
}

export function readThing(words: Words, logic: GameLogic, kinds: Kinds): Thing {
  const { templates } = kinds
  const id = words.int, mask = words.int
  let thing = logic.findObjectByID(id), isMade = false
  if (mask & NEW) {
    const template = templates[words.int]!, team = readTeam(words), maker = words.int
    if (thing && thing.getTemplate()!.getFinalOverride() === template) {
      // At the beginning the same stands here already.
      if (thing.getTeam() !== team) changeSides(thing, team)
    } else {
      if (thing) remove(logic, thing)
      thing = make(logic, id, template, team)
      isMade = true
    }
    thing.m_producerID = maker // He may be gone, as the one whose wreck this is.
    seeJet(thing)
  }
  if (!thing) {
    // A fault of ours. But the game goes on, and somebody stands in for it until Rust has said all of it again.
    const template = kinds.ofLost(id)
    if (!template) throw new Error(`Rust speaks of a thing ${id} that it does not have.`)
    console.error(`Rust knows a thing ${id} that is not here: ${template.getName()}`)
    thing = make(logic, id, template, G.ThePlayerList!.getNeutralPlayer()!.getDefaultTeam())
  }
  const own = thing.getDrawable()
  own?.touch()
  // Of who goes his place is told elsewhere: if it is told here it is that of a house.
  if (mask & (NEW | INSIDE | PLACE | TEAM | DISGUISE | BUILT) && own?.isLent()) Crate.lender!.end(own)
  // It may have stood here before, in the game or for the engine before this one, and slept. If it sleeps now it is said below.
  if (mask & NEW) own?.setAsleep(false)
  if (mask & INSIDE) {
    const into = words.int, container = logic.findObjectByID(into)
    putInside(thing, container)
    if (into !== 0 && !container) early.push([thing, into])
  }
  if (mask & PLACE) {
    for (let at = 0; at < 12; at++) matrix.Row[at] = words.real
    findLayer(thing, matrix)
    thing.setTransformMatrix(matrix)
  }
  if (mask & SPEED) readSpeed(words, thing)
  const health = mask & HEALTH ? words.real : 0, most = mask & HEALTH ? words.real : 0
  // Smoke and fire on it follow from its health, from whether it burns, and from the bones of its model.
  let isOtherwise = false
  if (mask & STATUS) {
    const burned = thing.testStatus(ObjectStatusTypes.OBJECT_STATUS_AFLAME), wasBuilt = thing.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)
    // Not by setStatus(): what follows from it, such as mines that go off beneath a finished building, is for Rust to say.
    thing.m_status.clear_BitFlags(words.bits(status))
    thing.m_status.set_BitFlags(words.bits(status))
    // While it is built nobody sees on a building how much it is damaged.
    isOtherwise = burned !== thing.testStatus(ObjectStatusTypes.OBJECT_STATUS_AFLAME) || (wasBuilt && !thing.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION))
    // What has burst is there for a moment yet, for its trail of smoke or its slow end.
    const hasBurst = thing.testStatus(ObjectStatusTypes.OBJECT_STATUS_NO_COLLISIONS) || thing.testStatus(ObjectStatusTypes.OBJECT_STATUS_MISSILE_KILLING_SELF)
    if (hasBurst && thing.isKindOf(KindOfType.KINDOF_PROJECTILE)) thing.getDrawable()?.setDrawableHidden(true)
  }
  if (mask & CONDITION) {
    words.bits(gone)
    words.bits(come)
    thing.clearAndSetModelConditionFlags(gone, come)
    // Until it is open a parachute hides itself, wherever it is moved to.
    const contain = thing.getContain()
    if (contain instanceof ParachuteContain) contain.m_opened ||= come.test(ModelConditionFlagType.MODELCONDITION_PARACHUTING)
    isOtherwise ||= come.test(ModelConditionFlagType.MODELCONDITION_POST_COLLAPSE)
  }
  if (isOtherwise) thing.getBodyModule()?.updateBodyParticleSystems()
  if (mask & TEAM) changeSides(thing, readTeam(words))
  if (mask & LEVEL) thing.getExperienceTracker()?.setVeterancyLevel(words.int as VeterancyLevel, false) // What is seen of it Rust says: Done.Veteran
  if (mask & BUILT) {
    thing.setConstructionPercent(words.real)
    thing.m_builderID = words.int
  }
  if (mask & DISABLED) readDisabled(words, thing, (mask & NEW) !== 0)
  if (mask & PRODUCTION) readProduction(words, thing, kinds)
  if (mask & UPGRADES) words.bits(thing.m_objectUpgradesCompleted)
  if (mask & DEEDS) noteDeeds(thing, words.int)
  if (mask & POWERS) readPowers(words, thing)
  if (mask & BONUS) {
    seeBonus(thing, words.int >>> 0)
    thing.m_curWeaponSetFlags.clear()
    for (let word = words.int, bit = 0; word !== 0; word >>>= 1, bit++) if (word & 1) thing.m_curWeaponSetFlags.set(bit)
    thing.m_weaponSet.updateWeaponSet(thing)
  }
  if (mask & DISGUISE) {
    const as = words.int
    seeDisguise(thing, templates[as] ?? null, words.int)
  }
  if (mask & WEAPONS) readWeapons(words, thing)
  if (mask & TURRETS) readTurrets(words, thing)
  if (mask & ACCEL) readAccel(words, thing)
  if (mask & DRIVES) readDrives(words, thing)
  if (mask & MORE) readMore(words, thing)
  if (mask & BOXES) readBoxes(thing, words.int)
  if (mask & COMMANDS) {
    thing.m_commandSetStringOverride = words.text
    G.TheControlBar!.markUIDirty()
  }
  if (mask & PARKING) readPlaces(words, thing)
  if (mask & HOLE) {
    const hole = thing.getBehaviorModules().find(module => module instanceof RebuildHoleBehavior), now = { m_rebuildTemplate: templates[words.int] ?? null, m_reconstructingID: words.int }
    if (hole) Object.assign(hole, now)
  }
  if (mask & AWAKE) letSleep(thing, words.int !== 0)
  // Behind the level, which gives a twin more health by itself.
  const body = thing.getBodyModule(), wasDead = thing.isEffectivelyDead()
  if (mask & HEALTH && body instanceof ActiveBody) {
    body.m_maxHealth = most
    body.internalChangeHealth(Math.fround(health - body.m_currentHealth))
    body.m_currentHealth = health
    if (thing.isKindOf(KindOfType.KINDOF_BRIDGE)) seeBridge(thing)
  }
  // Whoever hides is seen when he dies.
  if (mask & (STATUS | TEAM | DISGUISE | NEW) || thing.isEffectivelyDead() !== wasDead) seeStatus(thing)
  if (isMade && thing.isKindOf(KindOfType.KINDOF_STRUCTURE)) {
    // As DozerAIUpdate::construct does it, for the picture of the ground and for what the pointer says of the next place.
    if (thing.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) levelGround(thing)
    G.TheAI!.pathfinder()!.addObjectToPathfindMap(thing)
  }
  if (mask & (NEW | STATUS | POWERS)) showTimers(thing)
  return thing
}

/** Which of its modules have had their upgrade, the first is bit 0. Without it the button of a second drone stays lit, as if the first were not there. */
export function noteUpgrades(thing: Pick<Thing, 'getBehaviorModules'>, bits: number): void {
  let isOther = false
  for (const module of thing.getBehaviorModules()) {
    const upgrade = module.getUpgrade() as UpgradeMux | null
    if (!upgrade) continue
    const is = (bits & 1) !== 0
    isOther ||= upgrade.isAlreadyUpgraded() !== is
    upgrade.setUpgradeExecuted(is)
    if (module instanceof PassengersFireUpgrade) module.getObject()!.getContain()?.setPassengerAllowedToFire(is) // The pointer asks whom a Helix can shoot at with those in its bunker.
    bits >>>= 1
  }
  // The bar is made anew then, and lets go of a button that is held: in every frame, and no click would come through.
  if (isOther) G.TheControlBar!.markUIDirty()
}

/** Who has which place of an airfield or a carrier: without them it says that it is full, and no jet can be made there. */
function readPlaces(words: Words, thing: Thing): void {
  const places = Array.from({ length: words.int }, () => words.int)
  for (const module of thing.getBehaviorModules()) {
    if (module instanceof ParkingPlaceBehavior) {
      module.m_gotInfo = true
      places.forEach((who, at) => {
        const place = (module.m_spaces[at] ??= new ParkingPlaceBehavior_ParkingPlaceInfo())
        place.m_objectInSpace = Math.max(who, 0)
        place.m_reservedForExit = who === -1
      })
    } else if (module instanceof FlightDeckBehavior) {
      module.m_gotInfo = true
      places.forEach((who, at) => { (module.m_spaces[at] ??= new FlightDeckBehavior_FlightDeckInfo()).m_objectInSpace = who })
    }
  }
  G.TheControlBar!.markUIDirty()
}
/** Who is made before what he is put into, as a soldier before his parachute: it is not here yet when his words come. */
const early: [rider: Thing, into: ObjectID][] = []
/** Buildings that are somebody else's since this frame. */
const taken: GarrisonContain[] = []
/** Behind the last thing of a frame. */
export function putEarly(logic: GameLogic): void {
  for (const [rider, into] of early.splice(0)) putInside(rider, logic.findObjectByID(into))
  for (const rider of off.splice(0)) getOff(rider, false)
  for (const garrison of taken.splice(0)) if (garrison.getContainCount() === 0) garrison.m_originalTeam = null
}
/** Whose the building was before men went in is what those see who are not to know of them. */
function changeSides(thing: Thing, team: Team | null): void {
  const garrison = thing.getContain()
  if (garrison instanceof GarrisonContain && garrison.getContainCount() === 0) {
    garrison.m_originalTeam = thing.getTeam()?.m_address ?? null
    taken.push(garrison)
  }
  Thing.prototype.setTeam.call(thing, team)
}
/** The clock of a superweapon at the edge of the screen, for all to see. In the original the building begins it that is done (SpecialPowerCreate). */
export function showTimers(thing: Thing): void {
  if (thing.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) return
  for (const power of thing.m_interfaces.m_specialPower) {
    const science = power.getSpecialPowerTemplate()?.getRequiredScience() ?? ScienceType.SCIENCE_INVALID
    if (power instanceof SpecialPowerModule && (science === ScienceType.SCIENCE_INVALID || thing.getControllingPlayer()?.hasScience(science))) power.addPublicTimer()
  }
}

/** What a dozer does before he begins: the ground is flat there, and no tree stands on it any more. */
export function levelGround(building: Thing): void {
  G.TheTerrainLogic!.flattenTerrain(building)
  G.TheTerrainVisual!.removeTreesAndPropsForConstruction(building.getPosition(), building.getGeometryInfo(), building.getOrientation())
}

const peopleIn = (container: Thing | null): Thing[] => (container?.getContain()?.getContainedItemsList() ?? []).filter(it => it !== null)
/** A container puts whoever comes in or goes out somewhere, and others in it too, and is heard. Where each is says Rust, and only when that is another place than before, and it says each sound. */
export function keepPlaces(people: readonly Thing[], act: () => void): void {
  const audio = G.TheAudio, heard = audio?.addAudioEvent, places = people.map(it => {
    const place = new Matrix3D()
    place.set(it.getTransformMatrix())
    return place
  })
  if (audio) audio.addAudioEvent = () => 0
  try {
    act()
  } finally {
    if (audio) audio.addAudioEvent = heard!
  }
  for (const [at, it] of people.entries()) if (places[at]!.Row.some((number, k) => number !== it.getTransformMatrix().Row[k])) it.setTransformMatrix(places[at]!)
}
function putInside(rider: Thing, container: Thing | null): void {
  const before = rider.getContainedBy()
  if (before === container) return
  // A bike whose rider gets off falls over, but not when somebody else has got on. Which of the two Rust says first is chance.
  if (!container && before?.getContain() instanceof RiderChangeContain) return void off.push(rider)
  for (const old of container?.getContain() instanceof RiderChangeContain ? peopleIn(container) : []) getOff(old, true)
  keepPlaces([rider, ...peopleIn(before), ...peopleIn(container)], () => {
    before?.getContain()?.removeFromContain(rider)
    container?.getContain()?.addToContain(rider)
    // A parachute shows who hangs in it. When it lies in a plane already he is in the plane too: the original lets it in with him.
    for (let at = container; at; at = at.getContainedBy()) {
      const around = at.getContainedBy()?.getContain()
      if (around instanceof OpenContain && around.isEnclosingContainerFor(at)) return around.addOrRemoveObjFromWorld(rider, false)
    }
  })
}
/** Who has got off a bike in this frame */
const off: Thing[] = []
function getOff(rider: Thing, isReplaced: boolean): void {
  const contain = rider.getContainedBy()?.getContain()
  if (!(contain instanceof RiderChangeContain)) return
  contain.m_containing = isReplaced
  keepPlaces([rider], () => contain.removeFromContain(rider))
  contain.m_containing = false
}

/** What each is at in Rust, as `deeds` in twins.rs has it: a twin's own machines stand still. */
const deeds = new WeakMap<Thing, number>()
const IS_IDLE = 1, WAITS = 2, MOVES = 4, TASKS = 8, HACKS = 64, OVERCHARGED = 128, IS_USED = 256, IS_SHUT = 512, PLANS = 10, SCRIPTS = 16, IS_QUIET = 1 << 24, IS_DEFECTOR = 1 << 25
function noteDeeds(thing: Thing, now: number): void {
  const before = deeds.get(thing) ?? 0, ai = thing.getAI(), isNew = !deeds.has(thing), is = (bit: number): boolean => (deeds.get(thing)! & bit) !== 0
  deeds.set(thing, now)
  thing.m_singleUseCommandUsed = is(IS_USED)
  thing.m_scriptStatus = now >>> SCRIPTS & 255
  thing.friend_setUndetectedDefector(is(IS_DEFECTOR)) // Nobody may shoot at him yet, and the pointer says so.
  if (isNew) {
    if (ai) {
      ai.isIdle = () => is(IS_IDLE)
      ai.isMoving = () => is(MOVES)
      const dozer = ai.getDozerAIInterface(), hacker = ai.getHackInternetAIInterface()
      if (dozer) dozer.isTaskPending = task => is(TASKS << task)
      if (hacker) hacker.isHackingPackingOrUnpacking = () => is(HACKS)
    }
    for (const module of thing.getBehaviorModules()) {
      const overcharge = module.getOverchargeBehaviorInterface()
      if (overcharge) overcharge.isOverchargeActive = () => is(OVERCHARGED)
    }
    const dock = thing.getDockUpdateInterface()
    if (dock) dock.isDockOpen = () => !is(IS_SHUT)
  }
  if ((before ^ now) & IS_QUIET) thing.getDrawable()?.enableAmbientSound(!is(IS_QUIET))
  const plans = now >>> PLANS & 63, update = plans === (before >>> PLANS & 63) ? undefined : thing.getBehaviorModules().find(module => module instanceof BattlePlanUpdate)
  if (update) {
    update.m_desiredPlan = (plans >> 3) as BattlePlanStatus
    update.getActiveBattlePlan = () => (plans & 7) as BattlePlanStatus
  }
  // The bar asks again only when something has changed.
  if ((before ^ now) & ~(IS_IDLE | MOVES | WAITS) && thing.isLocallyControlled()) G.TheControlBar!.markUIDirty()
  if (!thing.isKindOf(KindOfType.KINDOF_DOZER)) return
  if (is(WAITS)) return G.TheInGameUI!.addIdleWorker(thing)
  // He may have been somebody else's when he began to wait.
  for (let player = 0; player < G.ThePlayerList!.getPlayerCount(); player++) G.TheInGameUI!.removeIdleWorker(thing, player)
}

/**
 * What a dozer is at, so that the pointer offers nobody else his building. The people of a stinger site or a mob: they are its weapons, and the pointer asks them. And when somebody was healed: for a while there is a sign over him.
 */
export function readMore(words: Words, thing: Thing): void {
  const has = words.int
  if (has & TASK) {
    const task = words.int as DozerTask, target = words.int as ObjectID, ai = thing.getAIUpdateInterface()
    if (ai instanceof DozerAIUpdate || ai instanceof WorkerAIUpdate) {
      ai.m_currentTask = task
      for (const [of, it] of ai.m_task.entries()) it.m_targetObjectID = of === task ? target : ObjectID.INVALID_ID
    }
  }
  if (has & SPAWNED) {
    const all = Array.from({ length: words.int }, () => words.int as ObjectID), spawner = thing.getBehaviorModules().find(module => module instanceof SpawnBehavior)
    if (spawner) spawner.m_spawnIDs = all
  }
  if (has & SLAVER) {
    const slaver = words.int as ObjectID
    for (const module of thing.getBehaviorModules()) {
      const slave = module.getSlavedUpdateInterface()
      if (slave) Object.assign(slave, { m_slaver: slaver })
    }
  }
  if (has & HEALED) {
    const frame = words.int >>> 0, body = thing.getBodyModule()
    if (body instanceof ActiveBody) body.m_lastHealingTimestamp = frame
  }
  seeFlight(thing, has & LANDS ? words.int as ChinookFlightStatus : ChinookFlightStatus.CHINOOK_FLYING, has & HUNTED ? words.int >>> 0 : 0)
  thing.setCustomIndicatorColor(has & COLOR ? words.int : 0)
  if (has & EXECUTED) noteUpgrades(thing, words.int)
  if (has & BOMB) {
    const target = words.int as ObjectID, dieFrame = words.int >>> 0, bomb = thing.getBehaviorModules().find(module => module instanceof StickyBombUpdate)
    if (bomb) Object.assign(bomb, { m_targetID: target, m_dieFrame: dieFrame })
  }
  if (has & TIMER) {
    const next = words.int >>> 0, since = words.int >>> 0, timer = thing.getBehaviorModules().find(module => module instanceof OCLUpdate)
    if (timer) Object.assign(timer, { m_nextCreationFrame: next, m_timerStartedFrame: since })
  }
  thing.m_formationID = (has & FORMATION ? words.int : FormationID.NO_FORMATION_ID) as FormationID
  thing.m_toldStory = has & STORY ? words.int : 0
  noteWay(thing, (has & WAY) !== 0 && words.int === 1, has & WAY ? Array.from({ length: words.int }, () => words.coord()) : [])
}

const ways = new WeakMap<Thing, { isSet: boolean; places: Coord3D[] }>()
/** Where somebody goes, for the lines on the ground: along waypoints (`isSet`), or to a goal. */
function noteWay(thing: Thing, isSet: boolean, places: Coord3D[]): void {
  const way = ways.get(thing), ai = thing.getAI()
  if (way) return void Object.assign(way, { isSet, places })
  if (!ai || places.length === 0) return
  const now = { isSet, places }
  ways.set(thing, now)
  ai.friend_getWaypointGoalPathSize = () => now.isSet ? now.places.length : 0
  ai.friend_getCurrentGoalPathIndex = () => 0
  ai.friend_getGoalPathPosition = at => now.places[at] ?? null
  ai.getGoalPosition = () => now.places.at(-1) ?? null
}

/** What lies there or is carried: how high the pile is seen to be, what the pointer says of it, and whether it can send its truck there. */
/** A pile of which nobody has said how much lies there is full. */
export function fillPile(thing: Thing): void {
  const warehouse = thing.getBehaviorModules().find(module => module instanceof SupplyWarehouseDockUpdate)
  if (warehouse) readBoxes(thing, warehouse.getSupplyWarehouseDockUpdateModuleData().m_startingBoxesData)
}
function readBoxes(thing: Thing, boxes: number): void {
  const draw = thing.getDrawable(), ai = thing.getAIUpdateInterface(), warehouse = thing.getBehaviorModules().find(module => module instanceof SupplyWarehouseDockUpdate)
  if (warehouse) {
    warehouse.m_boxesStored = boxes
    draw?.updateDrawableSupplyStatus(warehouse.getSupplyWarehouseDockUpdateModuleData().m_startingBoxesData, boxes)
  } else if (ai instanceof SupplyTruckAIUpdate || ai instanceof WorkerAIUpdate) {
    ai.m_numberBoxes = boxes
    draw?.updateDrawableSupplyStatus((ai instanceof WorkerAIUpdate ? ai.getWorkerAIUpdateModuleData() : ai.getSupplyTruckAIUpdateModuleData()).m_maxBoxesData, boxes)
  }
}

/** `weapons` in twins.rs */
function readWeapons(words: Words, thing: Thing): void {
  const set = thing.m_weaponSet
  const inHand = words.int
  set.m_curWeapon = (inHand & 255) as WeaponSlotType
  set.m_curWeaponLockedStatus = (inHand >> 8) as WeaponLockType
  for (let slot = 0; slot < 3; slot++) {
    const weapon = set.m_weapons[slot], [status, ammo, again, ready, reload] = words.ints5()
    if (!weapon) continue
    weapon.m_status = status as WeaponStatus
    weapon.m_ammoInClip = ammo >>> 0
    weapon.m_whenWeCanFireAgain = again >>> 0
    weapon.m_whenPreAttackFinished = ready >>> 0
    weapon.m_whenLastReloadStarted = reload >>> 0
  }
}

/** What Rust counts for the advice in the score screen, in the order of `academy` in twins.rs. What is missing here the page counts itself. */
const ACADEMY = {
  numbers: [
    'm_supplyCentersBuilt', 'm_peonsBuilt', 'm_structuresCaptured', 'm_generalsPointsSpent', 'm_specialPowersUsed', 'm_structuresGarrisoned', 'm_upgradesPurchased', 'm_gatherersBuilt', 'm_heroesBuilt', 'm_unitsEnteredTunnelNetwork',
    'm_secondaryIncomeUnitsBuilt', 'm_clearedGarrisonedBuildings', 'm_salvageCollected', 'm_mines', 'm_minesCleared', 'm_vehiclesSniped', 'm_disguisableVehiclesBuilt', 'm_vehiclesDisguised', 'm_firestormsCreated', 'm_idleBuildingUnitsMaxFrames',
    'm_lastUnitBuiltFrame', 'm_powerOutMaxFrames', 'm_maxFramesBetweenIncome',
  ],
  facts: [
    'm_spentCashBeforeBuildingSupplyCenter', 'm_researchedRadar', 'm_hadAStrategyCenter', 'm_choseAStrategyForCenter', 'm_hadATunnelNetwork', 'm_builtBarracksWithinFiveMinutes', 'm_builtWarFactoryWithinTenMinutes',
    'm_builtTechStructureWithinFifteenMinutes',
  ],
} satisfies Record<string, (keyof AcademyStats)[]>
/**
 * Money::deposit and withdraw. The sound goes to the player whose number his money has. In a skirmish that is not his own: he has got the starting cash of the game, number and all, and so nobody ever hears it there.
 */
function hearMoney(player: Player, now: number): void {
  const money = player.getMoney()!, before = money.m_money
  money.m_money = now
  if (now !== before && player.isLocalPlayer()) playMisc(now > before ? 'm_moneyDepositSound' : 'm_moneyWithdrawSound', sound => sound.setPlayerIndex(money.m_playerIndex))
}
/** What the buttons of the bar hang on. His score and what the academy counts change in nearly every frame and are not among it. */
export const shownInBar = (player: Player): string =>
  [player.m_rankLevel, player.m_sciencePurchasePoints, player.hasRadar(), player.m_upgradesCompleted.m_bits, player.m_upgradesInProgress.m_bits, player.m_kindOfPercentProductionChangeList.map(({ m_percent, m_ref }) => m_percent * m_ref), player.m_sciences, player.m_sciencesDisabled, player.m_sciencesHidden].join(' ')
/** `player` in twins.rs */
export function readPlayer(words: Words, player: Player): void {
  const energy = player.getEnergy()!, score = player.getScoreKeeper()!
  hearMoney(player, words.int >>> 0)
  energy.m_energyProduction = words.int
  energy.m_energyConsumption = words.int
  energy.m_powerSabotagedTillFrame = words.int
  if (words.int === 0) return
  const before = player.isLocalPlayer() ? shownInBar(player) : ''
  ;[player.m_rankLevel, player.m_skillPoints, player.m_sciencePurchasePoints, player.m_levelUp, player.m_levelDown] = words.ints5()
  const hadRadar = player.hasRadar()
  player.m_radarCount = words.int
  player.m_disableProofRadarCount = words.int
  player.m_radarDisabled = words.int !== 0
  // Where events say who has lost, VictoryConditions here go by this.
  player.m_isPlayerDead = words.int !== 0 || player.m_isPlayerDead
  if (hadRadar !== player.hasRadar() && player.okToPlayRadarEdgeSound()) playMisc(hadRadar ? 'm_radarOfflineSound' : 'm_radarOnlineSound', sound => sound.setPlayerIndex(player.getPlayerIndex()))
  words.bits(player.m_upgradesCompleted)
  words.bits(player.m_upgradesInProgress)
  ;[score.m_totalMoneyEarned, score.m_totalMoneySpent, score.m_totalUnitsBuilt, score.m_totalUnitsLost, score.m_totalBuildingsBuilt] = words.ints5()
  score.m_totalBuildingsLost = words.int
  score.m_totalTechBuildingsCaptured = words.int
  score.m_totalFactionBuildingsCaptured = words.int
  score.m_currentScore = words.int
  const academy = player.getAcademyStats() as unknown as Record<string, number | boolean>
  for (const name of ACADEMY.numbers) academy[name] = words.int >>> 0
  for (const name of ACADEMY.facts) academy[name] = words.int !== 0
  for (let that = 0; that < G.ThePlayerList!.getPlayerCount(); that++) {
    score.m_totalUnitsDestroyed[that] = words.int
    score.m_totalBuildingsDestroyed[that] = words.int
  }
  player.m_kindOfPercentProductionChangeList.splice(0, Infinity, ...Array.from({ length: words.int }, () => {
    const change = new KindOfPercentProductionChange()
    words.bits(change.m_kindOf)
    return Object.assign(change, { m_percent: words.real, m_ref: words.int })
  }))
  const sciences = (): ScienceType[] => Array.from({ length: words.int }, () => G.TheNameKeyGenerator!.nameToKey(words.text) as unknown as ScienceType)
  player.m_sciences = sciences()
  player.m_sciencesDisabled = sciences()
  player.m_sciencesHidden = sciences()
  if (player.isLocalPlayer() && shownInBar(player) !== before) G.TheControlBar!.markUIDirty()
}

function readProduction(words: Words, thing: Thing, { templates, upgrades }: Kinds): void {
  const queue = thing.getProductionUpdateInterface() as ProductionUpdate
  queue.m_productionQueue = queue.m_productionQueueTail = null
  queue.m_productionCount = words.int
  for (let left = queue.m_productionCount; left > 0; left--) {
    const entry = new ProductionEntry()
    entry.m_type = words.int as ProductionType
    const what = words.int
    entry.m_objectOrUpgrade = entry.m_type === ProductionType.PRODUCTION_UNIT ? templates[what]! : upgrades[what]!
    entry.m_productionID = words.int as ProductionID
    entry.m_percentComplete = words.real
    entry.m_framesUnderConstruction = words.int
    entry.m_productionQuantityTotal = words.int
    entry.m_productionQuantityProduced = words.int
    entry.m_exitDoor = words.int as ExitDoorType
    entry.m_prev = queue.m_productionQueueTail
    if (entry.m_prev) entry.m_prev.m_next = entry
    else queue.m_productionQueue = entry
    queue.m_productionQueueTail = entry
  }
}

const { killPlayer, onPowerBrownOutChange, onUpgradeCompleted } = Player.prototype
const { addProduction, addConsumption } = Energy.prototype
/**
 * Who has lost dies in Rust, by the conditions of victory there, and here only what is seen of it is left of Player::killPlayer. And a twin that comes or goes counts for the power here too, before Rust says what it is: whoever stands still without it
 * says Rust alone. Players outlive their game: in one that this engine has all of it is there again.
 */
export function leavePlayersToRust(is: boolean): void {
  Player.prototype.killPlayer = is ? seeDefeat : killPlayer
  Player.prototype.onPowerBrownOutChange = is ? nothing : onPowerBrownOutChange
  // Rust has told the sum already. A twin that went took its share away once more, and for a frame too little was left: one heard of low power.
  Object.assign(Energy.prototype, is ? { addProduction: nothing, addConsumption: nothing } : { addProduction, addConsumption })
  // A twin that comes with an upgrade for its player would have all his others do again what they have done in Rust.
  Player.prototype.onUpgradeCompleted = is ? nothing : onUpgradeCompleted
}
function seeDefeat(this: Player): void {
  this.m_isPlayerDead = true
  if (!this.isLocalPlayer()) return
  this.becomingLocalPlayer(true)
  G.TheControlBar!.setControlBarSchemeByPlayerTemplate(G.ThePlayerTemplateStore!.findPlayerTemplate(G.TheNameKeyGenerator!.nameToKey('FactionObserver')))
}

const readTeam = (words: Words): Team | null => teamOf(words.int, words.int, words.int)
/** The same the other way round, for the page of a guest (src/guest/twins.ts). */
export const wordsOfTeam = (team: Team, player: Player): number[] => [team.getID(), team.getPrototype()!.getID(), player.getPlayerIndex()]
/** By their numbers: among many armies there are thousands, and the original goes over all. Only the engine that plays takes one away. */
const teams = ofThisGame(new Map<number, Team>())
let teamsOf: unknown = null
/** The twin of a team: Rust makes new ones of the kinds that the map has. A computer that stands in for somebody has kinds of teams that were not there when the map began: who is in one of them is in his player's own team here. */
export function teamOf(id: number, kind: number, player: number): Team | null {
  const factory = G.TheTeamFactory!
  if (factory !== teamsOf) teams.clear()
  teamsOf = factory
  const known = teams.get(id) ?? factory.findTeamByID(id), prototype = known ? null : factory.findTeamPrototypeByID(kind)
  if (!known && !prototype) return G.ThePlayerList!.getNthPlayer(player)?.getDefaultTeam() ?? null
  const team = known ?? factory.createTeamOnPrototype(prototype)
  if (!known) team.setID(id)
  teams.set(id, team)
  // A script gives a whole team to another player, as the men of a post that has been held: they stay in it.
  const owner = G.ThePlayerList!.getNthPlayer(player)
  if (owner && team.getControllingPlayer() !== owner) team.setControllingPlayer(owner)
  return team
}
