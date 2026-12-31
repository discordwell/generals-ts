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

// Translated to TypeScript and changed: Win32GameEngine.h and SDL3GameEngine.h of GeneralsX, as far as a game without a screen needs them.

import {
  type ArchiveFileSystem, type AudioManager, type FunctionLexicon, type GameClient, GameEngine, GameLogic, HeadlessGameClient, type LocalFileSystem, type ModuleFactory, NullAudioManager,
  type ParticleSystemManager, ParticleSystemManagerDummy, type Radar, RadarDummy, ThingFactory, W3DFunctionLexicon, W3DModuleFactory, W3DTerrainLogic, Win32BIGFileSystem, Win32LocalFileSystem,
} from './all.ts'

/** The engine for a game that nobody watches: a recording that is played, or a comparison with the original. */
export class HeadlessGameEngine extends GameEngine {
  override createLocalFileSystem(): LocalFileSystem { return new Win32LocalFileSystem() }
  override createArchiveFileSystem(): ArchiveFileSystem { return new Win32BIGFileSystem() }
  override createGameLogic(): GameLogic { return new HeadlessGameLogic() }
  override createGameClient(): GameClient { return new HeadlessGameClient() }
  override createModuleFactory(): ModuleFactory { return new W3DModuleFactory() }
  override createThingFactory(): ThingFactory { return new ThingFactory() }
  override createFunctionLexicon(): FunctionLexicon { return new W3DFunctionLexicon() }
  override createRadar(): Radar { return new RadarDummy() }
  override createWebBrowser(): unknown { return null }
  override createParticleSystemManager(): ParticleSystemManager { return new ParticleSystemManagerDummy() }
  override createAudioManager(): AudioManager { return new NullAudioManager() }
}

/** W3DGameLogic.h */
class HeadlessGameLogic extends GameLogic {
  override createTerrainLogic(): W3DTerrainLogic { return new W3DTerrainLogic() }
}
