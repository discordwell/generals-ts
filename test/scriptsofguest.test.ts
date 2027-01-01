import assert from 'node:assert/strict'
import { test } from 'node:test'
import { G, type SidesList } from '../src/engine/all.ts'
import { PageOfScripts } from '../src/rust/scripts.ts'

test('a script that only the machine of the match has does not end the page of a guest', () => {
  // He has the map's sides, and none of the scripts that a computer brings when it takes somebody's place.
  G.TheSidesList = { getNumSides: () => 2, getSideInfo: () => ({ getScriptList: () => null }) } as unknown as SidesList
  const scripts = new PageOfScripts()
  for (const number of [0, 417]) assert.doesNotThrow(() => scripts.do(number, false, 0, 0, 0, 0, 3))
})
