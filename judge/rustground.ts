/**
 * Asks both engines the same of the same saved games: how high the ground is, which way it leans, where cliffs, water and areas are, who is near, and who touches whom.
 *
 *   node judge/rustground.ts <folder of Zero Hour, with Generals in ZH_Generals> [<file.sav> ...] [--maps "NAME,NAME"] [--places 100000] [--searches 3000] [--rounds 3] [--many armies,1500] [--keep FOLDER]
 *
 * --many puts a scene of tools/many.ts on each of these maps, and saves four seconds later. --keep leaves the saved games and what is beside them in a folder, for `rust/x run saves play`.
 * --maps begins a skirmish on each of these maps and saves it at once; --maps some takes twelve of the game's own. Searches are asked in the original's order, and the answers have to come in the same one.
 * rust/groundjudge is the other half. It ends with 1 if the two differ in anything, or a game cannot be loaded.
 */
import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import {
  AllowPlayerRelationship, type Bridge, Coord3D, type DistanceCalculationType, FindPositionOptions, G, GeometryInfo, type GeometryType, GhostObject, GlobalDataFile, HeadlessGameEngine, ICoord3D, Matrix3D, mountFolder, Object as Thing, PartitionFilter, PathfindLayerEnum, PolygonTrigger, REAL_TO_INT, Region2D, Region3D, SaveCode, SaveFileType, setStringInRegistry, ValueOrThreat, Version, XferDisk, ref,
} from '../src/engine/all.ts'
import * as Engine from '../src/engine/all.ts'
import { BESIDE, written } from '../src/rust/beside.ts'
import { kindsOf, type Many, orderMany, placeMany } from '../tools/many.ts'
import { nodeFolder } from './disk.ts'
import { Dice } from './dice.ts'
import { start } from './start.ts'

const { values, positionals } = parseArgs({ allowPositionals: true, options: { maps: { type: 'string', default: '' }, places: { type: 'string', default: '100000' }, rounds: { type: 'string', default: '3' }, many: { type: 'string' }, keep: { type: 'string' }, searches: { type: 'string', default: '3000' } } })
const [game, ...files] = positionals
if (!game) throw new Error('usage: node judge/rustground.ts <folder of Zero Hour> [<file.sav> ...] [--maps NAME,NAME]')
GlobalDataFile.SHGetSpecialFolderPath = () => 'C:\\Documents'
mountFolder('', nodeFolder(resolve(game)))
mountFolder('ZH_Generals', nodeFolder(resolve(game, 'ZH_Generals')))
setStringInRegistry('HKEY_LOCAL_MACHINE', 'SOFTWARE\\Electronic Arts\\EA Games\\Generals', 'InstallPath', 'ZH_Generals\\')
G.TheVersion = new Version()
G.TheVersion.setVersion(1, 4, 0, 0, '', '', '', '')
G.TheGameEngine = new HeadlessGameEngine()
G.TheGameEngine.init_int_char(2, ['port', '-headless'])
/** Without a picture nobody remembers buildings in the fog, and then the original lets every player see them there. In a game with a picture they are remembered, and so here: without how they looked. */
class Remembered extends GhostObject {
  snapShot(): void {}
  freeSnapShot(): void {}
  updateParentObject(): void {}
}
G.TheGhostObjectManager!.addGhostObject = () => new Remembered()

const out = mkdtempSync(join(tmpdir(), 'rustground-'))
const step = (): void => {
  G.TheGameClient!.updateHeadless()
  G.TheMessageStream!.propagateMessages()
  G.TheGameLogic!.UPDATE()
}
/** Lets only odd ones through: some rule that both engines know */
class Odd extends PartitionFilter { override allow(it: Thing): boolean { return it.getID() % 3 === 1 } }

class Words {
  private data = new Int32Array(1 << 20)
  private readonly real = new Float32Array(1)
  private readonly bits = new Int32Array(this.real.buffer)
  at = 0
  int(...all: number[]): void {
    for (const word of all) {
      if (this.at === this.data.length) { const more = new Int32Array(2 * this.at); more.set(this.data); this.data = more }
      this.data[this.at++] = word
    }
  }
  /** Which NaN it is, and the sign of a zero, are not asked. */
  reals(...all: number[]): void { for (const it of all) { this.real[0] = it + 0; this.int(this.bits[0]!) } }
  get bytes(): Uint8Array { return new Uint8Array(this.data.buffer, 0, 4 * this.at) }
}

/** All questions with their answers, as rust/groundjudge reads them */
function ask(): Uint8Array {
  const to = new Words(), dice = new Dice(1), ground = G.TheTerrainLogic!, partition = G.ThePartitionManager!
  const extent = new Region3D(), { hi } = extent
  ground.getMaximumPathfindExtent(extent)
  const real = (least: number, most: number): number => Math.fround(dice.between(least, most))
  const normal = new Coord3D(), waterZ = ref(0), at = new ICoord3D()
  const triggers: PolygonTrigger[] = []
  for (let it = PolygonTrigger.getFirstPolygonTrigger(); it; it = it.getNext()) triggers.push(it)
  const count = Number(values.places)
  to.int(count)
  for (let i = 0; i < count; i++) {
    const x = real(-400, hi.x + 400), y = real(-400, hi.y + 400), other = new Coord3D(Math.fround(x + real(-300, 300)), Math.fround(y + real(-300, 300)), 0)
    const height = ground.getGroundHeight(x, y, normal)
    other.z = Math.fround(ground.getGroundHeight(other.x, other.y) + 10)
    const highest = ref(0), isOnMap = partition.estimateTerrainExtremesAlongLine(new Coord3D(x, y, 0), other, null, highest, null, null)
    to.reals(x, y, height, normal.x, normal.y, normal.z)
    to.int(ground.isCliffCell(x, y) ? 1 : 0)
    const isUnder = ground.isUnderwater(x, y, waterZ)
    to.int(isUnder ? 1 : 0)
    to.reals(isUnder ? waterZ.value : 0, other.x, other.y, other.z)
    to.reals(isOnMap ? highest.value : -1e6)
    to.int(ground.isClearLineOfSight(new Coord3D(x, y, Math.fround(height + 10)), other) ? 1 : 0)
    at.x = REAL_TO_INT(x)
    at.y = REAL_TO_INT(y)
    const inside = triggers.flatMap((it, place) => it.pointInTrigger(at) ? [place] : [])
    to.int(inside.length, ...inside)
    const pos = new Coord3D(x, y, Math.fround(height + real(0, 60)))
    to.reals(pos.z)
    for (const layer of [ground.getLayerForDestination(pos), ground.getHighestLayerForDestination(pos)]) to.reals(layer === PathfindLayerEnum.LAYER_GROUND ? 0 : ground.getLayerHeight(x, y, layer))
  }
  to.int(partition.m_cellCountX, partition.m_cellCountY)
  to.reals(...partition.m_cells.map(cell => cell.getHiTerrain()))
  const ways: number[] = []
  for (let way = ground.getFirstWaypoint(); way; way = way.getNext()) ways.push(way.getID(), way.getNumLinks(), ...Array.from({ length: way.getNumLinks() }, (_, n) => way.getLink(n)!.getID()))
  to.int(ways.length, ...ways)
  const bridges: Bridge[] = []
  for (let it = ground.getFirstBridge(); it; it = it.getNext()) bridges.push(it)
  to.int(bridges.length)
  for (const bridge of bridges) {
    const { from, to: end, fromLeft, fromRight, toLeft, toRight, bridgeWidth } = bridge.peekBridgeInfo(), { lo, hi } = bridge.getBounds()
    to.int(bridge.getLayer())
    for (const { x, y, z } of [from, end, fromLeft, fromRight, toLeft, toRight]) to.reals(x, y, z)
    to.reals(bridgeWidth)
    to.int(200)
    for (let i = 0; i < 200; i++) {
      const pos = new Coord3D(real(lo.x - 15, hi.x + 15), real(lo.y - 15, hi.y + 15), 0), cell = new Region2D()
      cell.lo.set_Real_Real(Math.floor(pos.x / 10) * 10, Math.floor(pos.y / 10) * 10)
      cell.hi.set_Real_Real(cell.lo.x + 10, cell.lo.y + 10)
      to.reals(pos.x, pos.y, bridge.getBridgeHeight(pos, null))
      to.int([bridge.isPointOnBridge(pos), bridge.isCellOnEnd(cell), bridge.isCellOnSide(cell), bridge.isCellEntryPoint(cell)].reduce((all, it, bit) => all | (it ? 1 << bit : 0), 0))
    }
  }

  // Who is near
  const things: Thing[] = []
  for (let it = G.TheGameLogic!.getFirstObject(); it; it = it.getNextObject()) things.push(it)
  to.int(Number(values.searches))
  for (let i = 0; i < Number(values.searches); i++) {
    const me = i % 3 === 0 ? null : dice.one(things)
    const pos = new Coord3D(real(0, hi.x), real(0, hi.y), real(0, 100)), range = [10, 60, 200, 900, 1e6][i % 5]!, dc = (i % 4) as DistanceCalculationType
    to.int(me?.getID() ?? 0)
    to.reals(pos.x, pos.y, pos.z, range)
    to.int(dc)
    const all = me ? partition.iterateObjectsInRange(me, range, dc, null) : partition.iterateObjectsInRange_Coord3D_Real_DistanceCalculationType_PartitionFilter_IterOrderType(pos, range, dc, null)
    const found: number[] = []
    for (let it = all.first(); it; it = all.next()) found.push(it.getID())
    to.int(found.length, ...found)
    const closest = me ? partition.getClosestObject(me, range, dc, [new Odd()]) : partition.getClosestObject_Coord3D_Real_DistanceCalculationType_PartitionFilter_Real_Coord3D(pos, range, dc, [new Odd()])
    to.int(closest?.getID() ?? 0)
    // A shape that is put there
    const shape = new GeometryInfo((i % 3) as GeometryType, i % 2 === 0, real(1, 60), real(1, 80), real(1, 80)), angle = real(0, 6)
    to.int(shape.m_type, shape.m_isSmall ? 1 : 0)
    to.reals(shape.m_height, shape.m_majorRadius, shape.m_minorRadius, shape.m_boundingCircleRadius, shape.m_boundingSphereRadius, angle)
    const touched: number[] = [], colliding = partition.iteratePotentialCollisions(pos, shape, angle, i % 4 === 1)
    for (let it = colliding.first(); it; it = colliding.next()) touched.push(it.getID())
    to.int(touched.length, ...touched)
    // A free place, near somebody or anywhere
    const options = new FindPositionOptions(), from = me?.getPosition()?.clone() ?? new Coord3D(pos.x, pos.y, Math.fround(ground.getGroundHeight(pos.x, pos.y))), found3 = new Coord3D()
    options.flags = dice.below(512)
    options.minRadius = real(0, 20)
    options.maxRadius = Math.fround(options.minRadius + real(0, 150))
    options.startAngle = real(-3, 3)
    options.maxZDelta = dice.one([5, 30, 1e10])
    options.relationshipObject = dice.one([null, me])
    options.ignoreObject = dice.one([null, me])
    to.reals(from.x, from.y, from.z, options.minRadius, options.maxRadius, options.startAngle, options.maxZDelta)
    to.int(options.flags, options.relationshipObject?.getID() ?? 0, options.ignoreObject?.getID() ?? 0, partition.findPositionAround(from, options, found3) ? 1 : 0)
    to.reals(found3.x, found3.y, found3.z)
    to.int(G.TheAI!.pathfinder()!.getCell(PathfindLayerEnum.LAYER_GROUND, Math.floor(from.x / 10), Math.floor(from.y / 10))?.getType() ?? -1)
  }

  const PLAYERS = G.ThePlayerList!.getPlayerCount()
  // Everybody goes a little, and hears who touches him.
  // A building is remembered by whom its picture was asked for while he saw it, and a picture asks in every frame.
  for (const it of things) for (let player = 0; player < PLAYERS; player++) it.getShroudedStatus(player)
  partition.update()
  // A saved game does not say who has moved last, so nobody has.
  while (partition.m_dirtyModules) partition.removeFromDirtyModules(partition.m_dirtyModules)
  to.int(Number(values.rounds))
  const heard: [number, number, Coord3D, Coord3D][] = []
  const { onCollide } = Thing.prototype
  Thing.prototype.onCollide = function (this: Thing, other, loc, normal) { heard.push([this.getID(), other!.getID(), loc!.clone(), normal!.clone()]) }
  for (let round = 0; round < Number(values.rounds); round++) {
    const moved = things.filter(it => !it.isDestroyed() && it.getContainedBy() === null && dice.below(3) > 0)
    G.TheGameLogic!.m_frame += 20
    to.int(G.TheGameLogic!.getFrame(), moved.length)
    for (const it of moved) {
      const pos = it.getPosition()!, angle = real(-3, 3), mtx = new Matrix3D()
      const to3 = [Math.fround(pos.x + real(-12, 12)), Math.fround(pos.y + real(-12, 12)), pos.z] as const
      mtx.Make_Identity()
      mtx.Translate(...to3)
      mtx.Rotate_Z(angle)
      it.setTransformMatrix(mtx)
      to.int(it.getID())
      to.reals(...to3, angle)
    }
    heard.length = 0
    partition.update()
    to.int(heard.length)
    for (const [me, other, loc, normal] of heard) { to.int(me, other); to.reals(loc.x, loc.y, loc.z, normal.x, normal.y, normal.z) }
    // And who sees what. What was seen before goes after a while.
    to.int(round, partition.m_totalCellCount, PLAYERS)
    for (let cell = 0; cell < partition.m_totalCellCount; cell++) to.int(...partition.m_shroudLevels.subarray(partition.m_cells[cell]!.levelOf(0), partition.m_cells[cell]!.levelOf(PLAYERS)))
    for (let player = 0; player < PLAYERS; player++) {
      const most = new Coord3D(-1, -1, 0), nearest = new Coord3D(-1, -1, 0), from = new Coord3D(real(0, hi.x), real(0, hi.y), 0), value = dice.one([0, 1, 500, 2000, 9000])
      partition.getMostValuableLocation(player, AllowPlayerRelationship.ALLOW_ENEMIES, ValueOrThreat.VOT_CashValue, most)
      partition.getNearestGroupWithValue(player, AllowPlayerRelationship.ALLOW_ENEMIES, ValueOrThreat.VOT_CashValue, from, value, true, nearest)
      to.reals(most.x, most.y, from.x, from.y)
      to.int(value)
      to.reals(nearest.x, nearest.y)
    }
    const there = things.filter(it => !it.isDestroyed())
    to.int(there.length)
    for (const it of there) to.int(it.getID(), it.getControllingPlayer()?.getPlayerIndex() ?? -1, it.m_partitionLastLook!.m_forWhom, ...Array.from({ length: PLAYERS }, (_, player) => it.getShroudedStatus(player)))
  }
  Thing.prototype.onCollide = onCollide
  return to.bytes
}

const names: string[] = []
const save = (name: string): string => {
  if (G.TheGameState!.saveGame(`${name}.sav`, name, SaveFileType.SAVE_FILE_TYPE_NORMAL) !== SaveCode.SC_OK) throw new Error(`${name} cannot be saved`)
  const path = join(out, `${name}.sav`)
  writeFileSync(path, XferDisk.files.get(G.TheGameState!.getFilePathInSaveDirectory(`${name}.sav`))!)
  return path
}
try {
  mkdirSync(out, { recursive: true })
  const all: string[] = []
  G.TheFileSystem!.getFileListInDirectory('Maps\\', '*.map', all, true)
  const maps = values.maps === 'some' ? all.map(path => path.split('\\').at(-1)!.replace(/\.map$/i, '')).filter((_, i) => i % Math.ceil(all.length / 12) === 0) : values.maps.split(',').filter(Boolean)
  for (const map of maps) {
    if (G.TheGameLogic!.isInGame()) G.TheGameLogic!.clearGameData(false)
    start(`skirmish US=1;SR=0;SC=10000;O=N;M=07maps/${map};MC=0;MS=0;SD=7;C=100;S=HA,1,0,TT,0,2,0,-1,1:CE,1,3,1,-1:X:X:X:X:X:X:;`)
    do step(); while (!G.TheGameLogic!.isInGame() || G.TheGameLogic!.getFrame() < 5)
    if (values.many) {
      const [scene, count] = values.many.split(',') as [Many['scene'], string]
      orderMany(Engine, placeMany(Engine, { scene, count: Number(count), kinds: [] }, kindsOf(Engine)))
      while (G.TheGameLogic!.getFrame() < 120) step()
    }
    files.push(save(map.replace(/\W/g, '_')))
  }
  for (const file of files) {
    if (G.TheGameLogic!.isInGame()) G.TheGameLogic!.clearGameData(false)
    start(`load ${resolve(file)}`)
    const answers = join(out, `${basename(file)}.answers`), beside = join(out, basename(file).replace(/\.sav$/, '.beside'))
    writeFileSync(beside, written(BESIDE))
    writeFileSync(answers, ask())
    names.push(resolve(file), beside, answers)
  }
  const generals = resolve(game, 'ZH_Generals')
  if (values.keep) cpSync(out, values.keep, { recursive: true })
  const { stdout, status } = spawnSync(resolve(import.meta.dirname, '../rust/x'), ['run', 'groundjudge', ...names], { env: { ...process.env, ZEROHOUR: resolve(game), GENERALS: existsSync(generals) ? generals : '' }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 1 << 28 })
  console.log((stdout ?? '').trim())
  process.exitCode = status ?? 1
} finally { rmSync(out, { recursive: true, force: true }) }
process.exit()
