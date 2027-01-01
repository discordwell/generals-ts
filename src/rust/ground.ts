// The ground as Rust has it, when a game goes on here from the state of another machine. What has become of it is no thing, and no row tells of it: what was dug for buildings, and the trees that had to go for them.

import { G, ICoord2D, KindOfType } from '../engine/all.ts'

const at = new ICoord2D()

/** `heights`: of each point, row by row. Ground only gets lower in a game. */
export function digAsThere(heights: Uint8Array): void {
  const visual = G.TheTerrainVisual!, map = visual.getLogicHeightMap()
  if (!map) return
  const across = map.getXExtent(), border = map.getBorderSizeInline(), here = map.getDataPtr()!
  for (let i = 0; i < heights.length; i++) {
    if (heights[i]! >= here[i]!) continue
    at.x = i % across - border
    at.y = Math.floor(i / across) - border
    visual.setRawMapHeight(at, heights[i]!)
  }
  for (let it = G.TheGameLogic!.getFirstObject(); it; it = it.getNextObject()) {
    if (it.isKindOf(KindOfType.KINDOF_STRUCTURE) && it.getControllingPlayer()?.isPlayableSide()) visual.removeTreesAndPropsForConstruction(it.getPosition(), it.getGeometryInfo(), it.getOrientation())
  }
}
