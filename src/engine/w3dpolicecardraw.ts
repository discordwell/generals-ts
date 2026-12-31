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

// Translated to TypeScript and changed: W3DPoliceCarDraw.h and W3DPoliceCarDraw.cpp. The reference moves the light with the time that has passed, here it goes on with each picture.

import {
  GameClientRandomValueReal, type Matrix3D, type Module, type ModuleData, type NameKeyType, StaticNameKey, type Thing, Vector3, W3DDisplay, type W3DDynamicLight_StandIn, W3DTruckDraw, type Xfer, ref,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('W3DPoliceCarDraw')

/** W3D police car draw */
export class W3DPoliceCarDraw extends W3DTruckDraw {
  /** light for the POLICECAR */
  m_light: W3DDynamicLight_StandIn | null = null
  m_curFrame = GameClientRandomValueReal(0, 10)

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    // disable the light ... the scene will re-use it later
    if (this.m_light) {
      // Have it fade out over 5 frames.
      this.m_light.setFrameFade(0, 5)
      this.m_light.setDecayRange()
      this.m_light.setDecayColor()
      this.m_light = null
    }
    super.destroy()
  }

  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new W3DPoliceCarDraw(thing, moduleData) }

  override getModuleNameKey(): NameKeyType { return nk.key() }

  /** create the dynamic light for the search light */
  createDynamicLight(): W3DDynamicLight_StandIn | null {
    // get me a dynamic light from the scene
    const light = W3DDisplay.m_3DScene ? W3DDisplay.m_3DScene.getADynamicLight() : null
    if (light) {
      light.setEnabled(true)
      light.Set_Ambient(new Vector3(0, 0, 0))
      // Use all ambient, and no diffuse.  This produces a circle of light on
      // even and uneven ground.  Diffuse lighting shows up ground unevenness, which looks
      // funny on a searchlight.  So  no diffuse.  jba.
      light.Set_Diffuse(new Vector3(0, 0, 0))
      light.Set_Position(new Vector3(0, 0, 0))
      light.Set_Far_Attenuation_Range(5, 15)
    }

    return light
  }

  override doDrawModule(transformMtx: Matrix3D | null): void {
    const floatAmt = 8
    const animAmt = 0.25

    // get pointers to our render objects that we'll need
    const policeCarRenderObj = this.getRenderObject()
    if (policeCarRenderObj === null) return

    const anim = policeCarRenderObj.Peek_Animation()
    if (anim) {
      const frames = anim.Get_Num_Frames()
      this.m_curFrame = fround(this.m_curFrame + animAmt)
      if (this.m_curFrame > fround(frames - 1)) this.m_curFrame = 0
      policeCarRenderObj.Set_Animation_HAnimClass_float_int(anim, this.m_curFrame)
    }
    const curFrame = this.m_curFrame
    let red = 0
    let green = 0
    let blue = 0
    if (curFrame < 3) {
      red = 1
      green = 0.5
    } else if (curFrame < 6) {
      red = 1
    } else if (curFrame < 7) {
      red = 1
      green = 0.5
    } else if (curFrame < 9) {
      red = fround(0.5 + fround(fround(9 - curFrame) / 4))
      blue = fround(fround(curFrame - 5) / 6)
    } else if (curFrame < 12) {
      blue = 1
    } else if (curFrame <= 14) {
      green = fround(fround(curFrame - 11) / 3)
      blue = fround(fround(14 - curFrame) / 2)
      red = fround(fround(curFrame - 11) / 3)
    }

    // make us a light if we don't already have one
    if (this.m_light === null) this.m_light = this.createDynamicLight()

    // if we have a search light, position it
    if (this.m_light) {
      const pos = this.getDrawable()!.getPosition()
      this.m_light.Set_Diffuse(new Vector3(red, green, blue))
      this.m_light.Set_Ambient(new Vector3(fround(red / 2), fround(green / 2), fround(blue / 2)))
      this.m_light.Set_Far_Attenuation_Range(3, 20)
      this.m_light.Set_Position(new Vector3(pos.x, pos.y, fround(pos.z + floatAmt)))
    }
    super.doDrawModule(transformMtx)
  }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    super.xfer(xfer)

    // John A says there is no data for these to save
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
