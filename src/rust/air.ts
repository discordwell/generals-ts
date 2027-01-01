// What the crate air says to the page: circles on the ground that show where something comes down, and who is selected by himself. rust/engine/src/twins.rs writes it, logic.ts hands it on.

import { type GameLogic, GameClientRandomValueReal, G, Matrix3D, RadiusDecal, RadiusDecalTemplate, type ShadowType, WaveGuideUpdate } from '../engine/all.ts'
import type { Words } from './small.ts'
import { ofThisGame } from './thisgame.ts'

/** `kind` in twins.rs. */
const DECAL = 60, DECAL_ENDS = 61, DECAL_MOVES = 62, SELECTED = 63, STRAFED = 64, PARTICLES_AT = 65, WAVE = 66

/** By the thing whose they are, and its number for it */
const decals = new Map<string, RadiusDecal>()

/** False: nobody knows this kind. */
export function seeAir(kind: number, isMine: boolean, words: Words, logic: GameLogic): boolean {
  switch (kind) {
    case DECAL: {
      const place = `${words.int} ${words.int}`, player = G.ThePlayerList!.getNthPlayer(words.int), pos = words.coord(), radius = words.real, template = new RadiusDecalTemplate(), decal = new RadiusDecal()
      template.m_minOpacity = words.real
      template.m_maxOpacity = words.real
      template.m_shadowType = words.int as ShadowType
      template.m_opacityThrobTime = words.int
      template.m_color = words.int
      template.m_onlyVisibleToOwningPlayer = words.int !== 0
      template.m_name = words.text
      decals.get(place)?.clear()
      template.createRadiusDecal(pos, radius, player, decal)
      decals.set(place, decal)
      return true
    }
    case DECAL_MOVES: {
      decals.get(`${words.int} ${words.int}`)?.setPosition(words.coord())
      return true
    }
    case STRAFED: {
      const pos = words.coord(), manager = G.TheParticleSystemManager!, template = manager.findTemplate(words.text), system = isMine && template ? manager.createParticleSystem(template) : null
      if (!system) return true
      pos.x += GameClientRandomValueReal(-5, 5)
      pos.y += GameClientRandomValueReal(-5, 5)
      pos.z = G.TheTerrainLogic!.getGroundHeight(pos.x, pos.y)
      system.setPosition(pos)
      return true
    }
    case PARTICLES_AT: {
      const at = new Matrix3D()
      for (let i = 0; i < 12; i++) at.Row[i] = words.real
      const manager = G.TheParticleSystemManager!, template = manager.findTemplate(words.text), system = isMine && template ? manager.createParticleSystem(template) : null
      system?.setLocalTransform(at)
      return true
    }
    case WAVE: {
      const thing = logic.findObjectByID(words.int), isOver = words.int !== 0
      if (isOver) G.TheRadar!.refreshTerrain(G.TheTerrainLogic)
      const wave = thing?.getBehaviorModules().find(module => module instanceof WaveGuideUpdate)
      if (!wave || isOver) return true
      if (!wave.m_initialized) wave.makeSpray()
      wave.m_initialized = true
      wave.transformWaveShape()
      wave.doShapeEffects()
      wave.doWaterMotion()
      wave.doShoreEffects()
      return true
    }
    case SELECTED: {
      const draw = logic.findObjectByID(words.int)?.getDrawable()
      if (draw && isMine) G.TheInGameUI!.selectDrawable(draw)
      return true
    }
    case DECAL_ENDS: {
      const place = `${words.int} ${words.int}`
      decals.get(place)?.clear()
      decals.delete(place)
      return true
    }
    default: return false
  }
}

/** Once for each of the logic's steps: they throb. */
export const throb = (): void => { for (const decal of decals.values()) decal.update() }
ofThisGame({
  clear(): void {
    for (const decal of decals.values()) decal.clear()
    decals.clear()
  },
})
