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

// Translated to TypeScript and changed: ShroudCrateCollide.cpp and ShroudCrateCollide.h.

import {
  CrateCollide, G, type Module, type ModuleData, type NameKeyType, type Object, StaticNameKey, type Thing, type Xfer, ref,
} from './all.ts'

const nk = new StaticNameKey('ShroudCrateCollide')

/** A crate that clears the shroud for the pickerupper */
export class ShroudCrateCollide extends CrateCollide {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new ShroudCrateCollide(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }

  override executeCrateBehavior(other: Object): boolean {
    const cratePlayer = other.getControllingPlayer()!
    G.ThePartitionManager!.revealMapForPlayer(cratePlayer.getPlayerIndex())

    // Play a crate pickup sound.
    const soundToPlay = G.TheAudio!.getMiscAudio()!.m_crateShroud.clone()
    soundToPlay.setObjectID(other.getID())
    G.TheAudio!.addAudioEvent(soundToPlay)

    return true
  }

  override crc(xfer: Xfer): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
