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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/GameEngine.h. Take this line away when the file is translated.

import { ArchiveFileSystem, AudioManager, FileSystem, FunctionLexicon, GameClient, GameLogic, LocalFileSystem, MessageStream, ModuleFactory, ParticleSystemManager, Radar, SubsystemInterface, ThingFactory, untranslated } from './all.ts'

export class GameEngine extends SubsystemInterface {
  m_maxFPS: number = 0
  m_quitting: boolean = false
  m_isActive: boolean = false
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('GameEngine::~GameEngine') }
  override init(): void { return untranslated('GameEngine::init') }
  init_int_char(argc: number, argv: string | null): void { return untranslated('GameEngine::init(int, char **)') }
  override reset(): void { return untranslated('GameEngine::reset') }
  override update(): void { return untranslated('GameEngine::update') }
  execute(): void { return untranslated('GameEngine::execute') }
  setFramesPerSecondLimit(fps: number): void { return untranslated('GameEngine::setFramesPerSecondLimit') }
  getFramesPerSecondLimit(): number { return untranslated('GameEngine::getFramesPerSecondLimit') }
  setQuitting(quitting: boolean): void { return untranslated('GameEngine::setQuitting') }
  getQuitting(): boolean { return untranslated('GameEngine::getQuitting') }
  isMultiplayerSession(): boolean { return untranslated('GameEngine::isMultiplayerSession') }
  serviceWindowsOS(): void { return untranslated('GameEngine::serviceWindowsOS') }
  isActive(): boolean { return untranslated('GameEngine::isActive') }
  setIsActive(isActive: boolean): void { return untranslated('GameEngine::setIsActive') }
  createFileSystem(): FileSystem | null { return untranslated('GameEngine::createFileSystem') }
  createLocalFileSystem(): LocalFileSystem | null { return untranslated('GameEngine::createLocalFileSystem = 0') }
  createArchiveFileSystem(): ArchiveFileSystem | null { return untranslated('GameEngine::createArchiveFileSystem = 0') }
  createGameLogic(): GameLogic | null { return untranslated('GameEngine::createGameLogic = 0') }
  createGameClient(): GameClient | null { return untranslated('GameEngine::createGameClient = 0') }
  createMessageStream(): MessageStream | null { return untranslated('GameEngine::createMessageStream') }
  createModuleFactory(): ModuleFactory | null { return untranslated('GameEngine::createModuleFactory = 0') }
  createThingFactory(): ThingFactory | null { return untranslated('GameEngine::createThingFactory = 0') }
  createFunctionLexicon(): FunctionLexicon | null { return untranslated('GameEngine::createFunctionLexicon = 0') }
  createRadar(): Radar | null { return untranslated('GameEngine::createRadar = 0') }
  createWebBrowser(): unknown { return untranslated('GameEngine::createWebBrowser = 0') }
  createParticleSystemManager(): ParticleSystemManager | null { return untranslated('GameEngine::createParticleSystemManager = 0') }
  createAudioManager(): AudioManager | null { return untranslated('GameEngine::createAudioManager = 0') }
}

export function CreateGameEngine(): GameEngine | null { return untranslated('CreateGameEngine') }

export function GameMain(argc: number, argv: string | null): void { return untranslated('GameMain') }
