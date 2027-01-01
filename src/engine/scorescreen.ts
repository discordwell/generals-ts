/*
**	Command & Conquer Generals Zero Hour(tm)
**	Copyright 2025 Electronic Arts Inc.
**
**	This program is free software: you can redistribute it and/or modify
**	it under the terms of the GNU General Public License as published by
**	the Free Software Foundation, either version 3 of the License, or
**	(at your option) any later version.
**
**	This program is distributed in the hope that it will be useful,
**	but WITHOUT ANY WARRANTY; without even the implied warranty of
**	MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
**	GNU General Public License for more details.
**
**	You should have received a copy of the GNU General Public License
**	along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/

// Translated to TypeScript and changed: ScoreScreen.cpp.
//
// What GameSpy counts is left out, and the screen of its games.

import {
  AcademyAdviceInfo, AudioEventRTS, AudioHandleSpecialValues, BATTLE_HONOR_AIR_WING, BATTLE_HONOR_APOCALYPSE, BATTLE_HONOR_BATTLE_TANK, BATTLE_HONOR_BLITZ10, BATTLE_HONOR_BLITZ5,
  BATTLE_HONOR_CAMPAIGN_CHINA, BATTLE_HONOR_CAMPAIGN_GLA, BATTLE_HONOR_CAMPAIGN_USA, BATTLE_HONOR_CHALLENGE_MODE, BATTLE_HONOR_LOYALTY_CHINA, BATTLE_HONOR_LOYALTY_GLA,
  BATTLE_HONOR_LOYALTY_USA, BATTLE_HONOR_STREAK, G, GAME_SINGLE_PLAYER, GadgetButtonSetText, GadgetGameMessage, GadgetListBoxAddEntryText, GadgetStaticTextSetText,
  GadgetTextEntryGetText, GadgetTextEntrySetText, GameMakeColor, GameMessage_Type, GameSlot, type GameWindow, GameWindowMessage, type GeneralPersona, type Image, InitRandom,
  KEY_STATE_UP, KeyDefType, KindOfType, LOGICFRAMES_PER_SECOND, MAKE_KINDOF_MASK, MAX_GLOBAL_GENERAL_TYPES, MAX_PLAYER_COUNT, MAX_SLOTS, ROWS, RowSlider, NAMEKEY, NameKeyType, NetworkFile, type Player,
  PlayerType, PopupReplayUpdate, RecorderModeType, type Ref, Relationship, SkirmishBattleHonors, SlotState, StaticGameLODLevel, WIN_STATUS_IMAGE, WIN_STATUS_NO_INPUT, type WindowLayout,
  WindowMsgHandledType, compareNoCase, format, playMovieAndWait, RTS, trim,
} from './all.ts'
import { onDark } from './manycolours.ts'

const { MSG_IGNORED, MSG_HANDLED } = WindowMsgHandledType

const SCORESCREEN_SINGLEPLAYER = 0
const SCORESCREEN_SKIRMISH = 1
const SCORESCREEN_LAN = 2
const SCORESCREEN_REPLAY = 4

export const ScoreScreenFile = {
  buttonOkID: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  buttonContinueID: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  buttonSaveReplayID: NameKeyType.NAMEKEY_INVALID as NameKeyType,

  parent: null as GameWindow | null,
  buttonOk: null as GameWindow | null,
  buttonContinue: null as GameWindow | null,
  textEntryChat: null as GameWindow | null,
  buttonEmote: null as GameWindow | null,
  chatBoxBorder: null as GameWindow | null,
  buttonBuddies: null as GameWindow | null,
  staticTextGameSaved: null as GameWindow | null,
  backdrop: null as GameWindow | null,
  challengePortrait: null as GameWindow | null,
  challengeRemarks: null as GameWindow | null,
  challengeWinLossText: null as GameWindow | null,
  gadgetParent: null as GameWindow | null,
  listboxChatWindowScoreScreen: null as GameWindow | null,
  listboxAcademyWindowScoreScreen: null as GameWindow | null,
  staticTextAcademyTitle: null as GameWindow | null,
  /** When more have played than there are rows */
  slider: null as RowSlider | null,

  overidePlayerDisplayName: false,
  LastReplayFileName: '',
  canSaveReplay: false,
  s_needToFinishSinglePlayerInit: false,
  buttonIsFinishCampaign: false,
  s_blankLayout: null as WindowLayout | null,
  screenType: SCORESCREEN_SINGLEPLAYER,
  g_playMusic: false,

  /** WOLLobbyMenu.cpp has it. The main menu and the menu of saved games read it. */
  DontShowMainMenu: false,
  ReplayWasPressed: false,
}
const file = ScoreScreenFile

const key = (name: string): NameKeyType => NAMEKEY(`ScoreScreen.wnd:${name}`)
const winOf = (name: string): GameWindow | null => G.TheWindowManager!.winGetWindowFromId(file.parent, key(name))

const hide = (...windows: (GameWindow | null)[]): void => {
  for (const win of windows) win?.winHide(true)
}
const hideChat = (): void => hide(file.textEntryChat, file.buttonEmote, file.chatBoxBorder, file.buttonBuddies, file.listboxChatWindowScoreScreen)
const hideAcademy = (): void => hide(file.listboxAcademyWindowScoreScreen, file.staticTextAcademyTitle)

const isChallengeCampaign = (): boolean => G.TheCampaignManager!.getCurrentCampaign()?.isChallengeCampaign() ?? false

export function startNextCampaignGame(): void {
  const TheCampaignManager = G.TheCampaignManager!
  G.TheShell!.popImmediate()
  G.TheShell!.hideShell()
  G.TheWritableGlobalData!.m_pendingFile = TheCampaignManager.getCurrentMap()
  if (isChallengeCampaign()) {
    const game = G.TheChallengeGameInfo!
    game.init()
    game.clearSlotList()
    game.reset()
    game.enterGame()
    game.setMap(TheCampaignManager.getCurrentMap())

    const templateNum = G.TheChallengeGenerals!.getCurrentPlayerTemplateNum()
    const playerTemplate = G.ThePlayerTemplateStore!.getNthPlayerTemplate(templateNum)!
    const slot = new GameSlot()
    slot.setState(SlotState.SLOT_PLAYER, playerTemplate.getDisplayName())
    slot.setPlayerTemplate(templateNum)
    game.setSlot(0, slot)

    if (G.TheGameLogic!.isInGame()) G.TheGameLogic!.clearGameData()
  }

  const begin = (): void => {
    // send a message to the logic for a new game
    const msg = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_NEW_GAME)
    msg.appendIntegerArgument(GAME_SINGLE_PLAYER)
    msg.appendIntegerArgument(TheCampaignManager.getGameDifficulty())
    msg.appendIntegerArgument(TheCampaignManager.getRankPoints())

    InitRandom(0)
  }
  const story = TheCampaignManager.getCurrentCampaign()?.m_story
  if (story) story.before(begin)
  else begin()
}

export function ScoreScreenEnableControls(enable: boolean): void {
  // if we are using the button, do the enable thing.
  for (const button of [file.buttonOk, file.buttonContinue, file.buttonBuddies]) if (button && !button.winIsHidden()) button.winEnable(enable)

  const buttonSaveReplay = G.TheWindowManager!.winGetWindowFromId(file.parent, file.buttonSaveReplayID)
  if (buttonSaveReplay && !buttonSaveReplay.winIsHidden()) buttonSaveReplay.winEnable(enable && file.canSaveReplay)
}

/** Initialize the ScoreScreen */
export function ScoreScreenInit(layout: WindowLayout, userData: unknown): void {
  const TheRecorder = G.TheRecorder!
  const TheGameLogic = G.TheGameLogic!

  // Play music after subsystems get reset including the audio...
  file.g_playMusic = true

  file.DontShowMainMenu = true
  file.buttonIsFinishCampaign = false
  file.slider = null

  // Store the keys so we have them later
  file.buttonOkID = key('ButtonOk')
  file.buttonContinueID = key('ButtonContinue')
  file.buttonSaveReplayID = key('ButtonSaveReplay')

  file.parent = G.TheWindowManager!.winGetWindowFromId(null, key('ParentScoreScreen'))
  file.buttonOk = winOf('ButtonOk')
  file.textEntryChat = winOf('TextEntryChat')
  file.buttonEmote = winOf('ButtonEmote')
  file.listboxChatWindowScoreScreen = winOf('ListboxChatWindowScoreScreen')
  file.listboxAcademyWindowScoreScreen = winOf('ListboxWarschoolAdvice')
  file.staticTextAcademyTitle = winOf('StaticTextWarSchool')

  file.chatBoxBorder = winOf('ChatBoxBorder')
  file.buttonContinue = winOf('ButtonContinue')
  file.buttonBuddies = winOf('ButtonBuddy')
  file.staticTextGameSaved = winOf('StaticTextGameSaveComplete')
  file.backdrop = winOf('MainBackdrop')
  file.challengePortrait = winOf('BigPortrait')
  file.challengeWinLossText = winOf('ChallengeWinLossText')
  file.challengeRemarks = winOf('GeneralRemarks')
  file.gadgetParent = winOf('GadgetParent')
  // get the replay filename for later (not full path)
  file.LastReplayFileName = TheRecorder.getLastReplayFileName()
  file.staticTextGameSaved!.winHide(true)
  file.overidePlayerDisplayName = false
  G.TheShell!.getPopupReplayLayout()?.hide(true)
  file.canSaveReplay = TheRecorder.getMode() === RecorderModeType.RECORDERMODETYPE_RECORD
  const buttonSaveReplay = winOf('ButtonSaveReplay')
  if (TheRecorder.getMode() === RecorderModeType.RECORDERMODETYPE_NONE) buttonSaveReplay?.winEnable(false)

  file.s_needToFinishSinglePlayerInit = false
  if (TheGameLogic.isInReplayGame()) {
    buttonSaveReplay?.winHide(true)

    if (TheRecorder.isMultiplayer()) {
      initReplayMultiPlayer()
    } else {
      file.overidePlayerDisplayName = true
      initReplaySinglePlayer()
    }
    G.TheTransitionHandler!.setGroup('ScoreScreenShow')
  } else if (TheGameLogic.isInLanGame()) {
    initLANMultiPlayer()
    G.TheTransitionHandler!.setGroup('ScoreScreenShow')
  } else if (TheGameLogic.isInSkirmishGame()) {
    initSkirmish()
    G.TheTransitionHandler!.setGroup('ScoreScreenShow')
  } else {
    file.overidePlayerDisplayName = true
    initSinglePlayer()
    buttonSaveReplay!.winHide(true)
  }

  // challenge maps have no replay (design and technical issues)
  if (isChallengeCampaign()) {
    buttonSaveReplay!.winEnable(false)
    buttonSaveReplay!.winHide(true)
  }

  // Make Sure the layout is visible
  layout.hide(false)

  // set keyboard focus to main parent
  G.TheWindowManager!.winSetFocus(file.parent)
  file.ReplayWasPressed = false
  FixupScoreScreenMovieWindow()
}

export function FixupScoreScreenMovieWindow(): void {
  if (!file.s_blankLayout) return
  file.s_blankLayout.hide(false)
  file.s_blankLayout.bringForward()
}

/** Shutdown the ScoreScreen */
export function ScoreScreenShutdown(layout: WindowLayout, userData: unknown): void {
  file.DontShowMainMenu = false

  // hide the layout
  layout.hide(true)

  // our shutdown is complete
  G.TheShell!.shutdownComplete(layout)

  G.TheAudio!.removeAudioEvent(AudioHandleSpecialValues.AHSV_StopTheMusicFade)
}

/** Update the ScoreScreen */
export function ScoreScreenUpdate(layout: WindowLayout, userData: unknown): void {
  const popupReplayLayout = G.TheShell!.getPopupReplayLayout()
  if (popupReplayLayout && !popupReplayLayout.isHidden()) PopupReplayUpdate(popupReplayLayout, null)

  if (file.s_needToFinishSinglePlayerInit) {
    finishSinglePlayerInit()
    file.s_needToFinishSinglePlayerInit = false
    // The music comes behind the film.
    if (G.TheGameEngine!.isWaiting()) return
  }

  // TheGameLogic->clearGameData() gets called after ScoreScreenInit and before the
  // first ScoreScreenUpdate(), so it was creatively moved here so we can actually
  // hear the music play.
  if (G.TheGameInfo && file.g_playMusic) {
    file.g_playMusic = false

    const lSlot = G.TheGameInfo.getSlot(G.TheGameInfo.getLocalSlotNum())
    const pt = lSlot && lSlot.getPlayerTemplate() >= 0
      ? G.ThePlayerTemplateStore!.getNthPlayerTemplate(lSlot.getPlayerTemplate())
      : G.ThePlayerTemplateStore!.findPlayerTemplate(NAMEKEY('FactionObserver'))
    const musicName = pt!.getScoreScreenMusic()
    if (musicName !== '') {
      G.TheAudio!.removeAudioEvent(AudioHandleSpecialValues.AHSV_StopTheMusicFade)
      const event = new AudioEventRTS(musicName)
      event.setShouldFade(true)
      G.TheAudio!.addAudioEvent(event)
      G.TheAudio!.update() // Since GameEngine::update() is suspended until after I am gone...
    }
  }
}

/** Input function for the ScoreScreen */
export function ScoreScreenInput(window: GameWindow, msg: number, mData1: unknown, mData2: unknown): WindowMsgHandledType {
  if (file.slider && (msg === GameWindowMessage.GWM_WHEEL_UP || msg === GameWindowMessage.GWM_WHEEL_DOWN)) {
    file.slider.by(msg === GameWindowMessage.GWM_WHEEL_UP ? -1 : 1)
    return MSG_HANDLED
  }
  if (msg === GameWindowMessage.GWM_CHAR && ((mData1 as number) & 0xff) === KeyDefType.KEY_ESC) {
    // send a simulated selected event to the parent window of the
    // back/exit button
    if ((mData2 as number) & KEY_STATE_UP) G.TheWindowManager!.winSendSystemMsg(window, GadgetGameMessage.GBM_SELECTED, file.buttonOk, file.buttonOkID)
    // don't let key fall through anywhere else
    return MSG_HANDLED
  }
  return MSG_IGNORED
}

/** Send what stands in the line of the chat to the others. */
function sendChat(): void {
  const txtInput = trim(GadgetTextEntryGetText(file.textEntryChat))
  // Clear the text entry line
  GadgetTextEntrySetText(file.textEntryChat, '')
  if (txtInput !== '') G.TheLAN?.RequestChat(txtInput)
}

/** System Function for the ScoreScreen */
export function ScoreScreenSystem(window: GameWindow, msg: number, mData1: unknown, mData2: unknown): WindowMsgHandledType {
  switch (msg) {
    case GameWindowMessage.GWM_INPUT_FOCUS:
      // if we're givin the opportunity to take the keyboard focus we must say we want it
      if (mData1 === true) (mData2 as Ref<boolean>).value = true
      break

    case GadgetGameMessage.GBM_SELECTED: {
      G.TheTransitionHandler!.remove('ScoreScreenShow', true)
      file.ReplayWasPressed = false

      const controlID = (mData1 as GameWindow).winGetWindowId()
      if (controlID === file.buttonOkID) {
        G.TheShell!.pop()
        G.TheCampaignManager!.setCampaign('')
      } else if (controlID === file.buttonContinueID) {
        if (!file.buttonIsFinishCampaign) file.ReplayWasPressed = true
        if (file.screenType === SCORESCREEN_SINGLEPLAYER) {
          if (G.TheCampaignManager!.getCurrentMap() === '') {
            file.ReplayWasPressed = false
            G.TheShell!.pop()
          } else {
            startNextCampaignGame()
          }
        }
      } else if (controlID === file.buttonSaveReplayID) {
        ScoreScreenEnableControls(false)
        const saveReplayLayout = G.TheShell!.getPopupReplayLayout()!
        saveReplayLayout.runInit()
        saveReplayLayout.hide(false)
        saveReplayLayout.bringForward()
      } else if (mData1 === file.buttonEmote) sendChat()
      break
    }

    case GadgetGameMessage.GEM_EDIT_DONE:
      if (mData1 === file.textEntryChat) sendChat()
      break

    case GadgetGameMessage.GSM_SLIDER_TRACK:
      file.slider?.track(mData1, mData2 as number)
      break
  }
  return MSG_HANDLED
}

/** Special Init path for making this a skirmish Score Screen */
function initSkirmish(): void {
  file.screenType = SCORESCREEN_SKIRMISH
  grabMultiPlayerInfo()
  hideChat()
  hide(file.buttonContinue, file.staticTextGameSaved)
}

/** Special Init path for making this a LAN Score Screen */
function initLANMultiPlayer(): void {
  file.screenType = SCORESCREEN_LAN
  grabMultiPlayerInfo()
  GadgetTextEntrySetText(file.textEntryChat, '')
  G.TheWindowManager!.winSetFocus(file.textEntryChat)
  for (const win of [file.textEntryChat, file.buttonEmote, file.listboxChatWindowScoreScreen, file.chatBoxBorder]) win?.winHide(false)
  hide(file.staticTextGameSaved, file.buttonContinue, file.buttonBuddies)
  // No academy in LAN
  hideAcademy()
  // Ours: the original leaves it to the points.
  for (const name of NetworkFile.winners.splice(0)) GadgetListBoxAddEntryText(file.listboxChatWindowScoreScreen, `${name}: won`, GameMakeColor(255, 255, 255, 255), -1, -1)
}

/** The C++ comes back when the film is over. This comes back at once, and `behind` is what follows the call. */
function PlayMovieAndBlock(movieTitle: string, behind: () => void): void {
  const videoStream = G.TheVideoPlayer!.open(movieTitle)
  if (videoStream === null) {
    behind()
    return
  }

  // Create the new buffer
  const videoBuffer = G.TheDisplay!.createVideoBuffer()
  if (videoBuffer === null || !videoBuffer.allocate(videoStream.width(), videoStream.height())) {
    videoBuffer?.destroy()
    videoStream.close()
    behind()
    return
  }

  const movieWindow = file.s_blankLayout!.getFirstWindow()!
  G.TheWritableGlobalData!.m_loadScreenRender = true
  playMovieAndWait(videoStream, videoBuffer, movieWindow, () => {}, () => {
    G.TheWritableGlobalData!.m_loadScreenRender = false
    movieWindow.winGetInstanceData().setVideoBuffer(null)
    videoBuffer.destroy()
    videoStream.close()

    behind()
  })
}

function initSinglePlayer(): void {
  file.screenType = SCORESCREEN_SINGLEPLAYER
  G.TheCampaignManager!.setRankPoints(G.ThePlayerList!.getLocalPlayer()!.getSkillPoints())
  G.TheCampaignManager!.setGameDifficulty(G.TheScriptEngine!.getGlobalDifficulty())
  grabSinglePlayerInfo()
  file.s_needToFinishSinglePlayerInit = true
  file.s_blankLayout = G.TheWindowManager!.winCreateLayout('Menus/BlankWindow.wnd')
  FixupScoreScreenMovieWindow()
  file.s_blankLayout!.getFirstWindow()!.winClearStatus(WIN_STATUS_IMAGE)
}

/** format the display for challenge mode win/loss */
function displayChallengeWinLoss(imageGeneral: Image | null, strHeader: string, strRemarks: string): void {
  hide(file.backdrop, file.gadgetParent)
  file.challengeWinLossText!.winHide(false)
  file.challengeRemarks!.winHide(false)
  file.challengePortrait!.winHide(false)
  file.parent!.winSetEnabledImage(0, G.TheMappedImageCollection!.findImageByName('GeneralsChallengeWinLoss'))

  // display the defeated enemy general
  file.challengePortrait!.winSetEnabledImage(0, imageGeneral)
  GadgetStaticTextSetText(file.challengeWinLossText, strHeader)
  GadgetStaticTextSetText(file.challengeRemarks, strRemarks)
}

/** display challenge style win/loss */
function showGeneral(header: string, image: (general: GeneralPersona) => Image | null, remarks: (general: GeneralPersona) => string, sound: (general: GeneralPersona) => string): void {
  const TheGameText = G.TheGameText!
  const name = G.TheCampaignManager!.getCurrentMission()!.m_generalName
  const general = G.TheChallengeGenerals!.getGeneralByGeneralName(name)!
  displayChallengeWinLoss(image(general), format(TheGameText.fetch(header), TheGameText.fetch(name)), TheGameText.fetch(remarks(general)))

  G.TheAudio!.addAudioEvent(new AudioEventRTS(sound(general)))
  G.TheAudio!.update()
}

/** mark us as having completed the campaign */
function finishCampaign(behind: () => void): void {
  const campaign = G.TheCampaignManager!.getCurrentCampaign()
  if (!campaign) {
    behind()
    return
  }

  const difficulty = G.TheCampaignManager!.getGameDifficulty()
  const isCampaign = (name: string): boolean => compareNoCase(campaign.m_name, name) === 0
  const stats = new SkirmishBattleHonors()
  if (isCampaign('USA')) {
    stats.setUSACampaignComplete(difficulty)
    stats.setHonors(BATTLE_HONOR_CAMPAIGN_USA)
  }

  if (isCampaign('China')) {
    stats.setCHINACampaignComplete(difficulty)
    stats.setHonors(BATTLE_HONOR_CAMPAIGN_CHINA)
  }

  if (isCampaign('GLA')) {
    stats.setGLACampaignComplete(difficulty)
    stats.setHonors(BATTLE_HONOR_CAMPAIGN_GLA)
  }

  for (let i = 0; i < MAX_GLOBAL_GENERAL_TYPES; ++i) {
    if (isCampaign(`CHALLENGE_${i}`)) {
      stats.setChallengeCampaignComplete(i, difficulty)
      stats.setHonors(BATTLE_HONOR_CHALLENGE_MODE)
    }
  }

  stats.write()

  hide(file.buttonOk, file.buttonContinue)
  hideChat()
  hideAcademy()
  const lod = G.TheGameLODManager
  const useLowRes = lod !== null &&
    (!lod.didMemPass() || lod.findStaticLODLevel() === StaticGameLODLevel.STATIC_GAME_LOD_LOW || lod.getStaticLODLevel() === StaticGameLODLevel.STATIC_GAME_LOD_LOW)
  if (campaign.getFinalVictoryMovie() !== '' && !useLowRes) PlayMovieAndBlock(campaign.getFinalVictoryMovie(), behind)
  else behind()
}

/** The end of finishSinglePlayerInit in the C++. */
function showSinglePlayer(): void {
  // Fix for the black screen text that appears after loading sequence
  G.TheInGameUI!.freeMessageResources()

  file.s_blankLayout?.destroyWindows()
  file.s_blankLayout?.destroy()
  file.s_blankLayout = null

  // set keyboard focus to main parent
  G.TheWindowManager!.winSetFocus(file.parent)

  file.buttonOk?.winHide(false)
  file.buttonContinue?.winHide(G.TheLAN !== null) // Back in the room the host begins the next one.
  hideChat()
  hideAcademy()

  // need to do this here
  if (G.TheCampaignManager!.getCurrentCampaign() && !isChallengeCampaign()) G.TheTransitionHandler!.setGroup('ScoreScreenShow')
}

function finishSinglePlayerInit(): void {
  const TheCampaignManager = G.TheCampaignManager!
  const TheGameText = G.TheGameText!, story = TheCampaignManager.getCurrentCampaign()?.m_story ?? null, before = TheCampaignManager.getCurrentMission()
  // In a story a mission that is lost may lead on too. Where it leads to itself one tries again, as in the original.
  if (TheCampaignManager.isVictorious() || (story !== null && story.next() !== before)) {
    if (isChallengeCampaign()) showGeneral('GUI:ChallengeWinText', general => general.getImageDefeated(), general => general.getStringDefeated(), general => general.getWinSound())

    TheCampaignManager.gotoNextMission()
    // A mission that is played by itself, as from the editor, belongs to no campaign.
    const campaign = TheCampaignManager.getCurrentCampaign()?.m_name, mission = TheCampaignManager.getCurrentMission()?.m_name
    if (campaign !== undefined) G.TheLAN?.OnCrewWon(mission === undefined ? null : { campaign, mission, difficulty: TheCampaignManager.getGameDifficulty(), rankPoints: TheCampaignManager.getRankPoints(), armies: G.TheLAN.crew()?.armies ?? 1, side: G.TheLAN.crew()?.side ?? -1 })

    if (TheCampaignManager.getCurrentMap() === '') {
      GadgetButtonSetText(file.buttonContinue, TheGameText.fetch('GUI:EndCampaign'))
      file.buttonIsFinishCampaign = true
      finishCampaign(showSinglePlayer)
      return
    } else {
      GadgetButtonSetText(file.buttonContinue, TheGameText.fetch('GUI:SaveAndContinue'))

      // auto save game
      if (!story) G.TheGameState!.missionSave() // The page keeps how far he is in a story.
      file.staticTextGameSaved?.winHide(false)
    }
  } else {
    if (isChallengeCampaign()) showGeneral('GUI:ChallengeLossText', general => general.getImageVictorious(), general => general.getStringVictorious(), general => general.getLossSound())

    GadgetButtonSetText(file.buttonContinue, TheGameText.fetch('GUI:Retry'))
  }

  showSinglePlayer()
}

/** Special Init path for making this a single player replay Score Screen */
function initReplaySinglePlayer(): void {
  file.screenType = SCORESCREEN_REPLAY
  grabSinglePlayerInfo()
  hide(file.staticTextGameSaved, file.buttonContinue)
  hideChat()
  hideAcademy()
}

/** Special Init path for making this a Multiplayer Score Screen(Replay) */
function initReplayMultiPlayer(): void {
  file.screenType = SCORESCREEN_REPLAY
  grabMultiPlayerInfo()
  hide(file.staticTextGameSaved, file.buttonContinue)
  hideChat()
  hideAcademy()
}

function isSlotLocalAlly(slot: GameSlot): boolean {
  const localSlot = G.TheGameInfo!.getConstSlot(G.TheGameInfo!.getLocalSlotNum())
  if (!localSlot || slot === localSlot) return true

  if (slot.getTeamNumber() < 0) return false

  return slot.getTeamNumber() === localSlot.getTeamNumber()
}

const scudStorms = ['GLAScudStorm', 'Boss_GLAScudStorm', 'Chem_GLAScudStorm', 'Slth_GLAScudStorm', 'Demo_GLAScudStorm']
const particleCannons = [
  'AmericaParticleCannonUplink', 'AirF_AmericaParticleCannonUplink', 'Lazr_AmericaParticleCannonUplink', 'SupW_AmericaParticleCannonUplink', 'Boss_ParticleCannonUplink',
]
const nuclearMissiles = [
  'ChinaNuclearMissileLauncher', 'Boss_NuclearMissileLauncher', 'Infa_ChinaNuclearMissileLauncher', 'Nuke_ChinaNuclearMissileLauncher', 'Tank_ChinaNuclearMissileLauncher',
]

function updateSkirmishBattleHonors(stats: SkirmishBattleHonors): void {
  const localPlayer = G.ThePlayerList!.getLocalPlayer()!
  const TheGameInfo = G.TheGameInfo!
  const s = localPlayer.getScoreKeeper()

  if (stats.getWinStreak() >= 5) stats.setHonors(BATTLE_HONOR_STREAK)

  // For Apocalypse Honor, see if the player has used each category of super weapon.
  const builtOneOf = (names: string[]): boolean => names.some(name => s.getTotalObjectsBuilt(G.TheThingFactory!.findTemplate(name)) > 0)
  if (builtOneOf(scudStorms)) stats.setBuiltSCUD()
  if (builtOneOf(particleCannons)) stats.setBuiltParticleCannon()
  if (builtOneOf(nuclearMissiles)) stats.setBuiltNuke()
  if (stats.builtNuke() && stats.builtParticleCannon() && stats.builtSCUD()) stats.setHonors(BATTLE_HONOR_APOCALYPSE)

  const aircraft = MAKE_KINDOF_MASK(KindOfType.KINDOF_AIRCRAFT)
  if (s.getTotalUnitsBuilt_KindOfMaskType_KindOfMaskType(MAKE_KINDOF_MASK(KindOfType.KINDOF_VEHICLE), aircraft) >= 50) stats.setHonors(BATTLE_HONOR_BATTLE_TANK)

  if (s.getTotalUnitsBuilt_KindOfMaskType_KindOfMaskType(aircraft, MAKE_KINDOF_MASK()) >= 20) stats.setHonors(BATTLE_HONOR_AIR_WING)

  const minutes = Math.trunc(G.TheGameLogic!.getFrame() / LOGICFRAMES_PER_SECOND / 60)
  if (minutes < 5) stats.setHonors(BATTLE_HONOR_BLITZ5)
  if (minutes < 10) stats.setHonors(BATTLE_HONOR_BLITZ10)

  if (stats.getNumGamesLoyal() >= 20) {
    if (localPlayer.getSide() === 'America') stats.setHonors(BATTLE_HONOR_LOYALTY_USA)
    if (localPlayer.getSide() === 'China') stats.setHonors(BATTLE_HONOR_LOYALTY_CHINA)
    if (localPlayer.getSide() === 'GLA') stats.setHonors(BATTLE_HONOR_LOYALTY_GLA)
  }

  // endurance medal(s)
  let numEasy = 0
  let numMedium = 0
  let numBrutal = 0
  for (let i = 0; i < MAX_SLOTS; ++i) {
    const slot = TheGameInfo.getConstSlot(i)!
    if (!slot.isAI() || isSlotLocalAlly(slot)) continue
    if (slot.getState() === SlotState.SLOT_EASY_AI) ++numEasy
    if (slot.getState() === SlotState.SLOT_MED_AI) ++numMedium
    if (slot.getState() === SlotState.SLOT_BRUTAL_AI || slot.getState() === SlotState.SLOT_HARDEST_AI) ++numBrutal
  }
  const setMedal = (difficulty: SlotState, num: number): void => {
    const map = TheGameInfo.getMap()
    stats.setEnduranceMedal(map, difficulty, Math.max(stats.getEnduranceMedal(map, difficulty), num))
  }
  if (numEasy) setMedal(SlotState.SLOT_EASY_AI, numEasy + numMedium + numBrutal)
  if (numMedium) setMedal(SlotState.SLOT_MED_AI, numMedium + numBrutal)
  if (numBrutal) setMedal(SlotState.SLOT_BRUTAL_AI, numBrutal)
}

/** challenge medals are beating 1-7 Brutal AIs: BH_CHALLENGE_MASK_1 to BH_CHALLENGE_MASK_7 */
function updateChallengeMedals(medals: number): number {
  const TheGameInfo = G.TheGameInfo!
  if (!TheGameInfo.isSkirmish()) return medals

  let numBrutals = 0
  for (let i = 0; i < MAX_SLOTS; ++i) {
    const slot = TheGameInfo.getConstSlot(i)!
    if (!slot.isAI()) continue
    // can't get challenge medals with AI helpers
    if (isSlotLocalAlly(slot)) return medals
    if (slot.getState() === SlotState.SLOT_BRUTAL_AI || slot.getState() === SlotState.SLOT_HARDEST_AI) ++numBrutals
  }

  return numBrutals ? medals | (1 << (Math.min(numBrutals, ROWS - 1) - 1)) : medals
}

/** One of the numbers of the player in line `pos`. */
function showValue(name: string, pos: number, value: number, color: number): void {
  const win = winOf(`StaticText${name}${pos}`)!
  GadgetStaticTextSetText(win, `${value}`)
  win.winSetEnabledTextColors(color, win.winGetEnabledTextBorderColor())
  win.winHide(false)
}

function showName(name: string, pos: number, color: number): void {
  const win = winOf(`StaticTextPlayer${pos}`)!
  GadgetStaticTextSetText(win, name)
  win.winHide(false)
  win.winSetEnabledTextColors(color, win.winGetEnabledTextBorderColor())
}

/** Populate the various windows with the information about the game based on each player's score keeper. */
function populatePlayerInfo(player: Player | null, pos: number): void {
  if (!player || pos < 0 || pos >= ROWS) return // the C++ lets MAX_SLOTS through, which the reference repairs
  showRow(rowOf(player), pos)
  populateOwnInfo(player)
}

/** What stands in the row of a player: an observer has a name and no numbers. Behind the first picture of this screen the players have nothing any more. */
interface Row { name: string; color: number; isObserver: boolean; numbers: Record<string, number>; icon: Image | null }
function rowOf(player: Player): Row {
  const scoreKpr = player.getScoreKeeper()
  return {
    name: file.overidePlayerDisplayName && !G.TheScriptEngine!.m_party ? G.TheGameText!.fetch('GUI:Player') : player.getPlayerDisplayName(), color: player.getPlayerColor(), isObserver: player.isPlayerObserver(), icon: player.getPlayerTemplate()?.getSideIconImage() ?? null,
    numbers: {
      UnitsBuilt: scoreKpr.getTotalUnitsBuilt(), UnitsLost: scoreKpr.getTotalUnitsLost(), UnitsDestroyed: scoreKpr.getTotalUnitsDestroyed(),
      BuildingsBuilt: scoreKpr.getTotalBuildingsBuilt(), BuildingsLost: scoreKpr.getTotalBuildingsLost(), BuildingsDestroyed: scoreKpr.getTotalBuildingsDestroyed(), Resources: scoreKpr.getTotalMoneyEarned(),
    },
  }
}
function showRow({ name, color, isObserver, numbers, icon }: Row, pos: number): void {
  showName(name, pos, isObserver ? -1 : color)
  winOf(`StaticTextObserver${pos}`)!.winHide(!isObserver)
  if (isObserver) hide(...values.map(value => winOf(`StaticText${value}${pos}`)))
  else for (const value of values) showValue(value, pos, numbers[value]!, color)
  const win = winOf(`GameWindowWinner${pos}`)!
  win.winHide(false)
  if (icon) win.winSetEnabledImage(0, icon)
}

/** What the player here hears of himself beside his row, and what is written down of his game: once. */
function populateOwnInfo(player: Player): void {
  // Handle academy stats
  if (player === G.ThePlayerList!.getLocalPlayer() && file.listboxAcademyWindowScoreScreen) {
    file.listboxAcademyWindowScoreScreen.winHide(false)
    file.staticTextAcademyTitle?.winHide(false)
    if (G.TheGameLogic!.isInSkirmishGame()) {
      const info = new AcademyAdviceInfo()
      if (player.getAcademyStats().calculateAcademyAdvice(info)) {
        const white = GameMakeColor(255, 255, 255, 255)
        for (let i = 0; i < info.numTips; i++) GadgetListBoxAddEntryText(file.listboxAcademyWindowScoreScreen, info.advice[i]!, white, -1)
      }
    }
  }

  if (file.screenType === SCORESCREEN_SKIRMISH && player.isLocalPlayer()) countSkirmish(player)
}

/** Writes the end of this skirmish into the player's statistics. */
function countSkirmish(player: Player): void {
  const victory = G.TheVictoryConditions!
  if (G.TheGameInfo!.isSandbox() || !(victory.isLocalAlliedDefeat() || victory.isLocalAlliedVictory())) {
    // If we died, and are watching sparring AIs, we still get the loss.
    if (player.isPlayerActive()) return
  }

  const stats = new SkirmishBattleHonors()

  if (victory.isLocalAlliedVictory()) {
    stats.setWins(stats.getWins() + 1)
    stats.setWinStreak(stats.getWinStreak() + 1)
    stats.setBestWinStreak(Math.max(stats.getBestWinStreak(), stats.getWinStreak()))
    updateSkirmishBattleHonors(stats)
    stats.setChallengeMedals(updateChallengeMedals(stats.getChallengeMedals()))
  } else {
    stats.setLosses(stats.getLosses() + 1)
    stats.setWinStreak(0)
  }

  const lastGeneral = stats.getLastGeneral()
  stats.setLastGeneral(player.getPlayerTemplate()!.getSide())
  stats.setNumGamesLoyal(lastGeneral !== stats.getLastGeneral() ? 0 : stats.getNumGamesLoyal() + 1)

  stats.write()
}

/** We Grab information about the players differently in Multiplayer.  We only want the players listed in the slots */
function grabMultiPlayerInfo(): void {
  const scores = new Map<number, Player>()
  let adder = 1 // Varible used to add on an offset to the score to make sure we don't add people to the same map

  if (G.ThePlayerList!.getLocalPlayer()) showBackground('MutiPlayer_ScoreScreen')

  const all = Array.from({ length: MAX_SLOTS }, (_, i) => G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(`player${i}`))).filter(player => player !== null)
  if (all.length > ROWS) return showInRows(all)

  // Add each player and score to the map. THis allows us to sort the players based on score.
  let playerCount = 0
  for (let i = 0; i < MAX_SLOTS; ++i) {
    const player = G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(`player${i}`))
    if (player) {
      let score = player.getScoreKeeper().calculateScore()
      if (scores.has(score)) score += adder++
      scores.set(score, player)
      ++playerCount
    }
  }
  hideWindows(playerCount)
  // display the players based on Score
  const sorted = [...scores].sort(([a], [b]) => b - a)
  sorted.forEach(([, p], count) => {
    if (p.isPlayerObserver()) showRow(rowOf(p), count)
    else populatePlayerInfo(p, count)
  })
}

/** Not in the C++: more players than rows, the best first. Whoever is not among the first eight sees at once where he stands. */
function showInRows(all: readonly Player[]): void {
  const score = new Map(all.map(player => [player, player.getScoreKeeper().calculateScore()])), players = all.toSorted((a, b) => score.get(b)! - score.get(a)!)
  const top = winOf('StaticTextResources0')!, mine = players.findIndex(player => player.isLocalPlayer())
  const rows = players.map(rowOf).map(row => ({ ...row, color: onDark(row.color) }))
  const slider = (file.slider = new RowSlider(file.parent!, top.winGetParent()!, top, winOf(`StaticTextResources${ROWS - 1}`)!, -14, ROWS, rows.length, () => {
    for (let pos = 0; pos < ROWS; pos++) showRow(rows[slider.first + pos]!, pos)
  }))
  // The names and numbers take no mouse, and what lies under them would not hear of the wheel.
  for (let row = 0; row < ROWS; row++) for (const name of ['Player', ...values]) winOf(`StaticText${name}${row}`)!.winClearStatus(WIN_STATUS_NO_INPUT)
  slider.by(mine < ROWS ? 0 : mine - ROWS / 2)
  if (mine >= 0 && !players[mine]!.isPlayerObserver()) populateOwnInfo(players[mine]!)
}

function showBackground(name: string): void {
  const image = G.TheMappedImageCollection!.findImageByName(name)
  if (!image) return
  file.parent!.winSetEnabledImage(0, image)
  file.parent!.winSetStatus(file.parent!.winGetStatus() | WIN_STATUS_IMAGE)
}

/** Grab the single player info */
function grabSinglePlayerInfo(): void {
  const ThePlayerList = G.ThePlayerList!
  let playerCount = 0
  let localPlayer = ThePlayerList.getLocalPlayer()
  if (!localPlayer) return

  const fact = localPlayer.getPlayerTemplate()
  if (localPlayer.isPlayerObserver()) {
    localPlayer = null
    for (let k = 0; k < MAX_PLAYER_COUNT && !localPlayer; ++k) {
      const player = ThePlayerList.getNthPlayer(k)!
      if (player.getPlayerType() === PlayerType.PLAYER_HUMAN) localPlayer = player
    }
  }
  if (localPlayer) populatePlayerInfo(localPlayer, playerCount++)
  // Not in the C++: whoever plays the mission with him, with an army of his own
  const party = G.TheScriptEngine!.m_party?.members ?? []
  for (const player of party) if (player !== localPlayer) showRow(rowOf(player), playerCount++)
  if (fact) showBackground(fact.getScoreScreen())
  if (!localPlayer) return

  // okay, there's all kinds of hard coding going on here.  THe reason why! well,
  // We have no way of telling what sides we have in the game.  Hence, the hardcoding.
  // Keep friends with friends, enemys with enemys
  for (const isFriend of [true, false]) {
    for (const side of [RTS.GENERALS ? 'America' : 'USA', 'China', 'GLA']) {
      let sideImage: Image | null = null
      let color = 0
      let populate = false
      const sums = { UnitsBuilt: 0, UnitsLost: 0, UnitsDestroyed: 0, BuildingsBuilt: 0, BuildingsLost: 0, BuildingsDestroyed: 0, Resources: 0 }
      for (let i = 0; i < MAX_PLAYER_COUNT; ++i) {
        const player = ThePlayerList.getNthPlayer(i)
        if (!player || player === localPlayer || party.includes(player) || side !== (RTS.GENERALS ? player.getSide() : player.getBaseSide())) continue
        if (G.TheGameLogic!.isInSinglePlayerGame() && !player.getListInScoreScreen()) continue
        if (localPlayer.getRelationship(player.getDefaultTeam()) !== (isFriend ? Relationship.ALLIES : Relationship.ENEMIES)) continue

        const sk = player.getScoreKeeper()
        sums.UnitsBuilt += sk.getTotalUnitsBuilt()
        sums.UnitsLost += sk.getTotalUnitsLost()
        sums.UnitsDestroyed += sk.getTotalUnitsDestroyed()
        sums.BuildingsBuilt += sk.getTotalBuildingsBuilt()
        sums.BuildingsLost += sk.getTotalBuildingsLost()
        sums.BuildingsDestroyed += sk.getTotalBuildingsDestroyed()
        sums.Resources += sk.getTotalMoneyEarned()
        sideImage = player.getPlayerTemplate()!.getSideIconImage()
        color = player.getPlayerColor()
        populate = true
      }
      if (populate) populateSideInfo(G.TheGameText!.fetch(`GUI:${side}${isFriend ? 'Allies' : 'Enemies'}`), sums, sideImage, playerCount++, color)
    }
  }
  hideWindows(playerCount)
}

const values = ['UnitsBuilt', 'UnitsLost', 'UnitsDestroyed', 'BuildingsBuilt', 'BuildingsLost', 'BuildingsDestroyed', 'Resources']

/** Hide the windows we're not using */
function hideWindows(pos: number): void {
  if (pos < 0 || pos >= ROWS) return
  for (let i = pos; i < ROWS; ++i) {
    hide(winOf(`StaticTextPlayer${i}`), winOf(`StaticTextObserver${i}`), ...values.map(name => winOf(`StaticText${name}${i}`)), winOf(`GameWindowWinner${i}`))
  }
}

/** The sums of all players of one side, against or for us. */
function populateSideInfo(side: string, sums: Record<string, number>, sideImage: Image | null, pos: number, color: number): void {
  if (pos < 0 || pos >= ROWS) return

  showName(side, pos, color)
  winOf(`StaticTextObserver${pos}`)!.winHide(true)

  for (const name of values) showValue(name, pos, sums[name]!, color)

  if (sideImage) {
    const win = winOf(`GameWindowWinner${pos}`)!
    win.winHide(false)
    win.winSetEnabledImage(0, sideImage)
  }
}
