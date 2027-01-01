// A computer in the place of somebody who has gone (src/engine/takeover.ts), at the two moments that no comparison of whole games sees.
import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { AIStateType, G, GameDifficulty, handBack, type Object as GameObject, Parameter_ParameterType, type Player, PlayerType, ScriptList, StandInPlayer, takeOver } from '../src/engine/all.ts'

const before = { ...G }
afterEach(() => void Object.assign(G, before))

/** A thing that says nothing to every question but these. */
const quiet = <T>(part: object = {}): T => new Proxy(part, { get: (target, name) => Reflect.get(target, name) ?? (() => null) }) as T

test('whoever hunts for a computer player only ends his attack when the player is back', () => {
  const orders: string[] = []
  const player = quiet<Player>({ m_ai: Object.assign(Object.create(StandInPlayer.prototype) as StandInPlayer, { m_prototypes: [] }), getDefaultTeam: () => quiet(), getPlayerIndex: () => 0 })
  const units = [quiet<GameObject>(), null].map((victim, i) => {
    const button = { m_commandButton: {}, m_commandButtonName: 'any' }
    const ai = quiet({ getAIStateType: () => AIStateType.AI_HUNT, getCurrentVictim: () => victim, aiAttackObject: (at: GameObject) => orders.push(`${i} attacks ${at === victim}`), aiIdle: () => orders.push(`${i} stands`) })
    return { button, getControllingPlayer: () => player, getAI: () => ai, findUpdateModule: () => button, getNextObject: (): unknown => units[i + 1] ?? null, isDestroyed: () => false, isEffectivelyDead: () => false }
  })
  G.TheGameLogic = quiet({ getFirstObject: () => units[0] })
  G.TheScriptEngine = quiet()
  G.TheSidesList = quiet({ getSideInfo: () => quiet() })
  handBack(player)
  assert.deepEqual(orders, ['0 attacks true', '1 stands'])
  assert.deepEqual(units.map(({ button }) => button.m_commandButton), [null, null])
})

test('a computer that takes over again finds no flag and no timer of the one before', () => {
  const parameter = (type: Parameter_ParameterType, name: string): object => ({ getParameterType: () => type, getString: () => name })
  const asked = [parameter(Parameter_ParameterType.FLAG, 'expands0'), parameter(Parameter_ParameterType.COUNTER, 'expansion0')]
  const script = quiet({ getOrCondition: () => quiet({ getFirstAndCondition: () => quiet({ getNumParameters: () => 2, getParameter: (i: number) => asked[i] }) }) })
  const flags = [{ name: 'expands0', value: true }, { name: 'expands1', value: true }]
  const counters = [{ name: 'expansion0', value: -1, isCountdownTimer: true }, { name: 'expansion1', value: 7, isCountdownTimer: true }]
  G.TheGameLogic = quiet({ getFrame: () => 100 })
  G.TheNameKeyGenerator = quiet({ nameToKey: () => 1, keyToName: () => '' })
  G.TheAI = quiet({ getAiData: () => ({ m_teamSeconds: 10 }) })
  G.TheScriptEngine = quiet({ m_flags: flags, m_counters: counters })
  G.ThePlayerTemplateStore = quiet({ findPlayerTemplate: () => ({ getSide: () => 'one' }) })
  G.TheTerrainLogic = quiet({ getTriggerAreaByName: () => ({}) })
  const list = quiet({ getScript: () => script })
  const side = quiet({ getDict: () => ({ getAsciiString: () => 'one' }), getScriptList: () => ({ duplicateAndQualify: () => list }) })
  G.TheSidesList = quiet({ getNumSkirmishSides: () => 1, getSkirmishSideInfo: () => side, getSideInfo: () => ({ getScriptList: () => new ScriptList() }), getNumSkirmishTeams: () => 0 })
  takeOver(quiet<Player>({ getPlayerType: () => PlayerType.PLAYER_HUMAN, isPlayerActive: () => true, getSide: () => 'one', m_playerName: 'one', getMpStartIndex: () => 0, getMoney: () => ({ countMoney: () => 0 }) }), GameDifficulty.DIFFICULTY_NORMAL)
  assert.deepEqual(flags.map(({ value }) => value), [false, true])
  assert.deepEqual(counters.map(({ value, isCountdownTimer }) => [value, isCountdownTimer]), [[0, false], [7, true]])
})
