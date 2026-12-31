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

// Translated to TypeScript and changed: GameMain.cpp.

import { CreateGameEngine, G } from './all.ts'

/** This is the entry point for the game system. */
export function GameMain(argc: number, argv: string[]): void {
  // initialize the game engine using factory function
  G.TheGameEngine = CreateGameEngine()
  G.TheGameEngine!.init_int_char(argc, argv)

  // run it
  G.TheGameEngine!.execute()

  // since execute() returned, we are exiting the game
  G.TheGameEngine!.destroy()
  G.TheGameEngine = null
}
