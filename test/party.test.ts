// Several who play a mission together (docs/own-armies.md): both engines read the same lists of what a script's sentence means for them, and the signs of the maps are right.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { Condition_ConditionType, G, GarrisonContain, Parameter, Parameter_ParameterType, Player, ScriptAction_ScriptActionType, ScriptConditions, type TunnelTracker, areTogether, asks, goes, netsInOne, signOfMap, KindOfType, ScriptedParty, type ScriptAction } from '../src/engine/all.ts'

const rust = readFileSync(join(import.meta.dirname, '../rust/scripts/src/party.rs'), 'utf8')
/** The names before `=> Kind::Arm` in a function of party.rs, with what stands as a condition behind them */
function arms(name: string, kind: string): { names: string[]; isGuarded: boolean; arm: string }[] {
  const body = rust.slice(rust.indexOf(`pub fn ${name}(`)).split('\n}')[0]!.replace(/\/\/.*/g, '')
  return [...body.matchAll(new RegExp(`((?:\\s*\\|?\\s*[CA]::[A-Z_]+)+)( if !isOfHim)? => ${kind}::(\\w+)`, 'g'))].map(([, names, guard, arm]) => ({ names: [...names!.matchAll(/::([A-Z_]+)/g)].map(it => it[1]!), isGuarded: Boolean(guard), arm: arm! }))
}

test('what a question about the player asks of several is the same in both engines', () => {
  const words = { All: 'all', Together: 'together', First: 'first' }, known = new Map(arms('asks', 'Asks').flatMap(({ names, arm }) => names.map(name => [name, words[arm as keyof typeof words]])))
  assert.ok(known.size > 15, 'party.rs is read')
  for (const [name, number] of Object.entries(Condition_ConditionType)) assert.equal(asks(number), known.get(name) ?? 'one', name)
})

test('to whom an action goes is the same in both engines', () => {
  const words = { ByTurns: 'turns', First: 'first' }, all = arms('goes', 'Goes')
  assert.ok(all.length >= 3, 'party.rs is read')
  for (const [name, number] of Object.entries(ScriptAction_ScriptActionType)) {
    for (const isOfHim of [false, true]) {
      const arm = all.find(it => it.names.includes(name) && !(it.isGuarded && isOfHim))
      assert.equal(goes(number, isOfHim), arm ? words[arm.arm as keyof typeof words] : 'each', name)
    }
  }
})

test('a map has its sign wherever its file lies', () => {
  assert.equal(signOfMap('Maps\\Field\\FIELD.map'), signOfMap('C:\\somewhere/field.map'))
  assert.notEqual(signOfMap('field.map'), signOfMap('fields.map'))
})

test('a question of a script remembers who its player is where one plays alone, and asks each anew where several do', () => {
  const before = { scripts: G.TheScriptEngine, players: G.ThePlayerList }, members = [1, 2].map(number => ({ getPlayerMask: () => 1 << number }) as unknown as Player)
  let speaksOf = 0
  for (const m_party of [null, { members }]) {
    Object.assign(G, { TheScriptEngine: { m_party, getPlayerFromAsciiString: () => members[speaksOf] }, ThePlayerList: { getPlayerFromMask: (mask: number) => members[Math.log2(mask) - 1] } })
    const conditions = new ScriptConditions(), side = new Parameter(Parameter_ParameterType.SIDE)
    const asked = [0, 1, 0, 1].map(member => {
      speaksOf = member
      return members.indexOf(conditions.playerFromParam(side)!)
    })
    assert.deepEqual(asked, m_party ? [0, 1, 0, 1] : [0, 0, 0, 0])
  }
  Object.assign(G, { TheScriptEngine: before.scripts, ThePlayerList: before.players })
})

test('who play a mission together have one net of tunnels, with room for as many as each of them would have alone; others have each their own', () => {
  const before = G.TheScriptEngine, [first, second, stranger] = [1, 2, 3].map(() => Object.assign(Object.create(Player.prototype) as Player, { m_tunnelSystem: {} as TunnelTracker })) as [Player, Player, Player]
  const nets = (): number => new Set([first, second, stranger].map(it => it.getTunnelSystem())).size
  Object.assign(G, { TheScriptEngine: { m_party: { members: [first, second] } } })
  assert.equal(second.getTunnelSystem(), first.getTunnelSystem())
  assert.equal(nets(), 2)
  assert.deepEqual([areTogether(first, second), areTogether(second, second), areTogether(stranger, stranger), areTogether(first, stranger), areTogether(null, first)], [true, true, true, false, false])
  assert.deepEqual([netsInOne(second), netsInOne(stranger), netsInOne(null)], [2, 1, 1])
  Object.assign(G, { TheScriptEngine: { m_party: null } })
  assert.equal(nets(), 3)
  assert.deepEqual([areTogether(first, second), netsInOne(first)], [false, 1])
  Object.assign(G, { TheScriptEngine: before })
})

test('scripts attack one of them and then another one, whoever is weaker, and nobody who has left', () => {
  const before = { scripts: G.TheScriptEngine, logic: G.TheGameLogic, names: G.TheNameKeyGenerator }, { TEAM } = Parameter_ParameterType, { KINDOF_SELECTABLE } = KindOfType
  const members = [3, 5, 7].map(key => ({ getPlayerNameKey: () => key, getPlayerIndex: () => key, m_isPlayerDead: false, countObjectsByThingTemplate() {} }) as unknown as Player)
  const tank: any = { getControllingPlayer: () => members[0], isKindOf: (kind: number) => kind === KINDOF_SELECTABLE, getID: () => 1, isEffectivelyDead: () => false, getNextObject: () => null }
  Object.assign(G, { TheGameLogic: { getFirstObject: () => tank }, TheNameKeyGenerator: { keyToName: () => 'Hero' } })
  const party = new ScriptedParty(members, false), those = new Parameter(TEAM), his = new Parameter(TEAM)
  those.friend_setString('Raiders')
  his.friend_setString('teamHero')
  Object.assign(G, { TheScriptEngine: { m_party: party, getTeamNamed: () => null } })
  const attacked = (times: number): number[] => Array.from({ length: times }, () => {
    let whom = -1
    party.act({ m_numParms: 2, getActionType: () => ScriptAction_ScriptActionType.TEAM_ATTACK_TEAM, getParameter: (i: number) => [those, his][i] } as unknown as ScriptAction, () => void (whom = party.member))
    return whom
  })
  assert.deepEqual(attacked(4), [1, 2, 0, 1])
  members[1]!.m_isPlayerDead = true
  assert.deepEqual(new Set(attacked(6)), new Set([0, 2]))
  Object.assign(G, { TheScriptEngine: before.scripts, TheGameLogic: before.logic, TheNameKeyGenerator: before.names })
})

test('a building that a script hands over goes to whoever has a building near it, and a unit does not', () => {
  const before = { scripts: G.TheScriptEngine, logic: G.TheGameLogic }, { SIDE, UNIT } = Parameter_ParameterType
  const members = [3, 5].map(key => ({ getPlayerNameKey: () => key, getPlayerIndex: () => key }) as unknown as Player)
  const thing = (owner: Player | null, x: number, kinds: number[], id: number): any => ({ getControllingPlayer: () => owner, getPosition: () => ({ x, y: 0 }), isKindOf: (kind: number) => kinds.includes(kind), getID: () => id, getNextObject: () => null })
  const { KINDOF_STRUCTURE, KINDOF_COMMANDCENTER } = KindOfType, [one, other] = [thing(members[0]!, 100, [KINDOF_STRUCTURE, KINDOF_COMMANDCENTER], 1), thing(members[1]!, 900, [KINDOF_STRUCTURE, KINDOF_COMMANDCENTER], 2)]
  one.getNextObject = () => other
  Object.assign(G, { TheGameLogic: { getFirstObject: () => one }, TheNameKeyGenerator: G.TheNameKeyGenerator ?? { keyToName: () => 'Hero' } })
  const party = new ScriptedParty(members, false), name = new Parameter(UNIT), side = new Parameter(SIDE)
  const given = (x: number, kinds: number[]): number => {
    Object.assign(G, { TheScriptEngine: { m_party: party, getUnitNamed: () => thing(null, x, kinds, 9) } })
    return party['whoseBaseIsNear']({ getActionType: () => ScriptAction_ScriptActionType.NAMED_TRANSFER_OWNERSHIP_PLAYER, getParameter: (i: number) => [name, side][i] } as unknown as ScriptAction)
  }
  assert.deepEqual([given(200, [KINDOF_STRUCTURE]), given(700, [KINDOF_STRUCTURE]), given(700, [])], [0, 1, -1])
  Object.assign(G, { TheScriptEngine: before.scripts, TheGameLogic: before.logic })
})

test('a palace stays his who has built it while the people of a friend sit in it, and a house of the map is theirs', () => {
  const before = G.TheScriptEngine
  const [first, second, stranger, nobody] = [1, 2, 3, 0].map(() => {
    const player = Object.create(Player.prototype) as Player, team: any = { getControllingPlayer: () => player }
    team.m_address = { m_team: team }
    player.getDefaultTeam = () => team
    return player
  }) as [Player, Player, Player, Player]
  Object.assign(G, { TheScriptEngine: { m_party: { members: [first, second] } } })
  const whose = (owner: Player, ...riders: Player[]): (Player | null)[] => {
    let team = owner.getDefaultTeam()
    const house = Object.create(GarrisonContain.prototype) as GarrisonContain, those = riders.map(rider => ({ getControllingPlayer: () => rider, getStatusBits: () => ({ test: () => false }) }))
    Object.assign(house, {
      m_originalTeam: null, getObject: () => ({ getTeam: () => team, setTeam: (to: typeof team) => void (team = to) }), getContainCount: () => those.length, getContainList: () => those, getStealthUnitsContained: () => 0, showApparentControllingPlayer() {},
    })
    return [...riders, null].map(() => {
      house.recalcApparentControllingPlayer()
      those.shift()
      return team?.getControllingPlayer() ?? null
    })
  }
  assert.deepEqual(whose(first, second, first).map(it => it === first), [true, true, true])
  assert.deepEqual(whose(nobody, first, second).map(it => [first, second, nobody].indexOf(it!)), [0, 1, 2])
  assert.deepEqual(whose(stranger, first).map(it => [first, stranger].indexOf(it!)), [0, 1])
  Object.assign(G, { TheScriptEngine: before })
})
