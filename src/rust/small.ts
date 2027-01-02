// What the crate small says to the page: money that rises from a crate, who has been found out, what a detector sees, a horde's mark, a disguise. rust/engine/src/twins.rs writes it, logic.ts hands it on.

import {
  type AudioEventRTS, Coord3D, type Drawable, EvaMessage, type GameLogic, GameMessage_Type, G, HordeUpdate, KindOfType, Matrix3D, ModelConditionFlagType, type Object as Thing, ObjectShroudStatus, ObjectStatusTypes, ParachuteContain,
  type ParticleSystemTemplate, RTS, RadarEventType, Sin, StealthDetectorUpdate,
  TerrainDecalType, type ThingTemplate, WeaponBonusConditionType, WorldAnimationOptions,
} from '../engine/all.ts'
import { ofThisGame } from './thisgame.ts'

/** What logic.ts reads the crate's words with. */
export interface Words { readonly int: number; readonly real: number; readonly text: string; coord(): Coord3D }

/** `kind` in twins.rs. */
const MISC_SOUND = 23, HEALED = 24, DETECTED = 25, PING = 26, ICON = 27, SUB_OBJECTS = 28, GUNS = 29, SWAY = 38

const list = (words: Words): string[] => Array.from({ length: words.int }, () => words.text)

/** False: nobody knows this kind. `isMine`: it is for everybody, or for the one who sits here. */
export function seeSmall(kind: number, isMine: boolean, words: Words, logic: GameLogic): boolean {
  switch (kind) {
    case MISC_SOUND: {
      const who = words.int, name = words.text
      if (isMine) playMisc(name, sound => sound.setObjectID(who))
      return true
    }
    case HEALED: {
      const who = logic.findObjectByID(words.int), all = G.TheWritableGlobalData!
      if (who && isMine) rise(all.m_getHealedAnimationName, above(who), all.m_getHealedAnimationDisplayTimeInSeconds, all.m_getHealedAnimationZRisePerSecond)
      return true
    }
    case DETECTED: {
      const who = logic.findObjectByID(words.int), isHis = words.int !== 0
      if (who && isMine) foundOut(who, isHis)
      return true
    }
    case PING: {
      const who = logic.findObjectByID(words.int), found = Array.from({ length: words.int }, () => logic.findObjectByID(words.int)).filter(it => it !== null)
      if (who && isMine) ping(who, found)
      return true
    }
    case ICON: {
      const pos = words.coord(), seconds = words.real, risePerSecond = words.real, name = words.text
      if (isMine) rise(name, pos, seconds, risePerSecond)
      return true
    }
    case SUB_OBJECTS: {
      const draw = logic.findObjectByID(words.int)?.getDrawable(), on = list(words), off = list(words)
      for (const name of on) draw?.showSubObject(name, true)
      for (const name of off) draw?.showSubObject(name, false)
      draw?.updateSubObjects()
      return true
    }
    case SWAY: {
      const parachute = logic.findObjectByID(words.int), pitch = words.real, roll = words.real, contain = parachute?.getContain()
      if (!parachute || !(contain instanceof ParachuteContain)) return true
      contain.m_pitch = pitch
      contain.m_roll = roll
      contain.updateBonePositions()
      contain.updateOffsetsFromBones()
      contain.calcSwayMtx(contain.m_paraSwayOffset, leaning)
      parachute.getDrawable()?.setInstanceMatrix(leaning)
      contain.calcSwayMtx(contain.m_riderSwayOffset, leaning)
      contain.getContainedItemsList()?.[0]?.getDrawable()?.setInstanceMatrix(leaning)
      return true
    }
    case GUNS: {
      const house = logic.findObjectByID(words.int), old = house && windows.get(house), now = new Map<number, Drawable>()
      for (let left = words.int; left > 0; left--) {
        const place = words.int, isFiring = words.int !== 0, angle = words.real, pos = words.coord()
        const gun = old?.get(place) ?? (house && newGun(house))
        if (!gun) continue
        now.set(place, gun)
        gun.setPosition(pos)
        gun.setOrientation(angle)
        if (isFiring) gun.setModelConditionState(ModelConditionFlagType.MODELCONDITION_FIRING_A)
        else gun.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_FIRING_A)
      }
      if (house) {
        for (const [place, gun] of old ?? []) if (!now.has(place)) G.TheGameClient!.destroyDrawable(gun)
        windows.set(house, now)
      }
      return true
    }
    default: return false
  }
}

const leaning = new Matrix3D()

/** The guns at the windows of each house, by the numbers of its garrison points */
const windows = new WeakMap<Thing, Map<number, Drawable>>()

/** GarrisonContain::putObjectAtGarrisonPoint: a gun barrel which shows that there is somebody ready to shoot. */
function newGun(house: Thing): Drawable | null {
  const template = G.TheThingFactory!.findTemplate('GarrisonGun'), gun = template && G.TheThingFactory!.newDrawable(template), draw = house.getDrawable()
  if (gun && draw) gun.setFullyObscuredByShroud(draw.getFullyObscuredByShroud())
  return gun
}
/** The house goes, and its guns with it. */
export function closeWindows(house: Thing): void {
  for (const gun of windows.get(house)?.values() ?? []) G.TheGameClient!.destroyDrawable(gun)
  windows.delete(house)
}

export function playMisc(name: string, place: (sound: AudioEventRTS) => void): void {
  const sound = (G.TheAudio!.getMiscAudio() as unknown as Record<string, AudioEventRTS>)[name]!.clone()
  place(sound)
  G.TheAudio!.addAudioEvent(sound)
}
function above(thing: Thing): Coord3D {
  const pos = thing.getPosition()!.clone()
  pos.z += thing.getGeometryInfo().getMaxHeightAbovePosition()
  return pos
}
export function rise(name: string, pos: Coord3D, seconds: number, risePerSecond: number): void {
  const template = name === '' || !G.TheGameLogic!.getDrawIconUI() ? null : G.TheAnim2DCollection?.findTemplate(name)
  if (template) G.TheInGameUI!.addWorldAnimation(template, pos, WorldAnimationOptions.WORLD_ANIM_FADE_ON_EXPIRE, seconds, risePerSecond)
}

/** Of StealthDetectorUpdate::update what the two players hear: who has found somebody, and whose he is. */
function foundOut(them: Thing, isHis: boolean): void {
  const radar = G.TheRadar!, pos = them.getPosition()!
  const isMine = [KindOfType.KINDOF_MINE, KindOfType.KINDOF_BOOBY_TRAP, KindOfType.KINDOF_DEMOTRAP].some(kind => them.isKindOf(kind))
  const event = isHis ? RadarEventType.RADAR_EVENT_STEALTH_NEUTRALIZED : RadarEventType.RADAR_EVENT_STEALTH_DISCOVERED
  // For mines only if there weren't other mine events within close proximity and time.
  const isAlways = isHis ? !isMine : RTS.GENERALS && !them.isKindOf(KindOfType.KINDOF_MINE)
  if (isAlways) radar.createEvent(pos, event)
  else if (!radar.tryEvent(event, pos)) return
  playMisc(isHis ? 'm_stealthNeutralizedSound' : 'm_stealthDiscoveredSound', sound => sound.setPlayerIndex(G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex()))
  G.TheInGameUI!.message(G.TheGameText!.fetch(isHis ? 'MESSAGE:StealthNeutralized' : 'MESSAGE:StealthDiscovered'))
  const stealth = them.getStealth(), message = isHis ? stealth?.getOwnDetectionEvaEvent() : stealth?.getEnemyDetectionEvaEvent()
  if (message !== undefined && message !== EvaMessage.EVA_Invalid) G.TheEva!.setShouldPlay(message)
}

/** The rest of it: the rays and the sound of the detector, and a grid over each of those it has found. */
function ping(self: Thing, found: readonly Thing[]): void {
  const data = self.getBehaviorModules().find(module => module instanceof StealthDetectorUpdate)?.getStealthDetectorUpdateModuleData()
  const local = G.ThePlayerList!.getLocalPlayer()!
  if (!data) return
  for (const them of found) {
    if (!them.isKindOf(KindOfType.KINDOF_MINE)) them.getDrawable()?.setSecondMaterialPassOpacity(1)
    const grid = data.m_IRGridParticleSysTmpl && G.TheParticleSystemManager!.createParticleSystem(data.m_IRGridParticleSysTmpl)
    if (!grid) continue
    const at = them.getPosition()!
    const pos = new Coord3D()
    pos.set_Real_Real_Real(at.x - (Math.trunc(at.x) % 12), at.y - (Math.trunc(at.y) % 12), self.getPosition()!.z + 17)
    grid.setPosition(pos)
  }
  // Make sure the detector is visible to the local player before we add effects or sounds.
  if (RTS.GENERALS && !data.m_IRGridParticleSysTmpl || self.getShroudedStatus(local.getPlayerIndex()) > ObjectShroudStatus.OBJECTSHROUD_PARTIAL_CLEAR) return
  if (!RTS.GENERALS && self.testStatus(ObjectStatusTypes.OBJECT_STATUS_STEALTHED) && self.getControllingPlayer() !== local) return
  const draw = self.getDrawable(), bone = new Coord3D(), bones = [bone]
  bone.set_Real_Real_Real(-1.66, 5.5, 15)
  draw?.getPristineBonePositions(data.m_IRParticleSysBone, 0, bones, null, 1)
  const attach = (template: ParticleSystemTemplate | null): void => {
    const system = template && G.TheParticleSystemManager!.createParticleSystem(template)
    if (!system) return
    if (draw) system.attachToDrawable(draw)
    else system.attachToObject(self)
    system.setPosition(bones[0]!)
  }
  attach(found.length > 0 ? data.m_IRBrightParticleSysTmpl : data.m_IRParticleSysTmpl)
  attach(data.m_IRBeaconParticleSysTmpl)
  const sound = (found.length > 0 ? data.m_loudPingSound : data.m_pingSound).clone()
  sound.setObjectID(self.getID())
  G.TheAudio!.addAudioEvent(sound)
}

/** A mob is one: whoever selects one of its members has all of them. In SpawnBehavior::computeAggregateStates, where the rules look at the picture. */
export function keepMobsTogether(logic: GameLogic): void {
  const mobs = new Set<Thing>(), ui = G.TheInGameUI!
  const mobOf = (member: Thing | null): Thing | null => (member?.isKindOf(KindOfType.KINDOF_IGNORED_IN_GUI) ? logic.findObjectByID(member.getProducerID()) : null)
  for (const draw of ui.getAllSelectedDrawables()) {
    const mob = mobOf(draw.getObject())
    if (mob?.isKindOf(KindOfType.KINDOF_MOB_NEXUS)) mobs.add(mob)
  }
  if (mobs.size === 0) return
  const others: Thing[] = [], middles = new Map<Thing, { at: Coord3D; count: number }>()
  for (let it = logic.getFirstObject(); it; it = it.getNextObject()) {
    const mob = mobs.has(it) ? it : mobOf(it)
    if (!mob || !mobs.has(mob) || it.isEffectivelyDead()) continue
    if (it.getDrawable()?.isSelected() === false) others.push(it)
    if (it === mob) continue
    const middle = middles.get(mob) ?? { at: new Coord3D(), count: 0 }
    middle.at.add(it.getPosition()!)
    middle.count++
    middles.set(mob, middle)
  }
  // Its bar and its number stand in the middle of its people.
  for (const [mob, { at, count }] of middles) {
    at.scale(1 / count)
    at.sub(mob.getPosition()!)
    mob.setHealthBoxOffset(at)
  }
  if (others.length === 0) return
  const msg = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_CREATE_SELECTED_GROUP)
  msg.appendBooleanArgument(false) // They come to those who are selected.
  for (const it of others) {
    ui.selectDrawable(it.getDrawable())
    ui.setDisplayedMaxWarning(false)
    msg.appendObjectIDArgument(it.getID())
  }
}

/** Whoever hides: in each frame he shimmers a little. */
const hiding = ofThisGame(new Set<Thing>())
/** His status is another one. */
export function seeStatus(thing: Thing): void {
  const draw = thing.getDrawable(), stealth = thing.getStealth()
  if (draw && thing.testStatus(ObjectStatusTypes.OBJECT_STATUS_MASKED) !== draw.isDrawableEffectivelyHidden() && isHijacker(thing)) draw.setDrawableHidden(thing.testStatus(ObjectStatusTypes.OBJECT_STATUS_MASKED))
  if (!draw || !stealth) return
  draw.setStealthLook(stealth.calcStealthedStatusForPlayer(thing, G.ThePlayerList!.getLocalPlayer()!))
  if (!thing.testStatus(ObjectStatusTypes.OBJECT_STATUS_STEALTHED)) {
    hiding.delete(thing)
    draw.setEffectiveOpacity(1)
  } else if (thing.isKindOf(KindOfType.KINDOF_MINE)) draw.setEffectiveOpacity(0, 0)
  else hiding.add(thing)
}
const isHijacker = (thing: Thing): boolean => thing.getBehaviorModules().some(module => module.getCollide()?.isHijackedVehicleCrateCollide())
export function shimmer(frame: number): void {
  for (const thing of hiding) {
    const draw = thing.getDrawable()
    if (thing.isDestroyed()) hiding.delete(thing)
    else if (draw && !draw.isAsleep()) {
      draw.setEffectiveOpacity(0.5 + Sin((thing.getID() + frame * 0.2) % (2 * Math.PI)) * 0.5)
      draw.touch()
    }
  }
}

/** It looks like something of another player from now on, or like itself again. */
export function seeDisguise(thing: Thing, as: ThingTemplate | null, player: number): void {
  const stealth = thing.getStealth()
  if (!stealth) return
  stealth.m_disguiseAsTemplate = as
  stealth.m_disguiseAsPlayerIndex = as ? player : 0 // As when it loses its disguise
  stealth.changeVisualDisguise()
}

/** HordeUpdate::update, the end of it: the mark below whoever is in a horde. */
export function seeBonus(thing: Thing, bonus: number): void {
  thing.m_weaponBonusCondition = bonus
  const draw = thing.getDrawable(), horde = thing.getBehaviorModules().find(module => module instanceof HordeUpdate)
  if (!draw || !horde) return
  const has = (condition: WeaponBonusConditionType): boolean => thing.testWeaponBonusCondition(condition)
  const was = horde.m_inHorde, isInfantry = thing.isKindOf(KindOfType.KINDOF_INFANTRY)
  horde.m_inHorde = has(WeaponBonusConditionType.WEAPONBONUSCONDITION_HORDE)
  if (horde.m_inHorde && !thing.isKindOf(KindOfType.KINDOF_PORTABLE_STRUCTURE)) {
    const size = 3.5 * thing.getGeometryInfo().getMajorRadius()
    if (!isInfantry) draw.setTerrainDecalSize(size, size)
    const isNational = has(WeaponBonusConditionType.WEAPONBONUSCONDITION_NATIONALISM), isFanatic = has(WeaponBonusConditionType.WEAPONBONUSCONDITION_FANATICISM)
    const mark = isNational && isFanatic ? TerrainDecalType.TERRAIN_DECAL_HORDE_WITH_FANATICISM_UPGRADE
      : isNational ? (RTS.GENERALS && !isInfantry ? TerrainDecalType.TERRAIN_DECAL_HORDE_WITH_NATIONALISM_UPGRADE_VEHICLE : TerrainDecalType.TERRAIN_DECAL_HORDE_WITH_NATIONALISM_UPGRADE)
      : isInfantry ? TerrainDecalType.TERRAIN_DECAL_HORDE : TerrainDecalType.TERRAIN_DECAL_HORDE_VEHICLE
    if (mark !== draw.getTerrainDecalType()) draw.setTerrainDecal(mark)
  }
  if (was !== horde.m_inHorde) draw.setTerrainDecalFadeTarget(horde.m_inHorde ? 1 : 0, horde.m_inHorde ? 0.03 : -0.03)
}
