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

// Translated to TypeScript and changed: HealCrateCollide.cpp and HealCrateCollide.h.

import { CrateCollide, G, type Module, type ModuleData, type NameKeyType, type Object, StaticNameKey, type Thing, type Xfer, ref } from './all.ts'

const nk = new StaticNameKey('HealCrateCollide')

/** A crate that heals everything owned by the collider */
export class HealCrateCollide extends CrateCollide {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(thing, moduleData) }
  override destroy(): void { super.destroy() }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new HealCrateCollide(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }

  override executeCrateBehavior(other: Object | null): boolean {
    const cratePlayer = other!.getControllingPlayer()!
    cratePlayer.healAllObjects()

    // Play a crate pickup sound.
    const soundToPlay = G.TheAudio!.getMiscAudio()!.m_crateHeal.clone()
    soundToPlay.setPosition(other!.getPosition())
    G.TheAudio!.addAudioEvent(soundToPlay)

    return true
  }

  override crc(xfer: Xfer | null): void { super.crc(xfer) }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    super.xfer(xfer)
  }

  override loadPostProcess(): void { super.loadPostProcess() }
}
