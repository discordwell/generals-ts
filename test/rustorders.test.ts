// With ?rust the orders of a player go over to the other engine, which has given its names other numbers (src/rust/line.ts).

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { G, GameMessage, GameMessage_Type } from '../src/engine/all.ts'
import { wordsOf } from '../src/rust/line.ts'

const player = { getPlayerIndex: () => 2 }
G.ThePlayerList = { getLocalPlayer: () => player } as unknown as typeof G.ThePlayerList
G.TheUpgradeCenter = { findUpgradeByKey: (key: number) => key === 2330 ? { getUpgradeName: () => 'Upgrade_Cannon' } : null } as unknown as typeof G.TheUpgradeCenter
G.TheScienceStore = { getInternalNameForScience: (key: number) => key === 31 ? 'SCIENCE_Barrage' : '' } as unknown as typeof G.TheScienceStore

const numbers = new Map([['UUpgrade_Cannon', 4977], ['SSCIENCE_Barrage', 34]])
function order(type: GameMessage_Type, ...integers: number[]): number[] {
  const msg = new GameMessage(type)
  for (const value of integers) msg.appendIntegerArgument(value)
  return wordsOf(msg, numbers)
}

test('an upgrade and a science are ordered by the number that they have in Rust', () => {
  assert.deepEqual(order(GameMessage_Type.MSG_QUEUE_UPGRADE, 700, 2330), [GameMessage_Type.MSG_QUEUE_UPGRADE, 2, 2, 700, 0, 0, 0, 4977, 0, 0, 0])
  assert.deepEqual(order(GameMessage_Type.MSG_CANCEL_UPGRADE, 2330), [GameMessage_Type.MSG_CANCEL_UPGRADE, 2, 1, 4977, 0, 0, 0])
  assert.deepEqual(order(GameMessage_Type.MSG_PURCHASE_SCIENCE, 31), [GameMessage_Type.MSG_PURCHASE_SCIENCE, 2, 1, 34, 0, 0, 0])
})

test('every other number goes over as it is, and so does a name that nobody knows', () => {
  assert.deepEqual(order(GameMessage_Type.MSG_CANCEL_UNIT_CREATE, 2330), [GameMessage_Type.MSG_CANCEL_UNIT_CREATE, 2, 1, 2330, 0, 0, 0])
  assert.deepEqual(order(GameMessage_Type.MSG_CANCEL_UPGRADE, 5), [GameMessage_Type.MSG_CANCEL_UPGRADE, 2, 1, 5, 0, 0, 0])
})
