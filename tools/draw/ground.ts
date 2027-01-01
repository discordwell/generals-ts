// The pictures of the ground as the TypeScript engine has them, for the crate where it draws alone. src/browser/ground.ts tells it the rest.

import { CLOUDS, NOISE, SHROUD, TILES } from '../../src/rust/drawing.ts'
import { CLAMP, filtersNow, LINEAR, REPEAT } from '../../src/browser/cratemodels.ts'
import type { Intake } from './intake.ts'

type EngineType = typeof import('../../src/engine/all.ts')
type TextureClass = import('../../src/engine/all.ts').TextureClass

const LINEAR_MIPMAP_NEAREST = 0x2701, LINEAR_MIPMAP_LINEAR = 0x2703

/** The shroud as it is now. */
export function shroud(Engine: EngineType, intake: Intake): void {
  const picture = Engine.G.TheTerrainRenderObject!.getShroud()?.getShroudTexture()
  if (picture) intake.addSkin([picture], [LINEAR, LINEAR, CLAMP, CLAMP], false, SHROUD)
}

export function groundSkins(Engine: EngineType, intake: Intake): void {
  const { G } = Engine
  const data = G.TheWritableGlobalData!
  const { m_stageZeroTexture: tiles, m_stageTwoTexture: clouds, m_stageThreeTexture: noise } = G.TheTerrainRenderObject as unknown as Record<string, TextureClass | null>
  const hasClouds = data.m_useCloudMap && data.m_timeOfDay !== Engine.TimeOfDay.TIME_OF_DAY_NIGHT
  intake.addSkin([tiles!], [data.m_trilinearTerrainTex ? LINEAR_MIPMAP_LINEAR : LINEAR_MIPMAP_NEAREST, LINEAR, CLAMP, CLAMP], false, TILES)
  if (hasClouds) intake.addSkin([clouds!], [...filtersNow(2), REPEAT, REPEAT], false, CLOUDS)
  if (data.m_useLightMap) intake.addSkin([noise!], [...filtersNow(3), REPEAT, REPEAT], false, NOISE)
}
