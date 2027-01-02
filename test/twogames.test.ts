// A page has one map. When it is still at something else while a match over a line begins, the match has to be what comes of it, in whichever order the two were asked for.

import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { CommandList, G, GAME_LAN, GAME_NONE, GAME_SHELL, type GameInfo, type GameLogic, GameLogic_Dispatch, type GameMessage, GameMessage_Type, MessageStream, Shell, startNetworkGame } from '../src/engine/all.ts'
import type { Line } from '../src/net/line.ts'
import { onlyWaits } from '../src/browser/page/manyseats.ts'
import { Company } from '../judge/company.ts'
import { GAME, SLOTS } from '../src/net/protocol.ts'

const before = { ...G }
afterEach(() => void Object.assign(G, before))

/** What of an engine has to do with the beginning of a game. `loads`: the maps in the order in which they were loaded, each with the kind of its game. */
function engine() {
  const loads: string[] = [], nothing = (): void => {}
  const logic = Object.assign(Object.create(GameLogic_Dispatch.prototype), {
    m_gameMode: GAME_NONE, m_startNewGame: false, m_background: null,
    isInGame() { return this.m_gameMode !== GAME_NONE }, isInShellGame() { return this.m_gameMode === GAME_SHELL }, getGameMode() { return this.m_gameMode }, setGameMode(mode: number) { this.m_gameMode = mode },
    clearGameData() { this.m_gameMode = GAME_NONE },
  }) as GameLogic
  const window = { winClearStatus: nothing, winSetStatus: nothing }, layout = { hide: nothing, bringForward: nothing, getFirstWindow: () => window }
  Object.assign(G, {
    TheGameLogic: logic, TheNetwork: null, TheMessageStream: new MessageStream(), TheCommandList: new CommandList(), TheScriptEngine: { setGlobalDifficulty: nothing }, TheWindowManager: { winCreateLayout: () => layout }, TheIMEManager: null, ThePlayerList: { getLocalPlayer: () => ({ getPlayerIndex: () => 0 }) },
    TheDisplay: { isMoviePlaying: () => false, getWidth: () => 800, getHeight: () => 600 }, TheCampaignManager: { setCampaign: nothing }, TheWritableGlobalData: { m_initialFile: '', m_pendingFile: '', m_mapName: '', m_shellMapOn: true, m_shellMapName: 'menu' },
  })
  G.TheShell = new Shell()
  return {
    loads,
    /** What was asked for reaches the logic. */
    brings: (): void => { for (const msg of G.TheMessageStream!.takeMessages()) G.TheCommandList!.appendMessage(msg) },
    /** A frame of it: as GameLogic::update, and as the line looks through the orders in front of it */
    runs(): void {
      const load = (): void => {
        loads.push(`${G.TheWritableGlobalData!.m_mapName} ${logic.getGameMode() === GAME_LAN ? 'match' : logic.getGameMode() === GAME_SHELL ? 'menu' : 'nothing'}`)
        logic.m_startNewGame = false
      }
      if (logic.m_startNewGame) load()
      for (const msg of G.TheCommandList!.takeMessages() as GameMessage[]) {
        if (msg.getType() === GameMessage_Type.MSG_CLEAR_GAME_DATA) {
          G.TheNetwork?.destroy()
          logic.clearGameData(false)
        } else if (msg.getType() === GameMessage_Type.MSG_NEW_GAME) {
          logic.prepareNewGame(msg.getArgument(0)!.integer, 0, 0)
          logic.m_startNewGame = true
        }
      }
    },
  }
}
type Engine = ReturnType<typeof engine>
let left = 0
const begins = (slot: number): void => {
  const line = { slot, leave: () => void left++, loaded() {} } as unknown as Line
  startNetworkGame({ getConstSlot: () => ({ isHuman: () => false }), setLocalIP() {}, startGame() {}, getMap: () => 'match' } as unknown as GameInfo, slot, line)
}
const battle = (): void => G.TheShell!.showShellMap(true)

const CASES: Record<string, (engine: Engine, match: () => void) => void> = {
  'nothing else': (_, match) => match(),
  'the battle behind the menu was asked for in front of it': (_, match) => (battle(), match()),
  'the same, and is with the logic already': ({ brings }, match) => (battle(), brings(), match()),
  'its map was about to be loaded': ({ brings, runs }, match) => (battle(), brings(), runs(), match()),
  'it runs': ({ brings, runs }, match) => (battle(), brings(), runs(), runs(), match()),
  'the battle is asked for in the same round behind the match': (_, match) => (match(), battle()),
  'the same while the match is about to be loaded': ({ brings, runs }, match) => (match(), brings(), runs(), battle()),
  'a game before it was about to end': (_, match) => (G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_CLEAR_GAME_DATA), match()),
}
for (const [what, happens] of Object.entries(CASES)) for (const slot of [0, -1]) {
  test(`a match over a line is loaded with its own map and stays: ${what}, for somebody who ${slot < 0 ? 'watches' : 'plays'}`, () => {
    const it = engine()
    left = 0
    happens(it, () => begins(slot))
    const from = it.loads.length
    for (let i = 0; i < 4; i++) {
      it.brings()
      it.runs()
    }
    assert.deepEqual(it.loads.slice(from), ['match match'])
    assert.ok(G.TheNetwork!.hasGame() && G.TheGameLogic!.getGameMode() === GAME_LAN)
    assert.equal(left, 0, 'the match has not been left')
  })
}

test('the battle behind the menu is for whoever has nothing to do but wait, and not for who comes while a match runs or begins', () => {
  const company = new Company(12), waits = (i: number): boolean => onlyWaits(company.robots[i]!.client.room!)
  company.robots[1]!.client.ready()
  company.wait(2)
  assert.deepEqual([0, 1, 2].map(waits), [true, true, false], 'the host, who is ready, and who is not')
  company.tell({ kind: 'set', place: GAME, name: 'timer', value: '3' })
  company.wait(2)
  assert.deepEqual([0, 1].map(waits), [false, false], 'it is counted in')
  company.tell({ kind: 'set', place: GAME, name: 'timer', value: '' })
  company.tell({ kind: 'start', isWithout: true })
  company.wait(10)
  const late = company.robots[3]!.client.room!
  assert.ok(late.me >= SLOTS && late.phase === 'playing')
  assert.equal(onlyWaits(late), false, 'whoever watches')
})
