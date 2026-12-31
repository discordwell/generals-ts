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

// Translated to TypeScript and changed: W3DFileSystem.cpp and W3DFileSystem.h.
//
// Not taken from the reference: it takes the largest of several textures of the same name, and a .dds for a missing .tga and the other way round. Neither is about models.

import { untranslated } from './all.ts'
import {
  FileFactoryFile, File_access, File_seekMode, GetRegistryLanguage, MAP_PREVIEW_DIR_PATH, TEST_TGA_DIR_PATH, TEST_W3D_DIR_PATH, TGA_DIR_PATH, USER_TGA_DIR_PATH, USER_W3D_DIR_PATH, W3D_DIR_PATH,
  format, toLower,
  type File, type FileClass, type FileFactoryClass,
} from './all.ts'
import { G } from './globals.ts'

const FILE_TYPE_COMPLETELY_UNKNOWN = 0
const FILE_TYPE_W3D = 1
const FILE_TYPE_TGA = 2
const FILE_TYPE_DDS = 3
const isImageFileType = (fileType: number): boolean => fileType === FILE_TYPE_TGA || fileType === FILE_TYPE_DDS

/** Only an ending of less than 32 characters counts, and a name of nothing but the ending has none. */
function getFileType(filename: string): number {
  const at = filename.lastIndexOf('.')
  if (at <= 0 || filename.length - at > 31) return FILE_TYPE_COMPLETELY_UNKNOWN
  switch (toLower(filename.slice(at))) {
    case '.w3d': return FILE_TYPE_W3D
    case '.tga': return FILE_TYPE_TGA
    case '.dds': return FILE_TYPE_DDS
  }
  return FILE_TYPE_COMPLETELY_UNKNOWN
}

/** A model or a texture. Its name says in which folder it lies. */
export class GameFileClass implements FileClass {
  private m_theFile: File | null = null
  private m_fileExists = false
  private m_filePath = ''
  private m_filename = ''

  constructor(filename: string | null = null) {
    if (filename !== null) this.Set_Name(filename)
  }
  destroy(): void { this.Close() }
  File_Name(): string { return this.m_filename }

  /**
   * First we look in Language subfolders so that our Perforce build can handle files that have been localized but were in Generals. Then we do the normal TheFileSystem lookup. Finally we
   * try UserData.
   */
  Set_Name(filename: string): string {
    if (this.Is_Open()) this.Close()
    this.m_filename = filename
    const fileType = getFileType(filename)

    // We need to be able to grab w3d's from a localization dir, since Germany hates exploding people units.
    if (fileType === FILE_TYPE_W3D) this.m_filePath = format('Data/%s/Art/W3D/', GetRegistryLanguage()) + filename
    // We need to be able to grab images from a localization dir, because Art has a fetish for baked-in text. Munkee.
    if (isImageFileType(fileType)) this.m_filePath = format('Data/%s/Art/Textures/', GetRegistryLanguage()) + filename
    this.m_fileExists = G.TheFileSystem!.doesFileExist(this.m_filePath)

    // Now try the main lookup of hitting local files and big files
    if (!this.m_fileExists) {
      this.m_filePath = (fileType === FILE_TYPE_W3D ? W3D_DIR_PATH : isImageFileType(fileType) ? TGA_DIR_PATH : '') + filename
      this.m_fileExists = G.TheFileSystem!.doesFileExist(this.m_filePath)
    }
    // if file is still not found, try the test art folders
    if (!this.m_fileExists) {
      if (fileType === FILE_TYPE_W3D) this.m_filePath = TEST_W3D_DIR_PATH + filename
      else if (isImageFileType(fileType)) this.m_filePath = TEST_TGA_DIR_PATH + filename
      this.m_fileExists = G.TheFileSystem!.doesFileExist(this.m_filePath)
    }
    // We allow the user to load their own images for various assets (like the control bar)
    if (!this.m_fileExists && G.TheWritableGlobalData) {
      if (fileType === FILE_TYPE_W3D) this.m_filePath = format(USER_W3D_DIR_PATH, G.TheWritableGlobalData.getPath_UserData()) + filename
      if (isImageFileType(fileType)) this.m_filePath = format(USER_TGA_DIR_PATH, G.TheWritableGlobalData.getPath_UserData()) + filename
      this.m_fileExists = G.TheFileSystem!.doesFileExist(this.m_filePath)
    }
    // We Need to be able to "temporarily copy over the map preview for whichever directory it came from. Just TGA, since we don't dds previews.
    if (!this.m_fileExists && G.TheWritableGlobalData) {
      if (fileType === FILE_TYPE_TGA) this.m_filePath = format(MAP_PREVIEW_DIR_PATH, G.TheWritableGlobalData.getPath_UserData()) + filename
      this.m_fileExists = G.TheFileSystem!.doesFileExist(this.m_filePath)
    }
    return this.m_filename
  }
  Is_Available(): boolean { return this.m_fileExists }
  Is_Open(): boolean { return this.m_theFile !== null }
  /** Only for reading. */
  Open(): boolean {
    this.m_theFile = G.TheFileSystem!.openFile(this.m_filePath, File_access.READ | File_access.BINARY)
    return this.m_theFile !== null
  }
  Open_char(filename: string): boolean {
    this.Set_Name(filename)
    return this.Is_Available() && this.Open()
  }
  Read(buffer: Uint8Array, len: number): number { return this.m_theFile ? this.m_theFile.read(buffer, len) : 0 }
  Seek(pos: number, dir: File_seekMode = File_seekMode.CURRENT): number { return this.m_theFile ? this.m_theFile.seek(pos, dir) : -1 }
  Size(): number { return this.m_theFile ? this.m_theFile.size() : -1 }
  Close(): void {
    this.m_theFile?.close()
    this.m_theFile = null
  }

  // Not translated yet.
  Create(): number { return untranslated('GameFileClass::Create') }
  Delete(): number { return untranslated('GameFileClass::Delete') }
  Open_int(rights?: number): number { return untranslated('GameFileClass::Open(int)') }
  Write(buffer: void | null, len: number): number { return untranslated('GameFileClass::Write') }
}

/** Where the library for 3D finds its files, as long as this object exists. */
export class W3DFileSystem implements FileFactoryClass {
  constructor() {
    FileFactoryFile._TheFileFactory = this
  }
  destroy(): void { FileFactoryFile._TheFileFactory = null }
  Get_File(filename: string): FileClass { return new GameFileClass(filename) }
  Return_File(file: FileClass): void { (file as GameFileClass).destroy() }
}
