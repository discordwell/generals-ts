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

// Translated to TypeScript and changed: ww3d.cpp and ww3d.h, as far as objects and animations ask for it. The rest opens a window and draws.

export class WW3D {
  private static SyncTime = 0
  private static PreviousSyncTime = 0
  private static DefaultNativeScreenSize = 1

  /** The time of all animations, in milliseconds. Whoever draws sets it before each picture. */
  static Sync(sync_time: number): void {
    WW3D.PreviousSyncTime = WW3D.SyncTime
    WW3D.SyncTime = sync_time >>> 0
  }
  static Get_Sync_Time(): number { return WW3D.SyncTime }
  static Get_Frame_Time(): number { return (WW3D.SyncTime - WW3D.PreviousSyncTime) >>> 0 }

  static Set_Default_Native_Screen_Size(dnss: number): void { WW3D.DefaultNativeScreenSize = dnss }
  static Get_Default_Native_Screen_Size(): number { return WW3D.DefaultNativeScreenSize }
}
