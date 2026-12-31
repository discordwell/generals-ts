// The ground of the map as the TypeScript engine has it, for rust/draw/src/ground.rs: heights, the pictures of each cell and the light of the sun. Where the crates read maps themselves this is not needed.

import { SHROUD } from '../../src/rust/drawing.ts'
import { CLAMP, filtersNow, LINEAR, REPEAT, Words } from '../../src/browser/cratemodels.ts'
import type { Intake } from './intake.ts'

type EngineType = typeof import('../../src/engine/all.ts')
type TextureClass = import('../../src/engine/all.ts').TextureClass

const LINEAR_MIPMAP_NEAREST = 0x2701, LINEAR_MIPMAP_LINEAR = 0x2703

/** The shroud as it is now. */
export function shroud(Engine: EngineType, intake: Intake): void {
  const picture = Engine.G.TheTerrainRenderObject!.getShroud()?.getShroudTexture()
  if (picture) intake.addSkin([picture], [LINEAR, LINEAR, CLAMP, CLAMP], SHROUD)
}

export function ground(Engine: EngineType, intake: Intake): Uint32Array {
  const { G, MAP_HEIGHT_SCALE, MAP_XY_FACTOR, ref } = Engine
  const terrain = G.TheTerrainRenderObject!
  const map = terrain.getMap()!
  const data = G.TheWritableGlobalData!
  const { m_stageZeroTexture: tiles, m_stageTwoTexture: clouds, m_stageThreeTexture: noise } = terrain as unknown as Record<string, TextureClass | null>
  const [columns, rows, border] = [map.getXExtent(), map.getYExtent(), map.getBorderSizeInline()]
  const hasClouds = data.m_useCloudMap && data.m_timeOfDay !== Engine.TimeOfDay.TIME_OF_DAY_NIGHT

  const thirds: number[][] = []
  const [U, V, UA, VA] = [new Float32Array(4), new Float32Array(4), new Float32Array(4), new Float32Array(4)]
  const alpha = new Uint8Array(4)
  const [flip, cliff] = [ref(false), ref(false)]
  const pairs = (us: Float32Array, vs: Float32Array): number[] => [0, 1, 2, 3].flatMap(i => [us[i]!, vs[i]!])
  const four = (bytes: Uint8Array): number => (bytes[0]! | (bytes[1]! << 8) | (bytes[2]! << 16) | (bytes[3]! << 24)) >>> 0
  const heights = map.getDataPtr()!
  const heightAt = (x: number, y: number): number => heights[y * columns + x]!
  if (data.m_use3WayTerrainBlends) for (let y = 0; y < rows - 1; y++) for (let x = 0; x < columns - 1; x++) {
    if (!map.getExtraAlphaUVData(x, y, U, V, alpha, flip, cliff)) continue
    const isSteeper = Math.abs(heightAt(x, y) - heightAt(x + 1, y + 1)) > Math.abs(heightAt(x + 1, y) - heightAt(x, y + 1))
    thirds.push([x, y, ...pairs(U, V), four(alpha), flip.value || (cliff.value && isSteeper) ? 1 : 0])
  }

  const words = new Words()
  words.words(
    columns, rows, border, intake.addSkin([tiles!], [data.m_trilinearTerrainTex ? LINEAR_MIPMAP_LINEAR : LINEAR_MIPMAP_NEAREST, LINEAR, CLAMP, CLAMP]),
    hasClouds ? intake.addSkin([clouds!], [...filtersNow(2), REPEAT, REPEAT]) : 0, data.m_useLightMap ? intake.addSkin([noise!], [...filtersNow(3), REPEAT, REPEAT]) : 0, thirds.length,
  )
  words.numbers([MAP_XY_FACTOR, MAP_HEIGHT_SCALE])
  const { red, green, blue } = data.m_terrainAmbient[0]!
  words.numbers([red, green, blue])
  for (let i = 0; i < 3; i++) {
    const [place, colour] = [data.m_terrainLightPos[i]!, data.m_terrainDiffuse[i]!]
    words.numbers(i < data.m_numGlobalLights ? [-place.x, -place.y, -place.z, colour.red, colour.green, colour.blue] : [0, 0, 0, 0, 0, 0])
  }
  words.list(heights.subarray(0, columns * rows))

  // The engine counts cells from the part of the map that it draws.
  const [left, below] = [map.getDrawOrgX(), map.getDrawOrgY()]
  for (let y = 0; y < rows - 1; y++) for (let x = 0; x < columns - 1; x++) {
    map.getUVData(x - left, y - below, U, V, false)
    map.getAlphaUVData(x - left, y - below, UA, VA, alpha, flip, false)
    words.numbers(pairs(U, V))
    words.numbers(pairs(UA, VA))
    words.words(four(alpha), flip.value ? 1 : 0)
  }
  for (const [x, y, ...third] of thirds) {
    words.words(x!, y!)
    words.numbers(third.slice(0, 8))
    words.words(third[8]!, third[9]!)
  }
  return words.take()
}
