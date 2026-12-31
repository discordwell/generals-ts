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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/Mouse.h. Take this line away when the file is translated.

import { DisplayString, ICoord2D, MouseButtonState, Mouse_MouseCursor, Mouse_RedrawMode, RGBAColorInt, RGBColor, SubsystemInterface, blank, untranslated } from './all.ts'

export class MouseIO {
  pos: ICoord2D = blank(() => new ICoord2D())
  time: number = 0
  wheelPos: number = 0
  deltaPos: ICoord2D = blank(() => new ICoord2D())
  leftState: MouseButtonState = 0 as MouseButtonState
  leftEvent: number = 0
  leftFrame: number = 0
  rightState: MouseButtonState = 0 as MouseButtonState
  rightEvent: number = 0
  rightFrame: number = 0
  middleState: MouseButtonState = 0 as MouseButtonState
  middleEvent: number = 0
  middleFrame: number = 0
}

export class CursorInfo {
  cursorName: string = ''
  cursorText: string = ''
  cursorTextColor: RGBAColorInt = blank(() => new RGBAColorInt())
  cursorTextDropColor: RGBAColorInt = blank(() => new RGBAColorInt())
  textureName: string = ''
  imageName: string = ''
  W3DModelName: string = ''
  W3DAnimName: string = ''
  W3DScale: number = 0
  loop: boolean = false
  hotSpotPosition: ICoord2D = blank(() => new ICoord2D())
  numFrames: number = 0
  fps: number = 0
  numDirections: number = 0
  constructor() {  }
}

export class Mouse extends SubsystemInterface {
  static RedrawModeName: (string | null)[] = Array.from({ length: 4 }, () => null)
  m_cursorInfo: (CursorInfo)[] = Array.from({ length: 40 }, () => blank(() => new CursorInfo()))
  m_tooltipFontName: string = ''
  m_tooltipFontSize: number = 0
  m_tooltipFontIsBold: boolean = false
  m_tooltipAnimateBackground: boolean = false
  m_tooltipFillTime: number = 0
  m_tooltipDelayTime: number = 0
  m_tooltipWidth: number = 0
  m_lastTooltipWidth: number = 0
  m_tooltipColorText: RGBAColorInt = blank(() => new RGBAColorInt())
  m_tooltipColorHighlight: RGBAColorInt = blank(() => new RGBAColorInt())
  m_tooltipColorShadow: RGBAColorInt = blank(() => new RGBAColorInt())
  m_tooltipColorBackground: RGBAColorInt = blank(() => new RGBAColorInt())
  m_tooltipColorBorder: RGBAColorInt = blank(() => new RGBAColorInt())
  m_currentRedrawMode: Mouse_RedrawMode = 0 as Mouse_RedrawMode
  m_useTooltipAltTextColor: boolean = false
  m_useTooltipAltBackColor: boolean = false
  m_adjustTooltipAltColor: boolean = false
  m_orthoCamera: boolean = false
  m_orthoZoom: number = 0
  m_dragTolerance: number = 0
  m_dragTolerance3D: number = 0
  m_dragToleranceMS: number = 0
  m_numButtons: number = 0
  m_numAxes: number = 0
  m_forceFeedback: boolean = false
  m_tooltipString: string = ''
  m_tooltipDisplayString: DisplayString | null = null
  m_displayTooltip: boolean = false
  m_isTooltipEmpty: boolean = false
  m_mouseEvents: (MouseIO)[] = Array.from({ length: 256 }, () => blank(() => new MouseIO()))
  m_currMouse: MouseIO = blank(() => new MouseIO())
  m_prevMouse: MouseIO = blank(() => new MouseIO())
  m_minX: number = 0
  m_maxX: number = 0
  m_minY: number = 0
  m_maxY: number = 0
  m_inputFrame: number = 0
  m_deadInputFrame: number = 0
  m_inputMovesAbsolute: boolean = false
  m_visible: boolean = false
  m_currentCursor: Mouse_MouseCursor = 0 as Mouse_MouseCursor
  m_cursorTextDisplayString: DisplayString | null = null
  m_cursorTextColor: RGBAColorInt = blank(() => new RGBAColorInt())
  m_cursorTextDropColor: RGBAColorInt = blank(() => new RGBAColorInt())
  m_tooltipDelay: number = 0
  m_highlightPos: number = 0
  m_highlightUpdateStart: number = 0
  m_stillTime: number = 0
  m_tooltipTextColor: RGBAColorInt = blank(() => new RGBAColorInt())
  m_tooltipBackColor: RGBAColorInt = blank(() => new RGBAColorInt())
  m_eventsThisFrame: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('Mouse::~Mouse') }
  parseIni(): void { return untranslated('Mouse::parseIni') }
  override init(): void { return untranslated('Mouse::init') }
  override reset(): void { return untranslated('Mouse::reset') }
  override update(): void { return untranslated('Mouse::update') }
  initCursorResources(): void { return untranslated('Mouse::initCursorResources = 0') }
  createStreamMessages(): void { return untranslated('Mouse::createStreamMessages') }
  override draw(): void { return untranslated('Mouse::draw') }
  setPosition(x: number, y: number): void { return untranslated('Mouse::setPosition') }
  setCursor(cursor: Mouse_MouseCursor): void { return untranslated('Mouse::setCursor = 0') }
  capture(): void { return untranslated('Mouse::capture = 0') }
  releaseCapture(): void { return untranslated('Mouse::releaseCapture = 0') }
  getMouseStatus(): MouseIO | null { return untranslated('Mouse::getMouseStatus') }
  getCursorTooltipDelay(): number { return untranslated('Mouse::getCursorTooltipDelay') }
  setCursorTooltipDelay(delay: number): void { return untranslated('Mouse::setCursorTooltipDelay') }
  setCursorTooltip(tooltip: string, tooltipDelay?: number, color?: RGBColor | null, width?: number): void { return untranslated('Mouse::setCursorTooltip') }
  setMouseText(text: string, color: RGBAColorInt | null, dropColor: RGBAColorInt | null): void { return untranslated('Mouse::setMouseText') }
  setMouseLimits(): void { return untranslated('Mouse::setMouseLimits') }
  getMouseCursor(): Mouse_MouseCursor { return untranslated('Mouse::getMouseCursor') }
  setRedrawMode(mode: Mouse_RedrawMode): void { return untranslated('Mouse::setRedrawMode') }
  getRedrawMode(): Mouse_RedrawMode { return untranslated('Mouse::getRedrawMode') }
  setVisibility(visible: boolean): void { return untranslated('Mouse::setVisibility') }
  getVisibility(): boolean { return untranslated('Mouse::getVisibility') }
  drawTooltip(): void { return untranslated('Mouse::drawTooltip') }
  drawCursorText(): void { return untranslated('Mouse::drawCursorText') }
  getCursorIndex(name: string): number { return untranslated('Mouse::getCursorIndex') }
  resetTooltipDelay(): void { return untranslated('Mouse::resetTooltipDelay') }
  mouseNotifyResolutionChange(): void { return untranslated('Mouse::mouseNotifyResolutionChange') }
  isClick(anchor: ICoord2D | null, dest: ICoord2D | null, previousMouseClick: number, currentMouseClick: number): boolean { return untranslated('Mouse::isClick') }
  getMouseEvent(result: MouseIO | null, flush: boolean): number { return untranslated('Mouse::getMouseEvent = 0') }
  updateMouseData(): void { return untranslated('Mouse::updateMouseData') }
  processMouseEvent(eventToProcess: number): void { return untranslated('Mouse::processMouseEvent') }
  checkForDrag(): void { return untranslated('Mouse::checkForDrag') }
  moveMouse(x: number, y: number, relOrAbs: number): void { return untranslated('Mouse::moveMouse') }
}
