// What the engine in Rust says of how things end, for the eye (`kind` from 30 on in rust/engine/src/twins.rs): what burns and smokes on them, how far a collapsing building has sunk, burnt ground, and their colour.
import { type Coord3D, type FirestormDynamicGeometryInfoUpdate, type FloatUpdate, G, type GameLogic, KindOfType, type Object as Thing, type ParticleSystemID, PLAYERMASK_ALL, Scorches, SlowDeathBehavior, type ShadowType, StaticNameKey, type TintStatus, Vector3 } from '../engine/all.ts'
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
      endSmokes(who, slot, slot + 1)
      const system = thing && template ? manager.createParticleSystem(template) : null
      if (!system) return true
      const storm = thing!.findUpdateModule(key_Firestorm.key()) as FirestormDynamicGeometryInfoUpdate | null
      if (storm) {
        // Its thing is gone long before the last flame.
        pos.add(thing!.getPosition()!)
        system.setPosition(pos)
        storm.light(slot, system.getSystemID())
        storms.add(storm)
        return true
      }
      system.setPosition(pos)
      system.attachToObject(thing)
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
