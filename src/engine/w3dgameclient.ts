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

// Skeleton written by tools/skeletons.ts from GameEngineDevice/Include/W3DDevice/GameClient/W3DGameClient.h. Take this line away when the file is translated.

import { Coord3D, DirectInputKeyboard, Display, DisplayStringManager, Drawable, DrawableStatus, FontLibrary, GameClient, GameWindowManager, InGameUI, Keyboard, Mouse, Object, Scorches, SnowManager, TerrainVisual, ThingTemplate, TimeOfDay, VideoPlayerInterface, W3DMouse, WinMainFile, untranslated } from './all.ts'

export class W3DGameClient extends GameClient {
  constructor() { super(...([] as unknown as ConstructorParameters<typeof GameClient>));  }
  override destroy(): void { return untranslated('W3DGameClient::~W3DGameClient') }
  override friend_createDrawable(thing: ThingTemplate | null, statusBits?: DrawableStatus): Drawable | null { return untranslated('W3DGameClient::friend_createDrawable') }
  override init(): void { return untranslated('W3DGameClient::init') }
  override update(): void { return untranslated('W3DGameClient::update') }
  override reset(): void { return untranslated('W3DGameClient::reset') }
  override addScorch(pos: Coord3D | null, radius: number, type: Scorches): void { return untranslated('W3DGameClient::addScorch') }
  override createRayEffectByTemplate(start: Coord3D | null, end: Coord3D | null, tmpl: ThingTemplate | null): void { return untranslated('W3DGameClient::createRayEffectByTemplate') }
  override setTimeOfDay(tod: TimeOfDay): void { return untranslated('W3DGameClient::setTimeOfDay') }
  override setTeamColor(red: number, green: number, blue: number): void { return untranslated('W3DGameClient::setTeamColor') }
  override adjustLOD(adj: number): void { return untranslated('W3DGameClient::adjustLOD') }
  override notifyTerrainObjectMoved(obj: Object | null): void { return untranslated('W3DGameClient::notifyTerrainObjectMoved') }
  override createKeyboard(): Keyboard { return new DirectInputKeyboard() }
  override createMouse(): Mouse {
    const mouse = new W3DMouse()
    WinMainFile.TheWin32Mouse = mouse // global cheat for the WndProc()
    return mouse
  }
  override createGameDisplay(): Display | null { return untranslated('W3DGameClient::createGameDisplay') }
  override createInGameUI(): InGameUI | null { return untranslated('W3DGameClient::createInGameUI') }
  override createWindowManager(): GameWindowManager | null { return untranslated('W3DGameClient::createWindowManager') }
  override createFontLibrary(): FontLibrary | null { return untranslated('W3DGameClient::createFontLibrary') }
  override createDisplayStringManager(): DisplayStringManager | null { return untranslated('W3DGameClient::createDisplayStringManager') }
  override createVideoPlayer(): VideoPlayerInterface | null { return untranslated('W3DGameClient::createVideoPlayer') }
  override createTerrainVisual(): TerrainVisual | null { return untranslated('W3DGameClient::createTerrainVisual') }
  override createSnowManager(): SnowManager | null { return untranslated('W3DGameClient::createSnowManager') }
  override setFrameRate(msecsPerFrame: number): void { return untranslated('W3DGameClient::setFrameRate') }
}
