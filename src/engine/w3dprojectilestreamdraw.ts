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

// Translated to TypeScript and changed: W3DProjectileStreamDraw.h and W3DProjectileStreamDraw.cpp.

import {
  type Coord3D, DrawModule, type FieldParse, INI, MAX_PROJECTILE_STREAM, type Matrix3D, type Module, ModuleData, type MultiIniFieldParse, type NameKeyType, type ProjectileStreamUpdate,
  SegLineRendererClass_TextureMapMode, SegmentedLineClass, ShaderClass, StaticNameKey, type TextureClass, type Thing, Vector2, Vector3, W3DDisplay, WW3DAssetManager, type Xfer, ref,
} from './all.ts'

const nk = new StaticNameKey('W3DProjectileStreamDraw')
const key_ProjectileStreamUpdate = new StaticNameKey('ProjectileStreamUpdate')

/** Of doDrawModule. */
const allPoints = Array.from({ length: MAX_PROJECTILE_STREAM }, () => new Vector3())
const stagingPoints = Array.from({ length: MAX_PROJECTILE_STREAM }, () => new Vector3())
const zeroVector = new Vector3(0, 0, 0)
const pointCount = ref(0)

const dataFieldParse: readonly FieldParse<W3DProjectileStreamDrawModuleData>[] = [
  ['Texture', INI.parseAsciiString, null, 'm_textureName'],
  ['Width', INI.parseReal, null, 'm_width'],
  ['TileFactor', INI.parseReal, null, 'm_tileFactor'],
  ['ScrollRate', INI.parseReal, null, 'm_scrollRate'],
  ['MaxSegments', INI.parseInt, null, 'm_maxSegments'],
  [null, null, null, 0],
]

export class W3DProjectileStreamDrawModuleData extends ModuleData {
  m_textureName = ''
  m_width = 0
  m_tileFactor = 0
  m_scrollRate = 0
  m_maxSegments = 0

  static override buildFieldParse(p: MultiIniFieldParse): void {
    ModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** Draws the projectiles that a ProjectileStreamUpdate follows as one stream. */
export class W3DProjectileStreamDraw extends DrawModule {
  declare m_texture: TextureClass | null
  /** Persist, so I can ensure they live a full cycle, and minimize re-creates by holding on */
  m_allLines: (SegmentedLineClass | null)[] = new Array(MAX_PROJECTILE_STREAM).fill(null)
  m_linesValid = 0

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    const d = this.getW3DProjectileStreamDrawModuleData()
    this.m_texture = WW3DAssetManager.Get_Instance()!.Get_Texture(d.m_textureName)
  }

  override destroy(): void {
    for (let lineIndex = 0; lineIndex < this.m_linesValid; lineIndex++) {
      const deadLine = this.m_allLines[lineIndex]
      if (!deadLine) continue
      if (deadLine.Peek_Scene()) W3DDisplay.m_3DScene!.Remove_Render_Object(deadLine)
      deadLine.destroy()
    }
    this.m_texture?.Release_Ref()
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new W3DProjectileStreamDraw(thing, moduleData) }

  override getModuleNameKey(): NameKeyType { return nk.key() }

  getW3DProjectileStreamDrawModuleData(): W3DProjectileStreamDrawModuleData { return this.getModuleData() as W3DProjectileStreamDrawModuleData }

  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new W3DProjectileStreamDrawModuleData()
    if (ini) ini.initFromINIMultiProc(data, W3DProjectileStreamDrawModuleData.buildFieldParse)
    return data
  }

  override setFullyObscuredByShroud(fullyObscured: boolean): void {
    if (fullyObscured) {
      // we need to remove all our lines from the scene because they are hidden
      for (let lineIndex = 0; lineIndex < this.m_linesValid; lineIndex++) {
        const deadLine = this.m_allLines[lineIndex]
        if (deadLine && deadLine.Peek_Scene()) deadLine.Remove()
      }
    } else {
      // we need to restore lines into scene
      for (let lineIndex = 0; lineIndex < this.m_linesValid; lineIndex++) {
        const deadLine = this.m_allLines[lineIndex]
        if (deadLine && !deadLine.Peek_Scene()) W3DDisplay.m_3DScene!.Add_Render_Object(deadLine)
      }
    }
  }

  /** Map behavior states into W3D animations. */
  override doDrawModule(transformMtx: Matrix3D | null): void {
    // get object from logic
    const me = this.getDrawable()!.getObject()
    if (me === null) return

    const update = me.findUpdateModule(key_ProjectileStreamUpdate.key()) as ProjectileStreamUpdate | null

    const data = this.getW3DProjectileStreamDrawModuleData()

    update!.getAllPoints(allPoints, pointCount)
    const pointsUsed = pointCount.value

    let linesMade = 0
    let currentMasterPoint = 0
    let currentStagingPoint = 0

    if (data.m_maxSegments) {
      // If I have a drawing cap, I need to increase the start point in the array.  The furthest (oldest)
      // point from the tank is in spot zero.
      currentMasterPoint = pointsUsed - data.m_maxSegments
      currentMasterPoint = Math.max(0, currentMasterPoint) // (but if they say to draw more than exists, draw all)
    }

    // Okay.  I have an array of ordered points that may have blanks in it.  I need to copy to the staging area
    // until I hit a blank or the end.  Then if I have a line made, I'll overwrite it, otherwise I'll make a new one.
    // I'll keep doing this until I run out of valid points.
    while (currentMasterPoint < pointsUsed) {
      while (currentMasterPoint < pointsUsed && !allPoints[currentMasterPoint]!.equals(zeroVector)) {
        // While I am not looking at a bad point (off edge or zero)
        stagingPoints[currentStagingPoint]!.set(allPoints[currentMasterPoint]!) // copy to the staging
        currentStagingPoint++ // increment how many I have
        currentMasterPoint++ // increment what I am looking at
      }
      // Use or reuse a line
      if (currentStagingPoint > 1) {
        // Don't waste a line on a double hole (0) or a one point line (1)
        this.makeOrUpdateLine(stagingPoints, currentStagingPoint, linesMade)
        linesMade++ // keep track of how many are real this frame
      }
      currentMasterPoint++ // I am either pointed off the edge anyway, or I am pointed at a zero I want to skip
      currentStagingPoint = 0 // start over in the staging area
    }

    const oldLinesValid = this.m_linesValid
    for (let lineIndex = linesMade; lineIndex < oldLinesValid; lineIndex++) {
      // Delete any line we aren't using anymore.
      const deadLine = this.m_allLines[lineIndex]!
      if (deadLine.Peek_Scene()) W3DDisplay.m_3DScene!.Remove_Render_Object(deadLine)
      deadLine.destroy()

      this.m_allLines[lineIndex] = null
      this.m_linesValid--
    }
  }

  makeOrUpdateLine(points: readonly Vector3[], pointCount: number, lineIndex: number): void {
    if (!W3DDisplay.m_3DScene) return // without a screen

    let newLine = false

    let line = this.m_allLines[lineIndex]!
    if (line === null) {
      // Need a new one if this is blank, otherwise I'll reset the existing one
      this.m_allLines[lineIndex] = line = new SegmentedLineClass()
      this.m_linesValid++
      newLine = true
    }

    line.Set_Points(pointCount, points) // tell the line which points to use

    if (newLine) {
      // This is one time stuff we only need to do if this is a new and not a change
      const data = this.getW3DProjectileStreamDrawModuleData()
      line.Set_Texture(this.m_texture) // set the texture
      line.Set_Shader(ShaderClass._PresetAdditiveSpriteShader) // pick the alpha blending mode you want - see shader.h for others.
      line.Set_Width(data.m_width) // set line width in world units
      line.Set_Texture_Mapping_Mode(SegLineRendererClass_TextureMapMode.TILED_TEXTURE_MAP) // this tiles the texture across the line
      line.Set_Texture_Tile_Factor(data.m_tileFactor) // number of times to tile texture across each segment
      line.Set_UV_Offset_Rate(new Vector2(0, data.m_scrollRate)) // amount to scroll texture on each draw
      W3DDisplay.m_3DScene.Add_Render_Object(line) // add it to our scene so it gets rendered with other objects.
    }
  }

  // we don't care about preserving temporary shadows.
  override releaseShadows(): void {}
  override allocateShadows(): void {}
  override setShadowsEnabled(enable: boolean): void {}
  override reactToTransformChange(oldMtx: Matrix3D | null, oldPos: Coord3D | null, oldAngle: number): void {}
  override reactToGeometryChange(): void {}

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    super.xfer(xfer)

    // Graham says there is no data that needs saving here
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
