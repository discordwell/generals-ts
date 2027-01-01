// What a map changes of the rules ends with its game.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { G, GlobalData, INILoadType, ThingFactory } from '../src/engine/all.ts'
import { standIn } from '../judge/stand-in.ts'

test('the weapon bonuses that the map.ini of a map changes are as before in the next game', () => {
  G.TheFileSystem = standIn<typeof G.TheFileSystem>({ openFile: () => null, doesFileExist: () => false })
  const files = G.TheWritableGlobalData = new GlobalData()
  const first = (): number[] => G.TheWritableGlobalData!.m_weaponBonusSet!.m_bonus[0]!.m_field
  const before = [...first()]
  files.newOverride()
  first()[0] = 3
  files.reset()
  assert.deepEqual(first(), before)
})

test('the ObjectReskin in the map.ini of a map goes with its game', () => {
  const factory = G.TheThingFactory = new ThingFactory()
  const tank = factory.newTemplate('Tank'), hulk = factory.newTemplate('Hulk')
  hulk.m_buildCost = 7
  const ini = standIn<Parameters<typeof ThingFactory.parseObjectDefinition>[0]>({ getLoadType: () => INILoadType.INI_LOAD_CREATE_OVERRIDES, initFromINI: () => {} })
  ThingFactory.parseObjectDefinition(ini, 'Tank', 'Hulk')
  ThingFactory.parseObjectDefinition(ini, 'New', 'Hulk')
  const costs = (): (number | undefined)[] => ['Tank', 'New'].map(name => factory.findTemplate(name, false)?.getFinalOverride().m_buildCost)
  assert.deepEqual(costs(), [7, 7])
  factory.reset()
  assert.deepEqual([costs(), factory.findTemplate('Tank', false) === tank], [[0, undefined], true])
})
