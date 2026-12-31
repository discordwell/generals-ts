import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Coord3D, G, Path, PathfindLayerEnum, type PlayerList, type ScriptEngine, Team } from '../src/engine/all.ts'

const pathOf = (...xs: number[]): Path => {
  const path = Path.newInstance()
  for (const x of xs) {
    const pos = new Coord3D()
    pos.x = x
    path.appendNode(pos, PathfindLayerEnum.LAYER_GROUND)
  }
  return path
}

// Pathfinder::moveAllies walks a path from its end while the units that it sends away can delete that path and make new ones.
test('a deleted path can be read until the next one takes its memory, the last node first', () => {
  const path = pathOf(1, 2, 3)
  const last = path.getLastNode()!
  path.destroy()
  assert.equal(last.getPrevious()!.getPosition().x, 2)

  const next = pathOf(7, 8)
  assert.equal(next, path)
  assert.equal(next.getFirstNode(), last)
  assert.equal(last.getPosition().x, 7)
  assert.equal(last.getPrevious(), null)
  assert.equal(last.getNext()!.getPosition().x, 8)
  next.destroy()
})

// A turret goes on aiming when the team of its victim is deleted and the victim gets into a new team in the same frame.
test('a new team lies where the last deleted one lay', () => {
  G.TheScriptEngine = { notifyOfTeamDestruction() {} } as unknown as ScriptEngine
  G.ThePlayerList = { getPlayerCount: () => 0 } as unknown as PlayerList
  const [first, second] = [new Team(null, 1), new Team(null, 2)]
  assert.notEqual(first.m_address, second.m_address)
  first.destroy()
  second.destroy()
  assert.equal(new Team(null, 3).m_address, second.m_address)
  assert.equal(new Team(null, 4).m_address, first.m_address)
})
