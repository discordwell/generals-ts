import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Coord3D, Locomotor, Locomotor_LocoFlag } from '../src/engine/all.ts'

// Found by a recording of the program that was sold. EA's C++, made by a compiler of today, lets such a tank drive on, so the comparison with it shows nothing.
test('a tank that stands exactly on its goal while it brakes slows down on a short way to the next one', () => {
  const tank = { getBodyModule: () => ({ getDamageState: () => 0 }), getPosition: () => new Coord3D(0, 0, 0), getUnitDirectionVector2D: () => new Coord3D(1, 0, 0) }
  const treads = Object.assign(Object.create(Locomotor.prototype) as Locomotor, { m_flags: 0, m_brakingFactor: 1, getMaxSpeedForCondition: () => 2, getMaxAcceleration: () => 1, getBraking: () => 1, rotateTowardsPosition: () => 0 })
  let speed = 0, force = 0
  const physics = { setTurning: () => {}, getForwardSpeed2D: () => speed, getMass: () => 1, applyMotiveForce: ({ x }: Coord3D) => void (force = x) }
  const drive = (distance: number, wanted: number): void => treads.moveTowardsPositionTreads(tank as never, physics as never, new Coord3D(distance, 0, 0), distance, wanted)

  treads.setFlag(Locomotor_LocoFlag.IS_BRAKING, true)
  drive(0, 1)
  assert.ok(Number.isNaN(treads.m_brakingFactor), 'a brake of 0 / 0')
  treads.setFlag(Locomotor_LocoFlag.IS_BRAKING, false)
  speed = 1
  drive(9, 0.5)
  assert.equal(force, -0.5)
})
