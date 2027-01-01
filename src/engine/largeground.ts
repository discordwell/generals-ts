// This is ours and not translated: the ground of large battles, on which src/engine/largetrace.ts searches. docs/large-battles.md has the whole.
//
// Everything here is a function of the cells of the path finder's map alone. It is made when somebody asks for the first time, and what a change of the map touches is made anew before the next answer.

import { G, IRegion2D, intRef, KindOfType, LocomotorSetType, LocomotorSurfaceType, type Object, type ObjectID, PATHFIND_CELL_SIZE_F, type PathfindCellBlock, PathfindCell_CellType, Pathfinder, PathfindLayerEnum, ref } from './all.ts'

export const TILE = 16
const SHIFT = 4
const TILE_CELLS = TILE * TILE
/** Where two tiles touch, an open stretch of the border has a gate for each so many cells. */
const GATE_CELLS = 8

export const STEP_STRAIGHT = 10
export const STEP_DIAGONAL = 14
/** Beside a wall a wide unit would scrape along it. It goes there only if the way around is longer than this. */
const EXTRA_TIGHT = 20
/** The same beside a building. There is always one beside whoever builds, unloads or comes out, and he should not go around his own base. */
const EXTRA_AT_BUILDING = 6
const EXTRA_PINCHED = 10
const EXTRA_CLIFF = 20
/** From here on a cell belongs to a building of which nothing stands yet. New ways go around it, but who is on his way already goes on, as in the original. */
export const SITE = 121
/** For a crowd each cell of a place that is less than NARROW cells wide is dear, the most where it is one cell wide. */
const NARROW = 14
const EXTRA_NARROW = 90
/** More than one step can cost */
const RING = 256

/** The eight steps: x, y */
export const STEP_X = [1, -1, 0, 0, 1, 1, -1, -1]
export const STEP_Y = [0, 0, 1, -1, 1, -1, 1, -1]
const OPPOSITE = [1, 0, 3, 2, 7, 6, 5, 4]
/** Instead of a step: here is the gate, and from here no way leads to it */
export const HERE = 8
const NO_WAY = 0xff
export const FAR = 0xffff

/** The cells of one layer: the map's or a bridge's. Its cells and tiles are numbered behind those of the sheets before it, x by x. */
export class LargeSheet {
  readonly map: LargeMap
  readonly layer: PathfindLayerEnum
  readonly cells: PathfindCellBlock
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
  readonly firstCell: number
  readonly firstTile: number
  readonly tilesX: number
  readonly tilesY: number
  constructor(map: LargeMap, layer: PathfindLayerEnum, cells: PathfindCellBlock, x: number, y: number, width: number, height: number) {
    this.map = map
    this.layer = layer
    this.cells = cells
    this.x = x
    this.y = y
    this.width = width
    this.height = height
    this.firstCell = map.cellCount
    this.firstTile = map.tileCount
    this.tilesX = (width + TILE - 1) >> SHIFT
    this.tilesY = (height + TILE - 1) >> SHIFT
  }
  /** A cell of it means something else from now on. */
  touch(index: number): void {
    const x = (index / this.height) | 0
    this.map.touch(this.firstTile + (x >> SHIFT) * this.tilesY + ((index - x * this.height) >> SHIFT))
  }
  touchAll(): void {
    for (let tile = 0; tile < this.tilesX * this.tilesY; tile++) this.map.touch(this.firstTile + tile)
  }
}

export class LargeMap {
  readonly sheets: LargeSheet[] = []
  /** x and y of the first cell of each tile, inside its sheet */
  readonly tileX: number[] = []
  readonly tileY: number[] = []
  readonly tileSheet: LargeSheet[] = []
  cellCount = 0
  tileCount = 0
  /** Are all cells of a tile clear, as most are? CLEAR, NOT_CLEAR or 0 as long as nobody has looked. */
  private readonly clear: Uint8Array
  private grounds: LargeGround[] = []
  readonly known = new KnownTiles()
  /** Those that are made in spare time, before anybody has asked for them */
  private early: LargeGround[] = []
  private readonly inside = new IRegion2D()
  readonly pathfinder: Pathfinder

  constructor(pathfinder: Pathfinder) {
    this.pathfinder = pathfinder
    const { lo, hi } = pathfinder.m_extent
    this.add(PathfindLayerEnum.LAYER_GROUND, pathfinder.m_blockOfMapCells!, lo.x, lo.y, hi.x - lo.x + 1, hi.y - lo.y + 1)
    for (let layer = PathfindLayerEnum.LAYER_GROUND + 1; layer < pathfinder.m_layers.length; layer++) {
      const bridge = pathfinder.m_layers[layer]!
      if (layer !== PathfindLayerEnum.LAYER_WALL && !bridge.isUnused() && bridge.m_blockOfMapCells?.count) this.add(layer, bridge.m_blockOfMapCells, bridge.m_xOrigin, bridge.m_yOrigin, bridge.m_width, bridge.m_height)
    }
    this.clear = new Uint8Array(this.tileCount)
  }
  private add(layer: PathfindLayerEnum, cells: PathfindCellBlock, x: number, y: number, width: number, height: number): void {
    const sheet = new LargeSheet(this, layer, cells, x, y, width, height)
    this.sheets.push(sheet)
    for (let i = 0; i < sheet.tilesX; i++) {
      for (let j = 0; j < sheet.tilesY; j++) {
        this.tileX.push(i << SHIFT)
        this.tileY.push(j << SHIFT)
        this.tileSheet.push(sheet)
      }
    }
    this.cellCount += width * height
    this.tileCount += sheet.tilesX * sheet.tilesY
    cells.m_sheet = sheet
  }
  touch(tile: number): void {
    this.clear[tile] = 0
    for (const ground of this.grounds) ground.touch(tile)
    for (const ground of this.early) ground.touch(tile)
  }
  /** Is there nothing but clear cells in this tile, and in those that touch it if somebody is wider than one cell? No tells nothing. */
  isClear(tile: number, radius: number): boolean {
    if (!this.isTileClear(tile)) return false
    if (radius === 0) return true
    const { firstTile, tilesX, tilesY } = this.tileSheet[tile]!
    const x = ((tile - firstTile) / tilesY) | 0
    const y = tile - firstTile - x * tilesY
    for (let i = Math.max(x - 1, 0); i <= Math.min(x + 1, tilesX - 1); i++) for (let j = Math.max(y - 1, 0); j <= Math.min(y + 1, tilesY - 1); j++) if (!this.isTileClear(firstTile + i * tilesY + j)) return false
    return true
  }
  private isTileClear(tile: number): boolean {
    if (this.clear[tile]) return this.clear[tile] === CLEAR
    const { cells: { m_type: types, m_pinched: pinched }, width, height } = this.tileSheet[tile]!
    const fromY = this.tileY[tile]!
    const toY = Math.min(fromY + TILE, height)
    this.clear[tile] = NOT_CLEAR
    for (let x = this.tileX[tile]!, toX = Math.min(x + TILE, width); x < toX; x++) for (let y = fromY, cell = x * height + y; y < toY; y++, cell++) if (types[cell] !== PathfindCell_CellType.CELL_CLEAR || pinched[cell]) return false
    this.clear[tile] = CLEAR
    return true
  }
  /** The same for all cells below a building. */
  touchBelow(obj: Object): void {
    const [{ x, y, width, height, tilesY }] = this.sheets as [LargeSheet]
    const pos = obj.getPosition()!
    const radius = obj.getGeometryInfo().getBoundingCircleRadius()
    const tileAt = (place: number, first: number, size: number): number => Math.min(Math.max(Math.floor(place / PATHFIND_CELL_SIZE_F) - first, 0), size - 1) >> SHIFT
    for (let i = tileAt(pos.x - radius, x, width); i <= tileAt(pos.x + radius, x, width); i++) {
      for (let j = tileAt(pos.y - radius, y, height); j <= tileAt(pos.y + radius, y, height); j++) this.touch(i * tilesY + j)
    }
  }
  /**
   * In steps of a millisecond or so, so that no order has to wait for it: the grounds for all that can be built and moves on the ground, and then the ways through their tiles, which the first order across the whole map needs.
   * When that happens differs from machine to machine, and nobody can tell: what has been asked for is the same everywhere.
   */
  *workAhead(): Generator<void> {
    for (const ground of kindsToBuild(this.pathfinder).map(({ surfaces, isCrusher, radius }) => this.groundAhead(surfaces, isCrusher, radius))) for (const one of [ground, ground.crowdAhead()]) while (one.step()) yield
    let count = 0
    for (const ground of [...this.grounds, ...this.early]) for (const one of [ground, ground.crowdAhead()]) for (let tile = 0; tile < this.tileCount; tile++) if (one.fields[tile]!.workOut() && ++count % 4 === 0) yield
  }
  private groundAhead(surfaces: number, isCrusher: boolean, radius: number): LargeGround {
    const isInside = this.looksInside(true)
    const known = [...this.grounds, ...this.early].find(ground => ground.is(surfaces, isCrusher, radius, isInside))
    if (known) return known
    const ground = new LargeGround(this, surfaces, isCrusher, radius, isInside)
    this.early.push(ground)
    return ground
  }
  sheetOf(cell: number): LargeSheet {
    let i = this.sheets.length - 1
    while (cell < this.sheets[i]!.firstCell) --i
    return this.sheets[i]!
  }
  sheetOfLayer(layer: PathfindLayerEnum): LargeSheet {
    for (const sheet of this.sheets) if (sheet.layer === layer) return sheet
    return this.sheets[0]!
  }
  /** Only a computer's units may leave the part of the map that the player sees. */
  private looksInside(isHuman: boolean): boolean {
    const { m_logicalExtent: inside, m_extent: all } = this.pathfinder
    if (inside.lo.x !== this.inside.lo.x || inside.lo.y !== this.inside.lo.y || inside.hi.x !== this.inside.hi.x || inside.hi.y !== this.inside.hi.y) {
      this.inside.set(inside)
      this.grounds = this.grounds.filter(ground => !ground.isInside)
      this.early = this.early.filter(ground => !ground.isInside)
    }
    return isHuman && (inside.lo.x > all.lo.x || inside.lo.y > all.lo.y || inside.hi.x < all.hi.x || inside.hi.y < all.hi.y)
  }
  /** The ground as this kind of mover sees it */
  ground(surfaces: number, isCrusher: boolean, radius: number, isHuman: boolean): LargeGround {
    const isInside = this.looksInside(isHuman)
    for (const ground of this.grounds) {
      if (!ground.is(surfaces, isCrusher, radius, isInside)) continue
      ground.renew()
      return ground
    }
    const at = this.early.findIndex(ground => ground.is(surfaces, isCrusher, radius, isInside))
    const ground = at < 0 ? new LargeGround(this, surfaces, isCrusher, radius, isInside) : this.early.splice(at, 1)[0]!
    ground.begin()
    this.grounds.push(ground)
    return ground
  }
}

const CLEAR = 1
const NOT_CLEAR = 2

/** What a tile knows of its gates. Slot s has its 256 numbers from s << 8 on, a cell of a tile is x << 4 | y. Ways are worked out when somebody asks for them: most tiles of a large map never see anybody. */
class TileFields {
  /** The cell of each gate */
  readonly gate: Uint8Array
  /** For each gate the first one from which a way inside of the tile leads to it, perhaps itself */
  readonly part: Uint8Array
  private readonly ground: LargeGround | null
  private readonly tile: number
  private m_between: Uint16Array | null = null
  private m_step: Uint8Array | null = null
  private m_cost: Uint16Array | null = null
  /** The cells of the tile lie in `padded`. Without a ground all of them are open. */
  constructor(ground: LargeGround | null, tile: number, gate: Uint8Array) {
    this.ground = ground
    this.tile = tile
    this.gate = gate
    this.part = partsOf(gate)
  }
  /** Before somebody asks. Returns false if it was done. */
  workOut(): boolean {
    if (this.m_between || this.gate.length === 0) return false
    if (this.ground?.keepsFields()) this.fill()
    return this.between.length > 0
  }
  /** From gate to gate: to slot s from slot t at s * (number of gates) + t */
  get between(): Uint16Array {
    if (this.m_between) return this.m_between
    this.pad()
    // To most kinds of movers a tile looks as it does to some other kind.
    return this.m_between = this.ground ? this.ground.map.known.between(this.gate) : distances(this.gate)
  }
  /** The step that leads from a cell to the gate, HERE or NO_WAY */
  get step(): Uint8Array {
    this.fill()
    return this.m_step!
  }
  /** What the way from a cell to the gate costs, or FAR */
  get cost(): Uint16Array {
    this.fill()
    return this.m_cost!
  }
  /** The cells of a tile are as they were when its gates were counted: when they change it gets another object. Not while a search has made cells dear (noteUnits). */
  private fill(): void {
    if (this.m_cost) return
    this.m_step = new Uint8Array(this.gate.length * TILE_CELLS)
    this.m_cost = new Uint16Array(this.gate.length * TILE_CELLS)
    this.flowInto(this.m_step, this.m_cost)
  }
  private flowInto(step: Uint8Array, cost: Uint16Array): void {
    const { gate } = this
    step.fill(NO_WAY)
    cost.fill(FAR)
    this.pad()
    for (let slot = 0; slot < gate.length; slot++) flow(gate[slot]!, step, cost, slot << 8)
  }
  private pad(): void {
    if (this.ground) this.ground.pad(this.tile)
    else padded.set(openPadded)
  }
}
/** Which gates of the tile in `padded` hang together. A step across needs both cells beside it open, so the straight steps alone say it. */
function partsOf(gate: Uint8Array): Uint8Array {
  const part = new Uint8Array(gate.length).fill(NO_WAY)
  for (let x = 0; x < TILE; x++) {
    let row = 0
    for (let y = 0; y < TILE; y++) if (padded[(x + 1) * PADDED + y + 1]) row |= 1 << y
    openRows[x] = row
  }
  for (let slot = 0; slot < gate.length; slot++) {
    if (part[slot] !== NO_WAY) continue
    reached.fill(0)
    reached[gate[slot]! >> 4] = 1 << (gate[slot]! & 15)
    for (let isNew = true; isNew;) {
      isNew = false
      // Up and down the rows in turn
      for (let i = 0; i < 2 * TILE; i++) {
        const x = i < TILE ? i : 2 * TILE - 1 - i
        const open = openRows[x]!
        let row = (reached[x]! | (x > 0 ? reached[x - 1]! : 0) | (x < TILE - 1 ? reached[x + 1]! : 0)) & open
        for (let wider = (row | row << 1 | row >> 1) & open; wider !== row; wider = (row | row << 1 | row >> 1) & open) row = wider
        if (row === reached[x]) continue
        reached[x] = row
        isNew = true
      }
    }
    for (let other = slot; other < gate.length; other++) if (reached[gate[other]! >> 4]! >> (gate[other]! & 15) & 1) part[other] = slot
  }
  return part
}
/** One bit for each cell, one number for each x */
const openRows = new Int32Array(TILE)
const reached = new Int32Array(TILE)
/** On a map with more tiles than this only those keep their steps through which somebody has gone, and not all that a search has met: 6,000 bytes for each tile and each kind of mover are a gigabyte on 1,800 by 1,800 cells. */
const KEPT_TILES = 2500

/** TileFields.between of each tile that looks different, in all grounds of a map: by the cells of the tile in `padded`, and its gates */
class KnownTiles {
  private readonly tiles = new Map<number, { cells: Int32Array; gate: Uint8Array; between: Uint16Array }[]>()
  private count = 0
  between(gate: Uint8Array): Uint16Array {
    let hash = gate.length
    for (let i = 0; i < paddedWords.length; i++) hash = Math.imul(hash ^ paddedWords[i]!, 0x9e3779b1) ^ hash >>> 15
    for (let i = 0; i < gate.length; i++) hash = Math.imul(hash ^ gate[i]!, 0x9e3779b1) ^ hash >>> 15
    const alike = this.tiles.get(hash)
    for (const known of alike ?? []) if (isSame(known.cells, paddedWords) && isSame(known.gate, gate)) return known.between
    if (++this.count > MOST_TILES) {
      // Each house makes new ones of those around it.
      this.tiles.clear()
      this.count = 1
    }
    const known = { cells: paddedWords.slice(), gate, between: distances(gate) }
    if (alike && this.count > 1) alike.push(known)
    else this.tiles.set(hash, [known])
    return known.between
  }
}
function isSame(a: Int32Array | Uint8Array, b: Int32Array | Uint8Array): boolean {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false
  return true
}
/** Twice as many as the largest map has at its beginning */
const MOST_TILES = 80000

interface Link {
  tile: number
  cell: number
  otherTile: number
  otherCell: number
}

/** For one kind of mover */
export class LargeGround {
  readonly map: LargeMap
  readonly surfaces: number
  readonly isCrusher: boolean
  /** So many cells to each side of its own one it is wide. */
  readonly radius: number
  /** It has to stay inside the part of the map that the player sees. */
  readonly isInside: boolean
  /** By PathfindCell_CellType: not 0 if it can go there */
  private readonly openTypes = new Uint8Array(256)
  /** For a crowd: the ground for one alone, of which this one is made */
  private readonly base: LargeGround | null
  private baseVersion = 0
  private crowd: LargeGround | null = null
  /** For each cell 0 if it is closed, otherwise 1 and what a step onto it costs more */
  readonly cells: Uint8Array
  /** What is made anew after each change gets another number. */
  version = 0
  /** The version in which the cells of each tile have changed last */
  private readonly changedIn: Int32Array
  readonly fields: TileFields[]
  /** Tiles in which cells have changed since then */
  private readonly touched: Uint8Array
  private isTouched = true
  /** What is known of the cells of a tile: PLAIN if none is closed and none costs more, OPEN if none is closed */
  private readonly kinds: Uint8Array
  /** Of the buildings that readTouched has met: is it one of which nothing stands yet? */
  private readonly sites = new Map<ObjectID, boolean>()
  // The gates of the border to the tile with the next x, and of the one with the next y: places along the border, and << 4 how many cells of it are the gate's
  private readonly gatesX: (readonly number[])[] = []
  private readonly gatesY: (readonly number[])[] = []
  private links: Link[] = []

  // All gates. A gate has two sides, 0 and 1: a cell each in two tiles.
  gateCount = 0
  /** gate << 1 | side */
  gateTile: Int32Array = new Int32Array(0)
  gateSlot: Uint8Array = new Uint8Array(0)
  /** How many cells wide each gate is */
  gateWidth: Uint8Array = new Uint8Array(0)
  /** Gates between which a way exists have the same number. */
  gatePart: Int32Array = new Int32Array(0)
  /** The gates of a tile in the order of their slots, from tileFirst[tile] on */
  tileFirst: Int32Array
  tileGates: Int32Array = new Int32Array(0)

  constructor(map: LargeMap, surfaces: number, isCrusher: boolean, radius: number, isInside: boolean, base: LargeGround | null = null) {
    this.base = base
    this.map = map
    this.surfaces = surfaces
    this.isCrusher = isCrusher
    this.radius = radius
    this.isInside = isInside
    for (let type = 0; type < this.openTypes.length; type++) this.openTypes[type] = Pathfinder.validLocomotorSurfacesForCellType(type as PathfindCell_CellType) & surfaces & ~LocomotorSurfaceType.LOCOMOTORSURFACE_AIR
    this.cells = new Uint8Array(map.cellCount)
    this.kinds = new Uint8Array(map.tileCount)
    this.fields = new Array<TileFields>(map.tileCount).fill(NO_FIELDS)
    for (let tile = 0; tile < map.tileCount; tile++) {
      this.gatesX.push([])
      this.gatesY.push([])
    }
    this.tileFirst = new Int32Array(map.tileCount + 1)
    this.touched = new Uint8Array(map.tileCount).fill(1)
    this.changedIn = new Int32Array(map.tileCount)
  }

  is(surfaces: number, isCrusher: boolean, radius: number, isInside: boolean): boolean { return this.surfaces === surfaces && this.isCrusher === isCrusher && this.radius === radius && this.isInside === isInside }
  touch(tile: number): void {
    this.touched[tile] = 1
    this.isTouched = true
  }
  /** The same ground for a crowd, to which a narrow place is dearer than a way around it */
  forCrowd(): LargeGround {
    const crowd = this.crowdAhead()
    if (crowd.isEarly) crowd.begin()
    else crowd.renew()
    return crowd
  }
  /** The same before anybody has asked */
  crowdAhead(): LargeGround { return this.crowd ??= new LargeGround(this.map, this.surfaces, this.isCrusher, this.radius, this.isInside, this) }
  /** Nobody has asked for it yet. */
  private isEarly = true
  /** What is left of its making */
  private work: Generator<void> | null = null
  /** A piece of its making in spare time. False when it is done, or somebody has asked for it meanwhile. */
  step(): boolean {
    if (!this.isEarly || this.version > 0) return false
    this.work ??= this.renewInSteps()
    if (this.work.next().done) this.work = null
    return this.work !== null
  }
  /** When somebody asks for the first time. Whatever was made before, it looks as if all of it was made now. */
  begin(): void {
    if (this.work) while (!this.work.next().done);
    this.work = null
    this.renew()
    this.isEarly = false
    if (this.crowd?.version === 0) {
      this.crowd.isEarly = false // It is half made, and begins anew when somebody asks for it.
      this.crowd = null
    } else if (this.crowd) {
      this.crowd.renew()
      this.crowd.baseVersion = 1
    }
    this.version = 1
    this.changedIn.fill(1)
  }
  /** Makes anew what the cells that have changed belong to. */
  renew(): void {
    if (this.base ? this.baseVersion === this.base.version : !this.isTouched) return
    for (const steps = this.renewInSteps(); !steps.next().done;);
  }
  private *renewInSteps(): Generator<void> {
    const changed = yield* this.base ? this.readBase(this.base) : this.readTouched()
    if (changed) yield* this.renewTiles(changed)
  }
  /** Reads the cells of the map again where they have changed. Returns the tiles in which that makes a difference, or null. */
  private *readTouched(): Generator<void, Uint8Array | null> {
    if (!this.isTouched) return null
    this.isTouched = false
    const { tileCount } = this.map
    // A wall makes the cells near it dear, in the next tile too.
    const changed = new Uint8Array(tileCount)
    for (let tile = 0; tile < tileCount; tile++) {
      if (this.touched[tile]) this.markAround(tile, changed)
    }
    this.touched.fill(0)
    this.sites.clear()
    let isSame = true
    for (let tile = 0; tile < tileCount; tile++) {
      if (!changed[tile]) continue
      if (this.readCells(tile)) isSame = false
      else changed[tile] = 0
      if (tile % 64 === 63) yield
    }
    // Which tiles lead onto a bridge depends on more than the cells that a mover sees.
    return this.findLinks(changed) || !isSame ? changed : null
  }
  /** The same for a crowd. How wide a place is depends on what is up to NARROW cells away, which is less than a tile. */
  private *readBase(base: LargeGround): Generator<void, Uint8Array | null> {
    const { version } = base
    if (this.baseVersion === version) return null
    const { tileCount } = this.map
    const changed = new Uint8Array(tileCount)
    for (let tile = 0; tile < tileCount; tile++) if (base.changedIn[tile]! > this.baseVersion) this.markAround(tile, changed)
    for (let tile = 0; tile < tileCount; tile++) {
      if (changed[tile] && !this.readWidths(tile, base) && this.baseVersion > 0) changed[tile] = 0
      if (tile % 64 === 63) yield
    }
    this.baseVersion = version
    this.findLinks(changed)
    return changed
  }
  /** Writes this.cells for a tile of a crowd's ground. Returns false if they were like that already. */
  private readWidths(tile: number, base: LargeGround): boolean {
    const { width, height, firstCell } = this.map.tileSheet[tile]!
    const fromX = this.map.tileX[tile]!
    const fromY = this.map.tileY[tile]!
    const toX = Math.min(fromX + TILE, width)
    const toY = Math.min(fromY + TILE, height)
    if (base.isOpenAround(tile)) {
      this.kinds[tile] = base.kinds[tile]!
      let isNew = false
      for (let x = fromX; x < toX; x++) {
        for (let y = fromY, cell = firstCell + x * height + y; y < toY; y++, cell++) {
          if (this.cells[cell] === base.cells[cell]) continue
          this.cells[cell] = base.cells[cell]!
          isNew = true
        }
      }
      return isNew
    }
    across.fill(NARROW)
    for (let x = fromX; x < toX; x++) readStretches(base.cells, firstCell + x * height, 1, height, fromY, (x - fromX) << SHIFT, 1)
    for (let y = fromY; y < toY; y++) readStretches(base.cells, firstCell + y, height, width, fromX, y - fromY, TILE)
    let isNew = false
    let kind = PLAIN | OPEN
    for (let x = fromX; x < toX; x++) {
      for (let y = fromY, cell = firstCell + x * height + y; y < toY; y++, cell++) {
        const cost = base.cells[cell]!
        const wide = across[(x - fromX) << SHIFT | y - fromY]!
        const now = cost && wide < NARROW ? cost + Math.round(EXTRA_NARROW * (NARROW - wide) / (NARROW - 1)) : cost
        kind &= now === 1 ? PLAIN | OPEN : now ? OPEN : 0
        if (this.cells[cell] === now) continue
        this.cells[cell] = now
        isNew = true
      }
    }
    this.kinds[tile] = kind
    return isNew
  }
  /** Is no cell closed from which a row or a column of the tile could be narrow? */
  private isOpenAround(tile: number): boolean {
    const { firstTile, tilesX, tilesY, width, height } = this.map.tileSheet[tile]!
    const x = ((tile - firstTile) / tilesY) | 0
    const y = tile - firstTile - x * tilesY
    // The last tile may have fewer cells, and behind them the map ends.
    if (x === 0 || y === 0 || (x + 2) * TILE > width || (y + 2) * TILE > height) return false
    return (this.kinds[tile]! & this.kinds[tile - 1]! & this.kinds[tile + 1]! & this.kinds[tile - tilesY]! & this.kinds[tile + tilesY]! & OPEN) !== 0
  }
  /** Marks a tile and those that touch it. */
  private markAround(tile: number, marks: Uint8Array): void {
    const { tileSheet, tileX, tileY } = this.map
    const { firstTile, tilesX, tilesY } = tileSheet[tile]!
    const tx = tileX[tile]! >> SHIFT
    const ty = tileY[tile]! >> SHIFT
    for (let i = Math.max(tx - 1, 0); i <= Math.min(tx + 1, tilesX - 1); i++) for (let j = Math.max(ty - 1, 0); j <= Math.min(ty + 1, tilesY - 1); j++) marks[firstTile + i * tilesY + j] = 1
  }
  private *renewTiles(changed: Uint8Array): Generator<void> {
    const { tileSheet, tileX, tileY, tileCount } = this.map
    const again = changed.slice()
    const isChanged = (gates: readonly number[], now: readonly number[]): boolean => gates.length !== now.length || gates.some((at, i) => at !== now[i])
    for (let tile = 0; tile < tileCount; tile++) {
      const { firstTile, tilesX, tilesY } = tileSheet[tile]!
      const tx = tileX[tile]! >> SHIFT
      const ty = tileY[tile]! >> SHIFT
      const nextX = tx + 1 < tilesX ? firstTile + (tx + 1) * tilesY + ty : tile
      const nextY = ty + 1 < tilesY ? tile + 1 : tile
      if (nextX !== tile && (changed[tile] || changed[nextX])) {
        const gates = this.findGates(tile, nextX, true)
        if (isChanged(this.gatesX[tile]!, gates)) again[tile] = again[nextX] = 1
        this.gatesX[tile] = gates
      }
      if (nextY !== tile && (changed[tile] || changed[nextY])) {
        const gates = this.findGates(tile, nextY, false)
        if (isChanged(this.gatesY[tile]!, gates)) again[tile] = again[nextY] = 1
        this.gatesY[tile] = gates
      }
      if (tile % 128 === 127) yield
    }
    this.countGates()
    yield
    for (let tile = 0; tile < tileCount; tile++) {
      if (again[tile]) this.fields[tile] = this.makeFields(tile)
      if (tile % 128 === 127) yield
    }
    this.connectGates()
    ++this.version
    for (let tile = 0; tile < tileCount; tile++) if (changed[tile]) this.changedIn[tile] = this.version
  }

  /** Writes this.cells for a tile. Returns false if they were like that already. */
  private readCells(tile: number): boolean {
    const sheet = this.map.tileSheet[tile]!
    const { cells: { m_type: types, m_pinched: pinched }, width, height } = sheet
    const { radius } = this
    const fromX = this.map.tileX[tile]!
    const fromY = this.map.tileY[tile]!
    const toX = Math.min(fromX + TILE, width)
    const toY = Math.min(fromY + TILE, height)
    const isClear = (this.surfaces & LocomotorSurfaceType.LOCOMOTORSURFACE_GROUND) !== 0 && this.map.isClear(tile, radius)
    // What lies `radius` cells beside the tile counts too.
    const size = TILE + 2 * radius
    let closed = 0
    if (!isClear) {
      if (beside.length < size * size) beside = new Uint8Array(size * size)
      beside.fill(0)
      for (let x = Math.max(fromX - radius, 0); x < Math.min(toX + radius, width); x++) {
        for (let y = Math.max(fromY - radius, 0), cell = x * height + y, at = (x - fromX + radius) * size + y - fromY + radius; y < Math.min(toY + radius, height); y++, cell++, at++) {
          const type = types[cell]!
          closed |= beside[at] = type === PathfindCell_CellType.CELL_OBSTACLE ? this.isCellOpen(sheet, cell) ? 0 : EXTRA_AT_BUILDING : this.openTypes[type] ? 0 : EXTRA_TIGHT
        }
      }
    }
    if (closed) addExtras(size, radius)
    let isNew = this.fields[tile] === NO_FIELDS
    if (isClear && isNew && !this.isInside) {
      for (let x = fromX; x < toX; x++) this.cells.fill(1, sheet.firstCell + x * height + fromY, sheet.firstCell + x * height + toY)
      this.kinds[tile] = PLAIN | OPEN
      return true
    }
    let kind = PLAIN | OPEN
    for (let x = fromX; x < toX; x++) {
      for (let y = fromY, cell = x * height + y, at = (x - fromX + radius) * size + radius; y < toY; y++, cell++, at++) {
        let cost = 1
        if (!isClear) {
          const type = types[cell]!
          if (beside[at]) cost = 0
          else if (type === PathfindCell_CellType.CELL_OBSTACLE && this.isSite(sheet.cells, cell)) cost = SITE
          else {
            const extra = type === PathfindCell_CellType.CELL_CLIFF ? EXTRA_CLIFF : pinched[cell] ? EXTRA_PINCHED : 0
            cost = 1 + (closed ? Math.max(extra, extras[at]!) : extra)
          }
        }
        if (this.isInside && cost > 0 && !isInLogicalMap(this.map.pathfinder, x + sheet.x, y + sheet.y)) cost = 0
        kind &= cost === 1 ? PLAIN | OPEN : cost ? OPEN : 0
        if (this.cells[sheet.firstCell + cell] === cost) continue
        this.cells[sheet.firstCell + cell] = cost
        isNew = true
      }
    }
    this.kinds[tile] = kind
    return isNew
  }
  private isCellOpen({ cells }: LargeSheet, cell: number): boolean {
    const type = cells.m_type[cell] as PathfindCell_CellType
    if (Pathfinder.validLocomotorSurfacesForCellType(type) & this.surfaces & ~LocomotorSurfaceType.LOCOMOTORSURFACE_AIR) return true
    return type === PathfindCell_CellType.CELL_OBSTACLE && (this.isCrusher && cells.cell(cell).isObstacleFence() || this.isSite(cells, cell))
  }
  private isSite(cells: PathfindCellBlock, cell: number): boolean {
    if ((this.surfaces & LocomotorSurfaceType.LOCOMOTORSURFACE_GROUND) === 0) return false
    const id = cells.cell(cell).getObstacleID()
    let is = this.sites.get(id)
    if (is === undefined) this.sites.set(id, is = G.TheGameLogic!.findObjectByID(id)?.getConstructionPercent() === 0)
    return is
  }

  /** Where the map's cells lead onto a bridge. Returns true if that has changed, and marks the tiles. */
  private findLinks(changed: Uint8Array): boolean {
    const [map] = this.map.sheets
    const before = this.links
    this.links = []
    for (const bridge of this.map.sheets) {
      if (bridge === map) continue
      const links: Link[] = []
      for (let x = 0; x < bridge.width; x++) {
        for (let y = 0; y < bridge.height; y++) {
          const cell = x * bridge.height + y
          if (bridge.cells.m_connectsToLayer[cell] !== PathfindLayerEnum.LAYER_GROUND || !this.cells[bridge.firstCell + cell]) continue
          const mapX = x + bridge.x - map!.x
          const mapY = y + bridge.y - map!.y
          const mapCell = mapX * map!.height + mapY
          if (map!.cells.m_connectsToLayer[mapCell] !== bridge.layer || !this.cells[mapCell]) continue
          links.push({
            tile: (mapX >> SHIFT) * map!.tilesY + (mapY >> SHIFT), cell: (mapX & 15) << 4 | mapY & 15,
            otherTile: bridge.firstTile + (x >> SHIFT) * bridge.tilesY + (y >> SHIFT), otherCell: (x & 15) << 4 | y & 15,
          })
        }
      }
      // Those between the same two tiles are one stretch.
      while (links.length > 0) {
        const { tile, otherTile } = links[0]!
        const same = links.filter(link => link.tile === tile && link.otherTile === otherTile)
        for (let i = 0; i < same.length; i += GATE_CELLS) this.links.push(same[Math.min(i + (GATE_CELLS >> 1), (i + same.length) >> 1)]!)
        links.splice(0, links.length, ...links.filter(link => link.tile !== tile || link.otherTile !== otherTile))
      }
    }
    const isSame = before.length === this.links.length && before.every((link, i) => {
      const now = this.links[i]!
      return link.tile === now.tile && link.cell === now.cell && link.otherTile === now.otherTile && link.otherCell === now.otherCell
    })
    if (!isSame) for (const { tile, otherTile } of [...before, ...this.links]) changed[tile] = changed[otherTile] = 1
    return !isSame
  }
  private findGates(tile: number, other: number, isNextX: boolean): readonly number[] {
    const { width, height } = this.map.tileSheet[tile]!
    const length = Math.min(TILE, isNextX ? height - this.map.tileY[tile]! : width - this.map.tileX[tile]!)
    if (length === TILE && this.kinds[tile]! & this.kinds[other]! & PLAIN) return OPEN_BORDER
    const gates: number[] = []
    const cost = borderCost
    for (let at = 0, here = this.cellOf(tile, isNextX ? 15 << 4 : 15), there = this.cellOf(other, 0); at < length; at++, here += isNextX ? 1 : height, there += isNextX ? 1 : height) cost[at] = this.cells[here] && this.cells[there] ? this.cells[here]! + this.cells[there]! : 0
    for (let from = 0; from < length; from++) {
      if (!cost[from]) continue
      let to = from
      while (to + 1 < length && cost[to + 1]) ++to
      const count = Math.ceil((to + 1 - from) / GATE_CELLS)
      for (let i = 0; i < count; i++) {
        // The middle of the stretch, unless a wall makes it dear
        const first = from + (((to + 1 - from) * i / count) | 0)
        const last = from + (((to + 1 - from) * (i + 1) / count) | 0) - 1
        const middle = (first + last) >> 1
        let best = middle
        for (let at = first; at <= last; at++) if (cost[at]! < cost[best]! || cost[at] === cost[best] && Math.abs(at - middle) < Math.abs(best - middle)) best = at
        gates.push(last - first + 1 << 4 | best)
      }
      from = to
    }
    return gates
  }
  private countGates(): void {
    const { tileSheet, tileX, tileY, tileCount } = this.map
    const firstX = new Int32Array(tileCount)
    const firstY = new Int32Array(tileCount)
    let count = 0
    for (let tile = 0; tile < tileCount; tile++) {
      firstX[tile] = count
      count += this.gatesX[tile]!.length
      firstY[tile] = count
      count += this.gatesY[tile]!.length
    }
    this.gateCount = count + this.links.length
    this.gateTile = new Int32Array(this.gateCount * 2)
    this.gateSlot = new Uint8Array(this.gateCount * 2)
    this.tileGates = new Int32Array(this.gateCount * 2)
    this.gateWidth = new Uint8Array(this.gateCount).fill(GATE_CELLS)
    for (let tile = 0; tile < tileCount; tile++) {
      const gatesX = this.gatesX[tile]!
      const gatesY = this.gatesY[tile]!
      for (let i = 0; i < gatesX.length; i++) this.gateWidth[firstX[tile]! + i] = gatesX[i]! >> 4
      for (let i = 0; i < gatesY.length; i++) this.gateWidth[firstY[tile]! + i] = gatesY[i]! >> 4
    }
    const linksOf = new Map<number, number[]>()
    this.links.forEach((link, i) => {
      for (const tile of [link.tile, link.otherTile]) linksOf.set(tile, [...linksOf.get(tile) ?? [], count + i])
    })
    let at = 0
    const add = (tile: number, first: number, many: number, side: number): void => {
      for (let gate = first; gate < first + many; gate++) {
        this.gateTile[gate << 1 | side] = tile
        this.gateSlot[gate << 1 | side] = at - this.tileFirst[tile]!
        this.tileGates[at++] = gate
      }
    }
    for (let tile = 0; tile < tileCount; tile++) {
      const { tilesY } = tileSheet[tile]!
      this.tileFirst[tile] = at
      if (tileX[tile]! > 0) add(tile, firstX[tile - tilesY]!, this.gatesX[tile - tilesY]!.length, 1)
      add(tile, firstX[tile]!, this.gatesX[tile]!.length, 0)
      if (tileY[tile]! > 0) add(tile, firstY[tile - 1]!, this.gatesY[tile - 1]!.length, 1)
      add(tile, firstY[tile]!, this.gatesY[tile]!.length, 0)
      for (const gate of linksOf.get(tile) ?? []) add(tile, gate, 1, this.links[gate - count]!.tile === tile ? 0 : 1)
    }
    this.tileFirst[tileCount] = at
  }
  /** The cells of the gates of a tile, in the order in which countGates gives them their slots */
  private placesOf(tile: number): Uint8Array {
    const { tilesY } = this.map.tileSheet[tile]!
    const places = new Uint8Array(this.tileFirst[tile + 1]! - this.tileFirst[tile]!)
    let slot = 0
    if (this.map.tileX[tile]! > 0) for (const gate of this.gatesX[tile - tilesY]!) places[slot++] = gate & 15
    for (const gate of this.gatesX[tile]!) places[slot++] = 15 << 4 | gate & 15
    if (this.map.tileY[tile]! > 0) for (const gate of this.gatesY[tile - 1]!) places[slot++] = (gate & 15) << 4
    for (const gate of this.gatesY[tile]!) places[slot++] = (gate & 15) << 4 | 15
    if (slot < places.length) for (const link of this.links) if (link.tile === tile || link.otherTile === tile) places[slot++] = link.tile === tile ? link.cell : link.otherCell
    return places
  }
  private makeFields(tile: number): TileFields {
    const gate = this.placesOf(tile)
    if (gate.length === 0) return CLOSED_FIELDS
    // Most tiles have nothing in them and nothing beside them, and are all the same.
    if (this.kinds[tile]! & PLAIN && gate.length === 8 && OPEN_GATES.every((at, slot) => gate[slot] === at)) return OPEN_FIELDS
    this.pad(tile)
    return new TileFields(this, tile, gate)
  }
  keepsFields(): boolean { return this.map.tileCount <= KEPT_TILES }
  /** Puts the cells of a tile into `padded`, with a closed border around them. */
  pad(tile: number): void {
    const { width, height, firstCell } = this.map.tileSheet[tile]!
    const fromX = this.map.tileX[tile]!
    const fromY = this.map.tileY[tile]!
    padded.fill(0)
    for (let x = 0; x < TILE && fromX + x < width; x++) {
      for (let y = 0; y < TILE && fromY + y < height; y++) padded[(x + 1) * PADDED + y + 1] = this.cells[firstCell + (fromX + x) * height + fromY + y]!
    }
  }
  /** Finds out which gates hang together. */
  private connectGates(): void {
    const part = this.gatePart = new Int32Array(this.gateCount)
    for (let gate = 0; gate < this.gateCount; gate++) part[gate] = gate
    const root = (gate: number): number => {
      while (part[gate] !== gate) gate = part[gate] = part[part[gate]!]!
      return gate
    }
    for (let tile = 0; tile < this.map.tileCount; tile++) {
      const first = this.tileFirst[tile]!
      const { part: parts } = this.fields[tile]!
      for (let slot = 1; slot < parts.length; slot++) {
        if (parts[slot] === slot) continue
        const a = root(this.tileGates[first + slot]!)
        const b = root(this.tileGates[first + parts[slot]!]!)
        if (a < b) part[b] = a
        else part[a] = b
      }
    }
    for (let gate = 0; gate < this.gateCount; gate++) part[gate] = root(gate)
  }

  /** The number of a cell of a tile among all cells */
  cellOf(tile: number, place: number): number {
    const { firstCell, height } = this.map.tileSheet[tile]!
    return firstCell + (this.map.tileX[tile]! + (place >> 4)) * height + this.map.tileY[tile]! + (place & 15)
  }
}

/** LargeGround.kinds */
const PLAIN = 1
const OPEN = 2
/** For the cells of the tile that is read and those around it: 0 if one can go there, otherwise what a step right beside it costs more */
let beside = new Uint8Array(0)
/** For the same cells: what one costs more because of those around it */
let extras = new Uint8Array(0)
let [near, across3] = [new Uint8Array(0), new Uint8Array(0)]
/** The nearer a closed cell is, the dearer: (radius + 1 - how far it is) times what it costs right beside it. So for each distance the dearest of all up to there counts. */
function addExtras(size: number, radius: number): void {
  const count = size * size
  if (extras.length < count) [extras, near, across3] = [new Uint8Array(count), new Uint8Array(count), new Uint8Array(count)]
  extras.fill(0)
  near.set(beside.subarray(0, count))
  for (let far = 1; far <= radius; far++) {
    // `near` grows by one cell to all sides.
    for (let x = 0, at = 0; x < size; x++) for (let y = 0; y < size; y++, at++) across3[at] = Math.max(near[at]!, y > 0 ? near[at - 1]! : 0, y < size - 1 ? near[at + 1]! : 0)
    for (let x = 0, at = 0; x < size; x++) for (let y = 0; y < size; y++, at++) near[at] = Math.max(across3[at]!, x > 0 ? across3[at - size]! : 0, x < size - 1 ? across3[at + size]! : 0)
    for (let at = 0; at < count; at++) if (near[at]! * (radius + 1 - far) > extras[at]!) extras[at] = near[at]! * (radius + 1 - far)
  }
}
/** For the cells along the border between two tiles: what the step onto both costs, or 0 */
const borderCost = new Int32Array(TILE)
/** For the cells of the tile that is read: how many cells it is open there, along x or along y, whichever is less. No more than NARROW counts. */
const across = new Uint8Array(TILE_CELLS)
/** Goes along a row or a column of a sheet, `first` being the number of its first cell and `count` its length, and writes the TILE cells from `from` on into `across`, which lie there from `to` on in steps of `toStep`. */
function readStretches(cells: Uint8Array, first: number, step: number, count: number, from: number, to: number, toStep: number): void {
  const end = Math.min(from + TILE, count)
  const last = Math.min(end + NARROW, count)
  for (let at = Math.max(from - NARROW, 0); at < last; at++) {
    if (!cells[first + at * step]) continue
    const begin = at
    while (at < last && cells[first + at * step]) ++at
    const length = Math.min(at - begin, NARROW)
    for (let i = Math.max(begin, from); i < Math.min(at, end); i++) if (across[to + (i - from) * toStep]! > length) across[to + (i - from) * toStep] = length
  }
}

function isInLogicalMap(pathfinder: Pathfinder, x: number, y: number): boolean {
  const { lo, hi } = pathfinder.m_logicalExtent
  return x >= lo.x && y >= lo.y && x <= hi.x && y <= hi.y
}

/** The gates of a border in the open, as findGates puts them, and of a tile with four such borders */
const OPEN_BORDER: readonly number[] = [8 << 4 | 3, 8 << 4 | 11]
const OPEN_GATES = [3, 11, 15 << 4 | 3, 15 << 4 | 11, 3 << 4, 11 << 4, 3 << 4 | 15, 11 << 4 | 15]

// The cells of the tile whose fields are made, with a closed border around them
const PADDED = TILE + 2
const openPadded = Uint8Array.from({ length: PADDED * PADDED }, (_, at) => (at >= PADDED && at < PADDED * (PADDED - 1) && at % PADDED > 0 && at % PADDED < PADDED - 1 ? 1 : 0))
const padded = openPadded.slice()
const paddedWords = new Int32Array(padded.buffer)
const paddedCost = new Uint16Array(PADDED * PADDED)
const paddedStep = STEP_X.map((x, i) => x * PADDED + STEP_Y[i]!)
// A queue with a list for each cost. It holds a cell again each time that a cheaper way to it is found.
const ringFirst = new Int32Array(RING).fill(-1)
const entryNext = new Int32Array(TILE_CELLS * 8)
const entryCell = new Int32Array(TILE_CELLS * 8)

/** Of a tile that nobody has looked at yet, of one without a gate, and of all in the open */
const NO_FIELDS = new TileFields(null, 0, new Uint8Array(0))
const CLOSED_FIELDS = new TileFields(null, 0, new Uint8Array(0))
const OPEN_FIELDS = new TileFields(null, 0, Uint8Array.from(OPEN_GATES))

/** What the way costs to each of these gates of the tile in `padded` from each other one: what flow finds there. */
function distances(gates: Uint8Array): Uint16Array {
  const count = gates.length, between = new Uint16Array(count * count)
  const places = Int32Array.from(gates, gate => ((gate >> 4) + 1) * PADDED + (gate & 15) + 1)
  for (let slot = 0; slot < count; slot++) {
    paddedCost.fill(FAR)
    paddedCost[places[slot]!] = 0
    entryCell[0] = places[slot]!
    entryNext[0] = -1
    ringFirst[0] = 0
    let entries = 1, waiting = 1
    for (let now = 0; waiting > 0; now++) {
      for (let entry = ringFirst[now & RING - 1]!; entry >= 0; entry = ringFirst[now & RING - 1]!) {
        ringFirst[now & RING - 1] = entryNext[entry]!
        --waiting
        const cell = entryCell[entry]!
        if (paddedCost[cell] !== now) continue
        const straight = now + padded[cell]! - 1 + STEP_STRAIGHT, diagonal = straight + STEP_DIAGONAL - STEP_STRAIGHT
        const isRight = padded[cell + PADDED]!, isLeft = padded[cell - PADDED]!, isUp = padded[cell + 1]!, isDown = padded[cell - 1]!
        for (let i = 0; i < 8; i++) {
          const from = cell + paddedStep[i]!, all = i < 4 ? straight : diagonal
          if (!padded[from] || all >= paddedCost[from]!) continue
          // Not between two closed corners, and not around one
          if (i >= 4 && !((i & 1 ? i === 5 ? isRight && isDown : isLeft && isDown : i === 4 ? isRight && isUp : isLeft && isUp))) continue
          paddedCost[from] = all
          entryCell[entries] = from
          entryNext[entries] = ringFirst[all & RING - 1]!
          ringFirst[all & RING - 1] = entries++
          ++waiting
        }
      }
    }
    for (let from = 0; from < count; from++) between[slot * count + from] = paddedCost[places[from]!]!
  }
  return between
}

/** The ways from all cells of the tile to one of them */
function flow(gate: number, step: Uint8Array, cost: Uint16Array, first: number): void {
  paddedCost.fill(FAR)
  let entries = 0
  let waiting = 0
  const push = (cell: number, cost: number): void => {
    entryCell[entries] = cell
    entryNext[entries] = ringFirst[cost & RING - 1]!
    ringFirst[cost & RING - 1] = entries++
    ++waiting
  }
  const start = ((gate >> 4) + 1) * PADDED + (gate & 15) + 1
  paddedCost[start] = 0
  step[first | gate] = HERE
  cost[first | gate] = 0
  push(start, 0)
  for (let now = 0; waiting > 0; now++) {
    for (let entry = ringFirst[now & RING - 1]!; entry >= 0; entry = ringFirst[now & RING - 1]!) {
      ringFirst[now & RING - 1] = entryNext[entry]!
      --waiting
      const cell = entryCell[entry]!
      if (paddedCost[cell] !== now) continue
      // Whoever comes from beside pays for the step onto this cell.
      const base = now + padded[cell]! - 1
      for (let i = 0; i < 8; i++) {
        const from = cell + paddedStep[i]!
        if (!padded[from]) continue
        // Not between two closed corners, and not around one
        if (i >= 4 && (!padded[cell + STEP_X[i]! * PADDED] || !padded[cell + STEP_Y[i]!])) continue
        const all = base + (i < 4 ? STEP_STRAIGHT : STEP_DIAGONAL)
        if (all >= paddedCost[from]!) continue
        paddedCost[from] = all
        const at = first | (((from / PADDED) | 0) - 1) << 4 | from % PADDED - 1
        cost[at] = all
        step[at] = OPPOSITE[i]!
        push(from, all)
      }
    }
  }
}

/** The map of large battles for the running game */
export function largeMap(): LargeMap {
  const pathfinder = G.TheAI!.pathfinder()!
  return pathfinder.m_large ??= new LargeMap(pathfinder)
}

/** How all see the ground that can be built and move on it, each kind once */
function kindsToBuild(pathfinder: Pathfinder): { surfaces: number; isCrusher: boolean; radius: number }[] {
  const radius = intRef()
  const center = ref(false)
  const kinds = new Map<string, { surfaces: number; isCrusher: boolean; radius: number }>()
  for (let template = G.TheThingFactory!.firstTemplate(); template; template = template.friend_getNextTemplate()) {
    if (!template.isBuildableItem() || template.isKindOf(KindOfType.KINDOF_AIRCRAFT) || !template.isKindOf(KindOfType.KINDOF_VEHICLE) && !template.isKindOf(KindOfType.KINDOF_INFANTRY)) continue
    let surfaces = 0
    for (const locomotor of template.friend_getAIModuleInfo()?.findLocomotorTemplateVector(LocomotorSetType.LOCOMOTORSET_NORMAL) ?? []) surfaces |= locomotor?.m_surfaces ?? 0
    if (surfaces === 0 || surfaces & LocomotorSurfaceType.LOCOMOTORSURFACE_AIR) continue
    pathfinder.getRadiusAndCenter_Real(template.getTemplateGeometryInfo().getBoundingCircleRadius(), radius, center)
    const isCrusher = template.getCrusherLevel() > 0
    kinds.set(`${surfaces} ${isCrusher} ${radius.value}`, { surfaces, isCrusher, radius: radius.value })
  }
  return [...kinds.values()]
}
