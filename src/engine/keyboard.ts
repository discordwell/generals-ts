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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/Keyboard.h. Take this line away when the file is translated.

import { KeyboardIO_StatusType, SubsystemInterface, blank, untranslated } from './all.ts'

export class KeyboardIO {
  key: number = 0
  status: number = 0
  state: number = 0
  sequence: number = 0
}

export class Keyboard extends SubsystemInterface {
  m_modifiers: number = 0
  m_shift2Key: number = 0
  m_keys: (KeyboardIO)[] = Array.from({ length: 256 }, () => blank(() => new KeyboardIO()))
  m_keyStatus: (KeyboardIO)[] = Array.from({ length: 256 }, () => blank(() => new KeyboardIO()))
  m_keyNames: (((...args: any[]) => any) | null)[] = Array.from({ length: 256 }, () => null)
  m_inputFrame: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('Keyboard::~Keyboard') }
  override init(): void { return untranslated('Keyboard::init') }
  override reset(): void { return untranslated('Keyboard::reset') }
  override update(): void { return untranslated('Keyboard::update') }
  getCapsState(): boolean { return untranslated('Keyboard::getCapsState = 0') }
  createStreamMessages(): void { return untranslated('Keyboard::createStreamMessages') }
  isShift(): boolean { return untranslated('Keyboard::isShift') }
  isCtrl(): boolean { return untranslated('Keyboard::isCtrl') }
  isAlt(): boolean { return untranslated('Keyboard::isAlt') }
  getModifierFlags(): number { return untranslated('Keyboard::getModifierFlags') }
  resetKeys(): void { return untranslated('Keyboard::resetKeys') }
  getFirstKey(): KeyboardIO | null { return untranslated('Keyboard::getFirstKey') }
  setKeyStatusData(key: number, data: KeyboardIO_StatusType): void { return untranslated('Keyboard::setKeyStatusData') }
  translateKey(keyCode: number): number { return untranslated('Keyboard::translateKey') }
  getPrintableKey(key: number, state: number): number { return untranslated('Keyboard::getPrintableKey') }
  getKey(key: KeyboardIO | null): void { return untranslated('Keyboard::getKey = 0') }
  initKeyNames(): void { return untranslated('Keyboard::initKeyNames') }
  updateKeys(): void { return untranslated('Keyboard::updateKeys') }
  checkKeyRepeat(): boolean { return untranslated('Keyboard::checkKeyRepeat') }
  getKeyStatusData(key: number): number { return untranslated('Keyboard::getKeyStatusData') }
  getKeyStateBit(key: number, bit: number): boolean { return untranslated('Keyboard::getKeyStateBit') }
  getKeySequenceData(key: number): number { return untranslated('Keyboard::getKeySequenceData') }
  setKeyStateData(key: number, data: number): void { return untranslated('Keyboard::setKeyStateData') }
}
