// The clocks of superweapons at the edge of the screen: with ?rust they are there as soon as a building is done, and where there are more than places each line stands for all of a player and a kind.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { G, GameLogic, ManyTimers, Object as Thing, ObjectID, ObjectStatusTypes, ScienceType, SpecialPowerModule, type SpecialPowerTemplate, type SuperweaponInfo } from '../src/engine/all.ts'
import { showTimers } from '../src/rust/twins.ts'

const logic: GameLogic = Object.assign(Object.create(GameLogic.prototype), { m_objVector: [] })
G.TheGameLogic = logic
const power = { getRequiredScience: () => ScienceType.SCIENCE_INVALID, isSharedNSync: () => false } as unknown as SpecialPowerTemplate

function building(id: number, readyFrame: number, isBegun = false): { thing: Thing; shown: () => number } {
  let shown = 0
  const module = Object.assign(Object.create(SpecialPowerModule.prototype), { getSpecialPowerTemplate: () => power, addPublicTimer: () => { shown++ }, isReady: () => readyFrame <= 100, getReadyFrame: () => readyFrame })
  const thing: Thing = Object.assign(Object.create(Thing.prototype), {
    m_id: id, m_interfaces: { m_specialPower: [module] }, testStatus: (status: ObjectStatusTypes) => isBegun && status === ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION,
    getSpecialPowerModule: () => module, getControllingPlayer: () => null, isDisabled: () => false,
  })
  logic.addObjectToLookupTable(thing)
  return { thing, shown: () => shown }
}
const info = (id: number): SuperweaponInfo => ({ m_id: id as ObjectID, m_hiddenByScript: false, m_hiddenByScience: false, m_color: 7, getSpecialPowerTemplate: () => power }) as unknown as SuperweaponInfo

test('a superweapon that Rust has made shows its clock when it is done, and not while it is built', () => {
  const [done, begun] = [building(1, 0), building(2, 0, true)]
  showTimers(done.thing)
  showTimers(begun.thing)
  assert.deepEqual([done.shown(), begun.shown()], [1, 0])
})

test('more clocks than places: a line for each player and kind, whoever is ready first on top, and how many are left out', () => {
  const drawn: [string, number][] = []
  const string = (): object => {
    let text = ''
    return { setFont() {}, setText: (to: string) => { text = to }, getWidth: () => 0, draw: (_: number, y: number) => void drawn.push([text, y]) }
  }
  Object.assign(G, { TheDisplayStringManager: { newDisplayString: string, freeDisplayString() {} }, TheFontLibrary: { getFont: () => null }, TheGlobalLanguageData: { adjustFontSize: (size: number) => size }, TheGameText: { fetch: (label: string) => label } })
  const ids = Array.from({ length: 200 }, (_, i) => 10 + i)
  for (const id of ids) building(id, id === 150 ? 50 : 1000 + 30 * id)
  // Four players, ten kinds of five each
  const all = [0, 1, 2, 3].map(player => new Map(Array.from({ length: 10 }, (_, kind) => [`Kind${kind}`, ids.slice(50 * player + 5 * kind, 50 * player + 5 * kind + 5).map(info)] as const)))
  const timers = new ManyTimers(), font = { name: 'Arial', size: 10, isBold: false }
  assert.equal(timers.look(all, 200), false)
  assert.equal(timers.look(all, 20), true)
  timers.draw(0, 0, 10, 4, 100, font, font, 0)
  // Each line is two texts at one height.
  assert.deepEqual(drawn, [['GUI:Kind8 x5: ', 0], ['0:00', 0], ['GUI:Kind0 x5: ', 10], ['0:40', 10], ['GUI:Kind1 x5: ', 20], ['0:45', 20], ['... ', 30], ['+185', 30]])
})

test('who shows a match of another machine sees no clock either of a power that its owner may not use yet', () => {
  const all = [new Map([['Kind', [1, 2, 3].map(id => Object.assign(info(id), { m_hiddenByScience: id > 1 }))]])], timers = new ManyTimers()
  timers.look(all, 0, () => ({ isReady: () => false, getReadyFrame: () => 500 }) as never)
  assert.equal((timers as unknown as { timers: number }).timers, 1)
})
