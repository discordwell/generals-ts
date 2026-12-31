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

// Translated to TypeScript and changed: W3DDebrisDraw.h and W3DDebrisDraw.cpp. Its function isNearlyZero is not here: nobody calls it.

import {
  type Coord3D, type DebrisDrawInterface, DrawModule, FXList, G, type HAnimClass, type HLodClass, Matrix3D, type Module, type ModuleData, type NameKeyType, type RenderObjClass, RenderObjClass_AnimMode,
  RenderObjClass_CLASSID_HLOD, type Shadow, ShadowType, Shadow_ShadowTypeInfo, StaticNameKey, type Thing, W3DDisplay, type Xfer, XferMode, compareNoCase, ref, refTo,
} from './all.ts'

const nk = new StaticNameKey('W3DDebrisDraw')

// AnimStateType
const INITIAL = 0
const FLYING = 1
const FINAL = 2
const STATECOUNT = 3

const TheAnimModes = [RenderObjClass_AnimMode.ANIM_MODE_ONCE, RenderObjClass_AnimMode.ANIM_MODE_LOOP, RenderObjClass_AnimMode.ANIM_MODE_ONCE] as const

const MIN_FINAL_FRAMES = 3

/** Of doDrawModule. */
const scaledTransform = new Matrix3D()

function isAnimationComplete(r: RenderObjClass): boolean {
  if (r.Class_ID() === RenderObjClass_CLASSID_HLOD) return (r as HLodClass).Is_Animation_Complete()

  return true
}

/** Draws a piece of debris, whose model and animations an ObjectCreationList chooses. */
export class W3DDebrisDraw extends DrawModule implements DebrisDrawInterface {
  m_modelName = ''
  m_modelColor = 0
  m_animInitial = ''
  m_animFlying = ''
  m_animFinal = ''
  /** W3D Render object for this drawable */
  m_renderObject: RenderObjClass | null = null
  m_anims: (HAnimClass | null)[] = new Array(STATECOUNT).fill(null)
  m_fxFinal: FXList | null = null
  m_state = INITIAL
  m_frames = 0
  m_finalStop = false
  /** Updates/Renders shadows of this object */
  m_shadow: Shadow | null = null

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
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
    this.m_anims.fill(null)
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new W3DDebrisDraw(thing, moduleData) }

  override getModuleNameKey(): NameKeyType { return nk.key() }

  override getDebrisDrawInterface(): DebrisDrawInterface | null { return this }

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

  setModelName(name: string, color: number, t: ShadowType): void {
    if (this.m_renderObject === null && name !== '') {
      let hexColor = 0
      if (color !== 0) hexColor = color | 0xff000000
      this.m_renderObject = W3DDisplay.m_assetManager!.Create_Render_Obj_char_float_int_char_char(name, this.getDrawable()!.getScale(), hexColor)
      if (this.m_renderObject) {
        W3DDisplay.m_3DScene?.Add_Render_Object(this.m_renderObject)

        this.m_renderObject.Set_User_Data(this.getDrawable()!.getDrawableInfo())

        this.m_renderObject.Set_Transform(new Matrix3D(true))
      }

      if (t !== ShadowType.SHADOW_NONE) {
        const shadowInfo = new Shadow_ShadowTypeInfo()
        shadowInfo.m_type = t
        shadowInfo.m_sizeX = 0
        shadowInfo.m_sizeY = 0
        this.m_shadow = G.TheW3DShadowManager?.addShadow(this.m_renderObject, shadowInfo) ?? null
      } else {
        if (G.TheW3DShadowManager && this.m_shadow) {
          G.TheW3DShadowManager.removeShadow(this.m_shadow)
          this.m_shadow = null
        }
      }

      // save the model name and color
      this.m_modelName = name
      this.m_modelColor = color
    }
  }

  setAnimNames(initial: string, flying: string, final: string, finalFX: FXList | null): void {
    this.m_anims.fill(null)

    const assets = W3DDisplay.m_assetManager!
    this.m_anims[INITIAL] = initial === '' ? null : assets.Get_HAnim(initial)
    this.m_anims[FLYING] = flying === '' ? null : assets.Get_HAnim(flying)
    if (compareNoCase(final, 'STOP') === 0) {
      this.m_finalStop = true
      final = flying
    } else {
      this.m_finalStop = false
    }
    this.m_anims[FINAL] = final === '' ? null : assets.Get_HAnim(final)
    this.m_state = 0
    this.m_frames = 0
    this.m_fxFinal = finalFX

    this.m_animInitial = initial
    this.m_animFlying = flying
    this.m_animFinal = final
  }

  override reactToTransformChange(oldMtx: Matrix3D | null, oldPos: Coord3D | null, oldAngle: number): void {
    if (this.m_renderObject) this.m_renderObject.Set_Transform(this.getDrawable()!.getTransformMatrix())
  }

  /** the draw method */
  override doDrawModule(transformMtx: Matrix3D | null): void {
    if (this.m_renderObject) {
      const draw = this.getDrawable()!
      if (draw.getInstanceScale() !== 1) {
        // do custom scaling of the W3D model.
        scaledTransform.set(transformMtx!)
        scaledTransform.Scale(draw.getInstanceScale())
        transformMtx = scaledTransform
        this.m_renderObject.Set_ObjectScale(draw.getInstanceScale())
      }
      this.m_renderObject.Set_Transform(transformMtx!)

      const oldState = this.m_state
      const obj = draw.getObject()
      if (this.m_state !== FINAL && obj !== null && !obj.isAboveTerrain() && this.m_frames > MIN_FINAL_FRAMES) {
        this.m_state = FINAL
      } else if (this.m_state < FINAL && isAnimationComplete(this.m_renderObject)) {
        ++this.m_state
      }
      const hanim = this.m_anims[this.m_state]!
      if (hanim !== null && (hanim !== this.m_renderObject.Peek_Animation() || oldState !== this.m_state)) {
        let m: RenderObjClass_AnimMode = TheAnimModes[this.m_state]!
        if (this.m_state === FINAL) {
          FXList.doFXPos(this.m_fxFinal, draw.getPosition(), draw.getTransformMatrix(), 0, null, 0)
          if (this.m_finalStop) m = RenderObjClass_AnimMode.ANIM_MODE_MANUAL
        }
        this.m_renderObject.Set_Animation_HAnimClass_float_int(hanim, 0, m)
      }
      ++this.m_frames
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

    // model name
    xfer!.xferAsciiString(refTo(this, 'm_modelName'))

    // model color
    xfer!.xferColor(refTo(this, 'm_modelColor'))

    // set the model and color
    if (xfer!.getXferMode() === XferMode.XFER_LOAD) this.setModelName(this.m_modelName, this.m_modelColor, ShadowType.SHADOW_NONE)

    // animation initial
    xfer!.xferAsciiString(refTo(this, 'm_animInitial'))

    // anim flying
    xfer!.xferAsciiString(refTo(this, 'm_animFlying'))

    // anim final
    xfer!.xferAsciiString(refTo(this, 'm_animFinal'))

    // when loading, set the animations
    if (xfer!.getXferMode() === XferMode.XFER_LOAD) this.setAnimNames(this.m_animInitial, this.m_animFlying, this.m_animFinal, null)

    // state
    xfer!.xferInt(refTo(this, 'm_state'))

    // frames
    xfer!.xferInt(refTo(this, 'm_frames'))

    // final stop
    xfer!.xferBool(refTo(this, 'm_finalStop'))
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
