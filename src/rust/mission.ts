// A mission that begins. Rust begins it once more by itself, from the map's file (rust/start), and has the same first frame: a saved game of that frame would not say in which order everybody has his turn, and the original's order hangs on it.

import { G, GAME_SINGLE_PLAYER, type GameLogic, InitGameLogicRandom, isCrew, Party, RandomValue, StaticGameLODLevel } from '../engine/all.ts'
import type { Bytes } from './words.ts'

/** Before its map is begun: `NewMission` in rust/line/src/handed.rs for the time when it has begun. Nothing for any other game. */
export function newMission(logic: GameLogic): ((to: Bytes) => void) | null {
  if (!logic.m_startNewGame || logic.getGameMode() !== GAME_SINGLE_PLAYER || G.TheDisplay!.isMoviePlaying()) return null
  // startNewGame does it once more.
  if (isCrew()) InitGameLogicRandom(G.TheNetwork!.getGameInfo().getSeed())
  const words = [...RandomValue.theGameLogicSeed], map = G.TheWritableGlobalData!.m_mapName, difficulty = G.TheScriptEngine!.getGlobalDifficulty(), rankPoints = logic.getRankPointsToAddAtGameStart()
  const isChallenge = G.TheCampaignManager!.getCurrentCampaign()?.m_isChallengeCampaign ?? false, game = isChallenge ? G.TheChallengeGameInfo! : null, slot = game?.getSlot(0)
  const chosen = slot && { name: slot.getName(), color: slot.getColor(), place: slot.getStartPos(), side: slot.getPlayerTemplate(), team: slot.getTeamNumber() }
  const { m_useTrees, m_useShadowVolumes } = G.TheWritableGlobalData!, detail = G.TheGameLODManager!.getStaticLODLevel()
  const isFluffSeenOnly = isCrew() || detail !== StaticGameLODLevel.STATIC_GAME_LOD_HIGH && !(detail === StaticGameLODLevel.STATIC_GAME_LOD_CUSTOM && m_useShadowVolumes)
  const cash = (game?.getStartingCash() ?? G.TheWritableGlobalData!.m_defaultStartingCash).countMoney(), restriction = game?.getSuperweaponRestriction() ?? 0, partners = [...Party.next]
  return to => {
    to.ascii(map)
    to.int(difficulty, rankPoints)
    for (const is of [isChallenge, m_useTrees || isCrew(), isFluffSeenOnly]) to.boolean(is)
    to.int(partners.length)
    for (const { name, color, side, begins, x, y, store, hall, instead, shares } of partners) {
      to.int(name.length)
      to.bytes(new Uint8Array(Uint16Array.from(name, letter => letter.charCodeAt(0)).buffer))
      to.int(color, side, begins)
      to.real(x, y)
      to.boolean(store !== null)
      to.real(...store ?? [0, 0])
      to.int(instead)
      to.real(shares)
      to.boolean(hall !== null)
      to.real(...hall ?? [0, 0])
    }
    to.int(...words)
    to.boolean(Boolean(chosen))
    if (chosen) {
      to.int(chosen.name.length)
      to.bytes(new Uint8Array(Uint16Array.from(chosen.name, letter => letter.charCodeAt(0)).buffer))
      to.int(chosen.color, chosen.place, chosen.side, chosen.team)
    }
    to.int(cash, restriction)
  }
}
