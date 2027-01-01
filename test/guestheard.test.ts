// What a guest's page makes out of a letter for the eye is read by the same function as the words of the Rust engine (src/guest/heard.ts, src/rust/small.ts): so both have to have the same form.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { G, type GameLogic, type Object as Thing } from '../src/engine/all.ts'
import { type Scene, sayHeard } from '../src/guest/heard.ts'
import { Out } from '../src/guest/out.ts'
import { seeSmall } from '../src/rust/small.ts'
import { Words } from '../src/rust/words.ts'
import { KIND } from '../src/seen/kinds.ts'

const HOUSE = 7

test('the guns at the windows of a house stand where the letter says, and go when they are no longer in it', () => {
  const guns: { at: number[]; angle: number; fires: boolean }[] = [], gone: unknown[] = []
  const house = { getDrawable: () => null } as unknown as Thing, logic = { findObjectByID: (id: number) => (id === HOUSE ? house : null) } as unknown as GameLogic
  Object.assign(G, {
    TheTerrainLogic: { getGroundHeight: () => 0 }, TheGameClient: { destroyDrawable: (gun: unknown) => void gone.push(gun) },
    TheThingFactory: {
      findTemplate: () => ({}),
      newDrawable: () => {
        const gun = { at: [] as number[], angle: 0, fires: false }
        guns.push(gun)
        return Object.assign(gun, { setPosition: ({ x, y, z }: { x: number; y: number; z: number }) => (gun.at = [x, y, z]), setOrientation: (angle: number) => (gun.angle = angle), setModelConditionState: () => (gun.fires = true), clearModelConditionState: () => (gun.fires = false) })
      },
    },
  })
  const scene = { idOf: (name: number) => (name === 3 ? HOUSE : 0), placeOf: () => ({ x: 100, y: 200, z: 10 }), text: () => '', weaponOf: () => 0, onSuperweapon() {} } satisfies Scene
  const show = (more: number[]): void => {
    const out = new Out()
    assert.ok(sayHeard({ kind: KIND.GUNS, number: 0, things: [3], x: 0, y: 0, high: 0, end: null, more, serial: 0 } as never, out, scene))
    const words = new Words(out.buffer, 0, out.length), kind = words.int
    words.int // for whom
    words.int
    assert.ok(seeSmall(kind, true, words, logic))
    assert.ok(words.isAtEnd)
  }
  show([2, 1, 512, 64, -128, 320, 5, 0, 0, 0, 0, 64])
  assert.deepEqual(guns.map(({ at, angle, fires }) => ({ at, angle, fires })), [{ at: [101, 198, 15], angle: 0.5, fires: true }, { at: [100, 200, 11], angle: 0, fires: false }])
  show([5, 1, 0, 0, 0, 64])
  assert.deepEqual(gone, [guns[0]])
  assert.ok(guns[1]!.fires)
  // Of a house that nobody has told him of the host says nobody.
  assert.equal(sayHeard({ kind: KIND.GUNS, number: 0, things: [-1], x: 0, y: 0, high: 0, end: null, more: [1, 0, 0, 0, 0, 0], serial: 0 } as never, new Out(), { ...scene, placeOf: () => null }), false)
})
