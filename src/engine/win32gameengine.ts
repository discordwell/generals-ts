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

// Translated to TypeScript and changed: Win32GameEngine.h and Win32GameEngine.cpp, and W3DGameLogic.h.

import {
  type ArchiveFileSystem, AudioAffect, type AudioManager, D3D8, type FunctionLexicon, G, type GameClient, GameEngine, GameLogic, GetMessage, type GhostObjectManager, HeadlessGameClient, type LocalFileSystem,
  MilesAudioManager, type ModuleFactory, NullAudioManager, ParticleSystemManagerDummy, RadarDummy, type ParticleSystemManager, type Radar, ThingFactory, W3DFunctionLexicon, W3DGameClient, W3DGhostObjectManager, W3DModuleFactory,
  W3DParticleSystemManager, W3DRadar, W3DTerrainLogic, Win32BIGFileSystem, Win32LocalFileSystem, WinMainFile, WndProc,
} from './all.ts'
import { MSS32 } from './mss.ts'

/** The engine with a screen, a mouse and sound. */
export class Win32GameEngine extends GameEngine {
  private m_wasIconic = false

  /**
   * Update the game engine by updating the GameClient and GameLogic singletons.
   *
   * The C++ waits in here while the window is put away. A worker cannot, so whoever calls this asks isIconic() first and comes again when the window is back.
   */
  override update(): void {
    // call the engine normal update
    super.update()

    if (this.m_wasIconic) {
      this.m_wasIconic = false
      // When we are alt-tabbed out... the MilesAudioManager seems to go into a coma sometimes
      // and not regain focus properly when we come back. This seems to wake it up nicely.
      const aa = AudioAffect.AudioAffect_SystemSetting
      G.TheAudio!.setVolume(G.TheAudio!.getVolume(aa), aa)
    }

    // allow windows to perform regular windows maintenance stuff like msgs
    this.serviceWindowsOS()
  }

  /** The part of the C++'s update() that runs again and again while the window is put away. True as long as it is. */
  isIconic(): boolean {
    if (!WinMainFile.IsIconic) return false
    this.m_wasIconic = true
    this.serviceWindowsOS()
    return !this.getQuitting()
  }

  override serviceWindowsOS(): void {
    for (let msg = GetMessage(); msg; msg = GetMessage()) {
      WinMainFile.TheMessageTime = msg.time
      // translate and dispatch the message
      WndProc(msg.message, msg.wParam, msg.lParam)
      WinMainFile.TheMessageTime = 0
    }
  }

  override createLocalFileSystem(): LocalFileSystem { return new Win32LocalFileSystem() }
  override createArchiveFileSystem(): ArchiveFileSystem { return new Win32BIGFileSystem() }
  override createGameLogic(): GameLogic { return new W3DGameLogic() }
  override createGameClient(): GameClient { return D3D8.Direct3DCreate8 ? new W3DGameClient() : new HeadlessGameClient() }
  override createModuleFactory(): ModuleFactory { return new W3DModuleFactory() }
  override createThingFactory(): ThingFactory { return new ThingFactory() }
  override createFunctionLexicon(): FunctionLexicon { return new W3DFunctionLexicon() }
  override createRadar(): Radar { return D3D8.Direct3DCreate8 ? new W3DRadar() : new RadarDummy() }
  override createWebBrowser(): unknown { return null }
  override createParticleSystemManager(): ParticleSystemManager { return D3D8.Direct3DCreate8 ? new W3DParticleSystemManager() : new ParticleSystemManagerDummy() }
  override createAudioManager(): AudioManager { return MSS32.dll ? new MilesAudioManager() : new NullAudioManager() }
}

export class W3DGameLogic extends GameLogic {
  override createTerrainLogic(): W3DTerrainLogic { return new W3DTerrainLogic() }
  override createGhostObjectManager(): GhostObjectManager { return D3D8.Direct3DCreate8 ? new W3DGhostObjectManager() : super.createGhostObjectManager() }
}
