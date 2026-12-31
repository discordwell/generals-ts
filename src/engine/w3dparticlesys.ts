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

// Translated to TypeScript and changed: W3DParticleSys.h and W3DParticleSys.cpp.

import {
  AABoxClass, G, GameClientRandomValueReal, PI, type Particle, ParticlePriorityType, ParticleRows, type ParticleSystem, ParticleSystemInfo_ParticleShaderType, ParticleSystemManager, PointGroupClass,
  PointGroupClass_FlagsType, PointGroupClass_PointModeEnum, type RenderInfoClass, ShaderClass, StreakLineClass, W3DDisplay, type W3DSmudgeManager, type W3DSnowManager, WW3D,
} from './all.ts'

const fround = Math.fround
const MAX_POINTS_PER_GROUP = 512

const bbox = new AABoxClass()

/** The shader of a system. The default of the C++ is to leave the one of the system before. */
function getParticleShader(type: ParticleSystemInfo_ParticleShaderType): ShaderClass | null {
  switch (type) {
    case ParticleSystemInfo_ParticleShaderType.ADDITIVE: return ShaderClass._PresetAdditiveSpriteShader
    case ParticleSystemInfo_ParticleShaderType.ALPHA: return ShaderClass._PresetAlphaSpriteShader
    case ParticleSystemInfo_ParticleShaderType.ALPHA_TEST: return ShaderClass._PresetATestSpriteShader
    case ParticleSystemInfo_ParticleShaderType.MULTIPLY: return ShaderClass._PresetMultiplicativeSpriteShader
  }
  return null
}

/** Cull particle to edges of screen and terrain. */
function isInBox(p: Particle): boolean {
  const { f32, POS, SIZE } = ParticleRows
  const row = p.m_row
  const psize = f32[row + SIZE]!
  const { Center, Extent } = bbox
  return Math.abs(f32[row + POS]! - Center.X) <= Extent.X + psize && Math.abs(f32[row + POS + 1]! - Center.Y) <= Extent.Y + psize && Math.abs(f32[row + POS + 2]! - Center.Z) <= Extent.Z + psize
}

/** W3D implementation of the game particle system manager. */
export class W3DParticleSystemManager extends ParticleSystemManager {
  /** the point group that contains all of the particles */
  private readonly m_pointGroup = new PointGroupClass()
  /** the streak class that contains all of the streaks */
  private readonly m_streakLine = new StreakLineClass()
  /** arrays of particle positions, colors with alpha, sizes, orientations and personalities */
  private readonly m_posBuffer = new Float32Array(MAX_POINTS_PER_GROUP * 3)
  private readonly m_RGBABuffer = new Float32Array(MAX_POINTS_PER_GROUP * 4)
  private readonly m_sizeBuffer = new Float32Array(MAX_POINTS_PER_GROUP)
  private readonly m_angleBuffer = new Uint8Array(MAX_POINTS_PER_GROUP)
  private readonly m_personalities = new Uint32Array(MAX_POINTS_PER_GROUP)
  /** if true, it is OK to render */
  private m_readyToRender = false

  override destroy(): void {
    this.m_pointGroup.destroy()
    this.m_streakLine.destroy()
    super.destroy()
  }

  override getOnScreenParticleCount(): number { return this.m_onScreenParticleCount }
  override queueParticleRender(): void { this.m_readyToRender = true }

  override doParticles(rinfo: RenderInfoClass): void {
    if (!this.m_readyToRender) return

    // external mechanism must tell us when it's OK to render again...
    this.m_readyToRender = false

    // reset each frame
    this.m_onScreenParticleCount = 0
    this.m_fieldParticleCount = 0
    G.TheSmudgeManager?.setSmudgeCountLastFrame(0) // keep track of visible smudges

    // Get a bounding box around our visible universe. Bounded by terrain and the sky, so much tighter fitting volume than what's actually visible.
    // This will cull particles falling under the ground.
    G.TheTerrainRenderObject!.getMaximumVisibleBox(rinfo.Camera.Get_Frustum(), bbox, true)

    let visibleSmudgeCount = 0
    for (const sys of this.getAllParticleSystems()) {
      // only look at particle/point style systems, and at those that have any: most wait for their next burst or are where nobody looks
      if (!sys || !sys.getFirstParticle() || sys.isUsingDrawables()) continue

      // temporary hack that checks if texture name starts with "SMUD" - if so, we can assume it's a smudge type
      if (sys.getParticleTypeName().startsWith('SMUD')) visibleSmudgeCount += this.addSmudges(sys)
      else this.renderSystem(sys, rinfo)
    }

    // Draw any particles belonging to weather effects
    ;(G.TheSnowManager as W3DSnowManager | null)?.render(rinfo)

    // Now process screen smudges which are particles that distort the background behind them.
    if (G.TheSmudgeManager) {
      ;(G.TheSmudgeManager as W3DSmudgeManager).render(rinfo)
      G.TheSmudgeManager.reset() // clear all the smudges after rendering since we fill again each frame.
      G.TheSmudgeManager.setSmudgeCountLastFrame(visibleSmudgeCount)
    }
  }

  private addSmudges(sys: ParticleSystem): number {
    if (!G.TheSmudgeManager?.getHardwareSupport() || !G.TheWritableGlobalData!.m_useHeatEffects) return 0
    const set = G.TheSmudgeManager.addSmudgeSet()
    for (let p = sys.getFirstParticle(); p; p = p.m_systemNext) {
      if (!isInBox(p)) continue
      const smudge = set.addSmudgeToSet()
      const pos = p.getPosition()
      smudge.m_pos.Set(pos.x, pos.y, pos.z)
      // The hot air trembles 30 times a second, as in the original: a picture between two frames of the logic (FramePacer) keeps what stands in this smudge.
      if (WW3D.Get_Frame_Time()) {
        smudge.m_offset.Set(GameClientRandomValueReal(fround(-0.06), fround(0.06)), GameClientRandomValueReal(fround(-0.03), fround(0.03)))
      }
      smudge.m_size = ParticleRows.f32[p.m_row + ParticleRows.SIZE]!
      smudge.m_opacity = ParticleRows.f32[p.m_row + ParticleRows.ALPHA]!
    }
    return set.getUsedSmudgeCount()
  }

  private renderSystem(sys: ParticleSystem, rinfo: RenderInfoClass): void {
    const { m_RGBABuffer, m_angleBuffer, m_personalities, m_pointGroup, m_posBuffer, m_sizeBuffer, m_streakLine } = this
    const isField = sys.getPriority() === ParticlePriorityType.AREA_EFFECT && sys.m_isGroundAligned

    // build W3D particle buffer
    const { f32, ALPHA, ANGLE_Z, COLOR, POS, SIZE } = ParticleRows
    let count = 0
    for (let p = sys.getFirstParticle(); p && count < MAX_POINTS_PER_GROUP; p = p.m_systemNext) {
      if (!isInBox(p)) continue
      const row = p.m_row
      m_personalities[count] = p.getPersonality()
      m_posBuffer[count * 3] = f32[row + POS]!
      m_posBuffer[count * 3 + 1] = f32[row + POS + 1]!
      m_posBuffer[count * 3 + 2] = f32[row + POS + 2]!
      m_sizeBuffer[count] = f32[row + SIZE]!
      m_RGBABuffer[count * 4] = f32[row + COLOR]!
      m_RGBABuffer[count * 4 + 1] = f32[row + COLOR + 1]!
      m_RGBABuffer[count * 4 + 2] = f32[row + COLOR + 2]!
      m_RGBABuffer[count * 4 + 3] = f32[row + ALPHA]!
      m_angleBuffer[count] = (f32[row + ANGLE_Z]! * 255) / (2 * PI)
      count++
    }
    if (count === 0) return // this system has no particles to render
    if (isField) this.m_fieldParticleCount += count
    this.m_onScreenParticleCount += count

    const texture = W3DDisplay.m_assetManager!.Get_Texture(sys.getParticleTypeName())
    const shader = getParticleShader(sys.getShaderType())
    if (sys.isUsingStreak() && count >= 2) {
      m_streakLine.Reset_Line()
      m_streakLine.Set_Texture(texture)
      if (shader) m_streakLine.Set_Shader(shader)
      m_streakLine.Set_LocsWidthsColors(count, m_posBuffer, m_sizeBuffer, m_RGBABuffer, m_personalities)
      m_streakLine.Render(rinfo)
    } else {
      // this catches the particle and volumeparticle cases
      m_pointGroup.Set_Texture(texture)
      m_pointGroup.Set_Flag(PointGroupClass_FlagsType.TRANSFORM, true) // transform to screen space
      if (shader) m_pointGroup.Set_Shader(shader)
      m_pointGroup.Set_Point_Mode(PointGroupClass_PointModeEnum.QUADS)
      m_pointGroup.Set_Arrays(m_posBuffer, m_RGBABuffer, null, m_sizeBuffer, m_angleBuffer, null, count)
      m_pointGroup.Set_Billboard(sys.shouldBillboard())
      m_pointGroup.Set_Point_Frame(0)
      m_pointGroup.RenderVolumeParticle(rinfo, Math.max(sys.getVolumeParticleDepth(), 1))
    }
    texture?.Release_Ref() // release reference since it's held by the point group or the streak
  }
}

/** The scene calls this. */
export function DoParticles(rinfo: RenderInfoClass): void { G.TheParticleSystemManager?.doParticles(rinfo) }
