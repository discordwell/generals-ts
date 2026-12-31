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

// Translated to TypeScript and changed: W3DDefaultDraw.h and W3DDefaultDraw.cpp, with LOAD_TEST_ASSETS, which Electronic Arts left in the release.
//
// Only a template whose name begins with ***TESTING gives a model here (ThingTemplate::initForLTA). Every other drawable with this module shows nothing.

import {
  type Coord3D, DrawModule, G, Matrix3D, type Module, type ModuleData, type NameKeyType, type RenderObjClass, type Shadow, ShadowType, Shadow_ShadowTypeInfo, StaticNameKey, type Thing, W3DDisplay,
  type Xfer, ref,
} from './all.ts'

const nk = new StaticNameKey('W3DDefaultDraw')

/** The default client update module */
export class W3DDefaultDraw extends DrawModule {
  /** W3D Render object for this drawable */
  m_renderObject: RenderObjClass | null = null
  /** Updates/Renders shadows of this object */
  m_shadow: Shadow | null = null

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)

    const draw = this.getDrawable()!
    const name = draw.getTemplate()!.getLTAName()
    if (name !== '') {
      this.m_renderObject = W3DDisplay.m_assetManager!.Create_Render_Obj_char_float_int_char_char(name, draw.getScale(), 0)

      const shadowInfo = new Shadow_ShadowTypeInfo()
      shadowInfo.m_type = ShadowType.SHADOW_VOLUME
      shadowInfo.m_sizeX = 0 // use defaults
      shadowInfo.m_sizeY = 0
      shadowInfo.m_offsetX = 0
      shadowInfo.m_offsetY = 0
      this.m_shadow = G.TheW3DShadowManager?.addShadow(this.m_renderObject, shadowInfo) ?? null

      if (this.m_renderObject) {
        W3DDisplay.m_3DScene?.Add_Render_Object(this.m_renderObject)

        this.m_renderObject.Set_User_Data(draw.getDrawableInfo())

        this.m_renderObject.Set_Transform(new Matrix3D(true))
      }
    }
  }

  override destroy(): void {
    if (G.TheW3DShadowManager && this.m_shadow) {
      G.TheW3DShadowManager.removeShadow(this.m_shadow)
      this.m_shadow = null
    }
    if (this.m_renderObject) {
      W3DDisplay.m_3DScene?.Remove_Render_Object(this.m_renderObject)
      this.m_renderObject = null
    }
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new W3DDefaultDraw(thing, moduleData) }

  override getModuleNameKey(): NameKeyType { return nk.key() }

  override reactToTransformChange(oldMtx: Matrix3D | null, oldPos: Coord3D | null, oldAngle: number): void {
    if (this.m_renderObject) this.m_renderObject.Set_Transform(this.getDrawable()!.getTransformMatrix())
  }

  override setShadowsEnabled(enable: boolean): void {
    if (this.m_shadow) this.m_shadow.enableShadowRender(enable)
  }

  // we don't care about preserving temporary shadows.
  override releaseShadows(): void {}
  override allocateShadows(): void {}

  override setFullyObscuredByShroud(fullyObscured: boolean): void {
    if (this.m_shadow) this.m_shadow.enableShadowInvisible(fullyObscured)
  }

  override reactToGeometryChange(): void {}

  /** the draw method */
  override doDrawModule(transformMtx: Matrix3D | null): void {
    if (this.m_renderObject) {
      const scale = this.getDrawable()!.getInstanceScale()
      // do custom scaling of the W3D model. The C++ scales a copy of the transform as well, and then forgets to hand it to the model.
      if (scale !== 1) this.m_renderObject.Set_ObjectScale(scale)
      else this.m_renderObject.Set_Transform(transformMtx!)
    }
  }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    super.xfer(xfer)
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
