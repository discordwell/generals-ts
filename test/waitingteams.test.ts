// What a computer player has in its queue (src/engine/aiplayer.ts).

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { AIPlayer, AIPlayer_DLINKHEAD_TeamBuildQueue, G, MOST_WAITING_TEAMS, type TeamPrototype } from '../src/engine/all.ts'

test('of one kind only so many teams wait to be built, however often a script orders them, and others still get in', () => {
  const kindOf = (name: string) => ({ getName: () => name, getIsSingleton: () => false, getTemplateInfo: () => ({ m_numUnitsInfo: 1, m_unitsInfo: [{ unitThingName: 'Man', minUnits: 1, maxUnits: 1 }] }) }) as unknown as TeamPrototype
  const kinds = new Map(['helicopters', 'tanks'].map(name => [name, kindOf(name)])), waiting = new Map<string, number>()
  G.TheThingFactory = { findTemplate: () => ({}) } as unknown as typeof G.TheThingFactory
  G.TheGameLogic = { getFrame: () => 1 } as unknown as typeof G.TheGameLogic
  G.TheTeamFactory = { createInactiveTeam: (name: string) => ({ getPrototype: () => kinds.get(name) }) } as unknown as typeof G.TheTeamFactory
  const ai: AIPlayer = Object.assign(Object.create(AIPlayer.prototype), { m_player: { getCanBuildUnits: () => true }, m_dlinkhead_TeamBuildQueue: new AIPlayer_DLINKHEAD_TeamBuildQueue(), isPossibleToBuildTeam: () => true })
  for (let times = 0; times < MOST_WAITING_TEAMS + 100; times++) ai.buildSpecificAITeam(kinds.get('helicopters')!, true)
  ai.buildSpecificAITeam(kinds.get('tanks')!, true)
  for (let team = ai.getFirstItemIn_TeamBuildQueue(); team; team = team.dlink_next_TeamBuildQueue()) {
    const name = team.m_team!.getPrototype()!.getName()
    waiting.set(name, (waiting.get(name) ?? 0) + 1)
  }
  assert.deepEqual([waiting.get('helicopters'), waiting.get('tanks')], [MOST_WAITING_TEAMS, 1])
})
