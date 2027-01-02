// What the engine in Rust says of how things end, for the eye (`kind` from 30 on in rust/engine/src/twins.rs): what burns and smokes on them, how far a collapsing building has sunk, burnt ground, and their colour.
import { ActiveBody, Coord3D, type FirestormDynamicGeometryInfoUpdate, type FloatUpdate, G, type GameLogic, KindOfType, type Object as Thing, type ParticleSystem, type ParticleSystemID, type ParticleSystemTemplate, PLAYERMASK_ALL, Scorches, SlowDeathBehavior, type ShadowType, StaticNameKey, type TintStatus, Vector3 } from '../engine/all.ts'
import { ofThisGame } from './thisgame.ts'

interface Words { readonly int: number; readonly real: number; readonly text: string; coord(into?: Coord3D): Coord3D }

const SMOKE = 30, SMOKE_ENDS = 31, SCORCH = 32, TINT = 33, OFFSET = 34, DESELECTED = 35, DEBRIS = 36, FADE = 37

const key_FloatUpdate = new StaticNameKey('FloatUpdate')
const swimming = ofThisGame(new Set<FloatUpdate>())

/** Once for each thing: if it swims it sways in the waves. */
export function seeWhetherItSwims(thing: Thing): void {
  const update = thing.findUpdateModule(key_FloatUpdate.key()) as FloatUpdate | null
  if (update) swimming.add(update)
}
const key_Firestorm = new StaticNameKey('FirestormDynamicGeometryInfoUpdate')
/** The storms of fire that somebody has seen begin */
const storms = ofThisGame(new Set<FirestormDynamicGeometryInfoUpdate>())

/** Once for each of the logic's steps */
export function sway(): void {
  for (const storm of storms) {
    if (storm.getObject()!.isDestroyed()) storms.delete(storm)
    else storm.grow()
  }
  for (const update of swimming) {
    if (update.getObject()!.isDestroyed()) swimming.delete(update)
    else update.sway()
  }
}

/** He has died. A soldier who sinks into the ground then has no shadow any more, or it would float above him. */
export function seeWhetherHeSinks(who: Thing): void {
  const sinks = who.isKindOf(KindOfType.KINDOF_INFANTRY) && who.getBehaviorModules().some(module => module instanceof SlowDeathBehavior && module.getSlowDeathBehaviorModuleData().m_sinkRate > 0)
  if (sinks) who.getDrawable()?.setShadowsEnabled(false)
}

/** The particle systems of each thing by its number, each by a number of its own */
const smokes = ofThisGame(new Map<number, Map<number, ParticleSystemID>>())

/** Of a game that was just loaded: its file has the systems, and nobody has said yet which of them belongs to what. */
const loaded = ofThisGame(new Set<ParticleSystem>())
export function knowLoadedSmokes(): void {
  for (const system of G.TheParticleSystemManager!.getSystems()) {
    const body = G.TheGameLogic!.findObjectByID(system.getAttachedObject())?.getBodyModule()
    if (body instanceof ActiveBody && body.hasLost(system)) body.keepParticleSystem(system)
    else loaded.add(system)
  }
}
/** Rust says all that smokes once more behind loading. Where it smokes already it goes on, and ends when Rust says so. */
function takeLoaded(who: number, template: ParticleSystemTemplate, place: Coord3D | null): ParticleSystem | null {
  for (const system of loaded) {
    // Whom nobody has seen yet Rust names when he comes into sight, and by then it may have ended.
    const isOver = G.TheParticleSystemManager!.findParticleSystem(system.getSystemID()) !== system
    if (!isOver && (system.getTemplate() !== template || (place === null ? system.getAttachedObject() !== who : system.getAttachedObject() !== 0 || !isNear(system, place)))) continue
    loaded.delete(system)
    if (!isOver) return system
  }
  return null
}
function isNear(system: ParticleSystem, place: Coord3D): boolean {
  const pos = new Coord3D()
  system.getPosition(pos)
  return Math.hypot(pos.x - place.x, pos.y - place.y) < 1
}
function endSmokes(who: number, from: number, to: number): void {
  const systems = smokes.get(who)
  for (const [slot, id] of systems ?? []) {
    if (slot < from || slot >= to) continue
    G.TheParticleSystemManager!.destroyParticleSystemByID(id)
    systems!.delete(slot)
  }
}
/** It is gone. What is on it ends with it by itself. */
export const forgetSmokes = (who: number): boolean => smokes.delete(who)

/** False: it is of no kind that is known here. */
export function readDying(kind: number, words: Words, logic: GameLogic): boolean {
  switch (kind) {
    case SMOKE: {
      const who = words.int, slot = words.int, pos = words.coord(), manager = G.TheParticleSystemManager!, template = manager.findTemplate(words.text), thing = logic.findObjectByID(who)
      // Said once more, as when the state of another machine has come: what smokes until something ends it goes on.
      const id = smokes.get(who)?.get(slot), now = id === undefined ? null : manager.findParticleSystem(id)
      if (now?.m_isForever && now.getTemplate() === template) return true
      endSmokes(who, slot, slot + 1)
      if (!thing || !template) return true
      const storm = thing.findUpdateModule(key_Firestorm.key()) as FirestormDynamicGeometryInfoUpdate | null
      // The flames of a storm stand by themselves: its thing is gone long before the last of them.
      if (storm) pos.add(thing.getPosition()!)
      const old = takeLoaded(who, template, storm && pos), system = old ?? manager.createParticleSystem(template)
      if (!system) return true
      if (storm) {
        system.setPosition(pos)
        storm.light(slot, system.getSystemID())
        storms.add(storm)
        return true
      }
      if (!old) {
        system.setPosition(pos)
        system.attachToObject(thing)
      }
      if (!smokes.has(who)) smokes.set(who, new Map())
      smokes.get(who)!.set(slot, system.getSystemID())
      return true
    }
    case SMOKE_ENDS: {
      const who = words.int, from = words.int, to = words.int >>> 0
      endSmokes(who, from, to)
      return true
    }
    case SCORCH: {
      const pos = words.coord(), size = words.real
      G.TheGameClient!.addScorch(pos, size, Scorches.SCORCH_1)
      return true
    }
    case TINT: {
      const draw = logic.findObjectByID(words.int)?.getDrawable(), tint = words.int as TintStatus
      if (words.int === 1) draw?.setTintStatus(tint)
      else draw?.clearTintStatus(tint)
      return true
    }
    case DEBRIS: {
      const thing = logic.findObjectByID(words.int), isColored = words.int !== 0, shadow = words.int as ShadowType, model = words.text, [first, flying, last] = [words.text, words.text, words.text], effect = G.TheFXListStore!.findFXList(words.text)
      for (const module of thing?.getDrawable()?.getDrawModules() ?? []) {
        const debris = module.getDebrisDrawInterface()
        debris?.setModelName(model, isColored ? thing!.getIndicatorColor() : 0, shadow)
        if (first + flying + last !== '') debris?.setAnimNames(first, flying, last, effect)
      }
      return true
    }
    case FADE: {
      const draw = logic.findObjectByID(words.int)?.getDrawable(), frames = words.int, isIn = words.int !== 0
      if (isIn) draw?.fadeIn(frames)
      else draw?.fadeOut(frames)
      return true
    }
    case DESELECTED: {
      logic.deselectObject(logic.findObjectByID(words.int), PLAYERMASK_ALL, true)
      return true
    }
    case OFFSET: {
      const draw = logic.findObjectByID(words.int)?.getDrawable(), { x, y, z } = words.coord()
      if (!draw) return true
      const instance = draw.getInstanceMatrix().clone()
      instance.Set_Translation(new Vector3(x, y, z))
      draw.setInstanceMatrix(instance)
      return true
    }
  }
  return false
}
