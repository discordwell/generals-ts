// Who has won, for somebody who sees the match again from an earlier moment (src/engine/victoryconditions.ts, src/guest/match.ts).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { G, type Player, Relationship, VictoryConditions } from '../src/engine/all.ts'

test('who gives up as the last one, and then sees the rest of the match minutes late, has not won', () => {
  const out = new Set<number>()
  const player = (index: number): object => ({
    index, getPlayerIndex: () => index, getPlayerNameKey: () => index, getDefaultTeam: () => index, getRelationship: (team: number) => (team === index ? Relationship.ALLIES : Relationship.ENEMIES), isLocalPlayer: () => index === 1, killPlayer: () => {},
  })
  Object.assign(G, { TheRecorder: { isMultiplayer: () => true }, TheGameLogic: { getFrame: () => 1 }, TheRadar: { forceOn: () => {} }, TheNameKeyGenerator: { nameToKey: (name: string) => name } } as unknown as typeof G)
  const victory = new VictoryConditions()
  Object.assign(victory, { m_players: [player(0), player(1)], m_localSlotNum: 1, hasSinglePlayerBeenDefeated: (it: Player | null) => out.has((it as unknown as { index: number }).index) })
  victory.update()
  assert.deepEqual([victory.isLocalAlliedVictory(), victory.isLocalAlliedDefeat()], [false, false], 'both play')
  out.add(1)
  victory.update()
  assert.deepEqual([victory.isLocalAlliedVictory(), victory.isLocalAlliedDefeat()], [false, true], 'he has given up')
  // Three minutes before he had everything.
  out.clear()
  victory.goBack()
  victory.update()
  assert.deepEqual([victory.isLocalAlliedVictory(), victory.isLocalAlliedDefeat()], [false, false], 'he sees himself play')
  out.add(1)
  victory.update()
  assert.deepEqual([victory.isLocalAlliedVictory(), victory.isLocalAlliedDefeat()], [false, true], 'and sees how it ended')
})
