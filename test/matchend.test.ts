// What a page that works a match out says of its end (src/engine/matchend.ts).
import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { Events, G, type GameInfo } from '../src/engine/all.ts'
import { MatchEnd } from '../src/engine/matchend.ts'
import type { Room } from '../src/net/protocol.ts'

/** Two who play, of whom those are beaten whose slots stand in `fallen` */
const fallen = new Set<number>()
let frame = 0, isOneLeft = false, isEnding = false, isVictorious = false, teams = [-1, -1]
const player = (slot: number): object => ({ slot, getPlayerTemplate: () => ({ getSide: () => 'America' }), getScoreKeeper: () => ({ m_totalUnitsBuilt: 3, m_totalUnitsLost: 0, m_totalUnitsDestroyed: Int32Array.of(1, 2), m_totalBuildingsBuilt: 0, m_totalBuildingsLost: 0, m_totalBuildingsDestroyed: new Int32Array(2), m_totalMoneyEarned: -1 }) })
const all = [player(0), player(1)] as { slot: number }[]
const game = { getSlot: (slot: number) => slot > 1 ? null : { isOccupied: () => true, getPlayerTemplate: () => 0, getStartPos: () => slot, getTeamNumber: () => teams[slot], isHuman: () => true } } as unknown as GameInfo
const room = { seats: [0, 1].map(place => ({ place, kind: 'player', isLetGo: false })) } as unknown as Room

beforeEach(() => {
  fallen.clear()
  ;[frame, isOneLeft, isEnding, isVictorious, teams] = [0, false, false, false, [-1, -1]]
  Events.lines = []
  Object.assign(G, {
    TheGameLogic: { getFrame: () => frame }, TheScriptEngine: { isGameEnding: () => isEnding }, TheCampaignManager: { isVictorious: () => isVictorious }, ThePlayerTemplateStore: { getNthPlayerTemplate: () => null },
    TheNameKeyGenerator: { nameToKey: (name: string) => name }, ThePlayerList: { findPlayerWithNameKey: (name: string) => all[Number(name.replace('player', ''))] },
    TheVictoryConditions: { get m_singleAllianceRemaining() { return isOneLeft }, hasSinglePlayerBeenDefeated: ({ slot }: { slot: number }) => fallen.has(slot), hasAchievedVictory: ({ slot }: { slot: number }) => isOneLeft && !fallen.has(slot) },
  } as unknown as typeof G)
})
const inShort = (ending: ReturnType<MatchEnd['look']>): string => ending ? `${ending.how} ${ending.seconds} ${ending.players.map(({ hasWon, out }) => `${hasWon ? 'won' : 'lost'} ${out}`).join(', ')}` : ''

test('it says once how it ended, as soon as one side is left', () => {
  const end = new MatchEnd(1)
  assert.equal(inShort(end.look(room, game)), '')
  ;[frame, isOneLeft] = [3000, true]
  fallen.add(1)
  assert.equal(inShort(end.look(room, game)), 'won 100 won 0, lost 101')
  assert.deepEqual([end.look(room, game), end.ends(room)], [null, null])
})

test('who plays together against the army of a pack is the only alliance from the first frame on, and his match ends when its events say so', () => {
  Events.lines = [{ does: 'army', words: ['Them', 'ff0000'] }]
  ;[isOneLeft, teams, frame] = [true, [1, 1], 30]
  const lost = new MatchEnd(1), won = new MatchEnd(2)
  assert.equal(inShort(lost.look(room, game)), '')
  ;[frame, isEnding] = [18000, true]
  assert.equal(inShort(lost.look(room, game)), 'won 600 lost 0, lost 0')
  isVictorious = true
  assert.equal(inShort(won.look(room, game)), 'won 600 won 0, won 0')
  // Against each other it is over when one of them is left, as everywhere.
  ;[isEnding, isVictorious, teams] = [false, false, [1, 2]]
  assert.equal(inShort(new MatchEnd(3).look(room, game)), 'won 600 won 0, won 0')
})

test('a match that goes on from an earlier moment knows who had fallen before that, and when', () => {
  const first = new MatchEnd(1)
  for (const [slot, second] of [[0, 20], [1, 50]] as const) {
    fallen.add(slot)
    frame = second * 30
    first.look(room, game)
  }
  const again = new MatchEnd(2, { end: first, frame: 30 * 30 })
  ;[frame, isOneLeft] = [40 * 30, true]
  assert.equal(inShort(again.look(room, game)), 'won 40 lost 21, lost 41')
})
