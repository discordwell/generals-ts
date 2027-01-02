// With ?rust the page is told of whoever is out of sight only now and then (src/rust/eyes.ts, rust/engine/src/eyes.rs).

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ASLEEP, Coord3D, Crate, Drawable, DrawableTable, G, GameClient, KindOfType, Large, type Object as Thing, ObjectStatusTypes, REMEMBERED, Region3D } from '../src/engine/all.ts'
import { IN_SIGHT } from '../src/engine/drawabletable.ts'
import { Eyes } from '../src/rust/eyes.ts'
import { seeStatus, shimmer } from '../src/rust/small.ts'

/** A camera that stands at x and sees 400 by 300 before it. */
const view = { x: 1000, getCameraLock: () => 77, get3DCameraPosition: () => ({ x: view.x, y: 900, z: 300 }), getScreenCornerWorldPointsAtZ(...corners: Coord3D[]) {
  ;[[-200, 1300], [200, 1300], [200, 1000], [-200, 1000]].forEach(([x, y], at) => corners[at]!.set_Real_Real_Real(view.x + x!, y!, 0))
} }
function setUp(isMission = false): void {
  G.TheTacticalView = view as unknown as typeof G.TheTacticalView
  G.TheWritableGlobalData = { m_headless: false } as unknown as typeof G.TheWritableGlobalData
  G.TheInGameUI = { getAllSelectedDrawables: () => [{ getObject: () => ({ getID: () => 12 }) }], getMousedOverDrawableID: () => 0 } as unknown as typeof G.TheInGameUI
  G.TheGameClient = { findDrawableByID: () => null, m_table: new DrawableTable() } as unknown as typeof G.TheGameClient
  G.TheGameLogic = { isInSinglePlayerGame: () => isMission } as unknown as typeof G.TheGameLogic
  Large.on = true
  view.x = 1000
}

test('Rust hears of a box around what the camera sees and around the camera, and who is chosen or followed', () => {
  setUp()
  const words = new Eyes().tell(false), view = new DataView(words.buffer, words.byteOffset, words.byteLength)
  const box = [0, 4, 8, 12].map(at => view.getFloat32(at, true))
  assert.ok(box[0]! < 800 && box[1]! < 900 && box[2]! > 1200 && box[3]! > 1300, String(box))
  // 2: units of the others that nobody sees have no twin, but in a mission, whose scripts speak of them.
  assert.deepEqual([view.getInt32(16, true), view.getInt32(20, true), view.getInt32(24, true), words.length], [2, 12, 77, 28])
  setUp(true)
  const inMission = new Eyes().tell(true)
  assert.equal(new DataView(inMission.buffer, inMission.byteOffset).getInt32(16, true), 1)
})

test('a camera that has gone elsewhere since the last frame looks beyond what was told, one that has moved a little does not', () => {
  setUp()
  const eyes = new Eyes()
  assert.equal(eyes.isBeyond, false) // Nothing was told yet, so nobody sleeps.
  eyes.tell(false)
  view.x += 40
  assert.equal(eyes.isBeyond, false)
  view.x += 500
  assert.equal(eyes.isBeyond, true)
})

test('by the rules Original nobody sleeps', () => {
  setUp()
  Large.on = false
  assert.equal(new Eyes().tell(false).length, 0)
  Large.on = true
})

test('the client passes by whoever sleeps, and asks a building now and then whether it is still seen', () => {
  setUp()
  const table = G.TheGameClient!.m_table, done: string[] = []
  const draw = (name: string, isBuilding: boolean): Drawable => {
    const it: Drawable = Object.assign(Object.create(Drawable.prototype), { isKindOf: (kind: KindOfType) => isBuilding && kind === KindOfType.KINDOF_IMMOBILE, updateDrawable: () => done.push(name), updateShroud: () => done.push(`${name}?`), getDrawModulesNonDirty: () => [] })
    it.m_row = table.add(it)
    return it
  }
  const [tank, house] = [draw('tank', false), draw('house', true)]
  tank.setAsleep(true)
  house.setAsleep(true)
  assert.deepEqual([table.asleep[tank.m_row], table.asleep[house.m_row]], [ASLEEP, REMEMBERED])
  const client = { m_table: table, m_frame: 0 } as GameClient
  const round = (): void => GameClient.prototype.updateDrawables.call(client, 0)
  for (; client.m_frame < 8; client.m_frame++) round()
  assert.deepEqual(done, ['house?'])
  tank.setAsleep(false)
  done.length = 0
  round()
  assert.ok(done.includes('tank') && done.includes('tank?'))
})

test('whom the engine in Rust draws is still there for whoever asks who is in the picture: his health bar and the signs of his rank are drawn here', () => {
  setUp()
  const table = G.TheGameClient!.m_table, all = ['drawn here', 'drawn by Rust', 'asleep'].map((name, at) => {
    const it: Drawable = Object.assign(Object.create(Drawable.prototype), { name, isKindOf: () => false, getDrawModulesNonDirty: () => [] })
    it.m_row = table.add(it)
    table.move(it.m_row, new Coord3D(10 * at, 0, 0))
    return it
  })
  all[1]!.setLent(true)
  all[2]!.setAsleep(true)
  const region = new Region3D(), found: unknown[] = []
  region.lo.set_Real_Real_Real(-100, -100, -100)
  region.hi.set_Real_Real_Real(100, 100, 100)
  GameClient.prototype.iterateDrawablesInRegion.call({ m_table: table } as GameClient, region, draw => void found.push((draw as unknown as { name: string }).name), null)
  assert.deepEqual(found, ['drawn by Rust', 'drawn here'])
})

// Who is hidden and stands still was asked in each fourth frame only how he looks: his shimmer went in steps.
test('a hidden building that Rust draws shimmers in each picture, and one that only stands there is left alone', () => {
  setUp()
  G.ThePlayerList = { getLocalPlayer: () => ({}) } as unknown as typeof G.ThePlayerList
  const table = G.TheGameClient!.m_table, asked: string[] = [], { lender } = Crate
  const [hidden, plain] = ['hidden', 'plain'].map(name => {
    const it: Drawable = Object.assign(Object.create(Drawable.prototype), { name, isKindOf: () => false, getDrawModulesNonDirty: () => [], setStealthLook() {}, updateShroud() {}, updateDrawable() {} })
    it.m_row = table.add(it)
    it.setLent(true, true)
    table.shown[it.m_row] = IN_SIGHT
    return it
  }) as [Drawable, Drawable]
  Crate.lender = { goesOn: (draw: Drawable) => {
    asked.push((draw as unknown as { name: string }).name)
    table.touched[draw.m_row] = 0
    return true
  } } as unknown as typeof Crate.lender
  seeStatus({ getDrawable: () => hidden, getStealth: () => ({ calcStealthedStatusForPlayer: () => 0 }), testStatus: (status: ObjectStatusTypes) => status === ObjectStatusTypes.OBJECT_STATUS_STEALTHED, isKindOf: () => false, getBehaviorModules: () => [], isDestroyed: () => false, getID: () => 5 } as unknown as Thing)
  const client = { m_table: table, m_frame: 0 } as GameClient
  for (; client.m_frame < 8; client.m_frame++) {
    shimmer(client.m_frame)
    GameClient.prototype.updateDrawables.call(client, 0)
  }
  Crate.lender = lender
  const times = (name: string): number => asked.filter(it => it === name).length
  assert.ok(times('hidden') >= 8 && times('plain') < 5, `${times('hidden')} and ${times('plain')}`)
  assert.equal(plain.isLent(), true)
})
