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

// Translated to TypeScript and changed: ShellMenuScheme.h and ShellMenuScheme.cpp.

import { type FieldParse, G, GAME_COLOR_UNDEFINED, ICoord2D, INI, INILoadType, type Image, theTypeTable, toLower } from './all.ts'

const imagePartFieldParse: readonly FieldParse<ShellMenuSchemeImage>[] = [
  ['Position', INI.parseICoord2D, null, 'm_position'],
  ['Size', INI.parseICoord2D, null, 'm_size'],
  ['ImageName', INI.parseMappedImage, null, 'm_image'],
  [null, null, null, 0], // keep this last
]

const linePartFieldParse: readonly FieldParse<ShellMenuSchemeLine>[] = [
  ['StartPosition', INI.parseICoord2D, null, 'm_startPos'],
  ['EndPosition', INI.parseICoord2D, null, 'm_endPos'],
  ['Color', INI.parseColorInt, null, 'm_color'],
  ['Width', INI.parseInt, null, 'm_width'],
  [null, null, null, 0], // keep this last
]

export class ShellMenuSchemeLine {
  m_startPos: ICoord2D = new ICoord2D()
  m_endPos: ICoord2D = new ICoord2D()
  m_width: number = 0
  m_color: number = 0
  constructor() {
    this.m_color = GAME_COLOR_UNDEFINED
    this.m_width = 1
  }
  destroy(): void {}
}

export class ShellMenuSchemeImage {
  m_name: string = ''
  m_position: ICoord2D = new ICoord2D()
  m_size: ICoord2D = new ICoord2D()
  m_image: Image | null = null
  destroy(): void { this.m_image = null }
}

export class ShellMenuScheme {
  m_name: string = ''
  m_imageList: ShellMenuSchemeImage[] = []
  m_lineList: ShellMenuSchemeLine[] = []
  destroy(): void {
    for (const image of this.m_imageList.splice(0)) image.destroy()

    for (const line of this.m_lineList.splice(0)) line.destroy()
  }
  draw(): void {
    for (const image of this.m_imageList) {
      if (image.m_image) {
        G.TheDisplay!.drawImage(image.m_image, image.m_position.x, image.m_position.y, image.m_position.x + image.m_size.x, image.m_position.y + image.m_size.y)
      }
    }

    for (const line of this.m_lineList) {
      G.TheDisplay!.drawLine(line.m_startPos.x, line.m_startPos.y, line.m_endPos.x, line.m_endPos.y, line.m_width, line.m_color)
    }
  }
  addImage(schemeImage: ShellMenuSchemeImage | null): void {
    if (!schemeImage) return

    this.m_imageList.push(schemeImage)
  }
  addLine(schemeLine: ShellMenuSchemeLine | null): void {
    if (!schemeLine) return

    this.m_lineList.push(schemeLine)
  }
}

export class ShellMenuSchemeManager {
  static readonly m_shellMenuSchemeFieldParseTable: readonly FieldParse<ShellMenuScheme>[] = [
    ['ImagePart', ShellMenuSchemeManager.parseImagePart, null, 0],
    ['LinePart', ShellMenuSchemeManager.parseLinePart, null, 0],
    [null, null, null, 0], // keep this last
  ]
  m_schemeList: ShellMenuScheme[] = []
  m_currentScheme: ShellMenuScheme | null = null
  destroy(): void {
    this.m_currentScheme = null

    for (const scheme of this.m_schemeList.splice(0)) scheme.destroy()
  }
  init(): void {
    const ini = new INI()
    // Read from INI all the ControlBarSchemes
    ini.load('Data\\INI\\Default\\ShellMenuScheme.ini', INILoadType.INI_LOAD_OVERWRITE, null)
    ini.load('Data\\INI\\ShellMenuScheme.ini', INILoadType.INI_LOAD_OVERWRITE, null)
  }
  update(): void {}
  setShellMenuScheme(name: string): void {
    if (name === '') {
      this.m_currentScheme = null
      return
    }

    name = toLower(name)
    for (const scheme of this.m_schemeList) {
      if (scheme.m_name === name) {
        this.m_currentScheme = scheme
        break
      }
    }
  }
  draw(): void {
    if (this.m_currentScheme) this.m_currentScheme.draw()
  }
  getFieldParse(): readonly FieldParse<ShellMenuScheme>[] { return ShellMenuSchemeManager.m_shellMenuSchemeFieldParseTable }
  static parseImagePart(ini: INI, instance: ShellMenuScheme): void {
    const schemeImage = new ShellMenuSchemeImage()
    ini.initFromINI(schemeImage, imagePartFieldParse)
    instance.addImage(schemeImage)
  }
  static parseLinePart(ini: INI, instance: ShellMenuScheme): void {
    const schemeLine = new ShellMenuSchemeLine()
    ini.initFromINI(schemeLine, linePartFieldParse)
    instance.addLine(schemeLine)
  }
  newShellMenuScheme(name: string): ShellMenuScheme {
    name = toLower(name)
    const it = this.m_schemeList.findIndex(scheme => scheme.m_name === name)
    if (it !== -1) this.m_schemeList.splice(it, 1)[0]!.destroy()
    const newScheme = new ShellMenuScheme()
    newScheme.m_name = name
    this.m_schemeList.push(newScheme)
    return newScheme
  }
}

/** INI::parseShellMenuSchemeDefinition */
export function parseShellMenuSchemeDefinition(ini: INI): void {
  // read the name
  const name = ini.getNextToken()

  // find existing item if present
  const SMSchemeManager = G.TheShell!.getShellMenuSchemeManager()
  if (!SMSchemeManager) return

  // If we have a previously allocated control bar, this will return a cleared out pointer to it so we
  // can overwrite it
  const SMScheme = SMSchemeManager.newShellMenuScheme(name)

  // parse the ini definition
  ini.initFromINI(SMScheme, SMSchemeManager.getFieldParse())
}
theTypeTable.ShellMenuScheme = parseShellMenuSchemeDefinition
