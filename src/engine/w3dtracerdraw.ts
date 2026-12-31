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

// Translated to TypeScript and changed: W3DTracerDraw.h and W3DTracerDraw.cpp.

import {
  type Coord3D, DrawModule, G, type Line3DClass_StandIn, Matrix3D, type Module, type ModuleData, type NameKeyType, RGBColor, StaticNameKey, type Thing, type TracerDrawInterface, Vector3, W3DDisplay, type Xfer,
  ref,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('W3DTracerDraw')

/** Of setTracerParms and doDrawModule. */
const start = new Vector3(0, 0, 0)
const stop = new Vector3()
const pos = new Matrix3D()

/** W3D tracer draw */
export class W3DTracerDraw extends DrawModule implements TracerDrawInterface {
  /** the tracer render object in the W3D scene */
  m_theTracer: Line3DClass_StandIn | null = null
  /** length of tracer */
  m_length = 20
  /** width of tracer */
  m_width = 0.5
  /** color of tracer */
  m_color = new RGBColor(fround(0.9), fround(0.8), fround(0.7))
  /** speed of tracer (in dist/frame) */
  m_speedInDistPerFrame = 1
  /** opacity of the tracer */
  m_opacity = 1

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new W3DTracerDraw(thing, moduleData) }

  override getModuleNameKey(): NameKeyType { return nk.key() }

  override getTracerDrawInterface(): TracerDrawInterface | null { return this }

  setTracerParms(speed: number, length: number, width: number, color: RGBColor, initialOpacity: number): void {
    this.m_speedInDistPerFrame = speed
    this.m_length = length
    this.m_width = width
    this.m_color.set(color)
    this.m_opacity = initialOpacity
    if (this.m_theTracer) {
      stop.Set(this.m_length, 0, 0)
      this.m_theTracer.Reset_Vector3_Vector3_float(start, stop, this.m_width)
      this.m_theTracer.Re_Color(this.m_color.red, this.m_color.green, this.m_color.blue)
      this.m_theTracer.Set_Opacity(this.m_opacity)
      // these calls nuke the internal transform, so re-set it here
      this.m_theTracer.Set_Transform(this.getDrawable()!.getTransformMatrix())
    }
  }

  override destroy(): void {
    // remove tracer from the scene and delete
    if (this.m_theTracer) {
      W3DDisplay.m_3DScene!.Remove_Render_Object(this.m_theTracer)
      this.m_theTracer = null
    }
    super.destroy()
  }

  override reactToTransformChange(oldMtx: Matrix3D | null, oldPos: Coord3D | null, oldAngle: number): void {
    if (this.m_theTracer) this.m_theTracer.Set_Transform(this.getDrawable()!.getTransformMatrix())
  }

  override doDrawModule(transformMtx: Matrix3D | null): void {
    // create tracer
    if (this.m_theTracer === null && W3DDisplay.m_lines) {
      stop.Set(this.m_length, 0, 0)

      // create tracer render object for us to manipulate
      this.m_theTracer = W3DDisplay.m_lines.newLine3DClass(start, stop, this.m_width, this.m_color.red, this.m_color.green, this.m_color.blue, this.m_opacity)
      W3DDisplay.m_3DScene!.Add_Render_Object(this.m_theTracer)

      // set the transform for the tracer to that of the drawable
      this.m_theTracer.Set_Transform(transformMtx!)
    }

    const expDate = this.getDrawable()!.getExpirationDate()
    if (expDate !== 0) {
      const decay = fround(this.m_opacity / fround((expDate - G.TheGameLogic!.getFrame()) >>> 0))
      this.m_opacity = fround(this.m_opacity - decay)
      this.m_theTracer?.Set_Opacity(this.m_opacity)
    }

    // set the position for the tracer
    if (this.m_speedInDistPerFrame !== 0 && this.m_theTracer) {
      pos.set(this.m_theTracer.Get_Transform())
      pos.Translate(this.m_speedInDistPerFrame, 0, 0)
      this.m_theTracer.Set_Transform(pos)
    }
  }

  override setShadowsEnabled(enable: boolean): void {}
  // we don't care about preserving temporary shadows.
  override releaseShadows(): void {}
  override allocateShadows(): void {}
  override setFullyObscuredByShroud(fullyObscured: boolean): void {}
  override reactToGeometryChange(): void {}

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    super.xfer(xfer)

    // no data to save here, nobody will ever notice
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
