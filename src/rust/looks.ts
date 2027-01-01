// What the modules of a thing keep for the picture of their own machine.

import { BoneFXUpdate, type GameLogic, type Object as GameObject, ParticleUplinkCannonUpdate } from '../engine/all.ts'

/** What modules keep of the picture alone, and what differs from machine to machine: numbers of particles, random numbers of the client, and a speed that is worked out when somebody asks for it, which the picture does too. */
const LOOKS = /^m_(particleSystems|\w*[sS]ystemIDs?|exhaustID|shapeEffects|pulsePhase|nextBurstFrame|velMag)$/

/** Of PhysicsBehavior: whoever asks works it out. */
export const INVALID_VEL_MAG = -1

function blank(value: unknown): unknown {
  if (typeof value === 'number') return 0
  // Rows of a table may lie in one buffer.
  if (value instanceof Int32Array || value instanceof Uint32Array) return new Int32Array(new ArrayBuffer(value.buffer.byteLength), value.byteOffset, value.length)
  return Array.isArray(value) ? value.map(blank) : null
}

export function* allThings(logic: GameLogic): Generator<GameObject> {
  for (let thing = logic.getFirstObject(); thing; thing = thing.getNextObject()) yield thing
}

/** So that what is written of these things meanwhile is the same on all machines. */
export function withoutLooks(objects: Iterable<GameObject>, then: () => void): void {
  const kept: [module: object, looks: object][] = []
  for (const object of objects) for (const module of object.getBehaviorModules()) {
    const looks = Object.fromEntries(Object.entries(module).filter(([name]) => LOOKS.test(name)))
    kept.push([module, looks])
    Object.assign(module, Object.fromEntries(Object.entries(looks).map(([name, value]) => [name, name === 'm_velMag' ? INVALID_VEL_MAG : blank(value)])))
    if (module instanceof BoneFXUpdate) module.m_particleSystemIDs = []
    else if (module instanceof ParticleUplinkCannonUpdate) {
      const { m_laserBeamIDs } = module
      kept.push([module, { m_laserBeamIDs }])
      module.m_laserBeamIDs = m_laserBeamIDs.map(id => (id ? 1 : 0))
    }
  }
  try {
    then()
  } finally {
    for (const [module, looks] of kept) Object.assign(module, looks)
  }
}
