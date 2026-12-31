import assert from 'node:assert/strict'
import { test } from 'node:test'
import { G, GameState } from '../src/engine/all.ts'
import { standIn } from '../judge/stand-in.ts'

const userData = 'C:\\Documents\\Data\\'
G.TheWritableGlobalData = standIn<typeof G.TheWritableGlobalData>({ getPath_UserData: () => userData })
G.TheMapCache = standIn<typeof G.TheMapCache>({ getMapDir: () => 'Maps', getUserMapDir: () => `${userData}Maps` })
const real = (path: string): string => new GameState().portableMapPathToRealMapPath(path)

test('a map is found in the folder that its portable path names', () => {
  assert.equal(real('Maps\\One\\One.map'), 'maps\\one\\one.map')
  assert.equal(real('UserData\\Maps\\One\\One.map'), 'c:\\documents\\data\\maps\\one\\one.map')
  assert.equal(real('Save\\One.map'), 'c:\\documents\\data\\save\\one.map')
})

test("a stranger's saved game cannot name a file outside of the folders for maps", () => {
  for (const path of ['Maps\\..\\One.map', 'UserData\\Maps\\..\\One.map', 'UserData\\Maps\\x\\../../../One.map', 'Save\\../One.map', 'Save\\..', 'C:\\One.map', '\\One\\One.map', '']) {
    assert.equal(real(path), '', path)
  }
})
