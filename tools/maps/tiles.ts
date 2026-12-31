// Textures on the ground. Each corner of a cell has one texture, by its number in a list whose later ones lie on top. A cell whose corners differ is drawn with one texture and one or two more that fade
// in over it (the third is the "extra" one), so every border between two textures is soft and fits to the next cell.

/** Of TileData.h. */
const INVERTED_MASK = 1, FLIPPED_MASK = 2

/** The name of a texture as Terrain.ini of the game has it, how many tiles of 64 pixels its picture is wide (1, 2, 4, 6 or 10), and a colour for the small picture of the map. */
export interface Texture { name: string; tiles: number; colour?: readonly [number, number, number] }

export interface Blend { tile: number; shape: Shape }
interface Shape { horiz: number; vert: number; right: number; left: number; inverted: number; long: number }

export interface Tiles {
  /** For each cell the tile, and the numbers of its blends in the list, 0 for none. */
  tiles: Int16Array
  blendOf: Int16Array
  extraOf: Int16Array
  blends: Blend[]
  first: number[]
  count: number
}

/** The file has 15 bits for the number of one. The original has room for 16,192. */
const NUM_BLEND_TILES = 32767

const shape = (part: Partial<Shape>): Shape => ({ horiz: 0, vert: 0, right: 0, left: 0, inverted: 0, long: 0, ...part })
/** By the corners that the upper texture has: 1 lower left, 2 lower right, 4 upper right, 8 upper left. Two that lie across are no shape. */
const SHAPES: Record<number, Shape> = {
  6: shape({ horiz: 1 }), 9: shape({ horiz: 1, inverted: INVERTED_MASK }), 12: shape({ vert: 1 }), 3: shape({ vert: 1, inverted: INVERTED_MASK }),
  2: shape({ right: 1, inverted: INVERTED_MASK }), 4: shape({ right: 1 }), 8: shape({ left: 1 }), 1: shape({ left: 1, inverted: INVERTED_MASK }),
  7: shape({ right: 1, inverted: INVERTED_MASK, long: 1 }), 14: shape({ right: 1, long: 1 }), 13: shape({ left: 1, long: 1 }), 11: shape({ left: 1, inverted: INVERTED_MASK, long: 1 }),
}
/** A cell is two triangles, and for these corners it is cut the other way. */
const isFlipped = (corners: number): boolean => corners === 1 || corners === 4 || corners === 14 || corners === 11

/** Changes single corners until every cell can be drawn: no texture has two corners that lie across, and no cell has four textures. */
export function settle(kinds: Uint8Array, width: number, height: number): void {
  for (let round = 0, changed = true; changed && round < 20; round++) {
    changed = false
    for (let j = 0; j < height - 1; j++) {
      for (let i = 0; i < width - 1; i++) {
        const k = j * width + i, a = kinds[k]!, b = kinds[k + 1]!, c = kinds[k + width + 1]!, d = kinds[k + width]!
        const isAcross = (a === c && a !== b && a !== d) || (b === d && b !== a && b !== c)
        if (!isAcross && new Set([a, b, c, d]).size < 4) continue
        const low = Math.min(a, b, c, d)
        // The one on top gives way to what lies lowest.
        const top = [k, k + 1, k + width + 1, k + width].reduce((p, q) => kinds[q]! > kinds[p]! ? q : p)
        kinds[top] = low
        changed = true
      }
    }
  }
}

export function layTiles(kinds: Uint8Array, width: number, height: number, textures: readonly Texture[]): Tiles {
  const first: number[] = []
  let count = 0
  for (const { tiles } of textures) {
    first.push(count)
    count += tiles * tiles
  }
  const tiles = new Int16Array(width * height), blendOf = new Int16Array(width * height), extraOf = new Int16Array(width * height)
  const blends: Blend[] = [{ tile: 0, shape: shape({}) }], known = new Map<number, number>()
  const tileOf = (kind: number, i: number, j: number): number => {
    const wide = textures[kind]!.tiles
    return ((first[kind]! + ((i >> 1) % wide) + wide * ((j >> 1) % wide)) << 2) + 2 * (j & 1) + (i & 1)
  }
  const blendWith = (tile: number, corners: number, flip: boolean): number => {
    const key = tile * 32 + corners * 2 + Number(flip)
    let at = known.get(key)
    if (at === undefined) {
      at = blends.length
      if (at >= NUM_BLEND_TILES) throw new Error('more soft edges between textures than the file has room for: take fewer or smaller textures')
      known.set(key, at)
      const form = SHAPES[corners]!
      blends.push({ tile, shape: flip ? { ...form, inverted: form.inverted | FLIPPED_MASK } : form })
    }
    return at
  }
  for (let j = 0; j < height; j++) {
    for (let i = 0; i < width; i++) {
      const k = j * width + i, right = i < width - 1 ? 1 : 0, up = j < height - 1 ? width : 0
      const corners = [kinds[k]!, kinds[k + right]!, kinds[k + up + right]!, kinds[k + up]!]
      const bits = (kind: number): number => corners.reduce((sum, corner, n) => sum | (corner === kind ? 1 << n : 0), 0)
      const all = [...new Set(corners)].sort((p, q) => p - q)
      if (all.length === 3) {
        // The one with two corners lies below.
        const base = all.find(kind => corners.filter(corner => corner === kind).length === 2)!
        const [low, high] = all.filter(kind => kind !== base) as [number, number]
        const flip = isFlipped(bits(high))
        tiles[k] = tileOf(base, i, j)
        blendOf[k] = blendWith(tileOf(low, i, j), 15 & ~bits(base), flip)
        extraOf[k] = blendWith(tileOf(high, i, j), bits(high), false)
      } else {
        tiles[k] = tileOf(all[0]!, i, j)
        if (all.length === 2) blendOf[k] = blendWith(tileOf(all[1]!, i, j), bits(all[1]!), false)
      }
    }
  }
  return { tiles, blendOf, extraOf, blends, first, count }
}
