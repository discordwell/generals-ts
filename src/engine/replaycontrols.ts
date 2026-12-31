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

// Translated to TypeScript and changed: ReplayControls.cpp, and what GUICallbacks.h declares of it.

import { GadgetGameMessage, type GameWindow, type WindowMsgData, WindowMsgHandledType } from './all.ts'

/** Input procedure for the control bar */
export function ReplayControlInput(window: GameWindow, msg: number, mData1: WindowMsgData, mData2: WindowMsgData): WindowMsgHandledType { return WindowMsgHandledType.MSG_IGNORED }

/** System callback for the control bar parent */
export function ReplayControlSystem(window: GameWindow, msg: number, mData1: WindowMsgData, mData2: WindowMsgData): WindowMsgHandledType {
  return msg === GadgetGameMessage.GBM_SELECTED ? WindowMsgHandledType.MSG_HANDLED : WindowMsgHandledType.MSG_IGNORED
}
