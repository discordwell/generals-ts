// Starts the TypeScript engine in a worker with units on a map, for whoever takes models from it or compares pictures.

import * as Engine from '../../src/engine/all.ts'
import { installDirect3D } from '../../src/browser/d3d8.ts'
import { filesFolder } from '../../src/browser/disk.ts'
import type { GameFile } from '../../src/browser/page/folders.ts'
import { startSkirmish } from '../../src/browser/page/skirmish.ts'
import { idleFonts } from '../idlefonts.ts'
import { kindsOf } from '../many.ts'

const { Clock, Coord3D, G, KindOfType, Version, Win32GameEngine, WinMainFile, mountFolder, setStringInRegistry } = Engine

export interface Place {
  zeroHour: GameFile[]
  generals: GameFile[]
  /** The largest of the game's own if none is said */
  map?: string | undefined
  width: number
  height: number
}

let clock = 100000

/** The engine as it is before the first frame of a skirmish on this map. The clock stands still between two rounds. */
export function start(canvas: OffscreenCanvas, { zeroHour, generals, map, width, height }: Place): void {
  installDirect3D({ canvas, present: () => {} })
  idleFonts()
  Clock.timeGetTime = () => Math.floor(clock)
  WinMainFile.clientWidth = width
  WinMainFile.clientHeight = height
  mountFolder('', filesFolder(zeroHour))
  mountFolder('C:\\Generals\\', filesFolder(generals))
  setStringInRegistry('HKEY_LOCAL_MACHINE', 'SOFTWARE\\Electronic Arts\\EA Games\\Generals', 'InstallPath', 'C:\\Generals\\')
  G.TheVersion = new Version()
  G.TheVersion.setVersion(1, 4, 0, 0, '', '', '', '')
  const engine = new Win32GameEngine()
  G.TheGameEngine = engine
  engine.init_int_char(7, ['generals', '-xres', String(width), '-yres', String(height), '-noshellmap', '-quickstart'])
  engine.update()
  startSkirmish({ map: map ?? largestMap(), seed: 1, slots: 'CE,0,2,0,-1:CE,1,3,1,-1', cash: 10000, speed: 30 })
  round()
  while (G.TheGameLogic!.getFrame() < 5) round()
}

/** The folder of the largest map that came with the game. */
function largestMap(): string {
  const maps = [...G.TheMapCache!].filter(([, { m_isOfficial, m_numPlayers }]) => m_isOfficial && m_numPlayers >= 2)
  const size = ([, { m_extent: { lo, hi } }]: (typeof maps)[number]): number => (hi.x - lo.x) * (hi.y - lo.y)
  return maps.reduce((a, b) => (size(b) > size(a) ? b : a))[0].split('\\').at(-2)!
}

export function round(): void {
  clock += 1000 / 30
  G.TheFramePacer!.update(1 / 30, 30)
  G.TheGameEngine!.update()
}

/** Ten kinds of the player's own files, chosen by what they are: vehicles that turn a weapon, others, and soldiers. */
export function tenKinds(): Engine.ThingTemplate[] {
  const all = kindsOf(Engine)
  const soldiers = all.filter(template => template.isKindOf(KindOfType.KINDOF_INFANTRY))
  const vehicles = all.filter(template => template.isKindOf(KindOfType.KINDOF_VEHICLE))
  const spread = <T>(list: T[], count: number): T[] => Array.from({ length: count }, (_, i) => list[Math.floor((i * list.length) / count)]!)
  return [...spread(vehicles, 7), ...spread(soldiers, 3)]
}

/** Buildings and what flies: ten kinds of each, spread over the list. Or those with these names, behind `names:`. */
export function otherKinds(what: string): Engine.ThingTemplate[] {
  if (what.startsWith('names:')) return what.slice(6).split(',').map(name => G.TheThingFactory!.findTemplate(name)!)
  const all: Engine.ThingTemplate[] = []
  const kind = what === 'air' ? KindOfType.KINDOF_AIRCRAFT : KindOfType.KINDOF_STRUCTURE
  for (let template = G.TheThingFactory!.firstTemplate(); template; template = template.friend_getNextTemplate()) {
    if (template.isKindOf(kind) && template.isKindOf(KindOfType.KINDOF_SELECTABLE) && template.isBuildableItem() && template.getBuildable() === Engine.BuildableStatus.BSTATUS_YES) all.push(template)
  }
  return Array.from({ length: Math.min(10, all.length) }, (_, i) => all[Math.floor((i * all.length) / 10)]!)
}

/** One of each kind in rows around a place, all on their way to somewhere else, each of another player's colour. */
export function put(kinds: readonly Engine.ThingTemplate[], x: number, y: number, step: number, goal: { x: number; y: number }): Engine.Object[] {
  const players = Array.from({ length: G.ThePlayerList!.getPlayerCount() }, (_, i) => G.ThePlayerList!.getNthPlayer(i)!).filter(player => player.isPlayableSide() && !player.isPlayerObserver())
  const across = Math.ceil(Math.sqrt(kinds.length))
  return kinds.map((kind, i) => {
    const object = G.TheThingFactory!.newObject(kind, players[i % players.length]!.getDefaultTeam())!
    const [px, py] = [Math.fround(x + ((i % across) - across / 2) * step), Math.fround(y + (Math.floor(i / across) - across / 2) * step)]
    object.setPosition(new Coord3D(px, py, G.TheTerrainLogic!.getGroundHeight(px, py)))
    object.setOrientation(Math.fround(Math.atan2(goal.y - y, goal.x - x) + i * 0.4))
    object.getAIUpdateInterface()?.aiMoveToPosition(new Coord3D(px + goal.x - x, py + goal.y - y, 0), Engine.CommandSourceType.CMD_FROM_AI)
    return object
  })
}

export const objectsOf = (scene: Engine.RTS3DScene): Engine.RenderObjClass[] => {
  const list: Engine.RenderObjClass[] = []
  const it = new Engine.RefRenderObjListIterator((scene as unknown as { RenderList: Engine.RefRenderObjListClass }).RenderList)
  for (it.First(); !it.Is_Done(); it.Next()) list.push(it.Peek_Obj())
  return list
}

/** `View` of scene.rs, of the engine's own camera, for a canvas of this size. */
export function view(canvasWidth: number, canvasHeight: number, phase: number, time: number): Float32Array {
  const camera = (G.TheTacticalView as Engine.W3DView).m_3DCamera!
  // The part of the screen that shows the world. Below it lie the windows.
  const [least, most] = [new Engine.Vector2(), new Engine.Vector2()]
  camera.Get_Viewport(least, most)
  const [width, height] = [Math.trunc((most.X - least.X) * canvasWidth), Math.trunc((most.Y - least.Y) * canvasHeight)]
  const projection = new Engine.Matrix4x4()
  const place = new Engine.Matrix3D()
  camera.Get_D3D_Projection_Matrix(projection)
  camera.Get_View_Matrix(place)
  const words = new Float32Array(36)
  const clip = Array.from({ length: 4 }, (_, row) => Array.from({ length: 4 }, (_, column) => {
    let sum = column === 3 ? projection.Row[4 * row + 3]! : 0
    for (let k = 0; k < 3; k++) sum += projection.Row[4 * row + k]! * place.Row[4 * k + column]!
    return sum
  }))
  clip.forEach((row, i) => words.set(row, 4 * i))
  const { Row } = camera.Get_Transform()
  words.set([Row[3]!, Row[7]!, Row[11]!, phase], 16)
  words.set([Row[0]!, Row[4]!, Row[8]!, time], 20)
  words.set([Row[1]!, Row[5]!, Row[9]!, 0], 24)
  // Direct3D 8 has the middle of a point in its corner.
  words.set([1 / width, 1 / height, 0, 1], 28)
  new Int32Array(words.buffer).set([Math.trunc(least.X * canvasWidth), canvasHeight - Math.trunc(least.Y * canvasHeight) - height, width, height], 32)
  return words
}
export { Engine }
