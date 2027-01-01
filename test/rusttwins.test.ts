// With ?rust the objects of the page are twins of those in Rust, and only Rust says who comes and who goes (src/rust/twins.ts).

import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { ActiveBody, type AudioEventRTS, Coord3D, DamageType, DisabledMaskType, DisabledType, DozerAIUpdate, DozerTask, Drawable, Energy, ExperienceTracker, FirestormDynamicGeometryInfoUpdate, FirestormDynamicGeometryInfoUpdateModuleData, G, GameLogic, GeometryInfo, GeometryType, ICoord3D, JetAIUpdate, KindOfType, Matrix3D, MiscAudio, Object as Thing, ObjectStatusMaskType, ObjectStatusTypes, OpenContain, ParticleSystemInfo_EmissionVolumeType, PhysicsBehavior, PhysicsTurningType, Player, RebuildHoleBehavior, SpawnBehavior, type ThingTemplate, UpgradeMaskType, type UpgradeTemplate, VeterancyLevel, type WeaponTemplate } from '../src/engine/all.ts'
import { fly, seeJet } from '../src/rust/air.ts'
import { seeDone } from '../src/rust/base.ts'
import { readDisabled } from '../src/rust/disabled.ts'
import { readAccel, readDrives, readSpeed, readTurrets } from '../src/rust/driving.ts'
import { readDying, sway } from '../src/rust/dying.ts'
import { findLayer } from '../src/rust/layer.ts'
import { isHiddenShot, RustLogic } from '../src/rust/logic.ts'
import { keepSounds, readMore as readSeen, seeHit } from '../src/rust/seen.ts'
import { forgetGame } from '../src/rust/thisgame.ts'
import { beTwin, destroy, keepPlaces, leavePlayersToRust, letOut, make, onlyByRust, noteUpgrades, putEarly, readThing, readMore, teamOf, shownInBar } from '../src/rust/twins.ts'
import { Bytes, Words } from '../src/rust/words.ts'

/** A thing of which only the number counts, and what else happens when it goes */
function thing(id: number, onDestroy: () => void = () => {}): Thing {
  const it: Thing = Object.assign(Object.create(Thing.prototype), {
    m_id: id, m_status: new ObjectStatusMaskType(), setStatus: (status: ObjectStatusMaskType) => { it.m_status.set_BitFlags(status) }, getBehaviorModules: () => [], m_behaviors: [], getAIUpdateInterface: () => null, m_transform: new Matrix3D(true), onDestroy, isKindOf: () => false, hasAnySpecialPower: () => false,
  })
  logic.addObjectToLookupTable(it)
  return it
}
const logic: GameLogic = Object.assign(Object.create(GameLogic.prototype), { m_objVector: [], m_objectsToDestroy: [], m_frame: 1, m_nextObjID: 1 })
G.TheGameLogic = logic

test('a tank is made with a turret beside it, and the turret that Rust has told of before is still there', () => {
  const turret = thing(12)
  G.TheThingFactory = { newObject: () => {
    const first = logic.getObjectIDCounter()
    logic.setObjectIDCounter(first + 2)
    thing(first + 1)
    return thing(first)
  } } as unknown as typeof G.TheThingFactory
  const tank = make(logic, 11, {} as ThingTemplate, null)
  assert.equal(logic.m_objectsToDestroy.length, 1)
  for (const it of logic.m_objectsToDestroy.splice(0)) logic.removeObjectFromLookupTable(it)
  assert.deepEqual([logic.findObjectByID(11), logic.findObjectByID(12)], [tank, turret])
  assert.equal(logic.m_objVector.length, 13)
})

// Rust had made and lost some before him of whom it never told. The number stands in a saved game, and while that was loaded a new thing took his: the game did not load.
test('whoever is new after him gets a number behind his, also when Rust has left some out', () => {
  G.TheThingFactory = { newObject: () => thing(logic.allocateObjectID()) } as unknown as typeof G.TheThingFactory
  make(logic, 40, {} as ThingTemplate, null)
  assert.equal(logic.getObjectIDCounter(), 41)
})

// Rust says only where it stands: it was taken for one that flies, and left no track on a bridge.
test('who drives over a bridge stands on it, and who flies over it does not', () => {
  const [tank, plane] = [thing(18), thing(19)], above = new Matrix3D(true), before = G.TheTerrainLogic
  plane.isKindOf = kind => kind === KindOfType.KINDOF_AIRCRAFT
  above.Row[11] = 30
  G.TheTerrainLogic = { getLayerForDestination: ({ z }: Coord3D) => (z > 20 ? 3 : 0) } as unknown as typeof G.TheTerrainLogic
  for (const it of [tank, plane]) findLayer(it, above)
  assert.deepEqual([tank.getLayer(), plane.getLayer() ?? 0], [3, 0])
  findLayer(tank, new Matrix3D(true))
  assert.equal(tank.getLayer(), 0)
  G.TheTerrainLogic = before
})

test('a twin that goes takes nobody with it', () => {
  const rider = thing(8)
  const transport = thing(9, () => logic.destroyObject(rider))
  onlyByRust(logic, () => destroy(logic, transport))
  assert.deepEqual([transport.isDestroyed(), rider.isDestroyed()], [true, false])
  // At the end of a game everybody goes, as without Rust.
  logic.destroyObject(rider)
  assert.ok(rider.isDestroyed())
})

test('when one of two tunnels goes, who went in by the other one stays inside', () => {
  const [here, there] = [thing(14), thing(15)], [first, second] = [thing(16), thing(17)], inside = [first, second]
  Object.assign(here, { getContain: () => ({ isTunnelContain: () => true, getContainedItemsList: () => inside, removeFromContain: (it: Thing) => inside.splice(inside.indexOf(it), 1) }) })
  first.m_containedBy = here
  second.m_containedBy = there
  letOut(here)
  assert.deepEqual(inside.map(it => it.getID()), [17])
})

test('a parachute of the page that lets its soldier go over a cliff does not kill him', () => {
  const soldier = thing(18), hits: unknown[] = []
  Object.assign(soldier, { getBodyModule: () => ({ getMaxHealth: () => 100, attemptDamage: (damage: unknown) => hits.push(damage) }) })
  beTwin(soldier)
  soldier.kill()
  assert.deepEqual(hits, [])
})

// A helicopter with a gun on it got a second one on the page when it was promoted, and that one stayed there when the helicopter was gone.
test('a twin that is promoted does none of its upgrades itself', () => {
  let done = 0
  const upgrade = { isAlreadyUpgraded: () => false, attemptUpgrade: () => ++done }, mask = new UpgradeMaskType(), before = G.TheUpgradeCenter
  const player = { getCompletedUpgradeMask: () => mask }, tracker = new ExperienceTracker(null)
  const it: Thing = Object.assign(thing(20), {
    m_behaviors: [{ getUpgrade: () => upgrade }], m_objectUpgradesCompleted: mask, getControllingPlayer: () => player, getBodyModule: () => null, isLocallyControlled: () => true, getTemplate: () => ({ getExperienceRequired: () => 0 }), findUpdateModule: () => null, clearWeaponSetFlag: () => {}, clearWeaponBonusCondition: () => {}, setWeaponSetFlag: () => {}, setWeaponBonusCondition: () => {},
  })
  tracker.m_parent = it
  G.TheUpgradeCenter = { findVeterancyUpgrade: () => null } as unknown as typeof G.TheUpgradeCenter
  tracker.setVeterancyLevel(VeterancyLevel.LEVEL_VETERAN, false)
  assert.equal(done, 1)
  beTwin(it)
  tracker.setVeterancyLevel(VeterancyLevel.LEVEL_ELITE, false)
  assert.equal(done, 1)
  G.TheUpgradeCenter = before
})

test('a hole knows what rises from it, and which building does so already: by the pro rules it counts', () => {
  const hole = thing(30), behavior: RebuildHoleBehavior = Object.create(RebuildHoleBehavior.prototype), market = {} as ThingTemplate
  Object.assign(hole, { getBehaviorModules: () => [behavior], getBodyModule: () => null })
  const words = Int32Array.of(30, 1 << 30, 1, 31)
  readThing(new Words(words.buffer, 0, words.length), logic, { templates: [{} as ThingTemplate, market], weapons: [], upgrades: [], ofLost: () => null })
  assert.deepEqual([behavior.m_rebuildTemplate, behavior.getReconstructedBuildingID()], [market, 31])
})

test('whom Rust has called destroyed a frame before he has gone goes here too', () => {
  const victim = thing(10), before = logic.m_objectsToDestroy.length
  victim.m_status.set(ObjectStatusTypes.OBJECT_STATUS_DESTROYED)
  destroy(logic, victim)
  assert.equal(logic.m_objectsToDestroy.length, before + 1)
})

test('a module that has had its upgrade in Rust has had it here, and the bar is made anew only when that changes: else it lets go of a button that is held', () => {
  let times = 0
  G.TheControlBar = { markUIDirty: () => times++ } as unknown as typeof G.TheControlBar
  const mux = () => ({ is: false, isAlreadyUpgraded() { return this.is }, setUpgradeExecuted(is: boolean) { this.is = is } })
  const [first, second] = [mux(), mux()], modules = [null, first, null, second].map(upgrade => ({ getUpgrade: () => upgrade })), tank = { getBehaviorModules: () => modules } as unknown as Thing
  noteUpgrades(tank, 0b10)
  assert.deepEqual([first.is, second.is, times], [false, true, 1])
  for (let frame = 0; frame < 10; frame++) noteUpgrades(tank, 0b10)
  assert.equal(times, 1)
  noteUpgrades(tank, 0b01)
  assert.deepEqual([first.is, second.is, times], [true, false, 2])
  G.TheControlBar = null
})

test('a shot that changes his score is no reason to make the bar anew, and an upgrade is', () => {
  const player = { m_rankLevel: 1, m_sciencePurchasePoints: 0, m_skillPoints: 0, hasRadar: () => true, m_upgradesCompleted: new UpgradeMaskType(), m_upgradesInProgress: new UpgradeMaskType(), m_kindOfPercentProductionChangeList: [], m_sciences: [], m_sciencesDisabled: [], m_sciencesHidden: [] } as unknown as Player
  const before = shownInBar(player)
  player.m_skillPoints = 50
  assert.equal(shownInBar(player), before)
  player.m_upgradesInProgress.set(3)
  assert.notEqual(shownInBar(player), before)
})

test('a hit is called an attack on the radar, and the one that kills is not: a jet that goes with its airfield when that is sold', () => {
  const me = {} as Player, events: Thing[] = []
  G.ThePlayerList = { getLocalPlayer: () => me } as unknown as typeof G.ThePlayerList
  G.TheRadar = { tryUnderAttackEvent: (it: Thing) => void events.push(it) } as unknown as typeof G.TheRadar
  const jet = (health: number, isGone = false): Thing => ({ isDestroyed: () => isGone, getControllingPlayer: () => me, getDrawable: () => null, friend_getRadarData: () => ({}), getBodyModule: () => ({ getHealth: () => health }) }) as unknown as Thing
  const [hurt, dead, gone] = [jet(50), jet(0), jet(200, true)]
  for (const it of [hurt, dead, gone]) seeHit(it, null, DamageType.DAMAGE_UNRESISTABLE, 50, false)
  assert.deepEqual(events, [hurt])
  // His own tank burns: that is no shot of his. One of his own shots is, and that he knows.
  seeHit(hurt!, hurt!, DamageType.DAMAGE_FLAME, 5, false)
  seeHit(hurt!, hurt!, DamageType.DAMAGE_EXPLOSION, 5, true)
  assert.deepEqual(events, [hurt, hurt])
  G.TheRadar = null
  G.ThePlayerList = null
})

test('whom two have sent away goes once', () => {
  const victim = thing(13), before = logic.m_objectsToDestroy.length
  destroy(logic, victim)
  destroy(logic, victim)
  assert.equal(logic.m_objectsToDestroy.length, before + 1)
})

test('who is in a team of a kind that was not there when the map began still belongs to his player', () => {
  const own = {}, { TheTeamFactory, ThePlayerList } = G
  G.TheTeamFactory = { findTeamByID: () => null, findTeamPrototypeByID: () => null } as unknown as typeof G.TheTeamFactory
  G.ThePlayerList = { getNthPlayer: (at: number) => (at === 3 ? { getDefaultTeam: () => own } : null) } as unknown as typeof G.ThePlayerList
  assert.deepEqual([teamOf(70, 50, 3), teamOf(0, 0, -1)], [own, null])
  Object.assign(G, { TheTeamFactory, ThePlayerList })
})

test('the shot of a sniper who hides is seen by his own player alone, until somebody finds him', () => {
  const sniper = thing(20), states = new Set<ObjectStatusTypes>([ObjectStatusTypes.OBJECT_STATUS_STEALTHED]), rifle = { isPlayFXWhenStealthed: () => false } as WeaponTemplate
  let isMine = false
  Object.assign(sniper, { testStatus: (state: ObjectStatusTypes) => states.has(state), isLocallyControlled: () => isMine })
  assert.equal(isHiddenShot(sniper, rifle), true)
  isMine = true
  assert.equal(isHiddenShot(sniper, rifle), false)
  isMine = false
  states.add(ObjectStatusTypes.OBJECT_STATUS_DETECTED)
  assert.equal(isHiddenShot(sniper, rifle), false)
})

test('what has burned in the last game takes no smoke away in the next one', () => {
  const SMOKE = 30, SMOKE_ENDS = 31, ended: number[] = []
  let systems = 0
  G.TheParticleSystemManager = {
    findTemplate: () => ({}), destroyParticleSystemByID: (id: number) => ended.push(id),
    createParticleSystem() { const id = ++systems; return { setPosition() {}, attachToObject() {}, getSystemID: () => id } },
  } as unknown as typeof G.TheParticleSystemManager
  const hear = (kind: number, ...words: number[]): void => {
    const bytes = new Bytes()
    bytes.int(...words, 0)
    const said = bytes.done()
    readDying(kind, new Words(said.slice().buffer, 0, said.length / 4), logic)
  }
  thing(20), thing(21)
  hear(SMOKE, 20, 0, 0, 0, 0)
  // The player leaves, and in the next game the first smoke is on somebody else.
  forgetGame()
  systems = 0
  hear(SMOKE, 21, 0, 0, 0, 0)
  hear(SMOKE_ENDS, 20, 0, -1)
  assert.deepEqual(ended, [])
  hear(SMOKE_ENDS, 21, 0, -1)
  assert.deepEqual(ended, [1])
})

/** In a mission the fire of a great raid went out with its thing, a second and a half before the original's last flame, and was as narrow in the end as in the beginning. */
test('a storm of fire burns where it began, rises as wide as it has grown, and outlives its thing', () => {
  const data = Object.assign(new FirestormDynamicGeometryInfoUpdateModuleData(), { m_initialDelay: 40, m_initialMajorRadius: 10, m_finalMajorRadius: 30, m_transitionTime: 2 }), storm = thing(22)
  const module = new FirestormDynamicGeometryInfoUpdate(storm, data)
  Object.assign(storm, { m_geometryInfo: new GeometryInfo(GeometryType.GEOMETRY_CYLINDER, false, 0, 0, 0), m_partitionData: null, m_drawable: null, findUpdateModule: () => module })
  storm.getPosition = () => Object.assign(new Coord3D(), { x: 100, y: 200, z: 5 })
  const wide: number[] = [], at: number[] = [], fire = {
    attachToObject() { assert.fail('it would end with its thing') }, setPosition: (pos: Coord3D) => at.push(pos.x, pos.y, pos.z), getSystemID: () => 7,
    getEmisionVolumeType: () => ParticleSystemInfo_EmissionVolumeType.CYLINDER, setEmissionVolumeCylinderRadius: (radius: number) => wide.push(radius),
  }
  G.TheParticleSystemManager = { findTemplate: () => ({}), createParticleSystem: () => fire, findParticleSystem: (id: number) => (id === 7 ? fire : null), destroyParticleSystemByID() { assert.fail('it burns on') } } as unknown as typeof G.TheParticleSystemManager
  const SMOKE = 30, bytes = new Bytes()
  bytes.int(22, 0)
  bytes.real(0, 0, 2)
  bytes.int(0)
  const said = bytes.done()
  readDying(SMOKE, new Words(said.slice().buffer, 0, said.length / 4), logic)
  assert.deepEqual(at, [100, 200, 7])
  for (let step = 0; step < 3; step++) sway()
  assert.deepEqual(wide, [10, 20, 30])
  storm.m_status.set(ObjectStatusTypes.OBJECT_STATUS_DESTROYED)
  sway()
  assert.equal(wide.length, 3)
})

/** The storm of rockets across the map came down without a sound: each rocket had gone when the page read of its bang. */
test('what blows itself up beside the picture is heard where it was, whether the page never had it or has it asleep', () => {
  const heard: number[] = [], [SHOT, TO_THING, ROCKET, VICTIM] = [1, 2, 901, 902]
  const bang = { doFXPos_Coord3D_Matrix3D_Real_Coord3D_Real: (at: Coord3D) => heard.push(at.x) }
  const weapon = { getFireFX: () => bang, getWeaponSpeed: () => 0, m_primaryDamageRadius: 50, isPlayFXWhenStealthed: () => false, isContactWeapon: () => false } as unknown as WeaponTemplate
  const { readSeen } = RustLogic.prototype as unknown as { readSeen(this: object, words: Words, logic: GameLogic): void }
  const read = (victim: number, rocket: Thing | null, onFight: (() => void) | null = null): number => {
    heard.length = 0
    const words = [SHOT, TO_THING, 0, ROCKET, 0, 0, 0, victim, ...new Int32Array(Float32Array.of(700, 0, 0).buffer)], here = { findObjectByID: (id: number) => id === ROCKET ? rocket : null } as unknown as GameLogic
    readSeen.call({ kinds: { weapons: [weapon] }, onFight }, new Words(Int32Array.from(words).buffer, 0, words.length), here)
    return heard.length
  }
  const asleep = Object.assign(thing(ROCKET), { getDrawable: () => ({ isAsleep: () => true }), testStatus: () => false, isLocallyControlled: () => false, getPosition: () => new Coord3D(300, 0, 0), getVeterancyLevel: () => VeterancyLevel.LEVEL_REGULAR })
  assert.deepEqual([read(0, null), heard[0]], [1, 700])
  assert.deepEqual([read(0, asleep), heard[0]], [1, 700])
  // Out of a letter (src/guest) comes each shot, also of a gun beside the picture at somebody else: one hears it where the gun stands.
  assert.deepEqual([read(VICTIM, asleep), heard[0]], [1, 300])
  // Not at the place of a victim, far from the gun, nor for whoever watches and is told of each shot.
  assert.equal(read(VICTIM, null), 0)
  assert.equal(read(0, null, () => {}), 0)
})

test('a line and a sound for one player are not for the others', () => {
  const said: string[] = [], [ME, HIM] = [2, 3], [SOUND, MESSAGE, FOR_ONE] = [6, 7, 3], name = [4, 0x65656c62]
  G.ThePlayerList = { getLocalPlayer: () => ({ getPlayerIndex: () => ME }) } as unknown as typeof G.ThePlayerList
  G.TheGameText = { fetch: (label: string) => label } as unknown as typeof G.TheGameText
  G.TheInGameUI = { message: (label: string) => said.push(label) } as unknown as typeof G.TheInGameUI
  G.TheAudio = { addAudioEvent: (sound: { getEventName(): string }) => said.push(sound.getEventName()) } as unknown as typeof G.TheAudio
  const { readSeen } = RustLogic.prototype as unknown as { readSeen(this: object, words: Words, logic: GameLogic): void }
  for (const player of [HIM, ME]) {
    readSeen.call({}, new Words(Int32Array.of(MESSAGE, FOR_ONE, player, ...name).buffer, 0, 5), logic)
    readSeen.call({}, new Words(Int32Array.of(SOUND, FOR_ONE, player, 0, 0, 0, 0, ...name).buffer, 0, 9), logic)
    assert.equal(said.length, player === ME ? 2 : 0)
  }
})

test('each sound that Rust says by what it is for is one of MiscAudio', () => {
  const folder = new URL('../rust/', import.meta.url), known = new MiscAudio()
  const files = readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter(name => /^\w+\/src\/.*\.rs$/.test(name))
  const names = files.flatMap(name => [...readFileSync(new URL(name, folder), 'utf8').matchAll(/miscSound\(\w+, "(\w+)"/g)].map(([, sound]) => sound!))
  assert.ok(names.length > 5)
  assert.deepEqual(names.filter(name => !(name in known)), [])
})

test('an upgrade that is done is found by the number that Rust has for it', () => {
  const RESEARCHED = 6, said: string[] = []
  G.TheGameText = { fetch: (label: string) => label } as unknown as typeof G.TheGameText
  G.TheInGameUI = { message: (label: string) => said.push(label) } as unknown as typeof G.TheInGameUI
  G.TheRadar = { createEvent: () => said.push('radar') } as unknown as typeof G.TheRadar
  G.TheAudio = { isValidAudioEvent: () => false } as unknown as typeof G.TheAudio
  G.TheEva = { setShouldPlay: () => said.push('voice') } as unknown as typeof G.TheEva
  G.TheControlBar = { markUIDirty() {} } as unknown as typeof G.TheControlBar
  const upgrade = { getDisplayNameLabel: () => 'NAME', getResearchCompleteSound: () => null, getUnitSpecificSound: () => null } as unknown as UpgradeTemplate
  Object.assign(thing(30), { isLocallyControlled: () => true, getPosition: () => null })
  seeDone(RESEARCHED, 30, 0, 1, [null, upgrade])
  assert.deepEqual(said, ['UPGRADE:UpgradeComplete', 'radar', 'voice'])
})

test('a tree is told of a tank that drives over it, and of no building that is put there', () => {
  const told: Thing[] = []
  G.TheGameClient = { notifyTerrainObjectMoved: (it: Thing) => told.push(it) } as unknown as typeof G.TheGameClient
  const [tank, house] = [KindOfType.KINDOF_VEHICLE, KindOfType.KINDOF_IMMOBILE].map((kind, n) => ({ kind, n, at: new Coord3D() })).map(({ kind, n, at }) => Object.assign(thing(50 + n), { isKindOf: (it: KindOfType) => it === kind, m_iPos: new ICoord3D(), getPosition: () => at })) as [Thing, Thing]
  for (const it of [tank, house]) {
    beTwin(it)
    for (const x of [20, 20.5, 21]) {
      it.getPosition()!.x = x
      it.setTriggerAreaFlagsForChangeInPosition()
    }
  }
  assert.deepEqual(told, [tank, tank])
})

test('a twin shows how it drives and where it aims', () => {
  const physics: PhysicsBehavior = Object.assign(Object.create(PhysicsBehavior.prototype), { m_vel: new Coord3D(), m_prevAccel: new Coord3D(), m_velMag: 0 }), turret = { m_angle: 0, m_pitch: 0 }, tank = thing(41)
  Object.assign(tank, { getPhysics: () => physics, getAIUpdateInterface: () => ({ m_turretAI: [turret, null], getCurLocomotorSetType: () => 0, getCurLocomotor: () => null }) })
  const said = new Words(Float32Array.of(3, 4, 0, 0.5, 0.25, 0, 0, 1, 2, 3).buffer, 0, 10), PULLS = 4, RIGHT = 0, NORMAL = 1 << 4
  assert.equal(physics.getVelocityMagnitude(), 0)
  readSpeed(said, tank)
  readTurrets(said, tank)
  readAccel(said, tank)
  readDrives(new Words(Int32Array.of(RIGHT | PULLS | NORMAL, 20, 0).buffer, 0, 3), tank)
  assert.deepEqual([physics.getVelocityMagnitude(), turret, { ...physics.getAcceleration() }], [5, { m_angle: 0.5, m_pitch: 0.25 }, { x: 1, y: 2, z: 3 }])
  assert.deepEqual([physics.getTurning(), physics.isMotive(), physics.getCurrentOverlap()], [PhysicsTurningType.TURN_NEGATIVE, true, 20])
})

test('a building without power is dark and heard once, and bright again when the power is back', () => {
  const heard: string[] = [], tints: boolean[] = [], { DISABLED_UNDERPOWERED, DISABLED_EMP, DISABLED_HELD } = DisabledType, sounds = new MiscAudio()
  for (const name of ['m_buildingDisabled', 'm_buildingReenabled'] as const) sounds[name].setEventName(name)
  G.TheAudio = { getMiscAudio: () => sounds, addAudioEvent: (sound: AudioEventRTS) => heard.push(sound.getEventName()) } as unknown as typeof G.TheAudio
  const building = Object.assign(thing(50), {
    m_disabledMask: new DisabledMaskType(), m_isDisabled: false, isKindOf: (kind: KindOfType) => kind === KindOfType.KINDOF_STRUCTURE, getPosition: () => new Coord3D(),
    getDrawable: () => ({ setTintStatus: () => tints.push(true), clearTintStatus: () => tints.push(false) }),
  })
  const say = (...types: number[]): void => readDisabled(new Words(Int32Array.of(types.reduce((bits, type) => bits | 1 << type, 0), 0, 0, 0).buffer, 0, 4), building, false)
  say(DISABLED_HELD)
  say(DISABLED_HELD, DISABLED_UNDERPOWERED)
  say(DISABLED_UNDERPOWERED, DISABLED_EMP)
  say(DISABLED_EMP)
  say()
  assert.deepEqual([heard, tints], [['m_buildingDisabled', 'm_buildingReenabled'], [false, true, true, true, false]])
})

test('whoever goes into a house or out of it moves nobody else who is there', () => {
  const [first, second] = [60, 61].map((id): Thing => {
    const it = thing(id), matrix = new Matrix3D(true)
    matrix.Row[3] = id
    return Object.assign(it, { getTransformMatrix: () => matrix, setTransformMatrix: (to: Matrix3D) => matrix.set(to) })
  })
  const both: Thing[] = [first!, second!], places = (): number[] => both.map(it => it.getTransformMatrix().Row[3]!)
  keepPlaces(both, () => { for (const it of both) it.setTransformMatrix(new Matrix3D(true)) })
  assert.deepEqual(places(), [60, 61])
})

// By ?rust all who jump out of a plane stood on the ground at the place where they had been made, until the plane was there.
test('a soldier whose parachute lies in a plane is in the plane, also when the page hears of him first', () => {
  const INSIDE = 8192, hidden: number[] = []
  const [man, chute, plane] = [80, 82, 81].map((id, at) => {
    const contain: OpenContain = Object.assign(Object.create(OpenContain.prototype), {
      isEnclosingContainerFor: () => at === 2, addToContain: (it: Thing) => { it.m_containedBy = own }, addOrRemoveObjFromWorld: (it: Thing) => hidden.push(it.getID()),
    })
    const own: Thing = Object.assign(thing(id), { getContain: () => contain, getBodyModule: () => null })
    return own
  })
  const say = (who: Thing, into: number): void => void readThing(new Words(Int32Array.of(who.getID(), INSIDE, into).buffer, 0, 3), logic, { templates: [], weapons: [], upgrades: [], ofLost: () => null })
  logic.removeObjectFromLookupTable(chute!)
  say(man!, 82)
  logic.addObjectToLookupTable(chute!)
  say(chute!, 81)
  putEarly(logic)
  assert.deepEqual([man!.getContainedBy(), chute!.getContainedBy(), hidden], [chute, plane, [80]])
})

// By ?rust who was killed while he hid died unseen.
test('nobody is offered a pilot as a target who has just jumped out of his tank', () => {
  const DEEDS = 4096, DEFECTOR = 1 << 25, pilot = Object.assign(thing(86), { m_privateStatus: 0, getDrawable: () => null, getBodyModule: () => null, getAI: () => null, getDockUpdateInterface: () => null, isLocallyControlled: () => false })
  const say = (deeds: number): boolean => readThing(new Words(Int32Array.of(86, DEEDS, deeds).buffer, 0, 3), logic, { templates: [], weapons: [], upgrades: [], ofLost: () => null }).getIsUndetectedDefector()
  assert.deepEqual([say(DEFECTOR), say(0)], [true, false])
})

// By ?rust no train was heard that had set out while nobody was near.
test('a train is heard when one comes near it later, and a sound that is asked for once is not', () => {
  const LOOP = 13, TRAIN = 87, heard: string[] = [], before = { TheAudio: G.TheAudio }
  let isNear = false
  G.TheAudio = {
    addAudioEvent: (sound: AudioEventRTS) => { sound.setAudioEventInfo({ m_audioName: sound.getEventName(), m_sounds: ['rattle'] } as unknown as ReturnType<AudioEventRTS['getAudioEventInfo']>); heard.push(`${sound.getEventName()} ${isNear}`); return isNear ? 9 : 1 },
    isCurrentlyPlaying: (handle: number) => handle === 9, removeAudioEvent() {},
  } as unknown as typeof G.TheAudio
  for (const [how, name] of [[2, 'Roll'], [1, 'Hiss']] as const) readSeen(LOOP, 0, 0, new Words(Int32Array.of(TRAIN, how, 4, new DataView(new TextEncoder().encode(name).buffer).getInt32(0, true)).buffer, 0, 4), logic)
  isNear = true
  for (let frame = 0; frame < 12; frame++) keepSounds(frame)
  Object.assign(G, before)
  assert.deepEqual(heard, ['Roll false', 'Hiss false', 'Roll true'])
})

test('whoever hides is seen when he dies', () => {
  const HEALTH = 8, looks: string[] = [], man = thing(85), body: ActiveBody = Object.assign(Object.create(ActiveBody.prototype), { m_maxHealth: 100, m_currentHealth: 100, internalChangeHealth(by: number) { man.setEffectivelyDead(body.m_currentHealth + by <= 0) } })
  Object.assign(man, {
    m_privateStatus: 0, getBodyModule: () => body, getDrawable: () => ({ touch() {}, isLent: () => false, isDrawableEffectivelyHidden: () => false, setStealthLook: (look: string) => looks.push(look), setEffectiveOpacity() {} }),
    getStealth: () => ({ calcStealthedStatusForPlayer: () => (man.isEffectivelyDead() ? 'seen' : 'hidden') }),
  })
  G.ThePlayerList = { getLocalPlayer: () => ({}) } as unknown as typeof G.ThePlayerList
  for (const health of [60, 0]) {
    const words = new ArrayBuffer(16)
    new Int32Array(words).set([85, HEALTH])
    new Float32Array(words).set([health, 100], 2)
    readThing(new Words(words, 0, 4), logic, { templates: [], weapons: [], upgrades: [], ofLost: () => null })
  }
  G.ThePlayerList = null
  assert.deepEqual(looks, ['seen'])
})

test('whoever shoots with his people knows them, they know him, and a dozer says what he builds', () => {
  const TASK = 1, SPAWNED = 2, SLAVER = 4, BUILD = DozerTask.DOZER_TASK_BUILD
  const spawner: SpawnBehavior = Object.assign(Object.create(SpawnBehavior.prototype), { m_spawnIDs: [] }), slave = { m_slaver: 0 }
  const dozer: DozerAIUpdate = Object.assign(Object.create(DozerAIUpdate.prototype), { m_currentTask: DozerTask.DOZER_TASK_INVALID, m_task: [0, 1, 2].map(() => ({ m_targetObjectID: 0 })) })
  const site = Object.assign(thing(70), { getBehaviorModules: () => [spawner], getAIUpdateInterface: () => dozer })
  const man = Object.assign(thing(71), { getBehaviorModules: () => [{ getSlavedUpdateInterface: () => slave }] })
  readMore(new Words(Int32Array.of(TASK | SPAWNED, BUILD, 90, 2, 71, 72).buffer, 0, 6), site)
  readMore(new Words(Int32Array.of(SLAVER, 70).buffer, 0, 2), man)
  assert.deepEqual([spawner.m_spawnIDs, slave.m_slaver], [[71, 72], 70])
  assert.deepEqual([dozer.getCurrentTask(), dozer.getTaskTarget(BUILD), dozer.getTaskTarget(DozerTask.DOZER_TASK_REPAIR)], [BUILD, 90, 0])
})

// In China's last mission of Zero Hour a script gives the enemy's base the colour of its first owner, and by ?rust it stood there in that of the enemy.
test('whoever has a colour of his own from a script is drawn in it, and has his player\'s again when it is taken away', () => {
  const COLOR = 128, BLUE = -16776961, house = thing(75), told: number[] = []
  Object.assign(house, { m_indicatorColor: 0, m_drawable: { changedTeam: () => told.push(house.m_indicatorColor) } })
  for (const words of [[COLOR, BLUE], [COLOR, BLUE], [0]]) readMore(new Words(Int32Array.from(words).buffer, 0, words.length), house)
  assert.deepEqual(told, [BLUE, 0])
})

// In the opening of the GLA's third mission of Zero Hour only the tips of the fins of two rows of jets were seen, in the deck of their carrier, and on every airfield they stood in the ground.
test('a jet near the ground is drawn above it, on a deck above the deck, and in the air where it flies', () => {
  let height = 0
  const ai: JetAIUpdate = Object.create(JetAIUpdate.prototype), jet: Thing = Object.assign(thing(76), { getAIUpdateInterface: () => ai, getHeightAboveTerrain: () => height, getCarrierDeckHeight: () => deck, isEffectivelyDead: () => isDead })
  const draw: Drawable = Object.assign(Object.create(Drawable.prototype), { m_instance: new Matrix3D(true), m_instanceIsIdentity: true, forgetReach() {} })
  let deck = 0, isDead = false
  Object.assign(ai, { getObject: () => jet, friend_getMinHeight: () => 5 })
  Object.assign(jet, { getDrawable: () => draw })
  seeJet(jet)
  const drawnAt = (above: number): number => {
    height = above
    fly()
    return height + draw.getInstanceMatrix().Row[11]!
  }
  assert.deepEqual([0, 3, 5, 100].map(drawnAt), [5, 5, 5, 100])
  assert.ok(draw.isInstanceIdentity(), 'who flies may be drawn by Rust')
  deck = 40
  assert.deepEqual([40, 43, 60].map(drawnAt), [45, 45, 60])
  drawnAt(40)
  isDead = true
  assert.equal(drawnAt(60), 65, 'whoever dies keeps it, as in the original')
  forgetGame()
})

test('a building that comes to the page cuts nobody off from the power: that says Rust', () => {
  let asked = 0
  const player: Player = Object.assign(Object.create(Player.prototype), { m_energy: null, iterateObjects: () => asked++, enableRadar() {}, disableRadar() {} }), energy = new Energy()
  energy.init(player)
  player.m_energy = energy
  leavePlayersToRust(true)
  energy.addConsumption(5)
  energy.addProduction(-10) // A power plant goes.
  assert.deepEqual([asked, energy.getConsumption(), energy.getProduction()], [0, 0, 0])
  leavePlayersToRust(false)
  energy.addConsumption(5)
  assert.equal(asked, 1)
})

test('a twin that comes with an upgrade for its player has none of his others do theirs again: who has done what says Rust', () => {
  let asked = 0
  const other = { updateUpgradeModules: () => asked++, dlink_next_TeamMemberList: () => null }
  const team = { getFirstItemIn_TeamMemberList: () => other, dlink_next_TeamInstanceList: () => null }
  const player: Player = Object.assign(Object.create(Player.prototype), { m_playerTeamPrototypes: [{ getFirstItemIn_TeamInstanceList: () => team }] })
  leavePlayersToRust(true)
  player.onUpgradeCompleted(null)
  assert.equal(asked, 0)
  leavePlayersToRust(false)
  player.onUpgradeCompleted(null)
  assert.equal(asked, 1)
})
