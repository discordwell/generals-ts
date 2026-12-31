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

// Translated to TypeScript and changed: W3DShadow.cpp and W3DShadow.h. TheW3DShadowManager is in G.

import {
  type Bool, type Drawable, type FrustumClass, G, type Int, type Real, type RenderInfoClass, type RenderObjClass, type Shadow, type Shadow_ShadowTypeInfo, ShadowType,
  type TimeOfDay, type UnsignedInt, Vector3, W3DProjectedShadowManager, W3DVolumetricShadowManager,
} from './all.ts'

const fround = Math.fround

/** distance of sun (our only light source). */
const SUN_DISTANCE_FROM_GROUND = 10000

export const W3DShadowFile = {
  shadowCameraFrustum: null as FrustumClass | null,
  LightPosWorld: [new Vector3(fround(94.0161), fround(50.499), 200)],
}

/** Finds the part of the ground that is drawn, before anybody draws a decal on it: the trees do so before the shadows of the objects. As in the reference. */
export function PrepareShadows(): void {
  G.TheW3DProjectedShadowManager?.prepareShadows()
}

export function DoShadows(rinfo: RenderInfoClass, stencilPass: Bool): void {
  W3DShadowFile.shadowCameraFrustum = rinfo.Camera.Get_Frustum()
  let projectionCount = 0
  const { TheW3DShadowManager, TheW3DProjectedShadowManager, TheW3DVolumetricShadowManager } = G

  // Projected shadows render first because they may fill the stencil buffer
  // which will be used by the shadow volumes
  if (!stencilPass && TheW3DProjectedShadowManager) {
    if (TheW3DShadowManager!.isShadowScene()) projectionCount = TheW3DProjectedShadowManager.renderShadows(rinfo)
  }

  if (stencilPass && TheW3DVolumetricShadowManager) {
    // This function gets called many times by the W3D renderer
    // so we use this flag to make sure shadows rendered only once per frame.
    if (TheW3DShadowManager!.isShadowScene()) TheW3DVolumetricShadowManager.renderShadows(projectionCount !== 0)
  }
  if (TheW3DShadowManager && stencilPass) TheW3DShadowManager.queueShadows(false) // reset so no more shadow processing this frame.
}

export class W3DShadowManager {
  /** flag if current scene needs shadows.  No shadows on pre-pass and 2D. */
  m_isShadowScene = false
  /** color and alpha for all shadows in scene. */
  m_shadowColor: UnsignedInt = 0x7fa0a0a0
  /** all bits can be used for storing shadows. */
  m_stencilShadowMask: Int = 0

  constructor() {
    const sun = G.TheWritableGlobalData!.m_terrainLightPos[0]!
    const lightRay = new Vector3(-sun.x, -sun.y, -sun.z)
    lightRay.Normalize()

    W3DShadowFile.LightPosWorld[0]!.set(lightRay.timesEquals(SUN_DISTANCE_FROM_GROUND))

    G.TheW3DVolumetricShadowManager = new W3DVolumetricShadowManager()
    G.TheProjectedShadowManager = G.TheW3DProjectedShadowManager = new W3DProjectedShadowManager()
  }

  destroy(): void {
    G.TheW3DVolumetricShadowManager?.destroy()
    G.TheW3DVolumetricShadowManager = null
    G.TheW3DProjectedShadowManager?.destroy()
    G.TheProjectedShadowManager = G.TheW3DProjectedShadowManager = null
  }

  /** Do one-time initilalization of shadow systems that need to be active for full duration of game. Must have valid D3D device. */
  init(): Bool {
    if (G.TheW3DVolumetricShadowManager?.init()) G.TheW3DVolumetricShadowManager.ReAcquireResources()
    if (G.TheW3DProjectedShadowManager?.init()) G.TheW3DProjectedShadowManager.ReAcquireResources()
    return true
  }

  /** flags system to process shadows on next render call. */
  queueShadows(state: Bool): void { this.m_isShadowScene = state }
  isShadowScene(): Bool { return this.m_isShadowScene }

  /** sets the shadow color and alpha, value in ARGB format. */
  setShadowColor(color: UnsignedInt): void { this.m_shadowColor = color >>> 0 }
  getShadowColor(): UnsignedInt { return this.m_shadowColor }

  /** mask used to mask out stencil bits used for storing occlusion/playerColor */
  setStencilShadowMask(mask: Int): void { this.m_stencilShadowMask = mask | 0 }
  getStencilShadowMask(): Int { return this.m_stencilShadowMask }

  /** Do per-map reset.  This frees up shadows from all objects since they may not exist on the next map */
  Reset(): void {
    G.TheW3DVolumetricShadowManager?.reset()
    G.TheW3DProjectedShadowManager?.reset()
  }

  ReAcquireResources(): Bool {
    let result = true
    if (G.TheW3DVolumetricShadowManager && !G.TheW3DVolumetricShadowManager.ReAcquireResources()) result = false
    if (G.TheW3DProjectedShadowManager && !G.TheW3DProjectedShadowManager.ReAcquireResources()) result = false
    return result
  }

  ReleaseResources(): void {
    G.TheW3DVolumetricShadowManager?.ReleaseResources()
    G.TheW3DProjectedShadowManager?.ReleaseResources()
  }

  /** adds shadow caster to rendering system. */
  addShadow(robj: RenderObjClass | null, shadowInfo: Shadow_ShadowTypeInfo | null = null, draw: Drawable | null = null): Shadow | null {
    switch (shadowInfo ? shadowInfo.m_type : ShadowType.SHADOW_VOLUME) {
      case ShadowType.SHADOW_VOLUME:
        return G.TheW3DVolumetricShadowManager?.addShadow(robj, shadowInfo, draw) ?? null
      case ShadowType.SHADOW_PROJECTION:
      case ShadowType.SHADOW_DECAL:
        return G.TheW3DProjectedShadowManager?.addShadow(robj, shadowInfo, draw) ?? null
      default:
        return null
    }
  }

  /** removed shadow from rendering system and frees its resources. */
  removeShadow(shadow: Shadow): void { shadow.release() }

  removeAllShadows(): void {
    G.TheW3DVolumetricShadowManager?.removeAllShadows()
    G.TheW3DProjectedShadowManager?.removeAllShadows()
  }

  /** Force update of all shadows even when light source and object have not moved */
  invalidateCachedLightPositions(): void {
    G.TheW3DVolumetricShadowManager?.invalidateCachedLightPositions()
    G.TheW3DProjectedShadowManager?.invalidateCachedLightPositions()
  }

  /** The position itself, not a copy. */
  getLightPosWorld(lightIndex: Int): Vector3 { return W3DShadowFile.LightPosWorld[lightIndex]! }

  setLightPosition(lightIndex: Int, x: Real, y: Real, z: Real): void {
    if (lightIndex !== 0) return /// @todo: Add support for multiple lights
    W3DShadowFile.LightPosWorld[lightIndex]!.Set(x, y, z)
  }

  setTimeOfDay(tod: TimeOfDay): void {
    // Ray to light source
    const { lightPos } = G.TheWritableGlobalData!.m_terrainObjectsLighting[tod]![0]!
    const lightRay = new Vector3(-lightPos.x, -lightPos.y, -lightPos.z)

    lightRay.Normalize()
    lightRay.timesEquals(SUN_DISTANCE_FROM_GROUND)

    this.setLightPosition(0, lightRay.X, lightRay.Y, lightRay.Z)
  }
}
