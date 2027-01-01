// What the engine in Rust says of how things end, for the eye (`kind` from 30 on in rust/engine/src/twins.rs): what burns and smokes on them, how far a collapsing building has sunk, burnt ground, and their colour.
import { type Coord3D, G, type GameLogic, type ParticleSystemID, PLAYERMASK_ALL, Scorches, type TintStatus, Vector3 } from '../engine/all.ts'

interface Words { readonly int: number; readonly real: number; readonly text: string; coord(into?: Coord3D): Coord3D }

const SMOKE = 30, SMOKE_ENDS = 31, SCORCH = 32, TINT = 33, OFFSET = 34, DESELECTED = 35

/** The particle systems of each thing by its number, each by a number of its own */
const smokes = new Map<number, Map<number, ParticleSystemID>>()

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
