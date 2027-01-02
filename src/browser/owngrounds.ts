// "Upscaled": which of the grounds that we have drawn ourselves (rust/paint) lies where a kind of ground of the player's game does. It follows from the words by which his own rules name and class that kind. His picture of it says the
// middle colour, how far it goes from that and to which other colour; and how much of that picture itself stays, with only the grain from ours. All of it is worked out here, on his machine.

import { G, TILE_PIXEL_EXTENT, TILE_PIXEL_EXTENT_MIP1, TILE_PIXEL_EXTENT_MIP2, type TXTextureClass, terrainTypeNames, type WorldHeightMap } from '../engine/all.ts'
import { KINDS } from './ownkinds.ts'

type Kind = (typeof KINDS)[number]

/** The first words that fit count. Null: we have nothing like it, and it stays as it is. */
const BY_WORDS: [RegExp, Kind | null][] = [
  // Cliffs, paving and snow with rock or grass in it were tried, and the game's own looked better.
  [/leaves/i, 'litter'],
  [/transition|blend|edge|parking|spill|toxic|wood|road|crop|cliff|cobble|pav(ing|ement)|(rock|sand|grass|dirt).*snow|snow.*rock|snow_rugged/i, null],
  [/snow/i, 'snow'],
  [/sand.*rocky/i, 'sand'], // Smooth, with few stones
  [/rocks?|gravel|pebble|rubble/i, 'gravel'],
  [/sand.*grassy/i, 'sand'],
  [/grass|lawn|meadow/i, 'grass'],
  [/concrete|cement/i, 'concrete'],
  [/asphalt|tarmac/i, 'asphalt'],
  [/wavy|dune|ripple/i, 'dunes'],
  [/dirt|mud|earth|soil/i, 'earth'],
  [/sand|desert|beach/i, 'sand'],
]
/** For names that say nothing */
const BY_CLASS: [RegExp, Kind | null][] = [...BY_WORDS, [/mountain/i, null], [/swiss|europe|residential|field/i, 'grass'], [/urban/i, 'concrete']]

/** Which way the other colour of a kind goes, red, green, blue: the grey of stones, dry grass, grass on sand. */
const OTHER: Partial<Record<Kind, [number, number, number]>> = { grass: [1, 0.2, -0.4], dunes: [1, 0, -1], litter: [1, 0.4, -0.6] }
/**
 * How much stays of the player's own picture of it, which the crate lays in patches, so that no tile is seen in it (rust/draw/src/enhance_tiles.rs). Bare ground looks the way its map wants it only with that. A meadow is all ours,
 * unless something else is in it than grass, and dunes are, since waves that run another way would cross ours.
 */
const KEPT: Partial<Record<Kind, number>> = { litter: 0.35, sand: 0.85, earth: 1, gravel: 1, concrete: 1, asphalt: 1 }

/** The game's own ones that men have laid, which end where they end. All others go over into what lies beside them. */
const MADE = /parking|spill|wood|road|cobble|pav(ing|ement)|transition|blend|edge/i
/** For the crate, behind all kinds: a ground of the game's with snow on it, one that stays as it is, and one that men have laid */
const SNOWED = 0xfd, THEIRS = 0xfe
export const LAID = 0xff

function kindOf({ name }: TXTextureClass): number {
  const found = BY_WORDS.find(([words]) => words.test(name)) ?? BY_CLASS.find(([words]) => words.test(terrainTypeNames[G.TheTerrainTypes!.findTerrain(name)?.m_class ?? 0] ?? ''))
  return found?.[1] ? KINDS.indexOf(found[1]) : MADE.test(name) ? LAID : THEIRS
}

const bright = (r: number, g: number, b: number): number => 0.3 * r + 0.59 * g + 0.11 * b
/** Points of a tile that are left out, where all of them are looked at */
const STEP = 3

/** Where it is as white as this there is snow, and if so much of it is white ours lies there. */
const WHITE = 0.66, SNOWY = 0.06
/** SNOWED, and how much of it is snow, of 255. THEIRS if that is next to nothing. */
function snowed({ name }: TXTextureClass, points: Float64Array): number {
  if (!/snow/i.test(name + terrainTypeNames[G.TheTerrainTypes!.findTerrain(name)?.m_class ?? 0])) return THEIRS
  const much = shareOf(points, (r, g, b) => Math.min(r, g, b) > WHITE)
  return much > SNOWY ? SNOWED | Math.round(255 * much) << 8 : THEIRS
}

/** All colours of a tile, at 64 or fewer points on a side. As lists of numbers those of a map were 75 MB. */
function coloursOf(map: WorldHeightMap, { firstTile, numTiles }: TXTextureClass, width: number, step: number): Float64Array {
  const tiles = Array.from({ length: numTiles }, (_, i) => map.getSourceTile(firstTile + i)?.getRGBDataForWidth(width)), points = new Float64Array(tiles.reduce((sum, bytes) => sum + 3 * Math.ceil((bytes?.length ?? 0) / (4 * step)), 0))
  let to = 0
  for (const bytes of tiles) for (let at = 0; bytes && at < bytes.length; at += 4 * step) for (let part = 2; part >= 0; part--) points[to++] = bytes[at + part]! / 255
  return points
}

/** The middle colour, how far a point usually is from it as a part of it, the colour to which it goes when its brightness is taken away, and how far its points go to other colours at all. */
function lookAt(points: Float64Array, other: [number, number, number]): [middle: number[], contrast: number, tone: number[], motley: number] {
  const sum = [0, 0, 0]
  for (let at = 0; at < points.length; at++) sum[at % 3]! += points[at]!
  const count = Math.max(1, points.length / 3), middle = sum.map(k => k / count), whole = Math.max(0.01, bright(middle[0]!, middle[1]!, middle[2]!))
  const spread = new Float64Array(9), rest = [0, 0, 0]
  let far = 0
  for (let at = 0; at < points.length; at += 3) {
    const k = bright(points[at]!, points[at + 1]!, points[at + 2]!) / whole
    for (let i = 0; i < 3; i++) rest[i] = points[at + i]! - k * middle[i]!
    far += (k - 1) ** 2
    for (let i = 0; i < 9; i++) spread[i]! += rest[i % 3]! * rest[Math.floor(i / 3)]! / count
  }
  // Which way they lie the farthest apart
  let way: number[] = [...other]
  for (let round = 0; round < 8; round++) {
    const next = [0, 1, 2].map(i => spread[3 * i]! * way[0]! + spread[3 * i + 1]! * way[1]! + spread[3 * i + 2]! * way[2]!), long = Math.hypot(...next)
    if (long < 1e-9) break
    way = next.map(k => k / long)
  }
  const long = Math.hypot(...way), along = way.map(k => k / long), sign = along.reduce((all, k, i) => all + k * other[i]!, 0) < 0 ? -1 : 1
  const wide = Math.sqrt(along.reduce((all, k, i) => all + k * [0, 1, 2].reduce((all, j) => all + spread[3 * i + j]! * along[j]!, 0), 0))
  return [middle, Math.sqrt(far / count), along.map(k => sign * wide * k), Math.sqrt(spread[0]! + spread[4]! + spread[8]!) / whole]
}

/** Snow whose points lie so far apart has earth or grass in it. */
const PATCHY = 0.12
/** Sand of which so much is clearly greener than the rest has grass on it, whatever its name says. */
const GREEN = 0.025
/** What has more colours than that has flowers or shrubs in it. */
const MOTLEY = 0.2, MOTLEY_GRASS = 0.3
/** Of a meadow so much is grey and light: then stones lie in it. With more than the second one it is rather a scree, which ours is not. */
const STONES = 0.025, SCREE = 0.12
/** A meadow is earth or straw where it is redder than it is green by so much: some of its picture stays from the first one on, and all at the second. */
const BROWN = [0.025, 0.08] as const

const greenness = (r: number, g: number, b: number): number => g - r - 0.3 * b
const isGrey = (r: number, g: number, b: number): boolean => Math.max(r, g, b) - Math.min(r, g, b) < 0.16 * Math.max(r, g, b)
/** How many of the points, as a part of all, are so */
function shareOf(points: Float64Array, is: (r: number, g: number, b: number) => boolean): number {
  let count = 0
  for (let at = 0; at < points.length; at += 3) if (is(points[at]!, points[at + 1]!, points[at + 2]!)) count++
  return 3 * count / points.length
}
function stonesOf(points: Float64Array, [r, g, b]: number[]): number {
  if (g! - r! < -0.05 * g! || isGrey(r!, g!, b!)) return 0
  const limit = 0.9 * bright(r!, g!, b!)
  return shareOf(points, (r, g, b) => isGrey(r, g, b) && bright(r, g, b) > limit)
}
function greenOf(points: Float64Array, [r, g, b]: number[]): number {
  const limit = greenness(r!, g!, b!) + 0.2 * bright(r!, g!, b!)
  return shareOf(points, (r, g, b) => greenness(r, g, b) > limit)
}

/** What somebody has sown or paved with stones has rows, and they have to go on from one patch to the next: how many there are on a tile, one above the other. 0 if there are none. */
const SOWN = /crop/i, PAVED = /cobble/i
/** For the crate, in the place of these rows: laid without an order that one could see */
const PATCHED = 255
/** And a cliff: its slabs, ledges and clefts are as large as its picture, which patches would cut up. */
export const WHOLE = 254
const CLIFF = /cliff/i
function rowsOf(map: WorldHeightMap, { firstTile, width }: TXTextureClass): number {
  const size = TILE_PIXEL_EXTENT, count = size * width, rows = new Float64Array(count)
  for (let tile = 0; tile < width * width; tile++) {
    const bytes = map.getSourceTile(firstTile + tile)?.getRGBDataForWidth(size)
    for (let at = 0; bytes && at < bytes.length; at += 4) rows[Math.floor(tile / width) * size + Math.floor(at / (4 * size))]! += bright(bytes[at + 2]!, bytes[at + 1]!, bytes[at]!)
  }
  const middle = rows.reduce((sum, k) => sum + k, 0) / count
  const alike = (by: number): number => rows.reduce((sum, k, i) => sum + (k - middle) * (rows[(i + by) % count]! - middle), 0) / rows.reduce((sum, k) => sum + (k - middle) ** 2, 1)
  const found = Array.from({ length: Math.floor(count / 8) - 1 }, (_, i) => alike(Math.round(count / (i + 2)))), best = Math.max(...found)
  return best > 0.5 ? found.findLastIndex(k => k > best - 0.05) + 2 : 0
}

/** What is called sand and has cracks is earth that was wet once. They are dark, long and thin: so much of a tile lies in dark places that reach at least so far, in points, and are on the whole no wider than that. What grows or lies on sand is wider. */
const CRACKED = 0.012, CRACK_REACH = 18, CRACK_WIDE = 3.6, CRACK_DARK = 0.84
function isCracked(map: WorldHeightMap, { firstTile, width }: TXTextureClass): boolean {
  const size = TILE_PIXEL_EXTENT, count = size * width, points = new Float32Array(count * count)
  for (let tile = 0; tile < width * width; tile++) {
    const bytes = map.getSourceTile(firstTile + tile)?.getRGBDataForWidth(size), from = Math.floor(tile / width) * size * count + tile % width * size
    for (let at = 0; bytes && at < size * size; at++) points[from + Math.floor(at / size) * count + at % size] = bright(bytes[4 * at + 2]!, bytes[4 * at + 1]!, bytes[4 * at]!)
  }
  const limit = CRACK_DARK * points.reduce((sum, k) => sum + k, 0) / points.length
  let cracked = 0, reaches = 0
  for (let start = 0; start < points.length; start++) {
    if (points[start]! > limit) continue
    const open = [start]
    let many = 0, left = count, right = 0, low = count, high = 0
    points[start] = Infinity
    for (let at = open.pop(); at !== undefined; at = open.pop()) {
      const x = at % count, y = Math.floor(at / count)
      many++
      left = Math.min(left, x), right = Math.max(right, x), low = Math.min(low, y), high = Math.max(high, y)
      for (let v = Math.max(0, y - 1); v <= Math.min(count - 1, y + 1); v++) {
        for (let u = Math.max(0, x - 1); u <= Math.min(count - 1, x + 1); u++) if (points[v * count + u]! <= limit) points[v * count + u] = Infinity, open.push(v * count + u)
      }
    }
    const reach = Math.max(right - left, high - low)
    if (reach >= CRACK_REACH) cracked += many, reaches += reach
  }
  return cracked > CRACKED * points.length && cracked < CRACK_WIDE * reaches
}

/** Single stones are as uneven in the small as their whole picture is, and a slab that men have laid is flat: so much of a tile lies in squares of so many points that are this calm, as a part of how far all points go from the middle. */
const SLABS = 0.08, SLAB = 6, CALM = 0.35
function isPaved(map: WorldHeightMap, { firstTile, numTiles }: TXTextureClass): boolean {
  const size = TILE_PIXEL_EXTENT, points = new Float32Array(size * size)
  let calm = 0, all = 0
  for (let tile = 0; tile < numTiles; tile++) {
    const bytes = map.getSourceTile(firstTile + tile)?.getRGBDataForWidth(size)
    if (!bytes) continue
    for (let at = 0; at < points.length; at++) points[at] = bright(bytes[4 * at + 2]!, bytes[4 * at + 1]!, bytes[4 * at]!)
    const spread = (left: number, low: number, side: number): number => {
      let [sum, squares] = [0, 0]
      for (let y = low; y < low + side; y++) for (let x = left; x < left + side; x++) sum += points[y * size + x]!, squares += points[y * size + x]! ** 2
      return Math.sqrt(Math.max(0, squares / side ** 2 - (sum / side ** 2) ** 2))
    }
    const whole = spread(0, 0, size)
    for (let y = 0; y + SLAB <= size; y += SLAB / 2) for (let x = 0; x + SLAB <= size; x += SLAB / 2, all++) if (spread(x, y, SLAB) < CALM * whole) calm++
  }
  return calm > SLABS * all
}

/**
 * What rust/draw/src/enhance_ground.rs takes for each tile of the map: twelve words. The fourth is the kind, in its second eight bits how much of the player's own picture stays, of 255, or how much of it is snow where ours lies on theirs, and in the third ones how many rows stand on it.
 */
export function ownGrounds(map: WorldHeightMap): Uint32Array {
  const classes = map.m_textureClasses.slice(0, map.m_numTextureClasses), words = new Uint32Array(12 * classes.length), numbers = new Float32Array(words.buffer)
  classes.forEach((tile, i) => {
    let kind = tile.positionInTexture.x > 0 ? kindOf(tile) : LAID
    const at = 12 * i
    // Of those that stay the player's own too: what flies over them has light from there (enhance_below.rs).
    if (tile.positionInTexture.x > 0) numbers.set(lookAt(coloursOf(map, tile, TILE_PIXEL_EXTENT, STEP), [-1, 0, 1])[0], at + 4)
    if (tile.positionInTexture.x > 0 && (SOWN.test(tile.name) || PAVED.test(tile.name))) {
      words.set([tile.positionInTexture.x, tile.positionInTexture.y, tile.width * TILE_PIXEL_EXTENT, (kind | (rowsOf(map, tile) || (kind === LAID ? PATCHED : 0)) << 16) >>> 0], at)
      return
    }
    if (KINDS[kind] === 'sand' && isCracked(map, tile)) kind = KINDS.indexOf('earth')
    if (KINDS[kind] === 'gravel' && isPaved(map, tile)) kind = LAID
    if (kind === THEIRS) kind = (snowed(tile, coloursOf(map, tile, TILE_PIXEL_EXTENT, STEP)) | (CLIFF.test(tile.name) ? WHOLE << 16 : 0)) >>> 0
    words.set([tile.positionInTexture.x, tile.positionInTexture.y, tile.width * TILE_PIXEL_EXTENT, kind >= KINDS.length ? kind : /concrete|asphalt/.test(KINDS[kind]!) ? LAID : THEIRS], at)
    if (kind >= KINDS.length) return
    // What is smaller than a unit of the map is grain, what is larger spots: rust/paint/src/ground.rs tells the same two apart.
    const other = OTHER[KINDS[kind]!] ?? [-1, 0, 1]
    const points = coloursOf(map, tile, TILE_PIXEL_EXTENT, STEP), [middle, all, , motley] = lookAt(points, other), [, broad, tone] = lookAt(coloursOf(map, tile, TILE_PIXEL_EXTENT_MIP2, 1), other)
    if (KINDS[kind] === 'snow' && all > PATCHY) {
      words[at + 3] = snowed(tile, points)
      return
    }
    const isGrass = KINDS[kind] === 'grass'
    let kept = KEPT[KINDS[kind]!] ?? 0
    if ((motley > (isGrass ? MOTLEY_GRASS : MOTLEY) && KINDS[kind] !== 'litter') || (KINDS[kind] === 'sand' && greenOf(points, middle) > GREEN)) {
      if (!isGrass && kept === 0) return
      kept = 1
    }
    if (isGrass) {
      const stones = stonesOf(coloursOf(map, tile, TILE_PIXEL_EXTENT_MIP1, 1), middle) // A single grey point is no stone.
      if (stones > SCREE) return
      kept = stones > STONES ? 1 : Math.max(kept, Math.min(1, Math.max(0, ((middle[0]! - middle[1]!) / middle[1]! - BROWN[0]) / (BROWN[1] - BROWN[0]))))
    }
    words[at + 3] = kind | Math.round(255 * kept) << 8
    const most = 0.12 * bright(middle[0]!, middle[1]!, middle[2]!) / Math.max(1e-6, Math.hypot(...tone))
    numbers.set(middle, at + 4)
    // What goes up and down in dunes are their waves, and ours have their own.
    const isWavy = KINDS[kind] === 'dunes'
    numbers[at + 7] = isWavy ? 0.07 : Math.min(0.3, Math.max(0.05, Math.sqrt(Math.max(0, all * all - broad * broad))))
    // Dry grass has less of a green one and of a dry one in it: with more it would turn orange.
    const fresh = isGrass ? Math.min(1, Math.max(0.3, 1 + 5 * (middle[1]! - middle[0]!) / middle[1]!)) : 1
    numbers.set(tone.map(k => Math.min(1, most) * fresh * (isWavy ? 0.3 : 1) * k), at + 8)
    numbers[at + 11] = isWavy ? 0.03 : Math.min(0.25, Math.max(0.03, broad))
  })
  return words
}

/** Whether there is snow, sand or bare earth among them */
export const isLoose = (grounds: Uint32Array): boolean => grounds.some((kind, i) => i % 12 === 3 && ((kind & 255) === SNOWED || /snow|sand|dunes|earth/.test(KINDS[kind & 255] ?? '')))
