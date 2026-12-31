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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/Image.h. Take this line away when the file is translated.

import { type FieldParse, ICoord2D, INI, Region2D, SubsystemInterface, blank, untranslated } from './all.ts'

export class Image {
  m_name: string = ''
  m_filename: string = ''
  m_textureSize: ICoord2D = blank(() => new ICoord2D())
  m_UVCoords: Region2D = blank(() => new Region2D())
  m_imageSize: ICoord2D = blank(() => new ICoord2D())
  m_rawTextureData: void | null = null
  m_status: number = 0
  static m_imageFieldParseTable: (FieldParse)[] = Array.from({ length: 0 }, () => null as unknown as FieldParse)
  constructor() {  }
  destroy(): void { return untranslated('Image::~Image') }
  setName(name: string): void { return untranslated('Image::setName') }
  getName(): string { return untranslated('Image::getName') }
  setFilename(filename: string): void { return untranslated('Image::setFilename') }
  getFilename(): string { return untranslated('Image::getFilename') }
  setUV(uv: Region2D | null): void { return untranslated('Image::setUV') }
  getUV(): Region2D | null { return untranslated('Image::getUV') }
  setTextureWidth(width: number): void { return untranslated('Image::setTextureWidth') }
  setTextureHeight(height: number): void { return untranslated('Image::setTextureHeight') }
  getTextureSize(): ICoord2D | null { return untranslated('Image::getTextureSize') }
  setImageSize(size: ICoord2D | null): void { return untranslated('Image::setImageSize') }
  getImageSize(): ICoord2D | null { return untranslated('Image::getImageSize') }
  getImageWidth(): number { return untranslated('Image::getImageWidth') }
  getImageHeight(): number { return untranslated('Image::getImageHeight') }
  setRawTextureData(data: void | null): void { return untranslated('Image::setRawTextureData') }
  getRawTextureData(): void | null { return untranslated('Image::getRawTextureData') }
  setStatus(bit: number): number { return untranslated('Image::setStatus') }
  clearStatus(bit: number): number { return untranslated('Image::clearStatus') }
  getStatus(): number { return untranslated('Image::getStatus') }
  getFieldParse(): readonly FieldParse<Image>[] { return untranslated('Image::getFieldParse') }
  static parseImageCoords(ini: INI | null, instance: void | null, store: void | null, arg3: void | null): void { return untranslated('Image::parseImageCoords') }
  static parseImageStatus(ini: INI | null, instance: void | null, store: void | null, arg3: void | null): void { return untranslated('Image::parseImageStatus') }
}

export class ImageCollection extends SubsystemInterface {
  m_imageMap: Map<number, Image | null> = new Map()
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('ImageCollection::~ImageCollection') }
  override init(): void { return untranslated('ImageCollection::init') }
  override reset(): void { return untranslated('ImageCollection::reset') }
  override update(): void { return untranslated('ImageCollection::update') }
  load(textureSize: number): void { return untranslated('ImageCollection::load') }
  findImageByName(name: string): Image | null { return untranslated('ImageCollection::findImageByName') }
  addImage(image: Image | null): void { return untranslated('ImageCollection::addImage') }
  Enum(index: number): Image | null { return untranslated('ImageCollection::Enum') }
}
