// What the crate air says to the page: circles on the ground that show where something comes down. rust/engine/src/twins.rs writes it, logic.ts hands it on.

import { type GameLogic, G, RadiusDecal, RadiusDecalTemplate, type ShadowType } from '../engine/all.ts'
import type { Words } from './small.ts'

/** `kind` in twins.rs. */
const DECAL = 60, DECAL_ENDS = 61

/** By the thing whose they are, and its number for it */
const decals = new Map<string, RadiusDecal>()

/** False: nobody knows this kind. */
export function seeAir(kind: number, words: Words, logic: GameLogic): boolean {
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
/** Another game begins. */
export function forgetDecals(): void {
  for (const decal of decals.values()) decal.clear()
  decals.clear()
}
