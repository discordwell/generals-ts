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

// Translated to TypeScript and changed: ControlBarCallback.cpp, and what GUICallbacks.h declares of it.

import {
  AnimTypes, type CommandButton, CommandOption, CommandTranslator_CommandEvaluateType, ControlBarStages, Coord3D, type Drawable, G, GUICommandType, GadgetGameMessage,
  GadgetTextEntryGetText, GadgetTextEntrySetText, type GameWindow, GameWindowMessage, GameMessage_Type, HideQuitMenu, ICoord2D, MouseButtonState, Mouse_MouseCursor,
  NAMEKEY, NameKeyType, StaticNameKey, ToggleDiplomacy, ToggleQuitMenu, type WindowLayout, WindowMsgHandledType, hideReplayControls, pickAndPlayUnitVoiceResponse, ref, refTo,
  showReplayControls, toggleReplayControls,
} from './all.ts'

const fround = Math.fround
const { MSG_IGNORED, MSG_HANDLED } = WindowMsgHandledType

export const ControlBarCallbackFile = {
  popupCommunicatorLayout: null as WindowLayout | null,
  buttonCommunicator: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  beaconPlacementButtonID: new StaticNameKey('ControlBar.wnd:ButtonPlaceBeacon'),
  beaconDeleteButtonID: new StaticNameKey('ControlBar.wnd:ButtonDeleteBeacon'),
  beaconClearTextButtonID: new StaticNameKey('ControlBar.wnd:ButtonClearBeaconText'),
  beaconGeneralButtonID: new StaticNameKey('ControlBar.wnd:ButtonGeneral'),
  buttonLargeID: new StaticNameKey('ControlBar.wnd:ButtonLarge'),
  buttonOptions: new StaticNameKey('ControlBar.wnd:ButtonOptions'),
  buttonIdleWorker: new StaticNameKey('ControlBar.wnd:ButtonIdleWorker'),
  textID: new StaticNameKey('ControlBar.wnd:EditBeaconText'),
}

/** The command is a "superweapon" that wants a place. */
const isTargetedSpecialPower = (command: CommandButton | null): boolean =>
  command !== null &&
  (command.getCommandType() === GUICommandType.GUI_COMMAND_SPECIAL_POWER || command.getCommandType() === GUICommandType.GUI_COMMAND_SPECIAL_POWER_FROM_SHORTCUT) &&
  (command.getOptions() & CommandOption.NEED_TARGET_POS) !== 0

function setMoveCursor(command: CommandButton | null, msg: number): void {
  const drawableList = G.TheInGameUI!.getAllSelectedLocalDrawables()
  let cur: Mouse_MouseCursor = Mouse_MouseCursor.ARROW

  if (!(drawableList.length === 0 || msg === GameWindowMessage.GWM_MOUSE_LEAVING)) {
    if (command && command.getCommandType() === GUICommandType.GUI_COMMAND_ATTACK_MOVE) {
      cur = Mouse_MouseCursor.ATTACKMOVETO
    } else {
      cur = Mouse_MouseCursor.MOVETO
    }
  }

  // Groovy
  G.TheMouse!.setCursor(cur)
}

/** The mouse, relative to the window. */
function mouseInWindow(window: GameWindow, mData1: number): ICoord2D {
  // get mouse position
  const mouse = new ICoord2D(mData1 & 0xffff, mData1 >>> 16)

  // get window screen position
  const screenPos = new ICoord2D()
  window.winGetScreenPosition(refTo(screenPos, 'x'), refTo(screenPos, 'y'))

  // set mouse position to be relative to this window
  mouse.x -= screenPos.x
  mouse.y -= screenPos.y
  return mouse
}

/** Input procedure for the left HUD */
export function LeftHUDInput(window: GameWindow, msg: number, mData1: unknown, mData2: unknown): WindowMsgHandledType {
  const TheRadar = G.TheRadar!
  const TheInGameUI = G.TheInGameUI!
  const TheMouse = G.TheMouse!

  // get player
  const player = G.ThePlayerList!.getLocalPlayer()!

  //
  // if the player doesn't have a radar, or the radar is hidden, and the radar is not being
  // forced to on, we just eat input over the radar window
  //
  if (!TheRadar.isRadarForced() && (TheRadar.isRadarHidden() || !player.hasRadar())) return MSG_HANDLED

  // If the middle mouse button is depressed, then just let the message fall all the
  // way back to the usual middle mouse button processing.
  if (TheMouse.getMouseStatus().middleState === MouseButtonState.MBS_Down) return MSG_IGNORED

  switch (msg) {
    /** @todo
      This is wrong.  The radar should be in the message stream, and eat all messages and propagate them
      as a new message with the coords converted to world coords and the message flagged as being from
      the radar.  This would let all of the normal processing occur, and allow individual commands to easily
      reject being used on the radar.
    */
    case GameWindowMessage.GWM_NONE:
    case GameWindowMessage.GWM_MOUSE_ENTERING:
    case GameWindowMessage.GWM_MOUSE_LEAVING: {
      //
      // consider changing the mouse cursor if we are not in the process of firing
      // targeted "superweapons" which we can use the radar itself to fire
      //
      const command = TheInGameUI.getGUICommand()
      if (!isTargetedSpecialPower(command)) setMoveCursor(command, msg)

      return MSG_HANDLED
    }

    case GameWindowMessage.GWM_MOUSE_POS: {
      const mouse = mouseInWindow(window, mData1 as number)

      // is the mouse in the radar window
      const radar = new ICoord2D()
      if ((TheRadar.isRadarHidden() === false || TheRadar.isRadarForced()) && TheRadar.localPixelToRadar(mouse, radar)) {
        // keep the cursor for any context commands
        const command = TheInGameUI.getGUICommand()
        if (isTargetedSpecialPower(command)) {
          const index = TheMouse.getCursorIndex(command!.getCursorName())

          if (index !== Mouse_MouseCursor.INVALID_MOUSE_CURSOR) TheMouse.setCursor(index as Mouse_MouseCursor)
          else TheMouse.setCursor(Mouse_MouseCursor.CROSS)
        } else {
          // Else we are not super targeting, so we have to try to refresh the move cursor.
          // We can't just do this on Enter and Exit, because hotkeys allow state to change
          // while we are in the radar.
          setMoveCursor(command, msg)
        }
      }

      break
    }

    case GameWindowMessage.GWM_RIGHT_UP: // Here to eat
    case GameWindowMessage.GWM_LEFT_UP: // Here to eat
      break

    case GameWindowMessage.GWM_RIGHT_DOWN:
    case GameWindowMessage.GWM_LEFT_DOWN: {
      const radar = new ICoord2D()
      const world = new Coord3D()
      const mouse = mouseInWindow(window, mData1 as number)

      //
      // translate mouse position to radar position ... we know that the mouse
      // location given to us here is relative to the HUD window, which is
      // completely drawn with the radar ... so it's just a translation from
      // our window size we're drawing into to the radar cell size
      //
      if ((TheRadar.isRadarHidden() === false || TheRadar.isRadarForced()) && TheRadar.localPixelToRadar(mouse, radar) && TheRadar.radarToWorld(radar, world)) {
        // No drawables, or a right click automatically means its a look at.
        // Having drawables and being in attack move mode means that we should attack move.
        // Having drawables and not being in attack move mode means that we should move.

        const drawableList: Drawable[] = TheInGameUI.getAllSelectedLocalDrawables() // locally-owned only

        // see if the user wants to move the tactical view
        const useAlternateMouse = G.TheWritableGlobalData!.m_useAlternateMouse
        if (
          drawableList.length === 0 ||
          (!useAlternateMouse && msg === GameWindowMessage.GWM_RIGHT_DOWN) ||
          (useAlternateMouse && msg === GameWindowMessage.GWM_LEFT_DOWN)
        ) {
          G.TheTacticalView!.lookAt(world)
          break
        }

        // evaluate any special powers that can be executed from the radar
        const command = TheInGameUI.getGUICommand()
        if (isTargetedSpecialPower(command)) {
          // do the command
          G.TheGameClient!.evaluateContextCommand(null, world, CommandTranslator_CommandEvaluateType.DO_COMMAND)
        } else if (command && command.getCommandType() === GUICommandType.GUI_COMMAND_ATTACK_MOVE) {
          // Attack move has changed from a modifier to a command, so it moves up here.

          const newMsg = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_DO_ATTACKMOVETO)
          newMsg.appendLocationArgument(world)

          // Play the unit voice response
          pickAndPlayUnitVoiceResponse(TheInGameUI.getAllSelectedDrawables(), GameMessage_Type.MSG_DO_ATTACKMOVETO)
        } else {
          const newMsg = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_DO_MOVETO)
          newMsg.appendLocationArgument(world)
          // Play the unit voice response
          pickAndPlayUnitVoiceResponse(drawableList, GameMessage_Type.MSG_DO_MOVETO)
        }
      }

      break
    }

    default:
      return MSG_IGNORED
  }

  TheInGameUI.clearAttackMoveToMode()
  return MSG_HANDLED
}

/** Input procedure for the control bar */
export function ControlBarInput(window: GameWindow, msg: number, mData1: unknown, mData2: unknown): WindowMsgHandledType {
  return MSG_IGNORED
}

/** System callback for the control bar parent */
export function ControlBarSystem(window: GameWindow, msg: number, mData1: unknown, mData2: unknown): WindowMsgHandledType {
  const file = ControlBarCallbackFile
  if (G.TheScriptEngine && G.TheScriptEngine.isGameEnding()) return MSG_IGNORED
  switch (msg) {
    case GameWindowMessage.GWM_CREATE: {
      // get ids for our children controls
      file.buttonCommunicator = NAMEKEY('ControlBar.wnd:PopupCommunicator')

      break
    }

    case GadgetGameMessage.GBM_MOUSE_ENTERING:
    case GadgetGameMessage.GBM_MOUSE_LEAVING: {
      const control = mData1 as GameWindow

      G.TheControlBar!.processContextSensitiveButtonTransition(control, msg as GadgetGameMessage)
      break
    }

    case GadgetGameMessage.GBM_SELECTED:
    case GadgetGameMessage.GBM_SELECTED_RIGHT: {
      const control = mData1 as GameWindow
      // All get their numbers here, whichever button it is.
      const beaconPlacementButtonID = file.beaconPlacementButtonID.key()
      const beaconDeleteButtonID = file.beaconDeleteButtonID.key()
      const beaconClearTextButtonID = file.beaconClearTextButtonID.key()
      const beaconGeneralButtonID = file.beaconGeneralButtonID.key()
      const buttonLargeID = file.buttonLargeID.key()
      const buttonOptions = file.buttonOptions.key()
      const buttonIdleWorker = file.buttonIdleWorker.key()

      const controlID = control.winGetWindowId()
      if (controlID === file.buttonCommunicator) {
        ToggleDiplomacy(false)
      } else if (controlID === beaconPlacementButtonID && G.TheGameLogic!.isInMultiplayerGame() && G.ThePlayerList!.getLocalPlayer()!.isPlayerActive()) {
        const commandButton = G.TheControlBar!.findCommandButton('Command_PlaceBeacon')
        G.TheInGameUI!.setGUICommand(commandButton)
      } else if (controlID === beaconDeleteButtonID && G.TheGameLogic!.isInMultiplayerGame()) {
        G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_REMOVE_BEACON)
      } else if (controlID === beaconClearTextButtonID && G.TheGameLogic!.isInMultiplayerGame()) {
        const win = G.TheWindowManager!.winGetWindowFromId(null, file.textID.key())
        if (win) {
          GadgetTextEntrySetText(win, '')
        }
      } else if (controlID === beaconGeneralButtonID) {
        HideQuitMenu()
        G.TheControlBar!.togglePurchaseScience()
      } else if (controlID === buttonLargeID) {
        G.TheControlBar!.toggleControlBarStage()
      } else if (controlID === buttonOptions) {
        ToggleQuitMenu()
      } else if (controlID === buttonIdleWorker) {
        HideQuitMenu()
        G.TheInGameUI!.selectNextIdleWorker()
      } else {
        //
        // all buttons from all the context sensitive user interface windows are part of the
        // control bar, send the button processing that way
        //
        G.TheControlBar!.processContextSensitiveButtonClick(control, msg as GadgetGameMessage)
      }
      break
    }

    case GadgetGameMessage.GEM_EDIT_DONE: {
      const control = mData1 as GameWindow
      const controlID = control.winGetWindowId()
      if (controlID === file.textID.key()) {
        // set beacon text
        if (G.TheInGameUI!.getSelectCount() === 1) {
          const newMsg = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_SET_BEACON_TEXT)
          const newText = ref(GadgetTextEntryGetText(control))
          G.TheLanguageFilter!.filterLine(newText)
          for (let c = 0; c < newText.value.length; c++) newMsg.appendWideCharArgument(newText.value.charCodeAt(c))
          newMsg.appendWideCharArgument(0) // trailing NULL
        }
      }
      break
    }

    default:
      return MSG_IGNORED
  }

  return MSG_HANDLED
}

/** The height of the view above the control bar. */
const heightAboveControlBar = (): number => Math.trunc(fround(fround(G.TheDisplay!.getHeight()) * fround(0.8)))

/** Force the control bar to be shown */
export function ShowControlBar(immediate = true): void {
  const TheControlBar = G.TheControlBar
  showReplayControls()
  if (TheControlBar) TheControlBar.showSpecialPowerShortcut()
  if (G.TheWindowManager) {
    const id = NAMEKEY('ControlBar.wnd:ControlBarParent')
    const window = G.TheWindowManager.winGetWindowFromId(null, id)

    if (window) {
      TheControlBar!.switchControlBarStage(ControlBarStages.CONTROL_BAR_STAGE_DEFAULT)
      G.TheTacticalView!.setHeight(heightAboveControlBar())
      if (TheControlBar!.m_animateWindowManager && !immediate) {
        TheControlBar!.m_animateWindowManager.reset()
        TheControlBar!.m_animateWindowManager.registerGameWindow(window, AnimTypes.WIN_ANIMATION_SLIDE_BOTTOM, true, 500, 0)
        TheControlBar!.animateSpecialPowerShortcut(true)
      }
      window.winHide(false)
    }
  }

  // We want to get everything recalced since this is a major state change.
  if (TheControlBar) TheControlBar.markUIDirty()
}

/** Force the control bar to be hidden. The window and the animation can be missing, as in the reference. */
export function HideControlBar(immediate = true): void {
  const TheControlBar = G.TheControlBar
  hideReplayControls()
  if (TheControlBar) TheControlBar.hideSpecialPowerShortcut()
  if (G.TheWindowManager) {
    const id = NAMEKEY('ControlBar.wnd:ControlBarParent')
    const window = G.TheWindowManager.winGetWindowFromId(null, id)

    if (window) {
      G.TheTacticalView!.setHeight(G.TheDisplay!.getHeight())
    }
    if (immediate) {
      window?.winHide(true)
      if (TheControlBar) TheControlBar.hideSpecialPowerShortcut()
    } else if (TheControlBar?.m_animateWindowManager) {
      TheControlBar.m_animateWindowManager.reverseAnimateWindow()
      TheControlBar.animateSpecialPowerShortcut(false)
    }

    //Always get rid of the purchase science screen!
    if (TheControlBar) {
      TheControlBar.hidePurchaseScience()
    }
  }
}

/** Toggle the control bar on or off */
export function ToggleControlBar(immediate = true): void {
  const TheControlBar = G.TheControlBar
  toggleReplayControls()

  if (G.TheWindowManager) {
    const id = NAMEKEY('ControlBar.wnd:ControlBarParent')
    const window = G.TheWindowManager.winGetWindowFromId(null, id)

    if (window) {
      if (window.winIsHidden()) {
        if (TheControlBar) TheControlBar.showSpecialPowerShortcut()

        //now hidden, we're making it visible again so shrink viewport under the window
        G.TheTacticalView!.setHeight(heightAboveControlBar())
        window.winHide(!window.winIsHidden())
        TheControlBar!.switchControlBarStage(ControlBarStages.CONTROL_BAR_STAGE_DEFAULT)
        if (TheControlBar!.m_animateWindowManager && !immediate) {
          TheControlBar!.m_animateWindowManager.reset()
          TheControlBar!.m_animateWindowManager.registerGameWindow(window, AnimTypes.WIN_ANIMATION_SLIDE_BOTTOM, true, 500, 0)
          TheControlBar!.animateSpecialPowerShortcut(true)
        }
      } else {
        if (TheControlBar) TheControlBar.hideSpecialPowerShortcut()
        G.TheTacticalView!.setHeight(G.TheDisplay!.getHeight())
        window.winHide(!window.winIsHidden())
      }
    }
  }
}
