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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/GameClient.h. Take this line away when the file is translated.

import { CommandTranslator, CommandTranslator_CommandEvaluateType, Coord3D, Display, DisplayStringManager, Drawable, DrawableID, DrawableStatus, FontLibrary, GameMessage, GameMessageDisposition, GameMessageTranslator, GameMessage_Type, GameWindowManager, InGameUI, Keyboard, Mouse, Object, RayEffectData, Region3D, Scorches, Snapshot, SnowManager, SubsystemInterface, TerrainVisual, ThingTemplate, TimeOfDay, VideoPlayerInterface, Xfer, untranslated } from './all.ts'

export class GameClientMessageDispatcher extends GameMessageTranslator {
  override translateGameMessage(msg: GameMessage | null): GameMessageDisposition { return untranslated('GameClientMessageDispatcher::translateGameMessage') }
  override destroy(): void { return untranslated('GameClientMessageDispatcher::~GameClientMessageDispatcher') }
}

export class GameClient extends SubsystemInterface implements Snapshot {
  m_frame: number = 0
  m_drawableList: Drawable | null = null
  m_drawableVector: (Drawable | null)[] = []
  m_nextDrawableID: DrawableID = 0 as DrawableID
  m_translators: (number)[] = Array.from({ length: 32 }, () => 0)
  m_numTranslators: number = 0
  m_commandTranslator: CommandTranslator | null = null
  m_renderedObjectCount: number = 0
  m_drawableTOC: (GameClient_DrawableTOCEntry)[] = []
  m_textBearingDrawableList: (Drawable | null)[] = []
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('GameClient::~GameClient') }
  override init(): void { return untranslated('GameClient::init') }
  override update(): void { return untranslated('GameClient::update') }
  override reset(): void { return untranslated('GameClient::reset') }
  setFrame(frame: number): void { return untranslated('GameClient::setFrame') }
  registerDrawable(draw: Drawable | null): void { return untranslated('GameClient::registerDrawable') }
  addDrawableToLookupTable(draw: Drawable | null): void { return untranslated('GameClient::addDrawableToLookupTable') }
  removeDrawableFromLookupTable(draw: Drawable | null): void { return untranslated('GameClient::removeDrawableFromLookupTable') }
  findDrawableByID(id: DrawableID): Drawable | null { return untranslated('GameClient::findDrawableByID') }
  setDrawableIDCounter(nextDrawableID: DrawableID): void { return untranslated('GameClient::setDrawableIDCounter') }
  getDrawableIDCounter(): DrawableID { return untranslated('GameClient::getDrawableIDCounter') }
  firstDrawable(): Drawable | null { return untranslated('GameClient::firstDrawable') }
  evaluateContextCommand(draw: Drawable | null, pos: Coord3D | null, cmdType: CommandTranslator_CommandEvaluateType): GameMessage_Type { return untranslated('GameClient::evaluateContextCommand') }
  addTextBearingDrawable(tbd: Drawable | null): void { return untranslated('GameClient::addTextBearingDrawable') }
  flushTextBearingDrawables(): void { return untranslated('GameClient::flushTextBearingDrawables') }
  updateFakeDrawables(): void { return untranslated('GameClient::updateFakeDrawables') }
  removeFromRayEffects(draw: Drawable | null): void { return untranslated('GameClient::removeFromRayEffects') }
  getRayEffectData(draw: Drawable | null, effectData: RayEffectData | null): void { return untranslated('GameClient::getRayEffectData') }
  createRayEffectByTemplate(start: Coord3D | null, end: Coord3D | null, tmpl: ThingTemplate | null): void { return untranslated('GameClient::createRayEffectByTemplate = 0') }
  addScorch(pos: Coord3D | null, radius: number, type: Scorches): void { return untranslated('GameClient::addScorch = 0') }
  loadMap(mapName: string): boolean { return untranslated('GameClient::loadMap') }
  unloadMap(mapName: string): void { return untranslated('GameClient::unloadMap') }
  iterateDrawablesInRegion(region: Region3D | null, userFunc: ((...args: any[]) => any) | null, userData: void | null): void { return untranslated('GameClient::iterateDrawablesInRegion') }
  friend_createDrawable(thing: ThingTemplate | null, statusBits?: DrawableStatus): Drawable | null { return untranslated('GameClient::friend_createDrawable = 0') }
  destroyDrawable(draw: Drawable | null): void { return untranslated('GameClient::destroyDrawable') }
  setTimeOfDay(tod: TimeOfDay): void { return untranslated('GameClient::setTimeOfDay') }
  selectDrawablesInGroup(group: number): void { return untranslated('GameClient::selectDrawablesInGroup') }
  assignSelectedDrawablesToGroup(group: number): void { return untranslated('GameClient::assignSelectedDrawablesToGroup') }
  getFrame(): number { return untranslated('GameClient::getFrame') }
  setTeamColor(red: number, green: number, blue: number): void { return untranslated('GameClient::setTeamColor = 0') }
  adjustLOD(adj: number): void { return untranslated('GameClient::adjustLOD = 0') }
  releaseShadows(): void { return untranslated('GameClient::releaseShadows') }
  allocateShadows(): void { return untranslated('GameClient::allocateShadows') }
  preloadAssets(timeOfDay: TimeOfDay): void { return untranslated('GameClient::preloadAssets') }
  getDrawableList(): Drawable | null { return untranslated('GameClient::getDrawableList') }
  resetRenderedObjectCount(): void { return untranslated('GameClient::resetRenderedObjectCount') }
  getRenderedObjectCount(): number { return untranslated('GameClient::getRenderedObjectCount') }
  incrementRenderedObjectCount(): void { return untranslated('GameClient::incrementRenderedObjectCount') }
  notifyTerrainObjectMoved(obj: Object | null): void { return untranslated('GameClient::notifyTerrainObjectMoved = 0') }
  crc(xfer: Xfer | null): void { return untranslated('GameClient::crc') }
  xfer(xfer: Xfer | null): void { return untranslated('GameClient::xfer') }
  loadPostProcess(): void { return untranslated('GameClient::loadPostProcess') }
  allocDrawableID(): DrawableID { return untranslated('GameClient::allocDrawableID') }
  createGameDisplay(): Display | null { return untranslated('GameClient::createGameDisplay = 0') }
  createInGameUI(): InGameUI | null { return untranslated('GameClient::createInGameUI = 0') }
  createWindowManager(): GameWindowManager | null { return untranslated('GameClient::createWindowManager = 0') }
  createFontLibrary(): FontLibrary | null { return untranslated('GameClient::createFontLibrary = 0') }
  createDisplayStringManager(): DisplayStringManager | null { return untranslated('GameClient::createDisplayStringManager = 0') }
  createVideoPlayer(): VideoPlayerInterface | null { return untranslated('GameClient::createVideoPlayer = 0') }
  createTerrainVisual(): TerrainVisual | null { return untranslated('GameClient::createTerrainVisual = 0') }
  createKeyboard(): Keyboard | null { return untranslated('GameClient::createKeyboard = 0') }
  createMouse(): Mouse | null { return untranslated('GameClient::createMouse = 0') }
  createSnowManager(): SnowManager | null { return untranslated('GameClient::createSnowManager = 0') }
  setFrameRate(msecsPerFrame: number): void { return untranslated('GameClient::setFrameRate = 0') }
  addTOCEntry(name: string, id: number): void { return untranslated('GameClient::addTOCEntry') }
  findTOCEntryByName(name: string): GameClient_DrawableTOCEntry | null { return untranslated('GameClient::findTOCEntryByName') }
  findTOCEntryById(id: number): GameClient_DrawableTOCEntry | null { return untranslated('GameClient::findTOCEntryById') }
  xferDrawableTOC(xfer: Xfer | null): void { return untranslated('GameClient::xferDrawableTOC') }
}

export class GameClient_DrawableTOCEntry {
  name: string = ''
  id: number = 0
}
