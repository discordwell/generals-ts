// Games against others and recordings with ?rust: what the line to the others, the room and the recorder of this engine have to know of the one in Rust.

import { G, type GameLogic, GameMessage_Type, PlayedBy, RecorderFile, RecorderModeType } from '../engine/all.ts'

/** In the head of a recording, and with the build in what a page says of itself in a room: the order within a frame (docs/fast-order.md). */
const ENGINE = 'rust1'

export const nameEngine = (build: string): void => void Object.assign(PlayedBy, { engine: ENGINE, build })

/** Whether the engine in Rust has the frames of this game. Not those of the map behind the menu, and not of a recording that the other engine has made. */
export const isOurs = (logic: GameLogic): boolean =>
  logic.isInGame() && !logic.isInShellGame() && !logic.m_startNewGame && !logic.m_isWaitingForOthers && (!logic.isInReplayGame() || G.TheRecorder!.m_gameInfo.getEngine() === ENGINE)

/** In a game against others the first frame runs as soon as all have loaded the map, and not where the others run (GameEngine.update). */
export const beginsNow = (logic: GameLogic, frame: number): boolean => logic.isInMultiplayerGame() && logic.getFrame() === 1 && frame !== 1 && isOurs(logic)

/** What one machine says to itself is no order, and differs from those of the others. */
const ITS_OWN: ReadonlySet<GameMessage_Type> = new Set([GameMessage_Type.MSG_FRAME_TICK, GameMessage_Type.MSG_LOGIC_CRC, GameMessage_Type.MSG_SET_REPLAY_CAMERA, GameMessage_Type.MSG_CLEAR_INGAME_POPUP_MESSAGE])
export const isOrder = (type: GameMessage_Type): boolean => !ITS_OWN.has(type)

/** Before the orders of a frame: the checksum of the state for the others and for the recording, where the other engine has its own, and then the recorder, which writes the orders down or brings them. */
export function record(logic: GameLogic, sum: () => number): void {
  if (logic.getFrame() % (G.TheGameInfo?.getCRCInterval() || RecorderFile.REPLAY_CRC_INTERVAL) === 0) {
    const value = sum()
    G.TheNetwork?.keepCRC(value, [])
    const msg = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_LOGIC_CRC)
    msg.appendIntegerArgument(value)
    msg.appendBooleanArgument(G.TheRecorder!.getMode() === RecorderModeType.RECORDERMODETYPE_PLAYBACK)
  }
  G.TheRecorder!.UPDATE()
}
