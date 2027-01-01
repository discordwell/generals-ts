// What somebody writes who wants to break a room, as it comes out of the relay: in the head of a recording, in the windows of the game and in its chat.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { dice } from '../judge/lines.ts'
import { G, GameInfoToAsciiString, LANRoom, Money, ParseAsciiStringToGameInfo, SkirmishGameInfo, SlotState } from '../src/engine/all.ts'
import { cleanLine, cleanName } from '../src/net/words.ts'

const HARD = ['\u202E', '\u200D', '\u0301', '\uD800', '\0', '\n', '\r', '\t', '<', '>', '&', '&&', '"', "'", '%', '%s', '%n', '%99999d', '\\', '\\n', '/', ':', ';', ',', '=', ' ', '\u3000', '\uFDFA', 'ﬃ', '😀', 'א', 'ع', '<b>', '<script>', '</div>', '${x}', 'M=', 'S=', 'H', 'X:', 'GUI:', 'LAN:OK', '[x]', '|', '`', '$&', '\x1b[2J']
const random = dice(7)
const anything = (most: number): string => Array.from({ length: 1 + Math.floor(random() * most) }, () => (random() < 0.3 ? String.fromCodePoint(Math.floor(random() ** 3 * 0x10FFFF)) : HARD[Math.floor(random() * HARD.length)]!)).join('')

test('five thousand names out of everything stand in the head of a recording and come out of it as they were', () => {
  Object.assign(G, {
    TheGameState: { realMapPathToPortableMapPath: (path: string) => path, portableMapPathToRealMapPath: (path: string) => path },
    TheWritableGlobalData: { m_defaultStartingCash: new Money() }, TheMapCache: { getMapExtension: () => 'map', findMap: () => null },
    TheMultiplayerSettings: { getNumColors: () => 8 }, ThePlayerTemplateStore: { getPlayerTemplateCount: () => 12 },
  })
  for (let i = 0; i < 5000; i += 8) {
    const names = Array.from({ length: 8 }, (_, slot) => cleanName(anything(20), 12) || `Player ${slot}`)
    const game = new SkirmishGameInfo(), read = new SkirmishGameInfo()
    game.setMap('maps\\small\\small.map')
    for (const [slot, name] of names.entries()) game.getSlot(slot)!.setState(SlotState.SLOT_PLAYER, name, slot + 1)
    assert.ok(ParseAsciiStringToGameInfo(read, GameInfoToAsciiString(game)), JSON.stringify(names))
    assert.deepEqual(names.map((_, slot) => read.getSlot(slot)!.getName()), names)
  }
})

test('five thousand lines come into the chat of a running game as one line each, with nothing of them taken for a code', () => {
  const seen: [form: string, text: string][] = []
  Object.assign(G, {
    TheNetwork: { isInGame: () => true }, TheShell: { isShellActive: () => false }, TheGameLogic: { isInGame: () => true }, TheNameKeyGenerator: { nameToKey: () => 0 },
    ThePlayerList: { getLocalPlayer: () => ({ isPlayerActive: () => true }), findPlayerWithNameKey: () => null }, TheInGameUI: { message: (form: string, text: string) => void seen.push([form, text]) },
  })
  const room = new LANRoom({ room: null, closed: null, tell() {}, step() {}, events: () => [] } as never)
  Object.assign(room.m_currentGame, { isGameInProgress: () => true })
  for (let i = 0; i < 5000; ++i) {
    const name = cleanName(anything(20), 12) || 'Player', text = cleanLine(anything(200), 300)
    room.OnChat(70, name, text)
    assert.deepEqual(seen.pop(), ['%s', `[${name}] ${text}`])
    assert.ok(text.length <= 300 && !/[\p{Cc}\p{Cs}\u202A-\u202E\u2066-\u2069]/u.test(text))
  }
  G.TheNetwork = null
})
