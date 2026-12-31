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

// Translated in part to TypeScript and changed: IMEManager.h.
//
// IMEManager.cpp speaks to Windows. Whoever has a keyboard for other scripts makes a heir of IMEManagerInterface.

import { type GameWindow, type Ref, SubsystemInterface, untranslated } from './all.ts'

export abstract class IMEManagerInterface extends SubsystemInterface {
  override destroy(): void { return untranslated('IMEManagerInterface::~IMEManagerInterface') }
  attach(window: GameWindow | null): void { return untranslated('IMEManagerInterface::attach = 0') }
  detatch(): void { return untranslated('IMEManagerInterface::detatch = 0') }
  enable(): void { return untranslated('IMEManagerInterface::enable = 0') }
  disable(): void { return untranslated('IMEManagerInterface::disable = 0') }
  isEnabled(): boolean { return untranslated('IMEManagerInterface::isEnabled = 0') }
  isAttachedTo(window: GameWindow | null): boolean { return untranslated('IMEManagerInterface::isAttachedTo = 0') }
  getWindow(): GameWindow | null { return untranslated('IMEManagerInterface::getWindow = 0') }
  isComposing(): boolean { return untranslated('IMEManagerInterface::isComposing = 0') }
  getCompositionString(string: Ref<string>): void { return untranslated('IMEManagerInterface::getCompositionString = 0') }
  getCompositionCursorPosition(): number { return untranslated('IMEManagerInterface::getCompositionCursorPosition = 0') }
  getIndexBase(): number { return untranslated('IMEManagerInterface::getIndexBase = 0') }
  getCandidateCount(): number { return untranslated('IMEManagerInterface::getCandidateCount = 0') }
  getCandidate(index: number): string | null { return untranslated('IMEManagerInterface::getCandidate = 0') }
  getSelectedCandidateIndex(): number { return untranslated('IMEManagerInterface::getSelectedCandidateIndex = 0') }
  getCandidatePageSize(): number { return untranslated('IMEManagerInterface::getCandidatePageSize = 0') }
  getCandidatePageStart(): number { return untranslated('IMEManagerInterface::getCandidatePageStart = 0') }
  serviceIMEMessage(windowsHandle: void | null, message: number, wParam: number, lParam: number): boolean { return untranslated('IMEManagerInterface::serviceIMEMessage = 0') }
  result(): number { return untranslated('IMEManagerInterface::result = 0') }
}

export function CreateIMEManagerInterface(): IMEManagerInterface | null {
  // The reference has none outside of Windows either, and everybody asks whether there is one.
  return null
}
