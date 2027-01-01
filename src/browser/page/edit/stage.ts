// The map that somebody edits, as the game shows it, in the worker of the engine. It is a game on that map whose clock stands: the engine in TypeScript has loaded it without its things, and each of them is put there from here, so
// that it is known which is which. The tools work here too, where the picture is. What they do is shown at once, and when the button is let go the page hears of it as one deed (words.ts). Nothing of this runs while the mission is played.

import {
  Coord3D, Dict, FLAG_BRIDGE_FLAGS, FLAG_ROAD_FLAGS, File_access, G, GAME_SINGLE_PLAYER, GameDifficulty, GameMessage_Type, HideControlBar, ICoord2D, ICoord3D, InitRandom, KindOfType, MapObject, NAMEKEY, normalizeAngle, type Object as GameObject,
  PickType, PolygonTrigger, RTS, ScriptEngine_TFade, type ThingTemplate, View_WorldToScreenReturn, toLower, EditorSortingNames, type W3DView,
} from '../../../engine/all.ts'
import { type Change, inOrder, MapDoc } from '../../../editor/doc.ts'
import { freeName, nextArea, nextWayPoint, otherEnd, placeNames } from '../../../editor/deeds.ts'
import { type Area, isRoadEnd, isWayPoint, type MapData, type Props, type Spot, type Thing } from '../../../editor/map.ts'
import { besideOf, writeMap } from '../../../editor/mapfile.ts'
import type { Link } from '../../link.ts'
import type { KeptFiles } from '../../stored.ts'
import { gameNames } from './gamenames.ts'
import { Paint } from './paint.ts'
import type { Beside, Camera, Chosen, FromStage, MapEntry, Shows, Tool, ToStage } from './words.ts'

/** The folder in which the map lies while it is edited or tried. It stays in memory, and never in the list of maps. */
const NAME = '_editor'
const pathOfMap = (): string => `${G.TheMapCache!.getUserMapDir()}\\${NAME}\\${NAME}.map`

/** As Dict has it */
export function dictOf(props: Props): Dict {
  const dict = new Dict()
  for (const [name, value] of Object.entries(props)) {
    const key = NAMEKEY(name)
    if (typeof value === 'string') dict.setAsciiString(key, value)
    else if (typeof value === 'number') dict.setInt(key, value)
    else if (typeof value === 'boolean') dict.setBool(key, value)
    else if ('real' in value) dict.setReal(key, value.real)
    else dict.setUnicodeString(key, value.text)
  }
  return dict
}

/** So many points of the picture from it somebody still means a way point, a corner or a tree. */
const NEAR = 12
/** Beyond every map */
const FAR = 1e5
/** So far he has to pull before something moves. */
const PULL = 4

interface Hit { thing: number | null; area: number | null; corner: number | null }
/** What is done with the mouse while its button is down */
type Hold =
  | { is: 'move'; from: Spot; things: Thing[]; areas: Area[]; hasMoved: boolean; one: Chosen }
  | { is: 'turn'; of: Thing }
  | { is: 'corner'; of: Area; corner: number }
  | { is: 'box'; from: Spot; to: Spot; with: Chosen }
  | { is: 'put'; thing: Thing }
  | { is: 'pan'; at: Coord3D }

export class Stage {
  private declare readonly link: Link
  private declare readonly kept: KeptFiles
  /** The engine that runs, and which logic it has when a mission is played */
  private declare readonly logic: { use(isPlayed: boolean): void }
  doc: MapDoc | null = null
  chosen: Chosen = { things: [], areas: [] }
  shows: Shows = { names: true, ways: true, areas: true }
  tool: Tool = { is: 'choose' }
  hold: Hold | null = null
  /** The corners of an area that is being drawn */
  corners: Spot[] = []
  /** The way point from which the next way goes */
  wayFrom: number | null = null
  /** Where the mouse is, on the ground and in the picture */
  at: Spot = [0, 0]
  private pointer = new ICoord2D(0, 0)
  /** The thing that hangs on the mouse before it is put down */
  private ghost: GameObject | null = null
  private readonly made = new Map<number, GameObject>()
  private stale = { trees: false, props: false, roads: false, areas: false }
  private scroll = { x: 0, y: 0, turn: 0 }
  private camera: Camera | null = null
  private beside: Beside[] = []
  isPlaying = false
  private wasInGame = false
  /** So many pictures until he sees the map: then the page hears of it. */
  private unseen = 0
  private isBack = false
  private declare readonly paint: Paint

  constructor(link: Link, kept: KeptFiles, logic: { use(isPlayed: boolean): void }) {
    this.link = link
    this.kept = kept
    this.logic = logic
    this.paint = new Paint(this)
  }
  private tell(words: FromStage, transfer: Transferable[] = []): void { this.link.send('edit', words, transfer) }

  hear(words: ToStage): void {
    switch (words.do) {
      case 'lists': return this.tellLists()
      case 'read': return this.read(words.path)
      case 'open': return this.open(words.map, words.beside, words.camera)
      case 'deed':
        this.doc?.do(words.deed.name, words.deed.changes)
        return this.show(words.deed.changes)
      case 'tool': return this.take(words.tool)
      case 'chosen': return void (this.chosen = words.chosen)
      case 'shows': return void (this.shows = words.shows)
      case 'look at': return this.view.lookAt(new Coord3D(words.x, words.y, 0))
      case 'pointer': return this.point(words)
      case 'wheel': return this.zoom(words.notches)
      case 'scroll': return void (this.scroll = words)
      case 'escape': return this.leave()
      case 'finish': return this.finishArea()
      case 'play': return this.play(words.map, words.isFromHere)
      case 'back': return this.end()
    }
  }

  // ---- What there is in the player's own game

  private tellLists(): void {
    const cache = G.TheMapCache!, ours = toLower(pathOfMap()), paths: string[] = []
    cache.updateCache()
    for (const folder of [cache.getMapDir(), cache.getUserMapDir()]) G.TheFileSystem!.getFileListInDirectory(`${folder}\\`, '*.map', paths, true)
    const maps = [...new Map(paths.map(path => [toLower(path), path])).values()].filter(path => toLower(path) !== ours).map((path): MapEntry => {
      const data = cache.findMap(toLower(path)), name = path.split('\\').at(-1)!.replace(/\.map$/i, '')
      const title = data?.m_displayName ?? ''
      return { path, title: title === '' || /^MISSING|\.map$/i.test(title) ? name : title, isOfGame: !toLower(path).startsWith(toLower(cache.getUserMapDir())), players: data?.m_numPlayers ?? 0 }
    })
    const sides = [...new Set(Array.from({ length: G.ThePlayerTemplateStore!.getPlayerTemplateCount() }, (_, n) => G.ThePlayerTemplateStore!.getNthPlayerTemplate(n)!.getSide()).filter(side => side !== ''))]
    const kinds = []
    for (let kind = G.TheThingFactory!.firstTemplate(); kind; kind = kind.friend_getNextTemplate()) {
      const sort = EditorSortingNames[kind.m_editorSorting] ?? 'NONE'
      if (sort !== 'NONE' && sort !== 'SYSTEM' && sort !== 'ROAD' && sort !== 'WAYPOINT') kinds.push({ name: kind.getName(), title: kind.getDisplayName(), side: kind.getDefaultOwningSide(), sort })
    }
    this.tell({ is: 'lists', maps, kinds, sides, names: gameNames() })
  }

  private read(path: string): void {
    const folder = path.slice(0, path.lastIndexOf('\\') + 1), leaf = toLower(path.slice(folder.length)), names: string[] = []
    G.TheFileSystem!.getFileListInDirectory(folder, '*.*', names, false)
    const bytesOf = (path: string): Uint8Array | null => G.TheFileSystem!.openFile(path, File_access.READ | File_access.BINARY)?.readEntireAndClose() ?? null
    const bytes = bytesOf(path)
    if (!bytes) return this.tell({ is: 'failed', why: `The map ${path} cannot be read.` })
    const beside = names.flatMap((path): Beside[] => {
      const name = path.slice(path.lastIndexOf('\\') + 1), content = toLower(name) === leaf ? null : bytesOf(path)
      return content ? [{ name, bytes: content.slice() }] : []
    })
    this.tell({ is: 'map', path, bytes: bytes.slice(), beside })
  }

  // ---- The map on the screen

  private get view(): NonNullable<typeof G.TheTacticalView> { return G.TheTacticalView! }
  /** A game that runs goes, and nothing is asked. */
  private clear(): void {
    const logic = G.TheGameLogic!
    this.forget()
    if (logic.isGamePaused()) logic.setGamePaused(false)
    if (logic.isInGame()) logic.clearGameData(false)
  }
  private forget(): void {
    this.made.clear()
    this.ghost = null
    this.hold = null
    this.corners = []
    this.wayFrom = null
  }
  private lay(map: MapData, beside: readonly Beside[]): void {
    const path = pathOfMap(), folder = path.slice(0, path.lastIndexOf('\\') + 1)
    for (const old of this.kept.keys()) if (toLower(old).startsWith(toLower(folder))) this.kept.entries.delete(toLower(old))
    this.kept.bring(path, writeMap(map) as Uint8Array<ArrayBuffer>)
    for (const { name, bytes } of besideOf(map, beside)) this.kept.bring(folder + name, bytes as Uint8Array<ArrayBuffer>)
  }

  open(map: MapData, beside: Beside[], camera: Camera | null): void {
    this.clear()
    this.isPlaying = this.isBack = false
    this.logic.use(false)
    this.doc = new MapDoc(map)
    this.beside = beside
    this.chosen = { things: [], areas: [] }
    // Roads, bridges and way points are the ground's. All else is put there below.
    const things = new Map([...map.things].filter(([, thing]) => isRoadEnd(thing) || isWayPoint(thing)))
    this.lay({ ...map, things, scripts: new Map(), folders: new Map() }, beside)
    const logic = G.TheGameLogic!
    G.TheCampaignManager?.setCampaign('')
    G.TheWritableGlobalData!.m_pendingFile = pathOfMap()
    InitRandom(0)
    logic.prepareNewGame(GAME_SINGLE_PLAYER, GameDifficulty.DIFFICULTY_NORMAL, 0)
    logic.startNewGame(false) // It only says that there will be one.
    logic.startNewGame(false)
    logic.setGamePaused(true)
    G.TheScriptEngine!.m_fade = ScriptEngine_TFade.FADE_NONE // It would come out of the dark with the clock.
    HideControlBar()
    this.view.setHeight(G.TheDisplay!.getHeight())
    this.free(true)
    G.ThePartitionManager!.revealMapForPlayerPermanently(G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex())
    for (const thing of inOrder(map.things)) this.make(thing)
    this.stale = { trees: true, props: true, roads: false, areas: false }
    this.refresh()
    if (camera) this.place(camera)
    this.paint.attach()
    this.unseen = 2
  }
  /** Who edits a map may look beyond its edge, and from high above. Who plays it may not. */
  private free(is: boolean): void {
    const view = this.view as W3DView
    view.setZoomLimited(!is)
    if (is) {
      view.m_maxZoom = 5
      view.calcCameraConstraints = () => {
        const { lo, hi } = view.m_cameraConstraint
        lo.x = lo.y = -FAR
        hi.x = hi.y = FAR
        view.m_cameraConstraintValid = true
      }
    } else {
      delete (view as Partial<W3DView>).calcCameraConstraints
      view.limitHeight()
    }
    view.m_cameraConstraintValid = false
  }
  private place({ x, y, angle, zoom }: Camera): void {
    this.view.lookAt(new Coord3D(x, y, 0))
    this.view.setAngle(angle)
    this.view.setZoom(zoom)
  }
  /** What the camera looks at */
  private get looksAt(): Coord3D {
    const at = new Coord3D()
    this.view.getPosition(at)
    return at
  }
  private where(): Camera {
    const { x, y } = this.looksAt
    return { x, y, angle: this.view.getAngle(), zoom: this.view.getZoom() }
  }

  /** What becomes of a thing when a game begins (GameLogic::startNewGame): an object, a tree of the ground, or something that only looks. */
  private sortOf(kind: ThingTemplate): 'tree' | 'prop' | 'object' {
    return kind.isKindOf(KindOfType.KINDOF_OPTIMIZED_TREE) ? 'tree' : kind.isKindOf(KindOfType.KINDOF_PROP) ? 'prop' : 'object'
  }
  kindOf(thing: Thing): ThingTemplate | null { return isRoadEnd(thing) || isWayPoint(thing) ? null : G.TheThingFactory!.findTemplate(thing.name, false) }
  private spotOf({ x, y, z }: { x: number; y: number; z: number }): Coord3D { return new Coord3D(x, y, Math.fround(z + G.TheTerrainLogic!.getGroundHeight(x, y))) }

  private make(thing: Thing): void {
    const kind = this.kindOf(thing)
    if (!kind) {
      if (isRoadEnd(thing)) this.stale.roads = true
      return
    }
    const sort = this.sortOf(kind)
    if (sort !== 'object') return void (this.stale[sort === 'tree' ? 'trees' : 'props'] = true)
    const owner = thing.props.originalOwner, object = this.build(kind, typeof owner === 'string' ? owner : '')
    if (!object) return
    this.stand(object, thing)
    object.updateObjValuesFromMapProperties(dictOf(thing.props))
    this.made.set(thing.id, object)
  }
  private build(kind: ThingTemplate, owner: string): GameObject | null {
    const object = G.TheThingFactory!.newObject(kind, G.ThePlayerList!.validateTeam(owner)!)
    if (object) for (const module of object.getBehaviorModules()) module.getCreate()?.onBuildComplete()
    return object
  }
  private stand(object: GameObject, thing: { x: number; y: number; z: number; angle: number }): void {
    object.setOrientation(normalizeAngle(thing.angle))
    object.setPosition(this.spotOf(thing))
  }
  private unmake(thing: Thing): void {
    const object = this.made.get(thing.id)
    this.made.delete(thing.id)
    if (object) this.drop(object)
    else if (isRoadEnd(thing)) this.stale.roads = true
    else {
      const kind = this.kindOf(thing)
      if (kind) this.stale[this.sortOf(kind) === 'tree' ? 'trees' : 'props'] = true
    }
  }
  private drop(object: GameObject): void {
    G.TheGameLogic!.destroyObject(object)
    G.TheGameLogic!.processDestroyList()
  }

  /** What was done to the map, on the screen */
  private show(changes: readonly Change[]): void {
    const map = this.doc!.map
    for (const change of changes) {
      if (change.in === 'things') {
        const { was, is } = change, object = is && this.made.get(is.id)
        if (was && is && object && was.name === is.name && was.props === is.props) this.stand(object, is)
        else {
          if (was) this.unmake(was)
          if (is) this.make(is)
        }
      } else if (change.in === 'areas') this.stale.areas = true
    }
    this.chosen = { things: this.chosen.things.filter(id => map.things.has(id)), areas: this.chosen.areas.filter(id => map.areas.has(id)) }
    if (this.wayFrom !== null && !this.pointOf(this.wayFrom)) this.wayFrom = null
    this.refresh()
  }
  /** What the engine has only as a whole is made anew. */
  private refresh(): void {
    const ground = G.TheTerrainRenderObject!, map = this.doc!.map, { trees, props, roads, areas } = this.stale
    this.stale = { trees: false, props: false, roads: false, areas: false }
    if (trees) ground.removeAllTrees()
    if (props) ground.removeAllProps()
    if (trees || props) {
      for (const thing of inOrder(map.things)) {
        const kind = this.kindOf(thing), sort = kind && this.sortOf(kind)
        if (!kind || sort === 'object' || !(sort === 'tree' ? trees : props)) continue
        const at = this.spotOf(thing), angle = normalizeAngle(thing.angle)
        if (sort === 'prop') {
          G.TheTerrainVisual!.addProp(kind, at, angle)
          continue
        }
        const draw = G.TheThingFactory!.newDrawable(kind)
        draw?.setOrientation(angle)
        draw?.setPosition(at)
        G.TheGameClient!.destroyDrawable(draw)
      }
    }
    if (roads) {
      // The ends lie in the list of the map, one behind the other.
      let last: MapObject | null = null
      MapObject.TheMapObjectListPtr = null
      for (const thing of inOrder(map.things)) {
        if (!(thing.flags & (FLAG_ROAD_FLAGS | FLAG_BRIDGE_FLAGS))) continue
        const end: MapObject = new MapObject(new Coord3D(thing.x, thing.y, thing.z), thing.name, thing.angle, thing.flags, dictOf(thing.props), G.TheThingFactory!.findTemplate(thing.name, false))
        if (last) last.setNextMap(end)
        else MapObject.TheMapObjectListPtr = end
        last = end
      }
      ground.loadRoadsAndBridges(null, false)
      ground.staticLightingChanged()
    }
    if (areas) {
      // Things remember in which areas they stand, so the old ones are left and not destroyed.
      PolygonTrigger.ThePolygonTriggerListPtr = PolygonTrigger.s_waterAreas = null
      for (const area of inOrder(map.areas)) {
        const trigger = new PolygonTrigger(area.points.length + 1)
        trigger.setTriggerName(area.name)
        trigger.setWaterArea(area.isWater)
        trigger.setRiver(area.isRiver)
        trigger.setRiverStart(area.riverStart)
        for (const { x, y, z } of area.points) trigger.addPoint(Object.assign(corner, { x, y, z }))
        PolygonTrigger.addPolygonTrigger(trigger)
      }
      if (!G.TheWritableGlobalData!.m_headless) ground.setShoreLineDetail()
    }
  }

  // ---- Where the mouse is

  private pixel(x: number, y: number): ICoord2D { return new ICoord2D(Math.round(x * G.TheDisplay!.getWidth()), Math.round(y * G.TheDisplay!.getHeight())) }
  private groundAt(pixel: ICoord2D): Coord3D {
    const at = new Coord3D()
    this.view.screenToTerrain(pixel, at)
    return at
  }
  /** A place on the map as a place in the picture, or null where it cannot be seen */
  seen(x: number, y: number, above = 0): Spot | null {
    world.x = x
    world.y = y
    world.z = Math.fround(G.TheTerrainLogic!.getGroundHeight(x, y) + above)
    return this.view.worldToScreenTriReturn(world, screen) === View_WorldToScreenReturn.WTS_INVALID ? null : [screen.x, screen.y]
  }
  private distance(pixel: ICoord2D, x: number, y: number): number {
    const at = this.seen(x, y)
    return at ? Math.hypot(at[0] - pixel.x, at[1] - pixel.y) : Infinity
  }

  /** What lies under the mouse: a corner of a chosen area first, then way points, then what the picture shows there, then trees and ends of roads, then areas by their edge */
  private hit(pixel: ICoord2D): Hit {
    const map = this.doc!.map, none: Hit = { thing: null, area: null, corner: null }
    for (const id of this.chosen.areas) {
      const at = map.areas.get(id)?.points.findIndex(({ x, y }) => this.distance(pixel, x, y) < NEAR) ?? -1
      if (at >= 0) return { ...none, area: id, corner: at }
    }
    const nearest = (all: Iterable<Thing>, reach: number): number | null => {
      let best = reach, found: number | null = null
      for (const thing of all) {
        const far = this.distance(pixel, thing.x, thing.y)
        if (far < best) [best, found] = [far, thing.id]
      }
      return found
    }
    const things = [...map.things.values()]
    const point = this.shows.ways ? nearest(things.filter(isWayPoint), NEAR) : null
    if (point !== null) return { ...none, thing: point }
    const object = this.view.pickDrawable(pixel, true, (PickType.PICK_TYPE_ALL_DRAWABLES | PickType.PICK_TYPE_SELECTABLE) as PickType)?.getObject()
    if (object) for (const [id, made] of this.made) if (made === object) return { ...none, thing: id }
    const other = nearest(things.filter(thing => !isWayPoint(thing)), NEAR)
    if (other !== null) return { ...none, thing: other }
    if (this.shows.areas) for (const { id, points } of map.areas.values()) {
      for (let i = 0; i < points.length; i++) {
        const a = this.seen(points[i]!.x, points[i]!.y), next = points[(i + 1) % points.length]!, b = this.seen(next.x, next.y)
        if (a && b && toLine([pixel.x, pixel.y], a, b) < NEAR / 2) return { ...none, area: id }
      }
    }
    return none
  }
  /** Where roads meet several ends lie on one place, and go together. */
  private withJoined(ids: readonly number[]): number[] {
    const map = this.doc!.map, ends = ids.map(id => map.things.get(id)!).filter(isRoadEnd)
    if (ends.length === 0) return [...ids]
    return [...new Set([...ids, ...[...map.things.values()].filter(thing => isRoadEnd(thing) && ends.some(end => Math.hypot(end.x - thing.x, end.y - thing.y) < 0.5)).map(({ id }) => id)])]
  }
  pointOf(number: number): Thing | null { return [...this.doc!.map.things.values()].find(thing => thing.props.waypointID === number) ?? null }
  /** Where the handle is by which the only chosen thing is turned */
  handle(): { of: Thing; at: Spot } | null {
    const [id, ...more] = this.chosen.things, of = id === undefined || more.length > 0 ? null : this.doc!.map.things.get(id)
    if (!of || this.chosen.areas.length > 0 || isWayPoint(of) || isRoadEnd(of)) return null
    const far = this.roomOf(of) + 20
    return { of, at: [of.x + Math.cos(of.angle) * far, of.y + Math.sin(of.angle) * far] }
  }
  /** So much room it takes on the ground */
  roomOf(thing: Thing): number { return Math.max(6, this.kindOf(thing)?.getTemplateGeometryInfo().getBoundingCircleRadius() ?? 6) }

  private point({ what, button, x, y, shift, ctrl }: Extract<ToStage, { do: 'pointer' }>): void {
    if (!this.doc || this.isPlaying) return
    const pixel = this.pixel(x, y), spot = this.groundAt(pixel), at: Spot = [spot.x, spot.y]
    this.at = at
    this.pointer = pixel
    if (what === 'down' && button !== 0) return void (this.hold = { is: 'pan', at: spot })
    if (what === 'down') return this.press(pixel, at, shift || ctrl)
    if (what === 'double') return this.tool.is === 'area' ? this.finishArea() : undefined
    if (what === 'up') return this.release()
    if (this.hold) this.pull(pixel, at, spot)
    else if (this.ghost) this.stand(this.ghost, { x: at[0], y: at[1], z: 0, angle: this.ghost.getOrientation() })
    const now = performance.now()
    if (now - this.toldAt > 60) {
      this.toldAt = now
      this.tell({ is: 'at', x: at[0], y: at[1], height: spot.z })
    }
  }
  private toldAt = 0
  private from = new ICoord2D(0, 0)

  private press(pixel: ICoord2D, at: Spot, isMore: boolean): void {
    const doc = this.doc!, { map } = doc, { tool } = this
    this.from = pixel
    if (tool.is === 'ask') {
      const { thing, area } = this.hit(pixel)
      return this.tell({ is: 'answer', thing, area, x: at[0], y: at[1] })
    }
    if (tool.is === 'put') {
      const thing: Thing = { id: doc.newId(), name: tool.name, x: at[0], y: at[1], z: 0, angle: this.ghost?.getOrientation() ?? 0, flags: 0, props: tool.props }
      return void (this.hold = { is: 'put', thing })
    }
    if (tool.is === 'way') return this.stepWay(pixel, at)
    if (tool.is === 'area') {
      const first = this.corners[0]
      if (first && this.corners.length > 2 && this.distance(pixel, ...first) < NEAR) return this.finishArea()
      return void this.corners.push([Math.round(at[0]), Math.round(at[1])])
    }
    const turn = this.handle()
    if (turn && this.distance(pixel, ...turn.at) < NEAR) return void (this.hold = { is: 'turn', of: turn.of })
    const { thing, area, corner } = this.hit(pixel)
    if (corner !== null) return void (this.hold = { is: 'corner', of: map.areas.get(area!)!, corner })
    if (thing === null && area === null) {
      const before = isMore ? this.chosen : { things: [], areas: [] }
      this.choose(before)
      return void (this.hold = { is: 'box', from: [pixel.x, pixel.y], to: [pixel.x, pixel.y], with: before })
    }
    const { things, areas } = this.chosen, isIn = thing !== null ? things.includes(thing) : areas.includes(area!)
    if (isMore) {
      const turned = (list: number[], id: number | null): number[] => (id === null ? list : isIn ? list.filter(one => one !== id) : [...list, id])
      return this.choose({ things: turned(things, thing), areas: turned(areas, area) })
    }
    const one: Chosen = thing !== null ? { things: this.withJoined([thing]), areas: [] } : { things: [], areas: [area!] }
    if (!isIn) this.choose(one)
    this.hold = { is: 'move', from: at, things: this.chosen.things.map(id => map.things.get(id)!), areas: this.chosen.areas.map(id => map.areas.get(id)!), hasMoved: false, one }
  }

  private pull(pixel: ICoord2D, at: Spot, spot: Coord3D): void {
    const hold = this.hold!, map = this.doc!.map
    const isFar = Math.hypot(pixel.x - this.from.x, pixel.y - this.from.y) >= PULL
    if (hold.is === 'pan') {
      // The place that he has taken hold of stays under the mouse.
      const now = new Coord3D(), { x, y } = this.looksAt
      this.view.screenToWorldAtZ(pixel, now, hold.at.z)
      this.view.lookAt(new Coord3D(x + hold.at.x - now.x, y + hold.at.y - now.y, 0))
    } else if (hold.is === 'move') {
      hold.hasMoved ||= isFar
      if (!hold.hasMoved) return
      const [dx, dy] = [at[0] - hold.from[0], at[1] - hold.from[1]]
      for (const thing of hold.things) this.lie({ ...thing, x: thing.x + dx, y: thing.y + dy })
      for (const area of hold.areas) this.grow({ ...area, points: area.points.map(({ x, y, z }) => ({ x: Math.round(x + dx), y: Math.round(y + dy), z })) })
      this.refreshLive()
    } else if (hold.is === 'turn') {
      const { x, y } = hold.of
      this.lie({ ...hold.of, angle: Math.atan2(at[1] - y, at[0] - x) })
      this.refreshLive()
    } else if (hold.is === 'corner') {
      const area = hold.of
      this.grow({ ...area, points: area.points.map((point, i) => (i === hold.corner ? { x: Math.round(at[0]), y: Math.round(at[1]), z: point.z } : point)) })
      this.refreshLive()
    } else if (hold.is === 'put') {
      if (isFar) hold.thing = { ...hold.thing, angle: Math.atan2(at[1] - hold.thing.y, at[0] - hold.thing.x) }
      if (this.ghost) this.stand(this.ghost, hold.thing)
    } else {
      hold.to = [pixel.x, pixel.y]
      const [left, right] = [Math.min(hold.from[0], pixel.x), Math.max(hold.from[0], pixel.x)], [top, bottom] = [Math.min(hold.from[1], pixel.y), Math.max(hold.from[1], pixel.y)]
      const isInside = (x: number, y: number): boolean => { const at = this.seen(x, y); return at !== null && at[0] >= left && at[0] <= right && at[1] >= top && at[1] <= bottom }
      const things = [...map.things.values()].filter(thing => isInside(thing.x, thing.y) && (this.shows.ways || !isWayPoint(thing))).map(({ id }) => id)
      this.chosen = { things: [...new Set([...hold.with.things, ...things])], areas: hold.with.areas }
    }
  }
  /** Shown already, and not told to anybody: the document has it as it was until the button is let go. */
  private readonly moved = new Map<number, Thing>()
  private readonly grown = new Map<number, Area>()
  private lie(thing: Thing): void {
    this.moved.set(thing.id, thing)
    const object = this.made.get(thing.id)
    if (object) this.stand(object, thing)
  }
  private grow(area: Area): void { this.grown.set(area.id, area) }
  /** A thing or an area as the picture shows it at this moment */
  nowOf(thing: Thing): Thing { return this.moved.get(thing.id) ?? thing }
  nowOfArea(area: Area): Area { return this.grown.get(area.id) ?? area }
  /** Trees, props, roads and water are only made anew when the button is let go. Their marks go along. */
  private refreshLive(): void { this.tell({ is: 'at', x: this.at[0], y: this.at[1], height: 0 }) }

  private release(): void {
    const hold = this.hold
    this.hold = null
    if (!hold || hold.is === 'pan') return
    const doc = this.doc!
    if (hold.is === 'put') return this.do(`Put ${this.kindOf(hold.thing)?.getDisplayName() || hold.thing.name}`, [{ in: 'things', was: null, is: hold.thing }])
    if (hold.is === 'box') return this.choose(this.chosen)
    if (hold.is === 'move' && !hold.hasMoved) return this.choose(hold.one) // A click on one of several
    const changes: Change[] = [
      ...[...this.moved.values()].map((is): Change => ({ in: 'things', was: doc.map.things.get(is.id)!, is })),
      ...[...this.grown.values()].map((is): Change => ({ in: 'areas', was: doc.map.areas.get(is.id)!, is })),
    ]
    this.moved.clear()
    this.grown.clear()
    this.do(hold.is === 'turn' ? 'Turn' : hold.is === 'corner' ? 'Move a corner' : changes.length === 1 ? 'Move' : `Move ${changes.length}`, changes)
  }
  /** One step of undo, and the page hears of it. */
  private do(name: string, changes: readonly Change[]): void {
    if (changes.length === 0) return
    this.doc!.do(name, changes, 'stage')
    this.show(changes)
    this.tell({ is: 'deed', deed: { name, changes } })
  }
  private choose(chosen: Chosen): void {
    this.chosen = chosen
    this.tell({ is: 'chosen', chosen })
  }

  // ---- Ways and areas

  private stepWay(pixel: ICoord2D, at: Spot): void {
    const doc = this.doc!, { map } = doc, { thing } = this.hit(pixel), old = thing === null ? null : map.things.get(thing)!, changes: Change[] = []
    const number = old && isWayPoint(old) ? Number(old.props.waypointID) : nextWayPoint(map)
    if (!old || !isWayPoint(old)) {
      const props: Props = { waypointID: number, waypointName: freeName(placeNames(map), 'Point 1'), originalOwner: 'team' }
      changes.push({ in: 'things', was: null, is: { id: doc.newId(), name: '*Waypoints/Waypoint', x: at[0], y: at[1], z: 0, angle: 0, flags: 0, props } })
    }
    const from = this.wayFrom
    if (from !== null && from !== number && ![...map.links.values()].some(link => link.from === from && link.to === number)) changes.push({ in: 'links', was: null, is: { id: doc.newId(), from, to: number } })
    this.do(from === null ? 'Way point' : 'Way', changes)
    this.wayFrom = number
  }
  private finishArea(): void {
    const { tool, corners } = this
    this.corners = []
    if (tool.is !== 'area' || corners.length < 3) return
    const doc = this.doc!, name = freeName(placeNames(doc.map), tool.isWater ? 'Water 1' : 'Area 1'), id = doc.newId()
    const area: Area = { id, name, layer: '', number: nextArea(doc.map), isWater: tool.isWater, isRiver: false, riverStart: 0, points: corners.map(([x, y]) => ({ x, y, z: tool.isWater ? tool.level : 0 })) }
    this.do(tool.isWater ? 'Water' : 'Area', [{ in: 'areas', was: null, is: area }])
    this.choose({ things: [], areas: [id] })
  }
  private leave(): void {
    this.corners = []
    this.wayFrom = null
    this.hold = null
    if (this.moved.size + this.grown.size > 0) {
      for (const id of this.moved.keys()) {
        const object = this.made.get(id), thing = this.doc!.map.things.get(id)
        if (object && thing) this.stand(object, thing)
      }
      this.moved.clear()
      this.grown.clear()
    }
  }
  private take(tool: Tool): void {
    this.leave()
    this.tool = tool
    if (this.ghost) this.drop(this.ghost)
    this.ghost = null
    if (tool.is !== 'put' || !this.doc || this.isPlaying) return
    const kind = G.TheThingFactory!.findTemplate(tool.name, false)
    if (!kind || this.sortOf(kind) !== 'object') return
    this.ghost = this.build(kind, typeof tool.props.originalOwner === 'string' ? tool.props.originalOwner : '')
    if (this.ghost) this.stand(this.ghost, { x: this.at[0], y: this.at[1], z: 0, angle: 0 })
  }

  // ---- The camera

  private zoom(notches: number): void {
    if (this.doc && !this.isPlaying) this.view.setZoom(Math.min(6, Math.max(0.15, this.view.getZoom() * 0.9 ** notches)))
  }
  /** Once for each picture, before it is drawn */
  private drift(): void {
    const { x, y, turn } = this.scroll, now = performance.now(), passed = Math.min(0.1, (now - this.drifted) / 1000)
    this.drifted = now
    if (turn !== 0) this.view.setAngle(this.view.getAngle() + turn * passed * 1.5)
    if (x === 0 && y === 0) return
    const angle = this.view.getAngle(), far = 700 * this.view.getZoom() * passed, at = this.looksAt
    this.view.lookAt(new Coord3D(at.x + (x * Math.cos(angle) - y * Math.sin(angle)) * far, at.y + (x * Math.sin(angle) + y * Math.cos(angle)) * far, 0))
  }
  private drifted = 0

  // ---- The mission, and back

  private play(map: MapData, isFromHere: boolean): void {
    this.camera = this.where()
    this.clear()
    this.isPlaying = true
    this.wasInGame = false
    this.free(false)
    this.logic.use(true)
    this.lay(map, this.beside)
    G.TheCampaignManager?.setCampaign('')
    G.TheWritableGlobalData!.m_pendingFile = pathOfMap()
    this.fromHere = isFromHere ? this.camera : null
    const message = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_NEW_GAME)
    message.appendIntegerArgument(GAME_SINGLE_PLAYER)
    message.appendIntegerArgument(GameDifficulty.DIFFICULTY_NORMAL)
    message.appendIntegerArgument(0)
    if (!RTS.GENERALS) message.appendIntegerArgument(G.TheWritableGlobalData!.m_framesPerSecondLimit)
    InitRandom(0)
    this.tell({ is: 'playing' })
  }
  private fromHere: Camera | null = null
  private end(): void {
    if (!this.isPlaying || !this.doc) return
    const logic = G.TheGameLogic!
    if (logic.isInGame()) logic.clearGameData(false)
    G.TheShell!.hideShell()
    this.open(this.doc.map, this.beside, this.camera)
    this.isBack = true
  }
  /** Behind each round of the engine */
  passed(): void {
    if (!this.doc) return
    if (!this.isPlaying) {
      if (this.unseen > 0 && --this.unseen === 0) this.tell({ is: this.isBack ? 'over' : 'open' })
      return this.drift()
    }
    const logic = G.TheGameLogic!, isIn = logic.isInGame() && !logic.isInShellGame()
    if (isIn && !logic.isLoadingMap() && this.fromHere && logic.getFrame() > 0) {
      this.place(this.fromHere)
      this.fromHere = null
    }
    if (this.wasInGame && !isIn) return this.end()
    this.wasInGame = isIn
  }
  /** Both ends of a road, for the marks */
  otherEnd(thing: Thing): Thing | null { return otherEnd(this.doc!.map, thing) }
  /** Where the box is that he pulls up around things */
  get mouse(): Spot { return [this.pointer.x, this.pointer.y] }
}
const world = new Coord3D(), screen = new ICoord2D(0, 0), corner = new ICoord3D()

/** How far a point is from a line between two others */
function toLine([x, y]: Spot, [ax, ay]: Spot, [bx, by]: Spot): number {
  const [dx, dy] = [bx - ax, by - ay], long = dx * dx + dy * dy, part = long === 0 ? 0 : Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / long))
  return Math.hypot(x - ax - part * dx, y - ay - part * dy)
}
