// What Rust gets of a map that this engine has started: rust/line/src/handed.rs reads it in the same order.

import {
  G, GAME_SINGLE_PLAYER, type GameInfo, GameInfoToAsciiString, isCrew, type GameLogic, MAX_SLOTS, Pro, RandomValue, type VictoryConditions,
} from '../engine/all.ts'
import { savedGame, savedRules } from './saved.ts'
import { writeScripts } from './scripts.ts'
import { Bytes } from './words.ts'

/** As rust/line/src/handed.rs reads it. `mission`: of one that has just begun, src/rust/mission.ts. `isEarly`: this engine has not loaded its map yet. */
export function handedOver(logic: GameLogic, steps: number, loaded: Uint8Array | null, mission: ((to: Bytes) => void) | null, isEarly = false): Uint8Array {
  const isSkirmish = beginsThere(logic), isNew = isSkirmish || mission !== null
  // Who goes at the end of the next frame would still be in the file.
  if (!isNew) logic.processDestroyList()
  const to = new Bytes()
  to.int((isCrew() ? G.TheNetwork!.getGameInfo() : G.TheGameInfo)?.getSeed() ?? 0)
  const game = isNew ? savedRules() : savedGame(loaded)
  to.int(game.length)
  to.bytes(game)
  const map = G.TheWritableGlobalData!.m_mapName, folder = (G.TheGameState!.isInSaveDirectory(map) ? G.TheGameState!.getSaveGameInfo()!.pristineMapName : map).replace(/[\\/][^\\/]*$/, '')
  const filesOf = (...names: string[]): string[] => names.filter(name => G.TheFileSystem!.doesFileExist(`${folder}\\${name}`))
  const content = (name: string): void => {
    const bytes = G.TheFileSystem!.openFile(`${folder}\\${name}`)!.readEntireAndClose()
    to.int(bytes.length)
    to.bytes(bytes)
  }
  to.list(filesOf('map.ini', 'solo.ini'), content)
  if (isNew) to.int(0) // It digs it again.
  else handGround(to)

  const players = Array.from({ length: G.ThePlayerList!.getPlayerCount() }, (_, at) => G.ThePlayerList!.getNthPlayer(at)!)
  to.list(players, player => to.boolean((G.TheVictoryConditions as VictoryConditions).m_players.includes(player)))
  to.int(G.TheVictoryConditions!.m_victoryConditions)
  to.int(Pro.repairs)
  to.int(steps)
  to.ascii(isSkirmish ? settingsOf(G.TheGameInfo!) : '')
  const leaf = folder.replace(/^.*[\\/]/, '')
  to.list(isNew ? [leaf, ...filesOf(`${leaf}.map`, 'map.ini', 'solo.ini')] : [], name => {
    to.ascii(name)
    if (name === leaf) to.int(0)
    else content(name)
  })
  to.int(logic.getFrame())
  const scripts = isNew && !isEarly ? writeScripts(true) : new Uint8Array()
  to.int(scripts.length)
  to.bytes(scripts)
  to.int(...RandomValue.theGameLogicSeed)
  to.boolean(mission !== null)
  mission?.(to)
  return to.done()
}

/**
 * What the slots say. Behind the first frame it is settled who has which army, place and color, also where the menu had left it to chance. By the rules Original Rust draws for it once more, as the menu had it: there is one stream of random numbers,
 * and with fewer draws at its beginning the whole battle would be another one.
 */
function settingsOf(game: GameInfo): string {
  if (Pro.repairs !== 0) return GameInfoToAsciiString(game)
  const slots = Array.from({ length: MAX_SLOTS }, (_, at) => game.getSlot(at)!), settled = slots.map(({ m_color, m_startPos, m_playerTemplate }) => ({ m_color, m_startPos, m_playerTemplate }))
  try {
    for (const slot of slots) Object.assign(slot, { m_color: slot.m_origColor, m_startPos: slot.m_origStartPos, m_playerTemplate: slot.m_origPlayerTemplate })
    return GameInfoToAsciiString(game)
  } finally {
    for (const [at, slot] of slots.entries()) Object.assign(slot, settled[at])
  }
}

/** A skirmish or a game against others that has just begun, or whose loading screen still stands, Rust begins by itself, and the recording of one too. All other games go over as they stand. */
export const beginsThere = (logic: GameLogic): boolean => (logic.getFrame() === 1 || logic.m_isWaitingForOthers || logic.isLoadingMap()) && G.TheGameInfo !== null && (
  logic.isInSkirmishGame() ? G.TheGameInfo === G.TheSkirmishGameInfo : logic.isInMultiplayerGame() || logic.isInReplayGame() && G.TheRecorder!.getGameMode() !== GAME_SINGLE_PLAYER
)
/** So many steps of the game a second, `most` at most: in Optimized an order is taken up in half the time. A game that goes over as it stands keeps the 30 of this engine. */
export const stepsOf = (logic: GameLogic, most: number): number => (beginsThere(logic) || isCrew()) && Pro.repairs !== 0 ? Math.min(60, most) : 30

/** What the game has made of its map: how high each point is */
function handGround(to: Bytes): void {
  const map = G.TheTerrainVisual!.getLogicHeightMap()!, size = map.getXExtent() * map.getYExtent()
  to.int(size)
  to.bytes(map.getDataPtr()!.subarray(0, size))
}
