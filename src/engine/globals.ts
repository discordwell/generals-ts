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

// Translated to TypeScript and changed: the global variables of the engine, which the C++ declares in the headers of their classes.

import type { GameTextInterface } from './gametext.ts'
import type { AudioEventRTS, DynamicAudioEventRTS } from './ini.ts'
import type { NameKeyGenerator } from './namekeygenerator.ts'
import type { Ref } from './ref.ts'
import type { Snapshot } from './snapshot.ts'
import type { UpgradeTemplate } from './xfer.ts'

type Find = (name: string) => unknown
interface OpenFile {
  size(): number
  read(buffer: Uint8Array, bytes: number): number
  readEntireAndClose(): Uint8Array
  close(): void
}

/** Where a class is not translated yet, its variable has the functions that others call, as its type. */
export const G = {
  TheFileSystem: null as {
    openFile(filename: string, access: number): OpenFile | null
    /** Adds the names in the order of the C++'s FilenameList: without regard to upper and lower case, and each once. */
    getFileListInDirectory(directory: string, searchName: string, filenameList: string[], searchSubdirectories: boolean): void
  } | null,
  TheGameText: null as GameTextInterface | null,
  TheMappedImageCollection: null as { findImageByName: Find } | null,
  TheAnim2DCollection: null as { findTemplate: Find } | null,
  TheAudio: null as { getInfoForAudioEvent(eventToFindAndFill: AudioEventRTS): void } | null,
  TheThingFactory: null as { findTemplate: Find } | null,
  TheArmorStore: null as { findArmorTemplate: Find } | null,
  TheWeaponStore: null as { findWeaponTemplate: Find } | null,
  TheFXListStore: null as { findFXList: Find } | null,
  TheParticleSystemManager: null as { findTemplate: Find } | null,
  TheDamageFXStore: null as { findDamageFX: Find } | null,
  TheObjectCreationListStore: null as { findObjectCreationList: Find } | null,
  TheUpgradeCenter: null as { firstUpgradeTemplate(): UpgradeTemplate | null, findUpgrade(name: string): UpgradeTemplate | null } | null,
  TheSpecialPowerStore: null as { findSpecialPowerTemplate: Find } | null,
  TheScienceStore: null as {
    friend_lookupScience(scienceName: string): number
    getInternalNameForScience(science: number): string
    getScienceFromInternalName(name: string): number
  } | null,
  DynamicAudioEventRTS: null as (new () => DynamicAudioEventRTS) | null,
  DamageTypeFlags: { s_bitNameList: [] as readonly (string | null)[] },
  TheDeathNames: [] as readonly (string | null)[],
  TheVeterancyNames: [] as readonly (string | null)[],
  TheGameState: null as {
    realMapPathToPortableMapPath(path: string): string
    portableMapPathToRealMapPath(path: string): string
    addPostProcessSnapshot(snapshot: Snapshot): void
  } | null,
  KindOfMaskType: null as { getNameFromSingleBit(i: number): string | null, getSingleBitFromName(token: string): number } | null,
  TheNameKeyGenerator: null as NameKeyGenerator | null,
  TheLanguageFilter: null as { filterLine(line: Ref<string>): void } | null,
}
