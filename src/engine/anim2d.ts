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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/Anim2D.h. Take this line away when the file is translated.

import { Anim2DMode, type FieldParse, INI, Image, type Int, Snapshot, SubsystemInterface, Xfer, untranslated } from './all.ts'

export class Anim2DTemplate {
  m_nextTemplate: Anim2DTemplate | null = null
  m_name: string = ''
  m_images: Image | null = null
  m_numFrames: number = 0
  m_framesBetweenUpdates: number = 0
  m_animMode: Anim2DMode = 0 as Anim2DMode
  m_randomizeStartFrame: boolean = false
  static s_anim2DFieldParseTable: (FieldParse)[] = Array.from({ length: 0 }, () => null as unknown as FieldParse)
  constructor(name: string) { untranslated('Anim2DTemplate::Anim2DTemplate') }
  destroy(): void { return untranslated('Anim2DTemplate::~Anim2DTemplate') }
  getName(): string { return untranslated('Anim2DTemplate::getName') }
  getFrame(frameNumber: number): Image | null { return untranslated('Anim2DTemplate::getFrame') }
  getNumFrames(): number { return untranslated('Anim2DTemplate::getNumFrames') }
  getNumFramesBetweenUpdates(): number { return untranslated('Anim2DTemplate::getNumFramesBetweenUpdates') }
  getAnimMode(): Anim2DMode { return untranslated('Anim2DTemplate::getAnimMode') }
  isRandomizedStartFrame(): boolean { return untranslated('Anim2DTemplate::isRandomizedStartFrame') }
  friend_setNextTemplate(animTemplate: Anim2DTemplate | null): void { return untranslated('Anim2DTemplate::friend_setNextTemplate') }
  friend_getNextTemplate(): Anim2DTemplate | null { return untranslated('Anim2DTemplate::friend_getNextTemplate') }
  getFieldParse(): readonly FieldParse<Anim2DTemplate>[] { return untranslated('Anim2DTemplate::getFieldParse') }
  storeImage(image: Image | null): void { return untranslated('Anim2DTemplate::storeImage') }
  allocateImages(numFrames: number): void { return untranslated('Anim2DTemplate::allocateImages') }
  static parseImage(ini: INI | null, instance: void | null, store: void | null, userData: void | null): void { return untranslated('Anim2DTemplate::parseImage') }
  static parseNumImages(ini: INI | null, instance: void | null, store: void | null, userData: void | null): void { return untranslated('Anim2DTemplate::parseNumImages') }
  static parseImageSequence(ini: INI | null, instance: void | null, store: void | null, userData: void | null): void { return untranslated('Anim2DTemplate::parseImageSequence') }
}

export class Anim2D extends Snapshot {
  m_currentFrame: number = 0
  m_lastUpdateFrame: number = 0
  m_template: Anim2DTemplate | null = null
  m_status: number = 0
  m_minFrame: number = 0
  m_maxFrame: number = 0
  m_framesBetweenUpdates: number = 0
  m_alpha: number = 0
  m_collectionSystem: Anim2DCollection | null = null
  m_collectionSystemNext: Anim2D | null = null
  m_collectionSystemPrev: Anim2D | null = null
  constructor(animTemplate: Anim2DTemplate | null, collectionSystem: Anim2DCollection | null) { super(...([] as unknown as ConstructorParameters<typeof Snapshot>)); untranslated('Anim2D::Anim2D') }
  override destroy(): void { return untranslated('Anim2D::~Anim2D') }
  getCurrentFrame(): number { return untranslated('Anim2D::getCurrentFrame') }
  setCurrentFrame(frame: number): void { return untranslated('Anim2D::setCurrentFrame') }
  randomizeCurrentFrame(): void { return untranslated('Anim2D::randomizeCurrentFrame') }
  reset(): void { return untranslated('Anim2D::reset') }
  setStatus(statusBits: number): void { return untranslated('Anim2D::setStatus') }
  clearStatus(statusBits: number): void { return untranslated('Anim2D::clearStatus') }
  getStatus(): number { return untranslated('Anim2D::getStatus') }
  setAlpha(alpha: number): void { return untranslated('Anim2D::setAlpha') }
  getAlpha(): number { return untranslated('Anim2D::getAlpha') }
  setMinFrame(frame: number): void { return untranslated('Anim2D::setMinFrame') }
  setMaxFrame(frame: number): void { return untranslated('Anim2D::setMaxFrame') }
  getCurrentFrameWidth(): number { return untranslated('Anim2D::getCurrentFrameWidth') }
  getCurrentFrameHeight(): number { return untranslated('Anim2D::getCurrentFrameHeight') }
  getAnimTemplate(): Anim2DTemplate | null { return untranslated('Anim2D::getAnimTemplate') }
  draw(x: number, y: number): void { return untranslated('Anim2D::draw') }
  draw_Int_Int_Int_Int(x: number, y: number, width: number, height: number): void { return untranslated('Anim2D::draw(Int, Int, Int, Int)') }
  override crc(xfer: Xfer | null): void { return untranslated('Anim2D::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('Anim2D::xfer') }
  override loadPostProcess(): void { return untranslated('Anim2D::loadPostProcess') }
  tryNextFrame(): void { return untranslated('Anim2D::tryNextFrame') }
}

export class Anim2DCollection extends SubsystemInterface {
  m_templateList: Anim2DTemplate | null = null
  m_instanceList: Anim2D | null = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('Anim2DCollection::~Anim2DCollection') }
  override init(): void { return untranslated('Anim2DCollection::init') }
  override reset(): void { return untranslated('Anim2DCollection::reset') }
  override update(): void { return untranslated('Anim2DCollection::update') }
  findTemplate(name: string): Anim2DTemplate | null { return untranslated('Anim2DCollection::findTemplate') }
  newTemplate(name: string): Anim2DTemplate | null { return untranslated('Anim2DCollection::newTemplate') }
  registerAnimation(anim: Anim2D | null): void { return untranslated('Anim2DCollection::registerAnimation') }
  unRegisterAnimation(anim: Anim2D | null): void { return untranslated('Anim2DCollection::unRegisterAnimation') }
  getTemplateHead(): Anim2DTemplate | null { return untranslated('Anim2DCollection::getTemplateHead') }
  getNextTemplate(animTemplate: Anim2DTemplate | null): Anim2DTemplate | null { return untranslated('Anim2DCollection::getNextTemplate') }
}
