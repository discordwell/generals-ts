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

// Translated to TypeScript and changed: GadgetProgressBar.cpp and GadgetProgressBar.h.

import {
  G, GadgetGameMessage, type GameWindow, type Image, type WindowMsgData, WindowMsgHandledType,
} from './all.ts'

/** Handle system messages for Progress Bar. The data of the window is the progress itself. */
export function GadgetProgressBarSystem(window: GameWindow, msg: number, mData1: WindowMsgData, _mData2: WindowMsgData): WindowMsgHandledType {
  switch (msg) {
    case GadgetGameMessage.GPM_SET_PROGRESS: {
      const newPos = mData1 as number

      if (newPos < 0 || newPos > 100) break

      window.winSetUserData(newPos)

      break
    }

    default:
      return WindowMsgHandledType.MSG_IGNORED
  }

  return WindowMsgHandledType.MSG_HANDLED
}

/** send progress system message to Progress Bar */
export function GadgetProgressBarSetProgress(g: GameWindow | null, progress: number): void {
  if (!g) return

  G.TheWindowManager!.winSendSystemMsg(g, GadgetGameMessage.GPM_SET_PROGRESS, progress, 0)
}

// GadgetProgressBar.h

export function GadgetProgressBarSetEnabledColor(g: GameWindow | null, color: number): void { g!.winSetEnabledColor(0, color) }
export function GadgetProgressBarSetEnabledBorderColor(g: GameWindow | null, color: number): void { g!.winSetEnabledBorderColor(0, color) }
export function GadgetProgressBarSetEnabledImageLeft(g: GameWindow | null, image: Image | null): void { g!.winSetEnabledImage(0, image) }
export function GadgetProgressBarSetEnabledImageRight(g: GameWindow | null, image: Image | null): void { g!.winSetEnabledImage(1, image) }
export function GadgetProgressBarSetEnabledImageCenter(g: GameWindow | null, image: Image | null): void { g!.winSetEnabledImage(2, image) }
export function GadgetProgressBarSetEnabledImageSmallCenter(g: GameWindow | null, image: Image | null): void { g!.winSetEnabledImage(3, image) }
export function GadgetProgressBarSetEnabledBarColor(g: GameWindow | null, color: number): void { g!.winSetEnabledColor(4, color) }
export function GadgetProgressBarSetEnabledBarBorderColor(g: GameWindow | null, color: number): void { g!.winSetEnabledBorderColor(4, color) }
export function GadgetProgressBarSetEnabledBarImageLeft(g: GameWindow | null, image: Image | null): void { g!.winSetEnabledImage(4, image) }
export function GadgetProgressBarSetEnabledBarImageRight(g: GameWindow | null, image: Image | null): void { g!.winSetEnabledImage(5, image) }
export function GadgetProgressBarSetEnabledBarImageCenter(g: GameWindow | null, image: Image | null): void { g!.winSetEnabledImage(6, image) }
export function GadgetProgressBarSetEnabledBarImageSmallCenter(g: GameWindow | null, image: Image | null): void { g!.winSetEnabledImage(7, image) }
export function GadgetProgressBarGetEnabledColor(g: GameWindow | null): number { return g!.winGetEnabledColor(0) }
export function GadgetProgressBarGetEnabledBorderColor(g: GameWindow | null): number { return g!.winGetEnabledBorderColor(0) }
export function GadgetProgressBarGetEnabledImageLeft(g: GameWindow | null): Image | null { return g!.winGetEnabledImage(0) }
export function GadgetProgressBarGetEnabledImageRight(g: GameWindow | null): Image | null { return g!.winGetEnabledImage(1) }
export function GadgetProgressBarGetEnabledImageCenter(g: GameWindow | null): Image | null { return g!.winGetEnabledImage(2) }
export function GadgetProgressBarGetEnabledImageSmallCenter(g: GameWindow | null): Image | null { return g!.winGetEnabledImage(3) }
export function GadgetProgressBarGetEnabledBarColor(g: GameWindow | null): number { return g!.winGetEnabledColor(4) }
export function GadgetProgressBarGetEnabledBarBorderColor(g: GameWindow | null): number { return g!.winGetEnabledBorderColor(4) }
export function GadgetProgressBarGetEnabledBarImageLeft(g: GameWindow | null): Image | null { return g!.winGetEnabledImage(4) }
export function GadgetProgressBarGetEnabledBarImageRight(g: GameWindow | null): Image | null { return g!.winGetEnabledImage(5) }
export function GadgetProgressBarGetEnabledBarImageCenter(g: GameWindow | null): Image | null { return g!.winGetEnabledImage(6) }
export function GadgetProgressBarGetEnabledBarImageSmallCenter(g: GameWindow | null): Image | null { return g!.winGetEnabledImage(7) }
export function GadgetProgressBarSetDisabledColor(g: GameWindow | null, color: number): void { g!.winSetDisabledColor(0, color) }
export function GadgetProgressBarSetDisabledBorderColor(g: GameWindow | null, color: number): void { g!.winSetDisabledBorderColor(0, color) }
export function GadgetProgressBarSetDisabledImageLeft(g: GameWindow | null, image: Image | null): void { g!.winSetDisabledImage(0, image) }
export function GadgetProgressBarSetDisabledImageRight(g: GameWindow | null, image: Image | null): void { g!.winSetDisabledImage(1, image) }
export function GadgetProgressBarSetDisabledImageCenter(g: GameWindow | null, image: Image | null): void { g!.winSetDisabledImage(2, image) }
export function GadgetProgressBarSetDisabledImageSmallCenter(g: GameWindow | null, image: Image | null): void { g!.winSetDisabledImage(3, image) }
export function GadgetProgressBarSetDisabledBarColor(g: GameWindow | null, color: number): void { g!.winSetDisabledColor(4, color) }
export function GadgetProgressBarSetDisabledBarBorderColor(g: GameWindow | null, color: number): void { g!.winSetDisabledBorderColor(4, color) }
export function GadgetProgressBarSetDisabledBarImageLeft(g: GameWindow | null, image: Image | null): void { g!.winSetDisabledImage(4, image) }
export function GadgetProgressBarSetDisabledBarImageRight(g: GameWindow | null, image: Image | null): void { g!.winSetDisabledImage(5, image) }
export function GadgetProgressBarSetDisabledBarImageCenter(g: GameWindow | null, image: Image | null): void { g!.winSetDisabledImage(6, image) }
export function GadgetProgressBarSetDisabledBarImageSmallCenter(g: GameWindow | null, image: Image | null): void { g!.winSetDisabledImage(7, image) }
export function GadgetProgressBarGetDisabledColor(g: GameWindow | null): number { return g!.winGetDisabledColor(0) }
export function GadgetProgressBarGetDisabledBorderColor(g: GameWindow | null): number { return g!.winGetDisabledBorderColor(0) }
export function GadgetProgressBarGetDisabledImageLeft(g: GameWindow | null): Image | null { return g!.winGetDisabledImage(0) }
export function GadgetProgressBarGetDisabledImageRight(g: GameWindow | null): Image | null { return g!.winGetDisabledImage(1) }
export function GadgetProgressBarGetDisabledImageCenter(g: GameWindow | null): Image | null { return g!.winGetDisabledImage(2) }
export function GadgetProgressBarGetDisabledImageSmallCenter(g: GameWindow | null): Image | null { return g!.winGetDisabledImage(3) }
export function GadgetProgressBarGetDisabledBarColor(g: GameWindow | null): number { return g!.winGetDisabledColor(4) }
export function GadgetProgressBarGetDisabledBarBorderColor(g: GameWindow | null): number { return g!.winGetDisabledBorderColor(4) }
export function GadgetProgressBarGetDisabledBarImageLeft(g: GameWindow | null): Image | null { return g!.winGetDisabledImage(4) }
export function GadgetProgressBarGetDisabledBarImageRight(g: GameWindow | null): Image | null { return g!.winGetDisabledImage(5) }
export function GadgetProgressBarGetDisabledBarImageCenter(g: GameWindow | null): Image | null { return g!.winGetDisabledImage(6) }
export function GadgetProgressBarGetDisabledBarImageSmallCenter(g: GameWindow | null): Image | null { return g!.winGetDisabledImage(7) }
export function GadgetProgressBarSetHiliteColor(g: GameWindow | null, color: number): void { g!.winSetHiliteColor(0, color) }
export function GadgetProgressBarSetHiliteBorderColor(g: GameWindow | null, color: number): void { g!.winSetHiliteBorderColor(0, color) }
export function GadgetProgressBarSetHiliteImageLeft(g: GameWindow | null, image: Image | null): void { g!.winSetHiliteImage(0, image) }
export function GadgetProgressBarSetHiliteImageRight(g: GameWindow | null, image: Image | null): void { g!.winSetHiliteImage(1, image) }
export function GadgetProgressBarSetHiliteImageCenter(g: GameWindow | null, image: Image | null): void { g!.winSetHiliteImage(2, image) }
export function GadgetProgressBarSetHiliteImageSmallCenter(g: GameWindow | null, image: Image | null): void { g!.winSetHiliteImage(3, image) }
export function GadgetProgressBarSetHiliteBarColor(g: GameWindow | null, color: number): void { g!.winSetHiliteColor(4, color) }
export function GadgetProgressBarSetHiliteBarBorderColor(g: GameWindow | null, color: number): void { g!.winSetHiliteBorderColor(4, color) }
export function GadgetProgressBarSetHiliteBarImageLeft(g: GameWindow | null, image: Image | null): void { g!.winSetHiliteImage(4, image) }
export function GadgetProgressBarSetHiliteBarImageRight(g: GameWindow | null, image: Image | null): void { g!.winSetHiliteImage(5, image) }
export function GadgetProgressBarSetHiliteBarImageCenter(g: GameWindow | null, image: Image | null): void { g!.winSetHiliteImage(6, image) }
export function GadgetProgressBarSetHiliteBarImageSmallCenter(g: GameWindow | null, image: Image | null): void { g!.winSetHiliteImage(7, image) }
export function GadgetProgressBarGetHiliteColor(g: GameWindow | null): number { return g!.winGetHiliteColor(0) }
export function GadgetProgressBarGetHiliteBorderColor(g: GameWindow | null): number { return g!.winGetHiliteBorderColor(0) }
export function GadgetProgressBarGetHiliteImageLeft(g: GameWindow | null): Image | null { return g!.winGetHiliteImage(0) }
export function GadgetProgressBarGetHiliteImageRight(g: GameWindow | null): Image | null { return g!.winGetHiliteImage(1) }
export function GadgetProgressBarGetHiliteImageCenter(g: GameWindow | null): Image | null { return g!.winGetHiliteImage(2) }
export function GadgetProgressBarGetHiliteImageSmallCenter(g: GameWindow | null): Image | null { return g!.winGetHiliteImage(3) }
export function GadgetProgressBarGetHiliteBarColor(g: GameWindow | null): number { return g!.winGetHiliteColor(4) }
export function GadgetProgressBarGetHiliteBarBorderColor(g: GameWindow | null): number { return g!.winGetHiliteBorderColor(4) }
export function GadgetProgressBarGetHiliteBarImageLeft(g: GameWindow | null): Image | null { return g!.winGetHiliteImage(4) }
export function GadgetProgressBarGetHiliteBarImageRight(g: GameWindow | null): Image | null { return g!.winGetHiliteImage(5) }
export function GadgetProgressBarGetHiliteBarImageCenter(g: GameWindow | null): Image | null { return g!.winGetHiliteImage(6) }
export function GadgetProgressBarGetHiliteBarImageSmallCenter(g: GameWindow | null): Image | null { return g!.winGetHiliteImage(7) }
