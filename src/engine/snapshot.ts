/*
 * Command & Conquer Generals Zero Hour(tm)
 * Copyright 2025 Electronic Arts Inc.
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program.  If not, see <http://www.gnu.org/licenses/>.
 */
// Translated to TypeScript from Common/Snapshot.h and Common/System/Snapshot.cpp, and changed.

import type { Xfer } from './xfer.ts'

/** What is saved, loaded and summed. A class with another base says `implements Snapshot`. */
export abstract class Snapshot {
  /** The "light" checksum: XferCRC comes here. */
  abstract crc(xfer: Xfer): void
  /** Saving, loading and the deep checksum: which of them, the xfer knows. */
  abstract xfer(xfer: Xfer): void
  /** Called for each snapshot that was loaded, when all of them are. */
  abstract loadPostProcess(): void

  /** Of the reference: false for a stand-in of a run without a screen. Its block is neither saved nor loaded. */
  isXferEnabled?(): boolean

  destroy(): void {}
}
