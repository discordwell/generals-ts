// An order can arrive when what it was given to is gone. The original does nothing then, but makes its group of the chosen: whoever leaves the order out is no longer in step with it.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { G, GameMessage, GameMessage_Type, GUICommandType, KindOfType } from '../src/engine/all.ts'
import { isOrderHarmless } from '../src/engine/networkorders.ts'

const objectOf = (owner: unknown, kind?: KindOfType): unknown => ({ getControllingPlayer: () => owner, isKindOf: (asked: KindOfType) => asked === kind })
let chosen: unknown[] = []
const player = { getPlayerIndex: () => 2, getCurrentSelection: () => ({ getLiveObjects: () => chosen }) }
const objects = new Map([[7, objectOf(player)], [8, objectOf({})]])
G.ThePlayerList = { getNthPlayer: () => player, getLocalPlayer: () => player } as unknown as typeof G.ThePlayerList
G.TheGameLogic = { findObjectByID: (id: number) => objects.get(id) ?? null } as unknown as typeof G.TheGameLogic
G.TheThingFactory = { findByTemplateID: () => null } as unknown as typeof G.TheThingFactory
G.TheBuildAssistant = { isLineBuildTemplate: () => false } as unknown as typeof G.TheBuildAssistant
G.TheNameKeyGenerator = { nameToKey: () => 1 } as unknown as typeof G.TheNameKeyGenerator
G.TheControlBar = { findCommandSet: (name: string) => name === '' ? null : { getCommandButton: () => ({ getCommandType: () => name === 'sells' ? GUICommandType.GUI_COMMAND_SELL : GUICommandType.GUI_COMMAND_STOP }) } } as unknown as typeof G.TheControlBar

function rallyOf(building: number): boolean {
  const msg = new GameMessage(GameMessage_Type.MSG_SET_RALLY_POINT)
  msg.appendObjectIDArgument(building)
  return isOrderHarmless(msg)
}
function buildsWith(...units: unknown[]): boolean {
  chosen = units
  const msg = new GameMessage(GameMessage_Type.MSG_DOZER_CONSTRUCT)
  msg.appendIntegerArgument(1)
  return isOrderHarmless(msg)
}

test('a rally point for a building that has been destroyed since passes, one for the building of somebody else does not', () => {
  assert.equal(rallyOf(9), true)
  assert.equal(rallyOf(7), true)
  assert.equal(rallyOf(8), false)
})

test('an order to build passes when the dozer has died since, but not for a unit that is no dozer', () => {
  assert.equal(buildsWith(), true)
  assert.equal(buildsWith(objectOf(player, KindOfType.KINDOF_DOZER)), true)
  assert.equal(buildsWith(objectOf(player, KindOfType.KINDOF_INFANTRY)), false)
})

test('a supply drop zone can be sold: its button stands in the window of the timer and not in a command set', () => {
  const sells = (commands: string, hasTimer: boolean, kind?: KindOfType): boolean => {
    chosen = [{ ...objectOf(player, kind) as object, getCommandSetString: () => commands, findUpdateModule: () => hasTimer ? {} : null, testScriptStatusBit: () => false }]
    return isOrderHarmless(new GameMessage(GameMessage_Type.MSG_SELL))
  }
  assert.equal(sells('', true, KindOfType.KINDOF_FS_TECHNOLOGY), true)
  assert.equal(sells('', true, KindOfType.KINDOF_TECH_BUILDING), false)
  assert.equal(sells('sells', false), true)
  assert.equal(sells('stops', false), false)
  assert.equal(sells('', false), false)
})
