/**
 * The flight, the fall and the bounce of 200 things in states by chance, 200 frames each: PhysicsBehavior.update in both engines, compared bit by bit. It needs no files of the game.
 *
 *   node judge/rustphysics.ts
 */
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { Coord3D, Matrix3D, PhysicsBehavior, Thing } from '../src/engine/all.ts'
import { G } from '../src/engine/globals.ts'

const THINGS = 200, FRAMES = 200, fround = Math.fround
let state = 1
function random(lo: number, hi: number): number {
  const mix = (h: number, by: number) => Math.imul(h ^ (h >>> 16), by)
  state = mix(mix((state + 0x9e3779b9) | 0, 0x85ebca6b), 0xc2b2ae35) >>> 0
  return fround(lo + (hi - lo) * (state / 4294967296))
}
const ground = (x: number) => fround(x * fround(0.05))
Object.assign(G, {
  TheWritableGlobalData: { m_gravity: fround(-0.1), m_groundStiffness: 0.5 },
  TheGameLogic: { getFrame: () => 1, destroyObject() {}, friend_awakenUpdateModule() {} },
  TheTerrainLogic: { getGroundHeight: ground, getLayerHeight: ground },
})
/** An object that is only its place. All else that is asked of it says no. */
const answers: Record<string, () => unknown> = { getStatusBits: () => ({ test: () => false }), getLayer: () => 1, getID: () => 1, getContain: () => null, getAI: () => null }
for (const no of ['isKindOf', 'testStatus', 'isDisabledByType', 'isEffectivelyDead']) answers[no] = () => false
for (const deed of ['reactToTransformChange', 'attemptDamage', 'onCollide', 'kill', 'clearDisabled', 'setDisabled', 'clearModelConditionState', 'setModelConditionState']) answers[deed] = () => undefined

const words: number[] = [], bits = new DataView(new ArrayBuffer(4))
const put = (...values: number[]) => { for (const x of values) { bits.setFloat32(0, x); words.push(bits.getUint32(0)) } }
for (let n = 0; n < THINGS; n++) {
  const thing = Object.assign(Reflect.construct(Thing, [null]), answers)
  const data = { m_mass: random(1, 50), m_forwardFriction: random(0, 0.3), m_lateralFriction: random(0, 0.3), m_aerodynamicFriction: random(0, 0.05), m_centerOfMassOffset: n % 3 - 1, m_killWhenRestingOnGround: false,
    m_minFallSpeedForDamage: 0, m_fallHeightDamageFactor: 1, m_pitchRollYawFactor: 2 }
  const it = Object.assign(Object.create(PhysicsBehavior.prototype), {
    m_yawRate: random(-0.1, 0.1), m_rollRate: random(-0.1, 0.1), m_pitchRate: random(-0.1, 0.1), m_accel: new Coord3D(), m_prevAccel: new Coord3D(), m_vel: new Coord3D(random(-3, 3), random(-3, 3), random(-1, 4)),
    m_flags: (n % 2 === 0 ? 2 : 0) | 0x80, m_mass: data.m_mass, m_currentOverlap: 0, m_previousOverlap: 0, m_motiveForceExpires: 0, m_extraFriction: 0, m_velMag: 0, m_originalAllowBounce: false, m_pui: null, m_bounceSound: null,
    getObject: () => thing, getPhysicsBehaviorModuleData: () => data, getModuleData: () => data, setWakeFrame() {},
  })
  const start = new Matrix3D()
  start.Make_Identity(); start.Translate(random(-100, 100), random(-100, 100), random(0, 40)); start.Rotate_Z(random(-3, 3))
  thing.setTransformMatrix(start)
  put(data.m_mass, data.m_forwardFriction, data.m_lateralFriction, data.m_aerodynamicFriction, data.m_centerOfMassOffset, it.m_yawRate, it.m_rollRate, it.m_pitchRate, it.m_vel.x, it.m_vel.y, it.m_vel.z, ...start.Row)
  for (let i = 0; i < FRAMES; i++) {
    const sleep = it.update()
    put(...thing.m_transform.Row, it.m_vel.x, it.m_vel.y, it.m_vel.z, it.m_accel.x, it.m_accel.y, it.m_accel.z, it.m_yawRate, it.m_rollRate, it.m_pitchRate)
    words.push(it.m_flags >>> 0, sleep >>> 0)
  }
}
const out = mkdtempSync(join(tmpdir(), 'rustphysics-'))
try {
  writeFileSync(join(out, 'words'), Uint32Array.from(words))
  execFileSync(resolve(import.meta.dirname, '../rust/x'), ['test', 'logic', '--', 'physics_as', '--nocapture'], { stdio: 'inherit', env: { ...process.env, PHYSICS: join(out, 'words') } })
} finally {
  rmSync(out, { recursive: true })
}
