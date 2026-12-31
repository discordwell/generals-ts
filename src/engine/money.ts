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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/Money.h. Take this line away when the file is translated.

import { INI, Snapshot, Xfer, untranslated } from './all.ts'

export class Money extends Snapshot {
  m_money: number = 0
  m_playerIndex: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Snapshot>));  }
  init(): void { return untranslated('Money::init') }
  countMoney(): number { return untranslated('Money::countMoney') }
  withdraw(amountToWithdraw: number, playSound?: boolean): number { return untranslated('Money::withdraw') }
  deposit(amountToDeposit: number, playSound?: boolean): void { return untranslated('Money::deposit') }
  setPlayerIndex(ndx: number): void { return untranslated('Money::setPlayerIndex') }
  static parseMoneyAmount(ini: INI | null, instance: void | null, store: void | null, userData: void | null): void { return untranslated('Money::parseMoneyAmount') }
  amountEqual(that: Money): boolean { return untranslated('Money::amountEqual') }
  override crc(xfer: Xfer | null): void { return untranslated('Money::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('Money::xfer') }
  override loadPostProcess(): void { return untranslated('Money::loadPostProcess') }
}
