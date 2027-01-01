import assert from 'node:assert/strict'
import { test } from 'node:test'
import { type File, File_seekMode, G, GameMessage, GameMessage_Type, LANRoomFile, type Player, RecorderClass } from '../src/engine/all.ts'

const HEADER = 200
/** A file in memory, behind its header. */
function file(): { file: File; bytes: Uint8Array } {
  const bytes = new Uint8Array(1000)
  let at = HEADER
  const seek = (to: number, mode: File_seekMode = File_seekMode.CURRENT): number => at = mode === File_seekMode.START ? to : at + to
  const write = (from: Uint8Array, count: number): number => {
    bytes.set(from.subarray(0, count), at)
    at += count
    return count
  }
  return { file: { seek, write, position: () => at, flush: () => true, close() {} } as unknown as File, bytes }
}
/** The frame and the kind of each order without arguments, up to where nothing has been written. */
function ordersIn(bytes: Uint8Array): number[][] {
  const view = new DataView(bytes.buffer), all: number[][] = []
  for (let at = HEADER; view.getInt32(at, true) !== 0; at += 13) all.push([view.getInt32(at, true), view.getInt32(at + 4, true)])
  return all
}

test('a recording goes as far as the game, and not only to the last order: one that the host gets as soon as the game is decided, and one that is closed', () => {
  const { MSG_DO_STOP, MSG_CLEAR_GAME_DATA } = GameMessage_Type, { file: m_file, bytes } = file()
  let frame = 100, sent = new Uint8Array(0)
  G.ThePlayerList = { getLocalPlayer: () => ({ getPlayerIndex: () => 2 }) as Player } as typeof G.ThePlayerList
  G.TheGameLogic = { getFrame: () => frame } as typeof G.TheGameLogic
  const m_keptGame = { began: null, info: { getConstSlot: () => ({ isOccupied: () => false }) } }
  const recorder: RecorderClass = Object.assign(Object.create(RecorderClass.prototype), { m_file, m_fileName: 'game', m_keptGame, m_lacks: false, getReplayDir: () => '' })
  LANRoomFile.recorded = () => void (sent = bytes.slice())
  recorder.writeToFile(new GameMessage(MSG_DO_STOP))
  frame = 900
  recorder.recordedSoFar()
  assert.deepEqual(ordersIn(sent), [[100, MSG_DO_STOP], [900, MSG_CLEAR_GAME_DATA]])
  frame = 950
  recorder.writeToFile(new GameMessage(MSG_DO_STOP))
  assert.deepEqual(ordersIn(bytes), [[100, MSG_DO_STOP], [950, MSG_DO_STOP]], 'whoever stays records on')
  frame = 1200
  Object.assign(recorder, { m_keptGame: null })
  recorder.stopRecording()
  assert.deepEqual(ordersIn(bytes), [[100, MSG_DO_STOP], [950, MSG_DO_STOP], [1200, MSG_CLEAR_GAME_DATA]], 'also where the game is begun anew out of its menu')
})
