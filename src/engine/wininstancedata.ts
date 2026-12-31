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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/WinInstanceData.h. Take this line away when the file is translated.

import { DisplayString, GameFont, GameWindow, ICoord2D, Image, VideoBuffer, blank, untranslated } from './all.ts'

export class WinDrawData {
  image: Image | null = null
  color: number = 0
  borderColor: number = 0

  set(that: WinDrawData): this { this.image = that.image; this.color = that.color; this.borderColor = that.borderColor; return this }
}

export class TextDrawData {
  color: number = 0
  borderColor: number = 0
}

export class WinInstanceData {
  m_id: number = 0
  m_state: number = 0
  m_style: number = 0
  m_status: number = 0
  m_owner: GameWindow | null = null
  m_enabledDrawData: (WinDrawData)[] = Array.from({ length: 9 }, () => blank(() => new WinDrawData()))
  m_disabledDrawData: (WinDrawData)[] = Array.from({ length: 9 }, () => blank(() => new WinDrawData()))
  m_hiliteDrawData: (WinDrawData)[] = Array.from({ length: 9 }, () => blank(() => new WinDrawData()))
  m_enabledText: TextDrawData = blank(() => new TextDrawData())
  m_disabledText: TextDrawData = blank(() => new TextDrawData())
  m_hiliteText: TextDrawData = blank(() => new TextDrawData())
  m_imeCompositeText: TextDrawData = blank(() => new TextDrawData())
  m_imageOffset: ICoord2D = blank(() => new ICoord2D())
  m_font: GameFont | null = null
  m_textLabelString: string = ''
  m_decoratedNameString: string = ''
  m_tooltipString: string = ''
  m_headerTemplateName: string = ''
  m_tooltipDelay: number = 0
  m_text: DisplayString | null = null
  m_tooltip: DisplayString | null = null
  m_videoBuffer: VideoBuffer | null = null
  constructor() {  }
  destroy(): void { return untranslated('WinInstanceData::~WinInstanceData') }
  init(): void { return untranslated('WinInstanceData::init') }
  setTooltipText(tip: string): void { return untranslated('WinInstanceData::setTooltipText') }
  setText(text: string): void { return untranslated('WinInstanceData::setText') }
  getTooltipText(): string { return untranslated('WinInstanceData::getTooltipText') }
  getText(): string { return untranslated('WinInstanceData::getText') }
  getTextLength(): number { return untranslated('WinInstanceData::getTextLength') }
  getTooltipTextLength(): number { return untranslated('WinInstanceData::getTooltipTextLength') }
  getStyle(): number { return untranslated('WinInstanceData::getStyle') }
  getStatus(): number { return untranslated('WinInstanceData::getStatus') }
  getState(): number { return untranslated('WinInstanceData::getState') }
  getOwner(): GameWindow | null { return untranslated('WinInstanceData::getOwner') }
  getFont(): GameFont | null { return untranslated('WinInstanceData::getFont') }
  getTextDisplayString(): DisplayString | null { return untranslated('WinInstanceData::getTextDisplayString') }
  getTooltipDisplayString(): DisplayString | null { return untranslated('WinInstanceData::getTooltipDisplayString') }
  setVideoBuffer(videoBuffer: VideoBuffer | null): void { return untranslated('WinInstanceData::setVideoBuffer') }
}
