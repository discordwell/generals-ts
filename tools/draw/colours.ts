// A worker that draws units in many colours by the crate: a field of them, a colour for each, or the same one at the same place once for each colour, and then it says what of the colour reaches the screen. run.ts starts it.

import { allColours } from '../../src/engine/manycolours.ts'
import { Drawing } from '../../src/rust/drawing.ts'
import { lookOf, weather } from '../../src/browser/cratelook.ts'
import { GroundTeller } from '../../src/browser/ground.ts'
import { mountPageMaps } from '../../src/browser/page/pagemaps.ts'
import type { Place } from './engine.ts'
import { Engine, objectsOf, otherKinds, round, start, tenKinds, view } from './engine.ts'
import { groundSkins, shroud } from './ground.ts'
import { FrameWriter, Intake, KeptTextures, type UnitLook, type UnitRow } from './intake.ts'

export interface ColoursOrder extends Place {
  wasm: ArrayBuffer
  /** Of the server, where the maps of this repository are too */
  address: string
  /** Kinds by their names. Twenty of all sorts if none is said */
  kinds: string[]
  /** 0xrrggbb, or those of 64 players. A field has them from the left to the right, the first row the farthest. */
  colours: number[] | null
  /** A field of each kind, or what reaches the screen */
  isField: boolean
  hour: Engine.TimeOfDay | null
  enhance: number
  /** How much of the colour lies on all of a unit: `houses` of rust/draw/src/shader.rs */
  wash: number
  /** Where the camera stands from the unit, in steps of the world */
  shots: { distance: number; pitch: number }[]
}
export interface Field { name: string; shot: number; width: number; height: number; picture: Uint8Array }
/** What of each colour one sees: means over the points on which the colour counts, from 0 to 255 */
export interface Reaching { name: string; isSoldier: boolean; shot: number; points: number; seen: number[][]; ground: number[] }

const { Coord3D, G } = Engine
/** From this change of a point on, when another colour stands there, it is one that shows the colour. */
const COUNTS = 24

self.onmessage = async ({ data }: MessageEvent<ColoursOrder>) => {
  try {
    await mountPageMaps(data.address)
    self.postMessage(look(data))
  } catch (error) {
    self.postMessage({ error: String((error as Error).stack) })
  }
}

/** Where the ground is most even around the middle of the map, with nothing on it */
function evenPlace(reach: number): [x: number, y: number] {
  const extent = new Engine.Region3D(), terrain = G.TheTerrainLogic!, at = new Coord3D()
  terrain.getExtent(extent)
  const middle = [(extent.lo.x + extent.hi.x) / 2, (extent.lo.y + extent.hi.y) / 2] as const
  let best: [number, number] = [...middle], least = Infinity
  for (let dx = -900; dx <= 900; dx += 60) for (let dy = -900; dy <= 900; dy += 60) {
    const [x, y] = [middle[0] + dx, middle[1] + dy]
    if (x - reach < extent.lo.x || y - reach < extent.lo.y || x + reach > extent.hi.x || y + reach > extent.hi.y) continue
    let [low, high, wet] = [Infinity, -Infinity, 0]
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
      const [px, py] = [x + (i * reach) / 3, y + (j * reach) / 3], z = terrain.getGroundHeight(px, py)
      low = Math.min(low, z)
      high = Math.max(high, z)
      if (terrain.isUnderwater(px, py)) wet++
    }
    let others = 0
    for (let object = G.TheGameLogic!.getFirstObject(); object; object = object.getNextObject()) {
      at.set(object.getPosition())
      if (Math.abs(at.x - x) < reach && Math.abs(at.y - y) < reach) others++
    }
    const cost = high - low + 50 * wet + 2 * others + 0.005 * Math.hypot(dx, dy)
    if (cost < least) [best, least] = [[x, y], cost]
  }
  return best
}

function look(data: ColoursOrder): { colours: number[]; fields: Field[]; reaching: Reaching[] } {
  const { width, height } = data, canvas = new OffscreenCanvas(width, height)
  const own = canvas.getContext.bind(canvas) as (...words: unknown[]) => WebGL2RenderingContext
  let textures: KeptTextures | null = null
  Object.assign(canvas, { getContext: (...words: unknown[]) => {
    const gl = own(...words)
    textures ??= new KeptTextures(gl)
    return gl
  } })
  start(canvas, data)
  const scene = Engine.W3DDisplay.m_3DScene as Engine.RTS3DScene, settings = G.TheMultiplayerSettings!
  const colours = data.colours ?? allColours(Array.from({ length: settings.getNumColors() }, (_, i) => settings.getColor(i)!.getColor()))
  G.ThePartitionManager!.revealMapForPlayerPermanently(G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex())
  if (data.hour !== null) {
    G.TheWritableGlobalData!.setTimeOfDay(data.hour)
    G.TheGameClient!.setTimeOfDay(data.hour)
  }
  const [x, y] = evenPlace(260), player = G.ThePlayerList!.getNthPlayer(2)!
  const kinds = data.kinds.length > 0 ? data.kinds.map(name => G.TheThingFactory!.findTemplate(name) ?? complain(name)) : [...tenKinds(), ...otherKinds('buildings')]
  const objects = kinds.map((kind, i) => {
    const object = G.TheThingFactory!.newObject(kind, player.getDefaultTeam())!, far = new Coord3D(x + 90 * (i % 5) - 180, y + 90 * Math.floor(i / 5) - 90, 0)
    far.z = G.TheTerrainLogic!.getGroundHeight(far.x, far.y)
    object.setPosition(far)
    object.setOrientation(-2.2)
    return object
  })
  const camera = { distance: 300, pitch: 40 }
  Engine.W3DView.prototype.buildCameraTransform = function (transform) {
    const pitch = (camera.pitch * Math.PI) / 180, target = new Engine.Vector3(x, y, G.TheTerrainLogic!.getGroundHeight(x, y))
    transform.Make_Identity()
    transform.Look_At(new Engine.Vector3(target.X, target.Y - camera.distance * Math.cos(pitch), target.Z + camera.distance * Math.sin(pitch)), target, 0)
    this.m_3DCamera!.Set_Clip_Planes(Engine.MAP_XY_FACTOR, camera.distance > 535 ? 12000 : 1200)
  }
  ;(G.TheTacticalView as Engine.W3DView).m_isCameraSlaved = true
  G.TheTacticalView!.setHeight(height) // and nothing for the windows
  for (let i = 0; i < 20; i++) round()

  const gl = new OffscreenCanvas(width, height).getContext('webgl2', { alpha: false, antialias: false, stencil: true })!
  const drawing = new Drawing(gl, new WebAssembly.Module(data.wasm)), intake = new Intake(Engine, textures!, colours, drawing), writer = new FrameWriter()
  new GroundTeller(block => drawing.setGround(block)).tell(G.TheTerrainRenderObject!)
  groundSkins(Engine, intake)
  drawing.setShadows('volumes')
  drawing.setEnhance(data.enhance)
  const parts = objects.map(object => {
    const its = new Set<unknown>(object.getDrawable()!.getDrawModules().map(module => (module as Engine.W3DModelDraw).getRenderObject?.())), from = object.getPosition()
    return objectsOf(scene).filter(robj => its.has(robj) && !robj.Is_Hidden()).flatMap((robj): { row: UnitRow; look: UnitLook }[] => {
      const row = intake.row(robj)
      return row ? [{ row: { ...row, place: [row.place[0] - from.x, row.place[1] - from.y, row.place[2] - from.z] }, look: lookOf(robj, object.getDrawable()!, false) }] : []
    })
  })
  drawing.setWeather(weather(scene, intake.palette, data.wash))
  shroud(Engine, intake)

  let frame = 0
  /** The unit in these colours at these places, and nothing else */
  const draw = (unit: (typeof parts)[number], places: readonly { x: number; y: number; house: number }[]): Uint8Array => {
    writer.begin()
    let slot = 0
    for (const { x, y, house } of places) for (const { row, look } of unit) {
      writer.unit({ ...row, house, place: [row.place[0] + x, row.place[1] + y, row.place[2] + G.TheTerrainLogic!.getGroundHeight(x, y)] }, slot + 1, slot++, look)
    }
    drawing.takeFrame(writer.end(++frame))
    gl.clearColor(0.3, 0.35, 0.4, 1)
    const seen = view(width, height, 1, 1000)
    // What takes long to make comes picture by picture.
    for (let i = frame === 1 && data.enhance ? 30 : 1; i > 0; i--) {
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT)
      drawing.draw(seen)
    }
    const bytes = new Uint8Array(4 * width * height)
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null)
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, bytes)
    return bytes
  }

  const answer: ReturnType<typeof look> = { colours, fields: [], reaching: [] }
  for (const [shot, place] of data.shots.entries()) {
    Object.assign(camera, place)
    round()
    for (const [at, unit] of parts.entries()) {
      const name = kinds[at]!.getName()
      if (data.isField) {
        const across = Math.ceil(Math.sqrt(1.6 * colours.length)), down = Math.ceil(colours.length / across), step = place.distance * 0.92 / across
        const places = colours.map((_, i) => ({ x: x + ((i % across) - (across - 1) / 2) * step, y: y - (Math.floor(i / across) - (down - 1) / 2) * step * 1.15, house: i + 1 }))
        answer.fields.push({ name, shot, width, height, picture: draw(unit, places) })
        continue
      }
      // The darkest and the brightest say which points show the colour.
      const pictures = colours.map((_, i) => draw(unit, [{ x, y, house: i + 1 }])), points: number[] = [], bare = draw(unit, [])
      const ground = [0, 0, 0]
      for (let i = 0; i < bare.length; i += 4) {
        for (let c = 0; c < 3; c++) ground[c]! += bare[i + c]! / (bare.length / 4)
        for (let c = 0; c < 3; c++) {
          let [least, most] = [255, 0]
          for (const picture of pictures) [least, most] = [Math.min(least, picture[i + c]!), Math.max(most, picture[i + c]!)]
          if (most - least < COUNTS) continue
          points.push(i)
          break
        }
      }
      answer.reaching.push({ name, isSoldier: kinds[at]!.isKindOf(Engine.KindOfType.KINDOF_INFANTRY), shot, points: points.length, ground, seen: pictures.map(picture => [0, 1, 2].map(c => points.reduce((sum, i) => sum + picture[i + c]!, 0) / points.length)) })
    }
  }
  return answer
}

function complain(name: string): never { throw new Error(`There is no ${name}.`) }
