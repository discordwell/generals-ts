// Several who play a mission together (docs/own-armies.md): both engines read the same lists of what a script's sentence means for them, and the signs of the maps are right.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { Condition_ConditionType, G, Parameter, Parameter_ParameterType, Player, ScriptAction_ScriptActionType, ScriptConditions, type TunnelTracker, areTogether, asks, goes, netsInOne, signOfMap } from '../src/engine/all.ts'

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
