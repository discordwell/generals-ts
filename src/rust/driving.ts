// How a thing is seen to drive and to aim. The picture makes the turning of wheels and treads, the leaning of a vehicle and its dust of its physics, and asks its AI where its turrets look: neither has a turn in a twin.

import { Coord3D, Locomotor_LocoFlag, type LocomotorSetType, type Object as Thing, type PhysicsTurningType, WhichTurretType } from '../engine/all.ts'
import { INVALID_VEL_MAG } from './looks.ts'
import type { Words } from './words.ts'

const nowhere = new Coord3D()

export function readSpeed(words: Words, thing: Thing): void {
  const physics = thing.getPhysics()
  words.coord(physics?.m_vel ?? nowhere)
  if (physics) physics.m_velMag = INVALID_VEL_MAG
}
export function readAccel(words: Words, thing: Thing): void { words.coord(thing.getPhysics()?.m_prevAccel ?? nowhere) }

/** `turrets` in twins.rs */
export function readTurrets(words: Words, thing: Thing): void {
  const turrets = thing.getAIUpdateInterface()?.m_turretAI
  for (let at = 0; at < WhichTurretType.MAX_TURRETS; at++) {
    const angle = words.real, pitch = words.real, turret = turrets?.[at]
    if (turret) Object.assign(turret, { m_angle: angle, m_pitch: pitch })
  }
}

/** `drives` in twins.rs */
export function readDrives(words: Words, thing: Thing): void {
  const bits = words.int, over = words.int, overBefore = words.int, physics = thing.getPhysics(), ai = thing.getAIUpdateInterface()
  if (!physics || !ai) return
  physics.m_turning = ((bits & 3) - 1) as PhysicsTurningType
  physics.m_motiveForceExpires = bits & 4 ? 0xffffffff : 0
  physics.m_currentOverlap = over
  physics.m_previousOverlap = overBefore
  const set = ((bits >> 4) - 1) as LocomotorSetType
  if (set !== ai.getCurLocomotorSetType() && ai.chooseLocomotorSetExplicit(set)) ai.chooseGoodLocomotorFromCurrentSet()
  ai.getCurLocomotor()?.setFlag(Locomotor_LocoFlag.MOVING_BACKWARDS, (bits & 8) !== 0)
}
