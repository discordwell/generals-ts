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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/ControlBarScheme.h. Take this line away when the file is translated.

import { Coord2D, type FieldParse, ICoord2D, INI, Image, Player, PlayerTemplate, TimeOfDay, blank, untranslated } from './all.ts'

export class ControlBarSchemeImage {
  m_name: string = ''
  m_position: ICoord2D = blank(() => new ICoord2D())
  m_size: ICoord2D = blank(() => new ICoord2D())
  m_image: Image | null = null
  m_layer: number = 0
  constructor() {  }
  destroy(): void { return untranslated('ControlBarSchemeImage::~ControlBarSchemeImage') }
}

export class ControlBarSchemeAnimation {
  m_name: string = ''
  m_animType: number = 0
  m_animImage: ControlBarSchemeImage | null = null
  m_animDuration: number = 0
  m_finalPos: ICoord2D = blank(() => new ICoord2D())
  m_startPos: ICoord2D = blank(() => new ICoord2D())
  m_currentFrame: number = 0
  constructor() {  }
  destroy(): void { return untranslated('ControlBarSchemeAnimation::~ControlBarSchemeAnimation') }
  getCurrentFrame(): number { return untranslated('ControlBarSchemeAnimation::getCurrentFrame') }
  setCurrentFrame(currentFrame: number): void { return untranslated('ControlBarSchemeAnimation::setCurrentFrame') }
  getStartPos(): ICoord2D { return untranslated('ControlBarSchemeAnimation::getStartPos') }
  setStartPos(startPos: ICoord2D): void { return untranslated('ControlBarSchemeAnimation::setStartPos') }
}

export class ControlBarScheme {
  m_name: string = ''
  m_ScreenCreationRes: ICoord2D = blank(() => new ICoord2D())
  m_side: string = ''
  m_buttonQueueImage: Image | null = null
  m_rightHUDImage: Image | null = null
  m_buildUpClockColor: number = 0
  m_borderBuildColor: number = 0
  m_borderActionColor: number = 0
  m_borderUpgradeColor: number = 0
  m_borderSystemColor: number = 0
  m_commandBarBorderColor: number = 0
  m_optionsButtonEnable: Image | null = null
  m_optionsButtonHightlited: Image | null = null
  m_optionsButtonPushed: Image | null = null
  m_optionsButtonDisabled: Image | null = null
  m_idleWorkerButtonEnable: Image | null = null
  m_idleWorkerButtonHightlited: Image | null = null
  m_idleWorkerButtonPushed: Image | null = null
  m_idleWorkerButtonDisabled: Image | null = null
  m_buddyButtonEnable: Image | null = null
  m_buddyButtonHightlited: Image | null = null
  m_buddyButtonPushed: Image | null = null
  m_buddyButtonDisabled: Image | null = null
  m_beaconButtonEnable: Image | null = null
  m_beaconButtonHightlited: Image | null = null
  m_beaconButtonPushed: Image | null = null
  m_beaconButtonDisabled: Image | null = null
  m_genBarButtonIn: Image | null = null
  m_genBarButtonOn: Image | null = null
  m_toggleButtonUpIn: Image | null = null
  m_toggleButtonUpOn: Image | null = null
  m_toggleButtonUpPushed: Image | null = null
  m_toggleButtonDownIn: Image | null = null
  m_toggleButtonDownOn: Image | null = null
  m_toggleButtonDownPushed: Image | null = null
  m_generalButtonEnable: Image | null = null
  m_generalButtonHightlited: Image | null = null
  m_generalButtonPushed: Image | null = null
  m_generalButtonDisabled: Image | null = null
  m_uAttackButtonEnable: Image | null = null
  m_uAttackButtonHightlited: Image | null = null
  m_uAttackButtonPushed: Image | null = null
  m_minMaxButtonEnable: Image | null = null
  m_minMaxButtonHightlited: Image | null = null
  m_minMaxButtonPushed: Image | null = null
  m_genArrow: Image | null = null
  m_moneyUL: ICoord2D = blank(() => new ICoord2D())
  m_moneyLR: ICoord2D = blank(() => new ICoord2D())
  m_minMaxUL: ICoord2D = blank(() => new ICoord2D())
  m_minMaxLR: ICoord2D = blank(() => new ICoord2D())
  m_generalUL: ICoord2D = blank(() => new ICoord2D())
  m_generalLR: ICoord2D = blank(() => new ICoord2D())
  m_uAttackUL: ICoord2D = blank(() => new ICoord2D())
  m_uAttackLR: ICoord2D = blank(() => new ICoord2D())
  m_optionsUL: ICoord2D = blank(() => new ICoord2D())
  m_optionsLR: ICoord2D = blank(() => new ICoord2D())
  m_workerUL: ICoord2D = blank(() => new ICoord2D())
  m_workerLR: ICoord2D = blank(() => new ICoord2D())
  m_chatUL: ICoord2D = blank(() => new ICoord2D())
  m_chatLR: ICoord2D = blank(() => new ICoord2D())
  m_beaconUL: ICoord2D = blank(() => new ICoord2D())
  m_beaconLR: ICoord2D = blank(() => new ICoord2D())
  m_powerBarUL: ICoord2D = blank(() => new ICoord2D())
  m_powerBarLR: ICoord2D = blank(() => new ICoord2D())
  m_expBarForeground: Image | null = null
  m_commandMarkerImage: Image | null = null
  m_powerPurchaseImage: Image | null = null
  m_layer: ((ControlBarSchemeImage | null)[])[] = Array.from({ length: 6 }, () => [])
  m_animations: (ControlBarSchemeAnimation | null)[] = []
  constructor() {  }
  destroy(): void { return untranslated('ControlBarScheme::~ControlBarScheme') }
  init(): void { return untranslated('ControlBarScheme::init') }
  update(): void { return untranslated('ControlBarScheme::update') }
  drawForeground(multi: Coord2D, offset: ICoord2D): void { return untranslated('ControlBarScheme::drawForeground') }
  drawBackground(multi: Coord2D, offset: ICoord2D): void { return untranslated('ControlBarScheme::drawBackground') }
  reset(): void { return untranslated('ControlBarScheme::reset') }
  addAnimation(schemeAnim: ControlBarSchemeAnimation | null): void { return untranslated('ControlBarScheme::addAnimation') }
  addImage(schemeImage: ControlBarSchemeImage | null): void { return untranslated('ControlBarScheme::addImage') }
  updateAnim(anim: ControlBarSchemeAnimation | null): void { return untranslated('ControlBarScheme::updateAnim') }
}

export class ControlBarSchemeManager {
  static m_controlBarSchemeFieldParseTable: (FieldParse)[] = Array.from({ length: 0 }, () => null as unknown as FieldParse)
  m_currentScheme: ControlBarScheme | null = null
  m_multiplyer: Coord2D = blank(() => new Coord2D())
  m_schemeList: (ControlBarScheme | null)[] = []
  constructor() {  }
  destroy(): void { return untranslated('ControlBarSchemeManager::~ControlBarSchemeManager') }
  init(): void { return untranslated('ControlBarSchemeManager::init') }
  update(): void { return untranslated('ControlBarSchemeManager::update') }
  drawForeground(offset: ICoord2D): void { return untranslated('ControlBarSchemeManager::drawForeground') }
  drawBackground(offset: ICoord2D): void { return untranslated('ControlBarSchemeManager::drawBackground') }
  setControlBarSchemeByPlayer(p: Player | null): void { return untranslated('ControlBarSchemeManager::setControlBarSchemeByPlayer') }
  setControlBarSchemeByPlayerTemplate(pt: PlayerTemplate | null, useSmall?: boolean): void { return untranslated('ControlBarSchemeManager::setControlBarSchemeByPlayerTemplate') }
  setControlBarScheme(schemeName: string): void { return untranslated('ControlBarSchemeManager::setControlBarScheme') }
  getFieldParse(): readonly FieldParse<ControlBarScheme>[] { return untranslated('ControlBarSchemeManager::getFieldParse') }
  static parseImagePart(ini: INI | null, instance: void | null, store: void | null, userData: void | null): void { return untranslated('ControlBarSchemeManager::parseImagePart') }
  static parseAnimatingPart(ini: INI | null, instance: void | null, store: void | null, userData: void | null): void { return untranslated('ControlBarSchemeManager::parseAnimatingPart') }
  static parseAnimatingPartImage(ini: INI | null, instance: void | null, store: void | null, userData: void | null): void { return untranslated('ControlBarSchemeManager::parseAnimatingPartImage') }
  findControlBarScheme(name: string): ControlBarScheme | null { return untranslated('ControlBarSchemeManager::findControlBarScheme') }
  newControlBarScheme(name: string): ControlBarScheme | null { return untranslated('ControlBarSchemeManager::newControlBarScheme') }
  preloadAssets(timeOfDay: TimeOfDay): void { return untranslated('ControlBarSchemeManager::preloadAssets') }
}
