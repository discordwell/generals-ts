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

// Translated to TypeScript and changed: Money.h, Money.cpp.
//
// The reference also counts the income of the last minute, which it shows and does not save, and has a volume of its own for the two sounds. Both are left out.

import { type AudioEventRTS, G, INI, type Ref, Snapshot, type Xfer, ref, refTo } from './all.ts'

export class Money extends Snapshot {
  m_money = 0
  m_playerIndex = 0

  /** operator= */
  set(that: Money): this {
    this.m_money = that.m_money
    this.m_playerIndex = that.m_playerIndex
    return this
  }

  init(): void {
    this.m_money = 0
  }

  countMoney(): number {
    return this.m_money
  }

  /** Returns the amount withdrawn, which may be less than wanted. Many callers hand over an Int, which the C++ makes unsigned here. */
  withdraw(amountToWithdraw: number, playSound = true): number {
    amountToWithdraw >>>= 0
    if (amountToWithdraw > this.m_money) amountToWithdraw = this.m_money

    if (amountToWithdraw === 0) return amountToWithdraw

    if (playSound) this.triggerAudioEvent(G.TheAudio!.getMiscAudio()!.m_moneyWithdrawSound)

    this.m_money = (this.m_money - amountToWithdraw) >>> 0

    return amountToWithdraw
  }

  deposit(amountToDeposit: number, playSound = true): void {
    amountToDeposit >>>= 0
    if (amountToDeposit === 0) return

    if (playSound) this.triggerAudioEvent(G.TheAudio!.getMiscAudio()!.m_moneyDepositSound)

    this.m_money = (this.m_money + amountToDeposit) >>> 0

    if (amountToDeposit > 0) {
      const player = G.ThePlayerList!.getNthPlayer(this.m_playerIndex)
      if (player) player.getAcademyStats()!.recordIncome()
    }
  }

  setPlayerIndex(ndx: number): void {
    this.m_playerIndex = ndx
  }

  static parseMoneyAmount(ini: INI, instance: unknown, store: Ref<Money>, userData: unknown): void {
    const money = store.value
    INI.parseUnsignedInt(ini, instance, refTo(money, 'm_money'), userData)
  }

  /** Compares everything except m_playerIndex. */
  amountEqual(that: Money): boolean {
    return this.m_money === that.m_money
  }

  /** The reference's name for what the C++ writes out twice. It makes the copy only for a sound that is played. */
  triggerAudioEvent(audioEvent: AudioEventRTS): void {
    const event = audioEvent.clone()
    event.setPlayerIndex(this.m_playerIndex)
    G.TheAudio!.addAudioEvent(event)
  }

  override crc(_xfer: Xfer): void {}

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    xfer.xferUnsignedInt(refTo(this, 'm_money'))
  }

  override loadPostProcess(): void {}
}
