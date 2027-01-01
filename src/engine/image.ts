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

// Translated to TypeScript and changed: Image.h and Image.cpp.

import { type FieldParse, G, ICoord2D, INI, INILoadType, ImageStatus, type Ref, Region2D, SubsystemInterface, imageStatusNames } from './all.ts'

const fround = Math.fround

/** Image bitmap information */
export class Image {
  /** name for this image */
  m_name: string = ''
  /** texture filename this image is in */
  m_filename: string = ''
  /** size of the texture this image is a part of */
  readonly m_textureSize = new ICoord2D()
  /** texture UV coords for image */
  readonly m_UVCoords = new Region2D()
  /** dimensions of image */
  readonly m_imageSize = new ICoord2D()
  m_rawTextureData: unknown = null
  /** status bits from ImageStatus */
  m_status: number = ImageStatus.IMAGE_STATUS_NONE

  /** the parse table for INI definition */
  static readonly m_imageFieldParseTable: readonly FieldParse<Image>[] = [
    ['Texture', INI.parseAsciiString, null, 'm_filename'],
    ['TextureWidth', INI.parseInt, null, 'm_textureSize.x'],
    ['TextureHeight', INI.parseInt, null, 'm_textureSize.y'],
    ['Coords', Image.parseImageCoords, null, 'm_UVCoords'],
    ['Status', Image.parseImageStatus, null, 'm_status'],

    [null, null, null, 0],
  ]

  constructor() {
    this.m_UVCoords.hi.x = 1
    this.m_UVCoords.hi.y = 1
  }

  setName(name: string): void { this.m_name = name }
  getName(): string { return this.m_name }
  setFilename(filename: string): void { this.m_filename = filename }
  getFilename(): string { return this.m_filename }
  setUV(uv: Region2D | null): void { if (uv) this.m_UVCoords.set(uv) }
  getUV(): Region2D { return this.m_UVCoords }
  /** set width of texture page this image is on */
  setTextureWidth(width: number): void { this.m_textureSize.x = width }
  setTextureHeight(height: number): void { this.m_textureSize.y = height }
  getTextureSize(): ICoord2D { return this.m_textureSize }
  setImageSize(size: ICoord2D): void { this.m_imageSize.set(size) }
  getImageWidth(): number { return this.m_imageSize.x }
  getImageHeight(): number { return this.m_imageSize.y }
  setRawTextureData(data: unknown): void { this.m_rawTextureData = data }
  getRawTextureData(): unknown { return this.m_rawTextureData }

  /** Set a status bit into the existing status, return the previous status bit collection from before the set */
  setStatus(bit: number): number {
    const prevStatus = this.m_status

    this.m_status = (this.m_status | bit) >>> 0
    return prevStatus
  }

  getStatus(): number { return this.m_status }

  getFieldParse(): readonly FieldParse<Image>[] { return Image.m_imageFieldParseTable }

  /** Parse an image coordinates in the form of COORDS = Left:AAA Top:BBB Right:CCC Bottom:DDD */
  static parseImageCoords(ini: INI, instance: Image, store: Ref<unknown>, userData: unknown): void {
    const left = INI.scanInt(ini.getNextSubToken('Left'))
    const top = INI.scanInt(ini.getNextSubToken('Top'))
    const right = INI.scanInt(ini.getNextSubToken('Right'))
    const bottom = INI.scanInt(ini.getNextSubToken('Bottom'))

    // get the image we're storing in
    const theImage = instance

    //
    // store the UV coords based on what we've read in and the texture size
    // defined for this image
    //
    const uvCoords = new Region2D()

    uvCoords.lo.x = fround(left)
    uvCoords.lo.y = fround(top)
    uvCoords.hi.x = fround(right)
    uvCoords.hi.y = fround(bottom)

    // adjust the coords by texture size
    const textureSize = theImage.getTextureSize()
    if (textureSize.x) {
      uvCoords.lo.x = fround(uvCoords.lo.x / fround(textureSize.x))
      uvCoords.hi.x = fround(uvCoords.hi.x / fround(textureSize.x))
    }
    if (textureSize.y) {
      uvCoords.lo.y = fround(uvCoords.lo.y / fround(textureSize.y))
      uvCoords.hi.y = fround(uvCoords.hi.y / fround(textureSize.y))
    }

    // store the uv coords
    theImage.setUV(uvCoords)

    // compute the image size based on the coords we read and store
    theImage.setImageSize(new ICoord2D((right - left) | 0, (bottom - top) | 0))
  }

  /** Parse the image status line */
  static parseImageStatus(ini: INI, instance: Image, store: Ref<number>, userData: unknown): void {
    // use existing INI parsing for the bit strings
    INI.parseBitString32(ini, instance, store, imageStatusNames)

    //
    // if we are rotated 90 degrees clockwise we need to swap our width and height as
    // they were computed from the page location rect, which was for the rotated image
    // (see ImagePacker tool for more details)
    //
    if (store.value & ImageStatus.IMAGE_STATUS_ROTATED_90_CLOCKWISE) {
      const theImage = instance
      // note it's height not width, and width not height
      theImage.setImageSize(new ICoord2D(theImage.getImageHeight(), theImage.getImageWidth()))
    }
  }
}

/** A collection of images, by the numbers of their names in lower case. */
export class ImageCollection extends SubsystemInterface {
  m_imageMap: Map<number, Image> = new Map()
  private readonly m_places = new Map<string, number[][]>()
  private m_placesSize = 0

  override init(): void {}
  override reset(): void {}
  override update(): void {}

  /** adds the given image to the collection, transfers ownership to this object */
  addImage(image: Image): void {
    this.m_imageMap.set(G.TheNameKeyGenerator!.nameToLowercaseKey(image.getName()), image)
  }

  /** Find an image given the image name */
  findImageByName(name: string): Image | null {
    return this.m_imageMap.get(G.TheNameKeyGenerator!.nameToLowercaseKey(name)) ?? null
  }

  /** All that lie in this file, as left, top, right and bottom in parts of it: for whoever makes them larger. */
  placesIn(filename: string): readonly (readonly number[])[] {
    if (this.m_placesSize !== this.m_imageMap.size) {
      this.m_placesSize = this.m_imageMap.size
      this.m_places.clear()
      for (const image of this.m_imageMap.values()) {
        const name = image.getFilename().toLowerCase(), { lo, hi } = image.getUV(), places = this.m_places.get(name)
        if (places) places.push([lo.x, lo.y, hi.x, hi.y])
        else this.m_places.set(name, [[lo.x, lo.y, hi.x, hi.y]])
      }
    }
    return this.m_places.get(filename.toLowerCase()) ?? []
  }

  /** Load this image collection with all the images specified in the INI files for the proper texture size directory */
  load(textureSize: number): void {
    const ini = new INI()
    // first load in the user created mapped image files if we have them.
    if (G.TheWritableGlobalData) {
      const userDataPath = `${G.TheWritableGlobalData.getPath_UserData()}INI\\MappedImages`
      const found: string[] = []
      G.TheLocalFileSystem!.getFileListInDirectory('', `${userDataPath}\\`, '*.ini', found, false) // FindFirstFile
      if (found.length) ini.loadDirectory(userDataPath, true, INILoadType.INI_LOAD_OVERWRITE, null)
    }

    // construct path to the mapped images folder of the correct texture size, and load all the ine files in that directory
    ini.loadDirectory(`Data\\INI\\MappedImages\\TextureSize_${textureSize}`, true, INILoadType.INI_LOAD_OVERWRITE, null)

    ini.loadDirectory('Data\\INI\\MappedImages\\HandCreated', true, INILoadType.INI_LOAD_OVERWRITE, null)
  }
}
