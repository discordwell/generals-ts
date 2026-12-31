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

// Translated to TypeScript and changed: CopyProtection.h and CopyProtection.cpp.
//
// The C++ asks Electronic Arts' launcher through Windows: a mutex, an event, a message and shared memory. There is none of these here, so each function gives what
// the C++ gives where no launcher runs. The reference has neither the file nor its callers, which stand behind #ifdef DO_COPY_PROTECTION: leave them out. The one in
// GameLogic::update would end the game in frame 1024.

export class CopyProtect {
  /** The text that the launcher shares with the game. */
  static s_protectedData: string | null = null

  static isLauncherRunning(): boolean { return false }

  /** The C++ looks for the launcher's event for a minute before it gives up. */
  static notifyLauncher(): boolean { return false }

  static checkForMessage(message: number, lParam: number): void {
    if (message === 0xbeef) CopyProtect.s_protectedData = null
  }

  static validate(): boolean { return CopyProtect.s_protectedData === 'Play the "Command & Conquer: Generals" Multiplayer Test.' }

  static shutdown(): void { CopyProtect.s_protectedData = null }
}
