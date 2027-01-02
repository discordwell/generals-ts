// A skirmish without the menu, for tests: what SkirmishGameOptionsMenu.cpp does when it opens and in reallyDoStart().

import { G, GAME_SKIRMISH, GameDifficulty, GameMessage_Type, InitGameLogicRandom, MAX_SLOTS, ParseAsciiStringToGameInfo, RTS, RULES_ORIGINAL, SkirmishGameInfo, toLower, USUAL_REACH } from '../../engine/all.ts'
import { compile, type InPack } from '../../packs/compile.ts'

export interface Skirmish {
  /** The name of its folder. */
  map: string
  seed: number
  /**
   * One for each player, with : between them, as in a recording. H = the player at this computer: name,0,0,TT,colour,template,start position,team,1. C = computer, E, M or H for easy, medium, hard:
   * colour,template,start position,team. -1 leaves it to chance.
   */
  slots: string
  cash: number
  /** Logic frames a second. */
  speed: number
  /** RULES_... of src/engine/large.ts. The original's if nothing is said. */
  rules?: number
  /** As writeProRules of src/engine/prorules.ts. */
  proRules?: string
  /** How far out the camera may go, in hundredths of its usual height: src/engine/reach.ts */
  reach?: number
  /** A balance set as somebody writes it: docs/balance.md */
  set?: string | undefined
  /** And one as a room sends it */
  balance?: string
  /** Of superweapons, as the box of the menu says it: 1, or 0 for none */
  limit?: number
  /** And what comes of one in a pack */
  pack?: InPack | null
}

/** What the menu has when all is chosen in it. */
export function chooseSkirmish({ map, seed, slots, cash, rules = RULES_ORIGINAL, proRules = '', reach = USUAL_REACH, set, balance, limit = 0, pack = null }: Skirmish): SkirmishGameInfo {
  const game = (G.TheSkirmishGameInfo ??= new SkirmishGameInfo())
  game.init()
  game.clearSlotList()
  game.reset()
  game.setLocalIP(game.getSlot(0)!.getIP())
  game.enterGame()

  const path = `${G.TheMapCache!.getMapDir()}\\${map}\\${map}.${G.TheMapCache!.getMapExtension()}`
  const mmd = G.TheMapCache!.findMap(toLower(path))
  if (mmd === null) throw new Error(`There is no map ${map}.`)
  const count = slots.split(':').length, closed = ':X'.repeat(MAX_SLOTS - count)
  // Each has a colour of his own, and the original's are eight.
  if (count > 8) G.TheMultiplayerSettings!.addColorsForMany()
  // Generals knows neither a limit of superweapons nor another cash than that of its rules.
  const options = `${RTS.GENERALS ? '' : 'US=1;'}M=07maps/${map};MC=${(mmd.m_CRC >>> 0).toString(16)};MS=${mmd.m_filesize};SD=${seed};C=100;${RTS.GENERALS ? '' : `SR=${limit};SC=${cash};O=N;`}S=${slots}${closed}:;`
  if (!ParseAsciiStringToGameInfo(game, options)) throw new Error(`The game does not take these slots: ${slots}`)
  game.setRules(rules)
  game.setProRules(proRules)
  game.setReach(reach)
  game.setRepairs(null)
  if (balance) game.setBalance(balance)
  if (set !== undefined) {
    const { list, pro, mistakes } = compile(set, pack)
    if (mistakes.length > 0) throw new Error(mistakes.map(({ line, text }) => `line ${line}: ${text}`).join('\n'))
    game.setBalance(list)
    if (pro !== '') game.setProRules(pro)
  }
  return game
}

export function startSkirmish(skirmish: Skirmish): void {
  const game = chooseSkirmish(skirmish)
  G.TheWritableGlobalData!.m_mapName = game.getMap()
  game.startGame(0)
  InitGameLogicRandom(game.getSeed())

  const msg = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_NEW_GAME)
  msg.appendIntegerArgument(GAME_SKIRMISH)
  msg.appendIntegerArgument(GameDifficulty.DIFFICULTY_NORMAL)
  msg.appendIntegerArgument(0)
  msg.appendIntegerArgument(skirmish.speed)
}
