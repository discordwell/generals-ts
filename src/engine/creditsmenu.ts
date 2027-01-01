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

// Translated to TypeScript and changed: CreditsMenu.cpp.

import {
  AudioEventRTS, AudioHandleSpecialValues, CreditsManager, G, GadgetGameMessage, type GameWindow, GameWindowMessage, KEY_STATE_UP, KeyDefType, NAMEKEY, type Ref, type WindowLayout,
  WindowMsgHandledType,
} from './all.ts'

const { MSG_IGNORED, MSG_HANDLED } = WindowMsgHandledType

export const CreditsMenuFile = {
  parentMainMenu: null as GameWindow | null,
  isMusicAskedFor: false,
}
const file = CreditsMenuFile

/** Initialize the credits menu */
export function CreditsMenuInit(layout: WindowLayout, userData: unknown): void {
  G.TheShell!.showShellMap(false)
  if (G.TheCredits) G.TheCredits.destroy()
  G.TheCredits = new CreditsManager()
  G.TheCredits.load()
  G.TheCredits.init()

  file.parentMainMenu = G.TheWindowManager!.winGetWindowFromId(null, NAMEKEY('CreditsMenu.wnd:ParentCreditsWindow'))

  // show menu
  layout.hide(false)

  // set keyboard focus to main parent
  G.TheWindowManager!.winSetFocus(file.parentMainMenu)

  G.TheAudio!.removeAudioEvent(AudioHandleSpecialValues.AHSV_StopTheMusicFade)
  file.isMusicAskedFor = false
}

/**
 * The original asks for the music in CreditsMenuInit. The game behind the menu ends after that, and the reset of the engine takes the music along: the credits were silent when they were opened from the main
 * menu. So it waits until no game runs.
 */
function askForMusic(): void {
  if (file.isMusicAskedFor || G.TheGameLogic!.isInGame()) return
  file.isMusicAskedFor = true
  const event = new AudioEventRTS('Credits')
  event.setShouldFade(true)
  G.TheAudio!.addAudioEvent(event)
}

/** credits menu shutdown method */
export function CreditsMenuShutdown(layout: WindowLayout, userData: unknown): void {
  G.TheCredits!.reset()
  G.TheCredits!.destroy()
  G.TheCredits = null
  G.TheShell!.showShellMap(true)

  // hide menu
  layout.hide(true)

  // our shutdown is complete
  G.TheShell!.shutdownComplete(layout)

  G.TheAudio!.removeAudioEvent(AudioHandleSpecialValues.AHSV_StopTheMusicFade)
}

/** credits menu update method */
export function CreditsMenuUpdate(layout: WindowLayout, userData: unknown): void {
  if (G.TheCredits) {
    G.TheWindowManager!.winSetFocus(file.parentMainMenu)
    askForMusic()
    for (let i = G.TheFramePacer?.getRanFrames() ?? 1; i > 0; i--) G.TheCredits.update()
    if (G.TheCredits.isFinished()) G.TheShell!.pop()
  } else {
    G.TheShell!.pop()
  }
}

/** credits menu input callback */
export function CreditsMenuInput(window: GameWindow, msg: number, mData1: unknown, mData2: unknown): WindowMsgHandledType {
  if (msg === GameWindowMessage.GWM_CHAR && ((mData1 as number) & 0xff) === KeyDefType.KEY_ESC) {
    if ((mData2 as number) & KEY_STATE_UP) G.TheShell!.pop()

    // don't let key fall through anywhere else
    return MSG_HANDLED
  }

  return MSG_IGNORED
}

/** credits menu window system callback */
export function CreditsMenuSystem(window: GameWindow, msg: number, mData1: unknown, mData2: unknown): WindowMsgHandledType {
  switch (msg) {
    case GameWindowMessage.GWM_CREATE:
    case GameWindowMessage.GWM_DESTROY:
    case GadgetGameMessage.GBM_SELECTED:
      break

    case GameWindowMessage.GWM_INPUT_FOCUS:
      // if we're givin the opportunity to take the keyboard focus we must say we want it
      if (mData1 === true) (mData2 as Ref<boolean>).value = true
      break

    default:
      return MSG_IGNORED
  }

  return MSG_HANDLED
}
