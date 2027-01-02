/**
 * Begins a game as the menus do, without a screen. `what` is one of:
 *
 *   replay FILE.rep                      plays the recording
 *   skirmish SETTINGS                    a skirmish with the settings as they stand in the head of a recording: US=1;M=07maps/...;S=...
 *                                        R1: behind the eighth slot is a large battle (src/engine/large.ts),
 *                                        P...: there or behind it are rules of src/engine/prorules.ts
 *   mission CAMPAIGN MISSION LEVEL RANK ARMIES  a mission of a campaign or of the Generals Challenge, by the names in Campaign.ini. LEVEL is 0, 1 or 2. ARMIES 2: for two people, each with an army of his own (docs/own-armies.md)
 *   map LEVEL PATH                       a map for one player that belongs to no campaign, by its path among the game's files
 *   load FILE.sav                        a saved game
 */
import { readFileSync } from 'node:fs'
import { basename, dirname, resolve } from 'node:path'
import {
  AvailableGameInfo, File_access, G, GAME_SINGLE_PLAYER, GAME_SKIRMISH, GameDifficulty, GameMessage_Type, GameSlot, InitRandom, LOGICFRAMES_PER_SECOND, ParseAsciiStringToGameInfo,
  Party, partnersOn, SaveCode, SkirmishGameInfo, SlotState, XferDisk, mountFolder,
} from '../src/engine/all.ts'
import { nodeFolder } from './disk.ts'

export function start(what: string): void {
  const [kind, ...rest] = what.split(' ')
  const argument = rest.join(' ')
  if (kind === 'replay') replay(argument)
  else if (kind === 'skirmish') skirmish(argument)
  else if (kind === 'mission') mission(rest[0]!, rest[1]!, Number(rest[2] ?? 1), Number(rest[3] ?? 0), Number(rest[4] ?? 1))
  else if (kind === 'map') singlePlayer(rest.slice(1).join(' '), Number(rest[0]), 0)
  else if (kind === 'load') load(argument)
  else throw new Error(`cannot start "${what}"`)
}

function replay(path: string): void {
  mountFolder(G.TheRecorder!.getReplayDir(), nodeFolder(dirname(resolve(path))))
  if (!G.TheRecorder!.playbackFile(basename(path))) throw new Error('the recording cannot be opened')
}

function freshGameInfo(): SkirmishGameInfo {
  const info = new SkirmishGameInfo()
  info.init()
  info.clearSlotList()
  info.reset()
  info.enterGame()
  return info
}

/** SkirmishGameOptionsMenu.cpp, reallyDoStart */
function skirmish(settings: string): void {
  G.TheSkirmishGameInfo?.destroy()
  const info = G.TheSkirmishGameInfo = freshGameInfo()
  if (!ParseAsciiStringToGameInfo(info, settings)) throw new Error('these settings are not understood')
  info.setLocalIP(info.getSlot(0)!.getIP())

  G.TheWritableGlobalData!.m_mapName = info.getMap()
  info.startGame(0)
  InitRandom(info.getSeed()) // The menu sets the logic's generator only. The judge sets the client's too, so that both draw the same.
  const msg = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_NEW_GAME)!
  for (const argument of [GAME_SKIRMISH, GameDifficulty.DIFFICULTY_NORMAL, 0, LOGICFRAMES_PER_SECOND]) msg.appendIntegerArgument(argument)
}

/** ScoreScreen.cpp, startNextCampaignGame */
function mission(campaign: string, name: string, level: number, rankPoints: number, armies: number): void {
  const manager = G.TheCampaignManager!
  manager.setCampaignAndMission(campaign, name)
  if (!manager.getCurrentMission()) throw new Error('there is no such mission')
  manager.setGameDifficulty(level as GameDifficulty)
  manager.setRankPoints(rankPoints)
  const map = manager.getCurrentMap()
  Party.next = partnersOn(map, Array.from({ length: armies - 1 }, () => ({ name: 'Second', color: -1, side: -1 })))
  if (manager.getCurrentCampaign()!.isChallengeCampaign()) {
    const general = G.TheChallengeGenerals!.getPlayerGeneralByCampaignName(manager.getCurrentCampaign()!.m_name)!
    const templateNum = G.ThePlayerTemplateStore!.getTemplateNumByName(general.getPlayerTemplateName())
    G.TheChallengeGenerals!.setCurrentPlayerTemplateNum(templateNum)
    G.TheChallengeGameInfo = freshGameInfo()
    G.TheChallengeGameInfo.setMap(map)
    const slot = new GameSlot()
    slot.setState(SlotState.SLOT_PLAYER, G.ThePlayerTemplateStore!.getNthPlayerTemplate(templateNum)!.getDisplayName())
    slot.setPlayerTemplate(templateNum)
    G.TheChallengeGameInfo.setSlot(0, slot)
  }
  singlePlayer(map, level, rankPoints)
}

function singlePlayer(map: string, level: number, rankPoints: number): void {
  G.TheWritableGlobalData!.m_pendingFile = map
  const msg = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_NEW_GAME)!
  for (const argument of [GAME_SINGLE_PLAYER, level, rankPoints]) msg.appendIntegerArgument(argument)
  InitRandom(0)
}

function load(path: string): void {
  const info = new AvailableGameInfo()
  info.filename = basename(path)
  const inside = G.TheGameState!.getFilePathInSaveDirectory(info.filename)
  XferDisk.files.set(inside, new Uint8Array(readFileSync(path)))
  G.TheGameState!.getSaveGameInfoFromFile(inside, info.saveGameInfo)
  InitRandom(0) // The generator goes on from where it stands. The judge does the same.
  if (G.TheGameState!.loadGame(info) !== SaveCode.SC_OK) throw new Error('the saved game cannot be loaded')
}

/** The player of a game that has begun gets the orders of a file, which has them as a recording does, without its head. The judge has the same with GENERALS_JUDGE_ORDERS. */
export function giveOrders(path: string): void {
  mountFolder('judge-orders', nodeFolder(dirname(resolve(path))))
  const recorder = G.TheRecorder!, file = G.TheFileSystem!.openFile(`judge-orders\\${basename(path)}`, File_access.READ | File_access.BINARY)!
  const frame = new Uint8Array(4)
  const next = (): number => (file.read(frame, 4) === 4 ? new DataView(frame.buffer).getUint32(0, true) : NaN)
  let at = next()
  const record = recorder.updateRecord.bind(recorder)
  recorder.updateRecord = () => {
    if (G.TheGameLogic!.isInGame()) {
      const own = recorder.m_file
      recorder.m_file = file
      for (; at === G.TheGameLogic!.getFrame(); at = next()) recorder.appendNextCommand()
      recorder.m_file = own
    }
    record()
  }
}

/**
 * Zero Hour keeps no recording of a mission, since its scripts ask for the local player, who is another one while a recording plays. Two programs that both play it can be compared all the same. Call this between `start` and the first round.
 * In frame 0 the order whether one's units strike back would come before the first scripts here, and behind them while the recording plays. So it waits for the next second.
 */
export function recordMission(): void {
  const recorder = G.TheRecorder!, record = recorder.updateRecord.bind(recorder), data = G.TheWritableGlobalData!, strikesBack = data.m_clientRetaliationModeEnabled
  data.m_clientRetaliationModeEnabled = false
  recorder.updateRecord = () => {
    for (let msg = G.TheCommandList!.getFirstMessage(); msg; msg = msg.next()) {
      if (msg.getType() !== GameMessage_Type.MSG_NEW_GAME) continue
      recorder.m_gameInfo.setMap(data.m_pendingFile)
      recorder.startRecording(msg.getArgument(1)!.integer as GameDifficulty, GAME_SINGLE_PLAYER, msg.getArgument(2)!.integer, 0)
    }
    if (G.TheGameLogic!.isInGame() && G.TheGameLogic!.getFrame() > 0) data.m_clientRetaliationModeEnabled = strikesBack
    record()
  }
}
