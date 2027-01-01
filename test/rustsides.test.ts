// With ?rust only Rust says whose a thing is, and a new border of the map leaves the page's eyes open (src/rust/twins.ts, src/rust/logic.ts).

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { G, GameLogic, GarrisonContain, Object as Thing, ObjectStatusMaskType, type PartitionManager, type Team } from '../src/engine/all.ts'
import { RustLogic } from '../src/rust/logic.ts'
import { beTwin, putEarly, readThing, teamOf } from '../src/rust/twins.ts'
import { Words } from '../src/rust/words.ts'

function thing(id: number): Thing {
  const it: Thing = Object.assign(Object.create(Thing.prototype), { m_id: id, m_status: new ObjectStatusMaskType(), getBehaviorModules: () => [], m_behaviors: [], getAIUpdateInterface: () => null, isKindOf: () => false, hasAnySpecialPower: () => false })
  logic.addObjectToLookupTable(it)
  return it
}
const logic: GameLogic = Object.assign(Object.create(GameLogic.prototype), { m_objVector: [], m_objectsToDestroy: [] })
G.TheGameLogic = logic
G.ThePlayerList = { getNthPlayer: () => null } as unknown as typeof G.ThePlayerList

test('whose a building is says Rust, and not the men who leave it', () => {
  const [town, enemy] = ['town', 'enemy'].map(name => ({ name, m_address: { m_team: null } })) as unknown as [Team, Team]
  G.TheTeamFactory = { findTeamByID: (id: number) => id === 1 ? town : enemy, findTeamPrototypeByID: () => null } as unknown as typeof G.TheTeamFactory
  const tower = thing(30), TEAM = 64, kinds = { templates: [], weapons: [], upgrades: [], ofLost: () => null }
  Object.assign(tower, { m_team: town, getTeam: () => tower.m_team, setTeam: undefined })
  const inside = Object.assign(Object.create(GarrisonContain.prototype), { m_originalTeam: null, getContainCount: () => 1 }) as GarrisonContain
  tower.getContain = () => inside
  const { setTeam } = Thing.prototype
  Thing.prototype.setTeam = function (team) { this.m_team = team }
  try {
    beTwin(tower)
    const says = (team: number): void => { const words = Int32Array.of(30, TEAM, team, 0); readThing(new Words(words.buffer, 0, words.length), logic, kinds) }
    says(2)
    assert.equal(tower.getTeam(), enemy)
    tower.setTeam(town)
    assert.equal(tower.getTeam(), enemy)
    says(1)
    assert.equal(tower.getTeam(), town)
    tower.setTeam(null)
    assert.equal(tower.getTeam(), null)
  } finally { Thing.prototype.setTeam = setTeam }
})

test('whose a building was is known here too while somebody is in it', () => {
  const [town, enemy] = ['town', 'enemy'].map(name => ({ name, m_address: { name } })) as unknown as [Team, Team]
  G.TheTeamFactory = { findTeamByID: () => enemy, findTeamPrototypeByID: () => null } as unknown as typeof G.TheTeamFactory
  const words = (id: number): Words => { const all = Int32Array.of(id, 64, 2, 0); return new Words(all.buffer, 0, all.length) }, kinds = { templates: [], weapons: [], upgrades: [], ofLost: () => null }
  const { setTeam } = Thing.prototype
  Thing.prototype.setTeam = function (team) { this.m_team = team }
  try {
    for (const [id, riders, before] of [[31, 1, town], [32, 0, null]] as const) {
      const house = thing(id)
      let count = 0
      const inside = Object.assign(Object.create(GarrisonContain.prototype), { m_originalTeam: null, getContainCount: () => count }) as GarrisonContain
      Object.assign(house, { m_team: town, getTeam: () => house.m_team, getContain: () => inside })
      readThing(words(id), logic, kinds)
      count = riders
      putEarly(logic)
      assert.equal(inside.m_originalTeam, before?.m_address ?? null)
    }
  } finally { Thing.prototype.setTeam = setTeam }
})
test('whom a player sees is still known when the map has got a new border', () => {
  const manager = { m_dirtyModules: null, m_crowd: null, m_updatedSinceLastReset: false } as unknown as PartitionManager
  G.ThePartitionManager = manager
  ;(RustLogic.prototype as unknown as { lookAround(): void }).lookAround()
  assert.ok(manager.m_updatedSinceLastReset)
})

test('a team that a script gives to another player is his on the page too', () => {
  const [spies, player] = [{ name: 'spies' }, { name: 'player' }], players = [null, spies, player]
  let owner: unknown = spies
  const post = { getControllingPlayer: () => owner, setControllingPlayer: (to: unknown) => { owner = to } } as unknown as Team
  G.TheTeamFactory = { findTeamByID: () => post, findTeamPrototypeByID: () => null } as unknown as typeof G.TheTeamFactory
  G.ThePlayerList = { getNthPlayer: (at: number) => players[at] ?? null } as unknown as typeof G.ThePlayerList
  assert.equal(teamOf(7, 3, 1), post)
  assert.equal(owner, spies)
  assert.equal(teamOf(7, 3, 2), post)
  assert.equal(owner, player)
})

test('a bit that has flipped and has no name does not stop the page before it is healed', () => {
  const all = Int32Array.of(-1, -1, -1, -1), flags = new Words(all.buffer, 0, 4).bits(new ObjectStatusMaskType())
  assert.equal(flags.NUMBITS < 128 && Array.from({ length: flags.NUMBITS }, (_, bit) => flags.test(bit)).every(Boolean), true)
})
