import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { Clock, G, noteAttack, type Player, Relationship, setSimpleColors, shownColor } from '../src/engine/all.ts'

const before = { players: G.ThePlayerList, logic: G.TheGameLogic, time: Clock.timeGetTime }
afterEach(() => {
  setSimpleColors(false)
  G.ThePlayerList = before.players
  G.TheGameLogic = before.logic
  Clock.timeGetTime = before.time
})

const { ALLIES, ENEMIES, NEUTRAL } = Relationship
/** Somebody in this colour, and what the one who sits here thinks of him */
const one = (color: number, relation: Relationship, night = color): Player => ({ relation, getPlayerColor: () => color, getPlayerNightColor: () => night, getDefaultTeam: () => relation, getRelationship: (team: Relationship) => team, isPlayerActive: () => true, isPlayerObserver: () => false }) as unknown as Player

function begin(players: Player[], me = players[0]!): { next(): void } {
  let frame = 1
  G.ThePlayerList = { getLocalPlayer: () => me, getPlayerCount: () => players.length, getNthPlayer: (i: number) => players[i] } as unknown as typeof G.ThePlayerList
  G.TheGameLogic = { getFrame: () => frame } as unknown as typeof G.TheGameLogic
  return { next: () => void frame++ }
}

test('with simple colours one is oneself, a friend, an enemy, or the one who has just hit me', () => {
  const me = one(0xff112233 | 0, ALLIES), friend = one(0xff445566 | 0, ALLIES), foe = one(0xff778899 | 0, ENEMIES, 0xff778800 | 0), other = one(0xffaabbcc | 0, ENEMIES), civilian = one(0xffffffff | 0, NEUTRAL)
  const { next } = begin([me, friend, foe, other, civilian]), colours = [me, friend, foe, other, civilian].map(player => player.getPlayerColor())
  let now = 1000
  Clock.timeGetTime = () => now
  assert.deepEqual(colours.map(shownColor), colours, 'it is off')
  setSimpleColors(true)
  const [mine, friends, foes, others, nobodys] = colours.map(shownColor)
  assert.equal(new Set([mine, friends, foes]).size, 3)
  assert.equal(others, foes)
  assert.equal(nobodys, civilian.getPlayerColor())
  assert.equal(shownColor(0x80778800) >>> 24, 0x80, 'by night as well, and as clear as it was')
  assert.equal(shownColor(0x80778800) & 0xffffff, foes! & 0xffffff)
  noteAttack(friend, foe)
  next()
  assert.equal(shownColor(foe.getPlayerColor()), foes, 'he has hit another one')
  noteAttack(me, foe)
  next()
  assert.notEqual(shownColor(foe.getPlayerColor()), foes)
  assert.equal(shownColor(other.getPlayerColor()), foes)
  now += 20000
  next()
  assert.equal(shownColor(foe.getPlayerColor()), foes, 'that is long ago')
})

// In every game there is somebody who could watch. He has the first colour of the list, and so the one who plays with it kept his.
test('whoever has the same colour as the one who watches is an enemy all the same', () => {
  const me = one(0x112233, ALLIES), foe = one(0x445566, ENEMIES), watcher = Object.assign(one(0x445566, NEUTRAL), { isPlayerObserver: () => true })
  begin([me, foe, watcher])
  setSimpleColors(true)
  assert.notEqual(shownColor(0x445566), 0x445566)
})

test('a colour that a friend and an enemy share stays as it is, and whoever watches sees the true ones', () => {
  const me = one(0x112233, ALLIES), friend = one(0x445566, ALLIES), foe = one(0x445566, ENEMIES), { next } = begin([me, friend, foe])
  setSimpleColors(true)
  assert.equal(shownColor(0x445566), 0x445566)
  assert.notEqual(shownColor(0x112233), 0x112233)
  Object.assign(me, { isPlayerActive: () => false })
  next()
  assert.equal(shownColor(0x112233), 0x112233)
})
