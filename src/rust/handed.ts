// What Rust gets of a map that this engine has started: rust/engine/src/handed.rs reads it in the same order.

import {
  G, type GameLogic, Pro, type VictoryConditions,
} from '../engine/all.ts'
import { savedGame } from './saved.ts'
import { Bytes } from './words.ts'

/** As rust/engine/src/handed.rs reads it. */
export function handedOver(logic: GameLogic): Uint8Array {
  // Who goes at the end of the next frame would still be in the file.
  logic.processDestroyList()
  const to = new Bytes()
  to.int(G.TheGameInfo?.getSeed() ?? 0)
  const game = savedGame()
  to.int(game.length)
  to.bytes(game)
  const map = G.TheWritableGlobalData!.m_mapName, folder = (G.TheGameState!.isInSaveDirectory(map) ? G.TheGameState!.getSaveGameInfo()!.pristineMapName : map).replace(/[\\/][^\\/]*$/, '')
  to.list([`${folder}\\map.ini`, `${folder}\\solo.ini`].filter(name => G.TheFileSystem!.doesFileExist(name)), name => {
    const file = G.TheFileSystem!.openFile(name)!, text = file.readEntireAndClose()
    to.int(text.length)
    to.bytes(text)
  })
  handGround(to)

  const players = Array.from({ length: G.ThePlayerList!.getPlayerCount() }, (_, at) => G.ThePlayerList!.getNthPlayer(at)!)
  to.list(players, player => to.boolean((G.TheVictoryConditions as VictoryConditions).m_players.includes(player)))
  to.int(G.TheVictoryConditions!.m_victoryConditions)
  to.boolean(Pro.repairs !== 0)
  return to.done()
}

/** What the game has made of its map: how high each point is */
function handGround(to: Bytes): void {
  const map = G.TheTerrainVisual!.getLogicHeightMap()!, size = map.getXExtent() * map.getYExtent()
  to.int(size)
  to.bytes(map.getDataPtr()!.subarray(0, size))
}
