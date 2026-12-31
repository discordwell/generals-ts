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

// Translated to TypeScript and changed: DifficultySelect.cpp.

import {
  G, GadgetGameMessage, GadgetRadioSetSelection, GameDifficulty, type GameWindow, GameWindowMessage, NAMEKEY, NameKeyType, OptionPreferences, type Ref, type WindowLayout,
  WindowMsgHandledType, setupGameStart,
} from './all.ts'

const { MSG_IGNORED, MSG_HANDLED } = WindowMsgHandledType

export const DifficultySelectFile = {
  s_AIDiff: GameDifficulty.DIFFICULTY_NORMAL as GameDifficulty,
  buttonOkID: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  buttonCancelID: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  radioButtonEasyAIID: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  radioButtonMediumAIID: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  radioButtonHardAIID: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  radioButtonEasyAI: null as GameWindow | null,
  radioButtonMediumAI: null as GameWindow | null,
  radioButtonHardAI: null as GameWindow | null,
}
const file = DifficultySelectFile

function SetDifficultyRadioButton(): void {
  const pref = new OptionPreferences()
  if (!G.TheScriptEngine) {
    file.s_AIDiff = GameDifficulty.DIFFICULTY_NORMAL
    return
  }
  switch (pref.getCampaignDifficulty()) {
    case GameDifficulty.DIFFICULTY_EASY:
      GadgetRadioSetSelection(file.radioButtonEasyAI, false)
      file.s_AIDiff = GameDifficulty.DIFFICULTY_EASY
      break
    case GameDifficulty.DIFFICULTY_NORMAL:
      GadgetRadioSetSelection(file.radioButtonMediumAI, false)
      file.s_AIDiff = GameDifficulty.DIFFICULTY_NORMAL
      break
    case GameDifficulty.DIFFICULTY_HARD:
      GadgetRadioSetSelection(file.radioButtonHardAI, false)
      file.s_AIDiff = GameDifficulty.DIFFICULTY_HARD
      break
  }
}

export function DifficultySelectInit(layout: WindowLayout, userData: unknown): void {
  const TheWindowManager = G.TheWindowManager!
  const parent = TheWindowManager.winGetWindowFromId(null, NAMEKEY('DifficultySelect.wnd:DifficultySelectParent'))!

  file.buttonOkID = NAMEKEY('DifficultySelect.wnd:ButtonOk')
  file.buttonCancelID = NAMEKEY('DifficultySelect.wnd:ButtonCancel')
  file.radioButtonEasyAIID = NAMEKEY('DifficultySelect.wnd:RadioButtonEasy')
  file.radioButtonEasyAI = TheWindowManager.winGetWindowFromId(parent, file.radioButtonEasyAIID)
  file.radioButtonMediumAIID = NAMEKEY('DifficultySelect.wnd:RadioButtonMedium')
  file.radioButtonMediumAI = TheWindowManager.winGetWindowFromId(parent, file.radioButtonMediumAIID)
  file.radioButtonHardAIID = NAMEKEY('DifficultySelect.wnd:RadioButtonHard')
  file.radioButtonHardAI = TheWindowManager.winGetWindowFromId(parent, file.radioButtonHardAIID)

  file.s_AIDiff = GameDifficulty.DIFFICULTY_NORMAL
  SetDifficultyRadioButton()

  parent.winBringToTop()
  TheWindowManager.winSetModal(parent)
}

export function DifficultySelectInput(window: GameWindow, msg: number, mData1: unknown, mData2: unknown): WindowMsgHandledType {
  return MSG_IGNORED
}

/** The check for a layout is the reference's. */
function closeWindow(window: GameWindow): void {
  const layout = window.winGetLayout()
  if (layout) {
    layout.destroyWindows()
    layout.destroy()
  }
}

export function DifficultySelectSystem(window: GameWindow, msg: number, mData1: unknown, mData2: unknown): WindowMsgHandledType {
  switch (msg) {
    case GameWindowMessage.GWM_CREATE:
    case GameWindowMessage.GWM_DESTROY:
      break

    case GameWindowMessage.GWM_INPUT_FOCUS:
      // if we're givin the opportunity to take the keyboard focus we must say we want it
      if (mData1 === true) (mData2 as Ref<boolean>).value = true
      break

    case GadgetGameMessage.GBM_SELECTED: {
      const controlID = (mData1 as GameWindow).winGetWindowId()

      if (controlID === file.buttonOkID) {
        const pref = new OptionPreferences()
        pref.setCampaignDifficulty(file.s_AIDiff)
        pref.write()
        closeWindow(window)
        // start the game
        setupGameStart(G.TheCampaignManager!.getCurrentMap(), file.s_AIDiff)
      } else if (controlID === file.buttonCancelID) {
        G.TheCampaignManager!.setCampaign('')
        G.TheWindowManager!.winUnsetModal(window)
        closeWindow(window)
      } else if (controlID === file.radioButtonEasyAIID) {
        file.s_AIDiff = GameDifficulty.DIFFICULTY_EASY
      } else if (controlID === file.radioButtonMediumAIID) {
        file.s_AIDiff = GameDifficulty.DIFFICULTY_NORMAL
      } else if (controlID === file.radioButtonHardAIID) {
        file.s_AIDiff = GameDifficulty.DIFFICULTY_HARD
      }
      break
    }

    default:
      return MSG_IGNORED
  }

  return MSG_HANDLED
}
