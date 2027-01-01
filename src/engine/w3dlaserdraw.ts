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

// Translated to TypeScript and changed: W3DLaserDraw.h and W3DLaserDraw.cpp.

import {
  Coord3D, Cos, DrawModule, type FieldParse, G, GameGetColorComponentsReal, INI, type INIFieldParseProc, type LaserDrawInterface, type LaserUpdate, type Matrix3D, type Module, ModuleData, type MultiIniFieldParse, type NameKeyType, PI,
  SegLineRendererClass_TextureMapMode, SegmentedLineClass, ShaderClass, StaticNameKey, SurfaceClass_SurfaceDescription, type TextureClass, TextureLoader, type Thing, Vector2, Vector3, W3DDisplay, WW3DAssetManager, type Xfer, ref,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('W3DLaserDraw')
const key_LaserUpdate = new StaticNameKey('LaserUpdate')

/** Of doDrawModule. */
const lineStart = new Coord3D()
const lineEnd = new Coord3D()
const lineVector = new Coord3D()
const lineMiddle = new Coord3D()
const segmentStart = new Coord3D()
const segmentEnd = new Coord3D()
const vector = new Coord3D()
const laserPoints = [new Vector3(), new Vector3()] as const
const laserVector = new Vector3()

/** Not in the C++: as many lines are made as beams times segments. The game has twenty of either at most. */
const parseFew: INIFieldParseProc = (ini, instance, store) => {
  INI.parseUnsignedInt(ini, instance, store, null)
  store.value = Math.min(store.value, 100)
}

const dataFieldParse: readonly FieldParse<W3DLaserDrawModuleData>[] = [
  ['NumBeams', parseFew, null, 'm_numBeams'],
  ['InnerBeamWidth', INI.parseReal, null, 'm_innerBeamWidth'],
  ['OuterBeamWidth', INI.parseReal, null, 'm_outerBeamWidth'],
  ['InnerColor', INI.parseColorInt, null, 'm_innerColor'],
  ['OuterColor', INI.parseColorInt, null, 'm_outerColor'],
  ['MaxIntensityLifetime', INI.parseDurationUnsignedInt, null, 'm_maxIntensityFrames'],
  ['FadeLifetime', INI.parseDurationUnsignedInt, null, 'm_fadeFrames'],
  ['Texture', INI.parseAsciiString, null, 'm_textureName'],
  ['ScrollRate', INI.parseReal, null, 'm_scrollRate'],
  ['Tile', INI.parseBool, null, 'm_tile'],
  ['Segments', parseFew, null, 'm_segments'],
  ['ArcHeight', INI.parseReal, null, 'm_arcHeight'],
  ['SegmentOverlapRatio', INI.parseReal, null, 'm_segmentOverlapRatio'],
  ['TilingScalar', INI.parseReal, null, 'm_tilingScalar'],
  [null, null, null, 0],
]

export class W3DLaserDrawModuleData extends ModuleData {
  m_innerColor = 0
  m_outerColor = 0
  /** The total width of beam */
  m_innerBeamWidth = 0
  /** The total width of beam */
  m_outerBeamWidth = 1
  m_scrollRate = 0
  m_tile = false
  /** Number of overlapping cylinders that make the beam. 1 beam will just use inner data. */
  m_numBeams = 1
  /** Laser stays at max intensity for specified time in ms. */
  m_maxIntensityFrames = 0
  /** Laser will fade and delete. */
  m_fadeFrames = 0
  m_textureName = ''
  m_segments = 1
  m_arcHeight = 0
  m_segmentOverlapRatio = 0
  m_tilingScalar = 1

  static override buildFieldParse(p: MultiIniFieldParse): void {
    ModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** W3D laser draw */
export class W3DLaserDraw extends DrawModule implements LaserDrawInterface {
  /** line 3D for effect */
  m_line3D: (SegmentedLineClass | null)[] = []
  declare m_texture: TextureClass | null
  /** aspect ratio of texture */
  m_textureAspectRatio = 1
  /** not saved */
  m_selfDirty = true

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)

    const data = this.getW3DLaserDrawModuleData()

    this.m_texture = WW3DAssetManager.Get_Instance()!.Get_Texture(data.m_textureName)
    if (this.m_texture) {
      // make sure texture is actually loaded before accessing surface.
      if (!this.m_texture.Is_Initialized()) TextureLoader.Request_Foreground_Loading(this.m_texture)

      const surfaceDesc = new SurfaceClass_SurfaceDescription()
      this.m_texture.Get_Level_Description(surfaceDesc)
      if (surfaceDesc.Height) this.m_textureAspectRatio = fround(surfaceDesc.Width / surfaceDesc.Height)
    }

    // Get the color components for calculation purposes.
    const innerRed = ref(0), innerGreen = ref(0), innerBlue = ref(0), innerAlpha = ref(0)
    const outerRed = ref(0), outerGreen = ref(0), outerBlue = ref(0), outerAlpha = ref(0)
    GameGetColorComponentsReal(data.m_innerColor, innerRed, innerGreen, innerBlue, innerAlpha)
    GameGetColorComponentsReal(data.m_outerColor, outerRed, outerGreen, outerBlue, outerAlpha)

    for (let segment = 0; segment < data.m_segments; segment++) {
      // We don't care about segment positioning yet until we actually set the position

      // create all the lines we need at the right transparency level
      for (let i = data.m_numBeams - 1; i >= 0; i--) {
        const index = segment * data.m_numBeams + i

        let red: number, green: number, blue: number, width: number

        if (data.m_numBeams === 1) {
          width = data.m_innerBeamWidth
          red = fround(innerRed.value * innerAlpha.value)
          green = fround(innerGreen.value * innerAlpha.value)
          blue = fround(innerBlue.value * innerAlpha.value)
        } else {
          // Calculate the scale between min and max values
          // 0 means use min value, 1 means use max value
          // 0.2 means min value + 20% of the diff between min and max
          const scale = fround(fround(i) / fround(fround(data.m_numBeams) - 1))

          width = fround(data.m_innerBeamWidth + fround(scale * fround(data.m_outerBeamWidth - data.m_innerBeamWidth)))
          red = fround(innerRed.value + fround(fround(scale * fround(outerRed.value - innerRed.value)) * innerAlpha.value))
          green = fround(innerGreen.value + fround(fround(scale * fround(outerGreen.value - innerGreen.value)) * innerAlpha.value))
          blue = fround(innerBlue.value + fround(fround(scale * fround(outerBlue.value - innerBlue.value)) * innerAlpha.value))
        }

        const line = W3DDisplay.m_3DScene ? new SegmentedLineClass() : null
        this.m_line3D[index] = line
        if (line) {
          line.Set_Texture(this.m_texture)
          line.Set_Shader(ShaderClass._PresetAdditiveShader) // pick the alpha blending mode you want - see shader.h for others.
          line.Set_Width(width)
          line.Set_Color(new Vector3(red, green, blue))
          line.Set_UV_Offset_Rate(new Vector2(0, data.m_scrollRate)) // amount to scroll texture on each draw
          if (this.m_texture) line.Set_Texture_Mapping_Mode(SegLineRendererClass_TextureMapMode.TILED_TEXTURE_MAP) // this tiles the texture across the line

          // add it to our scene so it gets rendered with other objects.
          W3DDisplay.m_3DScene?.Add_Render_Object(line)

          // hide the render object until the first time we come to draw it and
          // set the correct position
          line.Set_Visible(false)
        }
      }
    }
  }

  override destroy(): void {
    for (const line of this.m_line3D) {
      if (!line) continue
      W3DDisplay.m_3DScene?.Remove_Render_Object(line)
      line.destroy()
    }
    this.m_texture?.Release_Ref()
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new W3DLaserDraw(thing, moduleData) }

  override getModuleNameKey(): NameKeyType { return nk.key() }

  getW3DLaserDrawModuleData(): W3DLaserDrawModuleData { return this.getModuleData() as W3DLaserDrawModuleData }

  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new W3DLaserDrawModuleData()
    if (ini) ini.initFromINIMultiProc(data, W3DLaserDrawModuleData.buildFieldParse)
    return data
  }

  /** The simulation asks for it: LaserUpdate::getTemplateLaserRadius. */
  getLaserTemplateWidth(): number { return fround(this.getW3DLaserDrawModuleData().m_outerBeamWidth * 0.5) }

  override doDrawModule(transformMtx: Matrix3D | null): void {
    const data = this.getW3DLaserDrawModuleData()

    // Get the updatemodule that drives it...
    const draw = this.getDrawable()!
    const update = draw.findClientUpdateModule(key_LaserUpdate.key()) as LaserUpdate | null
    if (!update) return

    // If the update has moved the laser, it requires a reset of the laser.
    if (update.isDirty() || this.m_selfDirty) {
      update.setDirty(false)
      this.m_selfDirty = false

      for (let segment = 0; segment < data.m_segments; segment++) {
        if (data.m_arcHeight > 0 && data.m_segments > 1) {
          // CALCULATE A CURVED LINE BASED ON TOTAL LENGTH AND DESIRED HEIGHT INCREASE
          // To do this we will use a portion of the cos wave ranging between -0.25PI
          // and +0.25PI. 0PI is 1.0 and 0.25PI is 0.70 -- resulting in a somewhat
          // gentle curve depending on the line height and length. We also have to make
          // the line *level* for this phase of the calculations.

          // Get the desired direct line
          lineStart.set(update.getStartPos())
          lineEnd.set(update.getEndPos())

          // Get the length of the line
          lineVector.set(lineEnd)
          lineVector.sub(lineStart)
          const lineLength = lineVector.length()

          // Get the middle point (we'll use this to determine how far we are from
          // that to calculate our height -- middle point is the highest).
          lineMiddle.set(lineStart)
          lineMiddle.add(lineEnd)
          lineMiddle.scale(0.5)

          // The half length is used to scale with the distance from middle to
          // get our cos( 0 to 0.25 PI) cos value
          const halfLength = fround(lineLength * 0.5)

          // Now calculate which segment we will use.
          let startSegmentRatio = fround(fround(segment) / fround(data.m_segments))
          let endSegmentRatio = fround(fround(fround(segment) + 1) / fround(data.m_segments))

          // Offset the segment ever-so-slightly to minimize overlap -- only apply
          // to segments that are not the start/end point
          if (segment > 0) startSegmentRatio = fround(startSegmentRatio - data.m_segmentOverlapRatio)
          if (segment < data.m_segments - 1) endSegmentRatio = fround(endSegmentRatio + data.m_segmentOverlapRatio)

          // Calculate our start segment position on the *ground*.
          vector.set(lineVector)
          vector.scale(startSegmentRatio)
          segmentStart.set(lineStart)
          segmentStart.add(vector)

          // Calculate our end segment position on the *ground*.
          vector.set(lineVector)
          vector.scale(endSegmentRatio)
          segmentEnd.set(lineStart)
          segmentEnd.add(vector)

          // Now at this point, we have our segment line in the level positions that we want.
          // Calculate the raised height for the start/end segment positions using cosine.

          // Calculate the distance from midpoint for the start positions.
          vector.set(lineMiddle)
          vector.sub(segmentStart)
          let dist = vector.length()
          let scaledRadians = fround(fround(fround(dist / halfLength) * PI) * 0.5)
          let height = Cos(scaledRadians)
          height = fround(height * data.m_arcHeight)
          segmentStart.z = fround(segmentStart.z + height)

          // Now do the same thing for the end position.
          vector.set(lineMiddle)
          vector.sub(segmentEnd)
          dist = vector.length()
          scaledRadians = fround(fround(fround(dist / halfLength) * PI) * 0.5)
          height = Cos(scaledRadians)
          height = fround(height * data.m_arcHeight)
          segmentEnd.z = fround(segmentEnd.z + height)

          // This makes the laser skim the ground rather than penetrate it!
          // A line without length has no height (0 / 0), and MAX then takes the ground. Math.max would not.
          const startGround = fround(2 + G.TheTerrainLogic!.getGroundHeight(segmentStart.x, segmentStart.y))
          const endGround = fround(2 + G.TheTerrainLogic!.getGroundHeight(segmentEnd.x, segmentEnd.y))
          laserPoints[0].Set(segmentStart.x, segmentStart.y, segmentStart.z > startGround ? segmentStart.z : startGround)
          laserPoints[1].Set(segmentEnd.x, segmentEnd.y, segmentEnd.z > endGround ? segmentEnd.z : endGround)
        } else {
          // No arc -- way simpler!
          const start = update.getStartPos()
          const end = update.getEndPos()
          laserPoints[0].Set(start.x, start.y, start.z)
          laserPoints[1].Set(end.x, end.y, end.z)
        }

        for (let i = data.m_numBeams - 1; i >= 0; i--) {
          let width: number
          const line = this.m_line3D[segment * data.m_numBeams + i]

          if (data.m_numBeams === 1) {
            width = fround(data.m_innerBeamWidth * update.getWidthScale())
          } else {
            // Calculate the scale between min and max values
            // 0 means use min value, 1 means use max value
            // 0.2 means min value + 20% of the diff between min and max
            const scale = fround(fround(i) / fround(fround(data.m_numBeams) - 1))
            const ultimateScale = update.getWidthScale()
            width = fround(data.m_innerBeamWidth + fround(scale * fround(data.m_outerBeamWidth - data.m_innerBeamWidth)))
            width = fround(width * ultimateScale)
          }

          // Calculate the number of times to tile the line based on the height of the texture used.
          if (this.m_texture && data.m_tile) {
            // Calculate the length of the line.
            Vector3.Subtract(laserPoints[1], laserPoints[0], laserVector)
            const length = laserVector.Length()

            // Adjust tile factor so texture is NOT stretched but tiled equally in both width and length.
            const tileFactor = fround(fround(fround(length / width) * this.m_textureAspectRatio) * data.m_tilingScalar)

            // number of times to tile texture across each segment
            line?.Set_Texture_Tile_Factor(tileFactor)
          }

          line?.Set_Width(width)
          line?.Set_Points(2, laserPoints)
        }
      }
    }
  }

  // we don't care about preserving temporary shadows.
  override releaseShadows(): void {}
  override allocateShadows(): void {}
  override setShadowsEnabled(enable: boolean): void {}
  override setFullyObscuredByShroud(fullyObscured: boolean): void {}
  override reactToTransformChange(oldMtx: Matrix3D | null, oldPos: Coord3D | null, oldAngle: number): void {}
  override reactToGeometryChange(): void {}
  override getLaserDrawInterface(): LaserDrawInterface | null { return this }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    super.xfer(xfer)

    // Kris says there is no data to save for these, go ask him.
    // m_selfDirty is not saved, is runtime only
  }

  override loadPostProcess(): void {
    super.loadPostProcess()

    this.m_selfDirty = true // so we update the first time after reload
  }
}
