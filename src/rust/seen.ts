// What the engine in Rust says of special powers and of what goes with them, for the eye and the ear (`kind` from 10 on in rust/engine/src/twins.rs): beams, flashes, sounds that go on, how long an animation takes, a number that rises.
import {
  aimBeam, AudioEventRTS, BodyDamageType, CommandOption, Coord3D, DamageType, type DrawableID, type DynamicShroudClearingRangeUpdate, format, G, GameClientRandomValue, type GameLogic, LaserStatus, type LaserUpdate, noteAttack, type Object as Thing, type ParticleUplinkCannonUpdate, type ProjectileStreamUpdate, type PUCStatus, RadarEventType, RGBColor, Scorches, soundOf, SpecialPowerType, StaticNameKey,
} from '../engine/all.ts'
import { ofThisGame } from './thisgame.ts'

/** What logic.ts reads the words with */
interface Words { readonly int: number; readonly real: number; readonly text: string; coord(into?: Coord3D): Coord3D }

const FLOATING = 10, LASER = 11, PARTICLES = 12, LOOP = 13, ANIMATION = 14, ANIMATION_AT = 22, FLASH = 15, UPLINK = 17, GRID = 21, RADAR = 18, STREAM = 19, HIDDEN = 50, ONCE = 51
const key_DynamicShroudClearingRangeUpdate = new StaticNameKey('DynamicShroudClearingRangeUpdate')
const key_LaserUpdate = new StaticNameKey('LaserUpdate'), key_ParticleUplinkCannonUpdate = new StaticNameKey('ParticleUplinkCannonUpdate'), key_ProjectileStreamUpdate = new StaticNameKey('ProjectileStreamUpdate')
const NOT_SHARED = 0xffffffff

const laserOf = (id: DrawableID): LaserUpdate | null => (G.TheGameClient!.findDrawableByID(id)?.findClientUpdateModule(key_LaserUpdate.key()) ?? null) as LaserUpdate | null
const isHeard = (audience: number, player: number): boolean => audience !== 3 || player === G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex()

/** The handles of sounds that go on, by whose they are and by their name */
const loops = ofThisGame(new Map<number, Map<string, number>>())
function loopsOf(who: number): Map<string, number> {
  const known = loops.get(who) ?? new Map<string, number>()
  loops.set(who, known)
  return known
}

/** What has begun while a saved game was loaded: this engine begins it by its own modules, and Rust ends it by its name. */
export function takeLoops(begun: readonly (readonly [who: number, name: string, handle: number])[]): void { for (const [who, name, handle] of begun) loopsOf(who).set(name, handle) }

/** Which of them are begun anew when nobody hears them: a train goes by, and only later one looks there. */
const kept = ofThisGame(new Map<number, Set<string>>())

/** It is gone, and its sounds with it. */
export function silence(who: number): void {
  for (const sound of loops.get(who)?.values() ?? []) G.TheAudio!.removeAudioEvent(sound)
  loops.delete(who)
  kept.delete(who)
}

/** The original asks in each frame for each of them. Here each has his turn in every fourth. */
export function keepSounds(frame: number): void {
  for (const [who, names] of kept) {
    if ((who + frame) % 4 !== 0) continue
    const his = loopsOf(who)
    for (const name of names) if (!G.TheAudio!.isCurrentlyPlaying(his.get(name) ?? 0)) his.set(name, G.TheAudio!.addAudioEvent(AudioEventRTS.of_ObjectID(name, who)))
  }
}

export function hear(words: Words, isMine: boolean): void {
  const who = words.int, pos = words.coord(), name = words.text, owner = words.int
  // Against others he has heard it at his click already (answerPlacing).
  if (name === 'PlaceBuilding' && G.TheNetwork && G.TheGameLogic!.findObjectByID(who)?.isLocallyControlled()) return
  if (!isMine) return
  const sound = who ? AudioEventRTS.of_ObjectID(soundOf(name, G.TheGameLogic!.findObjectByID(who)?.getTemplate()), who) : AudioEventRTS.of_Coord3D(name, pos)
  if (owner !== 0) sound.setPlayerIndex(owner)
  G.TheAudio!.addAudioEvent(sound)
}

/** When each special power of a thing is ready again: for the buttons and the clocks of everybody. */
export function readPowers(words: Words, thing: Thing): void {
  const all = thing.m_interfaces.m_specialPower
  for (let at = 0, count = words.int; at < count; at++) {
    const module = all[at] as unknown as { m_availableOnFrame: number; m_pausedCount: number; m_pausedOnFrame: number; m_pausedPercent: number }
    module.m_availableOnFrame = words.int >>> 0
    module.m_pausedCount = words.int
    module.m_pausedOnFrame = words.int >>> 0
    module.m_pausedPercent = words.real
    const shared = words.int >>> 0
    const power = all[at]!.getSpecialPowerTemplate()!, work = words.int
    if (shared !== NOT_SHARED) thing.getControllingPlayer()?.expressSpecialPowerReadyFrame(power, shared)
    const update = thing.findSpecialAbilityUpdate(power.getSpecialPowerType())
    if (!update) continue
    update.isPowerCurrentlyInUse = command => {
      // The button that sets off charges is grey when none lies anywhere.
      const isForCharges = command?.getSpecialPowerTemplate()?.getSpecialPowerType() === SpecialPowerType.SPECIAL_REMOTE_CHARGES && !(command.getOptions() & CommandOption.CONTEXTMODE_COMMAND)
      return isForCharges ? !(work & 2) : (work & 1) !== 0
    }
  }
}

/** False: it is of no kind that is known here. */
export function readMore(kind: number, audience: number, player: number, words: Words, logic: GameLogic): boolean {
  switch (kind) {
    case FLOATING: {
      const amount = words.int, color = words.int >>> 0, pos = words.coord(), label = words.text
      if (isHeard(audience, player)) G.TheInGameUI!.addFloatingText(format(G.TheGameText!.fetch(label), amount), pos, color)
      return true
    }
    case LASER: {
      const laser = logic.findObjectByID(words.int), from = logic.findObjectByID(words.int), to = logic.findObjectByID(words.int), start = words.coord(), end = words.coord(), bone = words.text
      const draw = laser?.getDrawable()
      if (draw) laserOf(draw.getID())?.initLaser(from, to, start, end, bone)
      return true
    }
    case STREAM: {
      const stream = logic.findObjectByID(words.int), source = words.int, projectile = words.int, victim = words.int, pos = words.coord()
      const update = stream?.findUpdateModule(key_ProjectileStreamUpdate.key()) as ProjectileStreamUpdate | null | undefined
      update?.addProjectile(source, projectile, victim, pos)
      update?.cullFrontOfList()
      return true
    }
    case PARTICLES: {
      const who = logic.findObjectByID(words.int), frames = words.int, offset = words.coord(), template = G.TheParticleSystemManager!.findTemplate(words.text)
      const system = who && template ? G.TheParticleSystemManager!.createParticleSystem(template) : null
      if (!system) return true
      system.attachToObject(who)
      system.setPosition(offset)
      if (frames) system.setSystemLifetime(frames) // Or as long as it says itself
      return true
    }
    case LOOP: {
      const who = words.int, how = words.int, name = words.text, his = loopsOf(who), old = his.get(name)
      if (old !== undefined) G.TheAudio!.removeAudioEvent(old)
      his.delete(name)
      kept.get(who)?.delete(name)
      if (how === 0) return true
      const sound = AudioEventRTS.of_ObjectID(name, who)
      his.set(name, G.TheAudio!.addAudioEvent(sound))
      // Of many turrets the sound has a name and no file.
      if (how === 2 && sound.getAudioEventInfo()?.m_sounds.length) kept.set(who, (kept.get(who) ?? new Set()).add(name))
      return true
    }
    case ANIMATION: {
      const draw = logic.findObjectByID(words.int)?.getDrawable(), frames = words.int, isLoop = words.int !== 0
      if (isLoop) draw?.setAnimationLoopDuration(frames)
      else draw?.setAnimationCompletionTime(frames)
      return true
    }
    case ANIMATION_AT: {
      logic.findObjectByID(words.int)?.getDrawable()?.setAnimationFrame(words.int)
      return true
    }
    case FLASH: {
      const draw = logic.findObjectByID(words.int)?.getDrawable(), by = logic.findObjectByID(words.int), color = new RGBColor(1, 1, 1)
      if (!draw) return true
      if (by) {
        color.setFromInt(by.getIndicatorColor())
        draw.saturateRGB(color, G.TheWritableGlobalData!.m_selectionFlashSaturationFactor)
      }
      draw.flashAsSelected(color)
      const sound = G.TheAudio!.getMiscAudio()!.m_defectorTimerTickSound.clone()
      sound.setObjectID(draw.getObject()!.getID())
      G.TheAudio!.addAudioEvent(sound)
      return true
    }
    case UPLINK: {
      const thing = logic.findObjectByID(words.int), status = words.int as PUCStatus, laser = words.int as LaserStatus, scorch = words.int !== 0, at = words.coord()
      const cannon = thing?.findUpdateModule(key_ParticleUplinkCannonUpdate.key()) as ParticleUplinkCannonUpdate | null | undefined
      if (cannon) seeUplink(cannon, status, laser, scorch, at)
      return true
    }
    case HIDDEN: {
      const draw = logic.findObjectByID(words.int)?.getDrawable(), isHidden = words.int !== 0
      draw?.setDrawableHidden(isHidden)
      return true
    }
    case ONCE: {
      const who = words.int, name = words.text, his = loopsOf(who)
      if (!G.TheAudio!.isCurrentlyPlaying(his.get(name) ?? 0)) his.set(name, G.TheAudio!.addAudioEvent(AudioEventRTS.of_ObjectID(name, who)))
      return true
    }
    case GRID: {
      const thing = logic.findObjectByID(words.int), isOn = words.int !== 0, range = words.real, whole = words.real, frames = words.int
      const module = thing?.findUpdateModule(key_DynamicShroudClearingRangeUpdate.key()) as DynamicShroudClearingRangeUpdate | null | undefined
      if (!module) return true
      if (!isOn) module.killGridDecals()
      else {
        if (!module.m_decalsCreated) module.createGridDecals(module.getDynamicShroudClearingRangeUpdateModuleData().m_gridDecalTemplate, 100, thing!.getPosition()!)
        module.m_decalsCreated = true
        Object.assign(module, { m_currentClearingRange: range, m_nativeClearingRange: whole, m_totalFrames: frames, m_stateCountDown: 0 })
        module.animateGridDecals()
      }
      return true
    }
    case RADAR: {
      const event = words.int as RadarEventType, thing = logic.findObjectByID(words.int), pos = words.coord()
      if (!isHeard(audience, player)) return true
      if (event === RadarEventType.RADAR_EVENT_INFILTRATION) G.TheRadar!.tryInfiltrationEvent(thing)
      else if (event === RadarEventType.RADAR_EVENT_BATTLE_PLAN && thing) G.TheRadar!.createPlayerEvent(thing.getControllingPlayer(), pos, event)
      else if (event === RadarEventType.RADAR_EVENT_FAKE) G.TheRadar!.tryEvent(event, pos)
      else G.TheRadar!.createEvent(pos, event)
      return true
    }
  }
  return false
}

/** The twin of a particle cannon has the flares, beams and sounds of its own. */
function seeUplink(cannon: ParticleUplinkCannonUpdate, status: PUCStatus, laser: LaserStatus, scorch: boolean, at: Coord3D): void {
  cannon.setLogicalStatus(status)
  const beam = cannon.m_orbitToTargetBeamID, data = cannon.getParticleUplinkCannonUpdateModuleData()
  cannon.m_currentTargetPosition.set(at)
  if (laser !== cannon.m_laserStatus) {
    if (laser === LaserStatus.LASERSTATUS_BORN) {
      cannon.m_initialTargetPosition.set(at)
      cannon.createOrbitToTargetLaser(data.m_widthGrowFrames)
    } else if (laser === LaserStatus.LASERSTATUS_DECAYING) laserOf(beam)?.setDecayFrames(data.m_widthGrowFrames)
    else if (beam) {
      G.TheAudio!.removeAudioEvent(cannon.m_annihilationSound.getPlayingHandle())
      const drawable = G.TheGameClient!.findDrawableByID(beam)
      if (drawable) G.TheGameClient!.destroyDrawable(drawable)
      cannon.m_orbitToTargetBeamID = 0 as DrawableID
    }
    cannon.m_laserStatus = laser
  }
  const drawnBeam = G.TheGameClient!.findDrawableByID(cannon.m_orbitToTargetBeamID), beamUpdate = drawnBeam && aimBeam(drawnBeam, at)
  if (!beamUpdate) return
  if (scorch) {
    const radius = beamUpdate.getTemplateLaserRadius() * beamUpdate.getLaserRadiusUpdate().getWidthScale() * data.m_scorchMarkScalar
    G.TheGameClient!.addScorch(at, radius, GameClientRandomValue(Scorches.SCORCH_1, Scorches.SCORCH_4) as Scorches)
  }
}

/** A bridge that breaks, or is whole again, is drawn so here and on the radar, and here too no way leads over it. What becomes of those who stand on it Rust says. */
export function seeBridge(bridge: Thing): void {
  const state = bridge.getBodyModule()!.getDamageState()
  for (let it = G.TheTerrainLogic!.getFirstBridge(); it; it = it.getNext()) {
    const info = it.peekBridgeInfo(), before = info.curDamageState
    if (info.bridgeObjectID !== bridge.getID() || before === state) continue
    info.curDamageState = state
    if (before !== BodyDamageType.BODY_RUBBLE && state !== BodyDamageType.BODY_RUBBLE) continue
    G.TheAI!.pathfinder()!.changeBridgeState(it.getLayer(), before === BodyDamageType.BODY_RUBBLE)
    G.TheRadar!.queueTerrainRefresh()
  }
}

/** Of Object::attemptDamage: what it does for the eye, and the player who sits here hears that something harms what is his, unless it was a shot of his own. */
export function seeHit(victim: Thing | null, source: Thing | null, damageType: DamageType, amount: number, isOwn: boolean): void {
  const player = victim?.getControllingPlayer()
  if (!victim || !player || amount <= 0 || damageType === DamageType.DAMAGE_PENALTY || damageType === DamageType.DAMAGE_HEALING) return
  victim.getDrawable()?.noteHit(damageType, amount)
  noteAttack(player, source?.getControllingPlayer())
  // Whoever dies of it is off the radar before the original comes to this line.
  const isDead = victim.isDestroyed() || victim.getBodyModule()?.getHealth() === 0 // Who is gone at once keeps the health here that he had.
  if (player === G.ThePlayerList!.getLocalPlayer() && !isOwn && victim.friend_getRadarData() !== null && !isDead) G.TheRadar!.tryUnderAttackEvent(victim)
}
