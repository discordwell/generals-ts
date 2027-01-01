/** The game that runs now as a file of the original, as GameState::saveGame writes it. */
import { G, GAME_REPLAY, GAME_SKIRMISH, GameInfoToAsciiString, ParseAsciiStringToGameInfo, SaveCode, SaveFileType, SkirmishGameInfo, XferDisk } from '../src/engine/all.ts'

export function savedGame(name: string): Uint8Array {
  // A file of a recording says nothing of who plays, so nobody could load it. It goes on as a skirmish with the same players.
  const logic = G.TheGameLogic!, mode = logic.getGameMode(), info = G.TheSkirmishGameInfo
  if (mode === GAME_REPLAY) {
    G.TheSkirmishGameInfo = new SkirmishGameInfo()
    G.TheSkirmishGameInfo.init()
    ParseAsciiStringToGameInfo(G.TheSkirmishGameInfo, GameInfoToAsciiString(G.TheRecorder!.m_gameInfo))
    logic.setGameMode(GAME_SKIRMISH)
  }
  const result = G.TheGameState!.saveGame(name, name, SaveFileType.SAVE_FILE_TYPE_NORMAL)
  logic.setGameMode(mode)
  G.TheSkirmishGameInfo = info
  if (result !== SaveCode.SC_OK) throw new Error(`${name} cannot be saved`)
  return XferDisk.files.get(G.TheGameState!.getFilePathInSaveDirectory(name))!
}
