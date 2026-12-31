/*
**	Command & Conquer Generals Zero Hour(tm)
**	Copyright 2025 Electronic Arts Inc.
**
**	This program is free software: you can redistribute it and/or modify
**	it under the terms of the GNU General Public License as published by
**	the Free Software Foundation, either version 3 of the License, or
**	(at your option) any later version.
**
**	This program is distributed in the hope that it will be useful,
**	but WITHOUT ANY WARRANTY; without even the implied warranty of
**	MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
**	GNU General Public License for more details.
**
**	You should have received a copy of the GNU General Public License
**	along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/

// Translated to TypeScript and changed: Radar.h, Radar.cpp.

import { AudioEventRTS, CellShroudStatus, Coord2D, Coord3D, EvaMessage, G, GameGetColorComponents, GameMakeColor, GameWindow, ICoord2D, INT_TO_REAL, KindOfType, LOGICFRAMES_PER_SECOND, NAMEKEY, Object, ObjectID, Player, RADAR_CELL_HEIGHT, RADAR_CELL_WIDTH, REAL_TO_INT, REAL_TO_UNSIGNEDINT, RGBAColorInt, RadarEventType, RadarPriorityType, Radar_MAX_RADAR_EVENTS, type Ref, Region3D, Relationship, Snapshot, StealthLookType, SubsystemInterface, TerrainLogic, Xfer, XferMode, XferType, mixin, ref, refTo } from './all.ts'

const fround = Math.fround

const RADAR_QUEUE_TERRAIN_REFRESH_DELAY = fround(LOGICFRAMES_PER_SECOND * 3)

/** The sounds that Radar.cpp keeps in static variables of its functions. Each is copied when it is first needed. */
export const RadarFile = {
  structureAttackSound: null as AudioEventRTS | null,
  underAttackSound: null as AudioEventRTS | null,
  infiltrationWarningSound: null as AudioEventRTS | null,
}

/** Radar objects are objects that are on the radar, go figure :) */
export class RadarObject extends Snapshot {
  m_object: Object | null = null
  m_next: RadarObject | null = null
  /** color to draw for this object on the radar */
  m_color: number = GameMakeColor(255, 255, 255, 255)

  setColor(c: number): void { this.m_color = c }
  getColor(): number { return this.m_color }

  friend_setObject(obj: Object | null): void { this.m_object = obj }
  friend_getObject(): Object | null { return this.m_object }

  friend_setNext(next: RadarObject | null): void { this.m_next = next }
  friend_getNext(): RadarObject | null { return this.m_next }

  isTemporarilyHidden(): boolean {
    const draw = this.m_object!.getDrawable()
    // An object without a drawable is a repair of the reference.
    if (draw === null || draw.getStealthLook() === StealthLookType.STEALTHLOOK_INVISIBLE || draw.isDrawableEffectivelyHidden()) return true

    return false
  }

  override crc(_xfer: Xfer): void {}

  /**
   * Version Info:
   * 1: Initial version
   */
  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // object id
    const objectID = ref<number>(this.m_object ? this.m_object.getID() : ObjectID.INVALID_ID)
    xfer.xferObjectID(objectID)
    if (xfer.getXferMode() === XferMode.XFER_LOAD) {
      // find the object and save
      this.m_object = G.TheGameLogic!.findObjectByID(objectID.value)
      if (this.m_object === null) throw new Error('SC_INVALID_DATA')

      // tell the object we now have some radar data
      this.m_object.friend_setRadarData(this)
    }

    // color
    xfer.xferColor(refTo(this, 'm_color'))
  }

  override loadPostProcess(): void {}
}

export class Radar_RadarEvent {
  type: RadarEventType = RadarEventType.RADAR_EVENT_INVALID
  /** TRUE when event is "active", otherwise it's just historical information in the event array to look through */
  active = false
  createFrame = 0
  dieFrame = 0
  /** start fading out on this frame */
  fadeFrame = 0
  color1 = new RGBAColorInt()
  color2 = new RGBAColorInt()
  worldLoc = new Coord3D()
  radarLoc = new ICoord2D()
  /** TRUE when we have played the radar sound for this */
  soundPlayed = false
}

const waterZ = ref(0)
const terrainZ = ref(0)

export interface Radar extends SubsystemInterface {}
export abstract class Radar extends Snapshot implements SubsystemInterface {
  m_name = ''
  /** true when radar is not visible */
  m_radarHidden = false
  /** true when radar is forced to be on */
  m_radarForceOn = false
  m_objectList: RadarObject | null = null
  /** list of objects for the local player, sorted in exactly the same priority as the regular object list for all other objects */
  m_localObjectList: RadarObject | null = null

  /** average Z for terrain samples */
  m_terrainAverageZ = 0
  /** average Z for water samples */
  m_waterAverageZ = 0

  /** The whole map is sampled at these intervals, so that it fits into RADAR_CELL_WIDTH times RADAR_CELL_HEIGHT. */
  m_xSample = 0
  m_ySample = 0

  m_event: Radar_RadarEvent[] = Array.from({ length: Radar_MAX_RADAR_EVENTS }, () => new Radar_RadarEvent())
  /** index into m_event for where to store the next event */
  m_nextFreeRadarEvent = 0
  /** index of the most recent radar event */
  m_lastRadarEvent = 0

  /** window we display the radar in */
  m_radarWindow: GameWindow | null = null

  /** extents of the current map */
  m_mapExtent = new Region3D()

  /** frame we requested the last terrain refresh on */
  m_queueTerrainRefreshFrame = 0

  constructor() {
    super()
    if (G.TheSubsystemList) G.TheSubsystemList.addSubsystem(this) // SubsystemInterface::SubsystemInterface

    // clear the radar events
    this.clearAllEvents()
  }

  override destroy(): void {
    // delete list resources
    this.deleteListResources()

    SubsystemInterface.prototype.destroy.call(this)
    super.destroy()
  }

  init(): void {}

  isRadarWindow(window: GameWindow | null): boolean { return this.m_radarWindow === window && this.m_radarWindow !== null }

  hide(hide: boolean): void { this.m_radarHidden = hide }
  isRadarHidden(): boolean { return this.m_radarHidden }

  /** force the radar to be on, regardless of player situation */
  forceOn(force: boolean): void { this.m_radarForceOn = force }
  isRadarForced(): boolean { return this.m_radarForceOn }

  /** draw the radar */
  abstract draw_Int_Int_Int_Int(pixelX: number, pixelY: number, width: number, height: number): void

  /** empty the entire shroud */
  abstract clearShroud(): void

  /** set the shroud level at shroud cell x,y */
  abstract setShroudLevel(x: number, y: number, setting: CellShroudStatus): void

  getTerrainAverageZ(): number { return this.m_terrainAverageZ }
  getWaterAverageZ(): number { return this.m_waterAverageZ }
  getObjectList(): RadarObject | null { return this.m_objectList }
  getLocalObjectList(): RadarObject | null { return this.m_localObjectList }

  /** Delete list resources used by the radar */
  deleteListResources(): void {
    let nextObject: RadarObject | null

    // delete entries from the local object list
    while (this.m_localObjectList) {
      nextObject = this.m_localObjectList.friend_getNext()

      // remove radar data from object
      this.m_localObjectList.friend_getObject()!.friend_setRadarData(null)

      // delete the head of the list
      this.m_localObjectList.destroy()

      this.m_localObjectList = nextObject
    }

    // delete entries from the regular object list
    while (this.m_objectList) {
      nextObject = this.m_objectList.friend_getNext()

      // remove radar data from object
      this.m_objectList.friend_getObject()!.friend_setRadarData(null)

      // delete the head of the list
      this.m_objectList.destroy()

      this.m_objectList = nextObject
    }
  }

  clearAllEvents(): void {
    // set next free index to the first one
    this.m_nextFreeRadarEvent = 0
    this.m_lastRadarEvent = -1

    // zero out all data. The C++ leaves out alpha.
    for (let i = 0; i < Radar_MAX_RADAR_EVENTS; ++i) {
      const event = this.m_event[i]!
      event.type = RadarEventType.RADAR_EVENT_INVALID
      event.active = false
      event.createFrame = 0
      event.dieFrame = 0
      event.fadeFrame = 0
      event.color1.red = 0
      event.color1.green = 0
      event.color1.blue = 0
      event.color2.red = 0
      event.color2.green = 0
      event.color2.blue = 0
      event.worldLoc.x = 0
      event.worldLoc.y = 0
      event.worldLoc.z = 0
      event.radarLoc.x = 0
      event.radarLoc.y = 0
      event.soundPlayed = false
    }
  }

  /** Reset radar data */
  reset(): void {
    // delete list resources
    this.deleteListResources()

    // clear all events
    this.clearAllEvents()

    // stop forcing the radar on
    this.m_radarForceOn = false
  }

  /** Radar per frame update */
  update(): void {
    const thisFrame = G.TheGameLogic!.getFrame()

    //
    // traverse the radar event list, if an event has a creationFrame it means that it
    // exists ... check to see if it's time for that event to die and if so, just clear
    // out the active status
    //
    for (let i = 0; i < Radar_MAX_RADAR_EVENTS; i++) {
      const event = this.m_event[i]!
      if (event.active && event.createFrame && thisFrame > event.dieFrame) event.active = false
    }

    // see if we should refresh the terrain
    if (this.m_queueTerrainRefreshFrame !== 0 && fround((G.TheGameLogic!.getFrame() - this.m_queueTerrainRefreshFrame) >>> 0) > RADAR_QUEUE_TERRAIN_REFRESH_DELAY) {
      // refresh the terrain
      this.refreshTerrain(G.TheTerrainLogic)
    }
  }

  /** Reset the radar for the new map data being given to it */
  newMap(terrain: TerrainLogic | null): void {
    // keep a pointer for our radar window
    const id = NAMEKEY('ControlBar.wnd:LeftHUD')
    this.m_radarWindow = G.TheWindowManager!.winGetWindowFromId(null, id)

    // reset all the data in the radar
    this.reset()

    // get the extents of the new map
    terrain!.getExtent(this.m_mapExtent)

    // we will sample at these intervals across the map
    this.m_xSample = fround(this.m_mapExtent.width() / RADAR_CELL_WIDTH)
    this.m_ySample = fround(this.m_mapExtent.height() / RADAR_CELL_HEIGHT)

    // find the "middle" height for the terrain (most used value) and water table
    let terrainSamples = 0
    let waterSamples = 0

    this.m_terrainAverageZ = 0
    this.m_waterAverageZ = 0
    let worldPointX: number

    // since we're averaging let's skip every second sample...
    let worldPointY = 0
    for (let y = 0; y < RADAR_CELL_HEIGHT; y += 2, worldPointY = fround(worldPointY + 2.0 * this.m_ySample)) {
      worldPointX = 0
      for (let x = 0; x < RADAR_CELL_WIDTH; x += 2, worldPointX = fround(worldPointX + 2.0 * this.m_xSample)) {
        terrainZ.value = 0
        waterZ.value = 0
        if (terrain!.isUnderwater(worldPointX, worldPointY, waterZ, terrainZ)) {
          this.m_waterAverageZ = fround(this.m_waterAverageZ + terrainZ.value)
          waterSamples++
        } else {
          this.m_terrainAverageZ = fround(this.m_terrainAverageZ + terrainZ.value)
          terrainSamples++
        }
      }
    }

    // avoid divide by zeros
    if (terrainSamples === 0) terrainSamples = 1
    if (waterSamples === 0) waterSamples = 1

    // compute averages
    this.m_terrainAverageZ = fround(this.m_terrainAverageZ / INT_TO_REAL(terrainSamples))
    this.m_waterAverageZ = fround(this.m_waterAverageZ / INT_TO_REAL(waterSamples))
  }

  /**
   * Add an object to the radar list.  The object will be sorted in the list to be grouped
   * using it's radar priority
   */
  addObject(obj: Object | null): void {
    // get the radar priority for this object
    const newPriority = obj!.getRadarPriority()
    if (!this.isPriorityVisible(newPriority)) return

    // allocate a new object
    const newObj = new RadarObject()

    // set the object data
    newObj.friend_setObject(obj)

    // set color for this object on the radar
    let player = obj!.getControllingPlayer()
    let useIndicatorColor = true

    if (obj!.isKindOf(KindOfType.KINDOF_DISGUISER)) {
      //Because we have support for disguised units pretending to be units from another
      //team, we need to intercept it here and make sure it's rendered appropriately
      //based on which client is rendering it.
      const update = obj!.getStealth()
      if (update) {
        if (update.isDisguised()) {
          const clientPlayer = G.ThePlayerList!.getLocalPlayer()!
          const disguisedPlayer = G.ThePlayerList!.getNthPlayer(update.getDisguisedPlayerIndex())
          if (player!.getRelationship(clientPlayer.getDefaultTeam()) !== Relationship.ALLIES && clientPlayer.isPlayerActive()) {
            //Neutrals and enemies will see this disguised unit as the team it's disguised as.
            player = disguisedPlayer
            if (player) useIndicatorColor = false
          }
          //Otherwise, the color will show up as the team it really belongs to (already set above).
        }
      }
    }

    if (obj!.getContain()) {
      // To handle Stealth garrison, ask containers what color they are drawing with to the local player.
      // Local is okay because radar display is not synced.
      player = obj!.getContain()!.getApparentControllingPlayer(G.ThePlayerList!.getLocalPlayer())
      if (player) useIndicatorColor = false
    }

    if (useIndicatorColor || player === null) newObj.setColor(obj!.getIndicatorColor())
    else newObj.setColor(player.getPlayerColor())

    // set a chunk of radar data in the object
    obj!.friend_setRadarData(newObj)

    //
    // we will put this on either the local object list for objects that belong to the
    // local player, or on the regular object list for all other objects
    //
    const list: Ref<RadarObject | null> = obj!.isLocallyControlled() ? refTo(this, 'm_localObjectList') : refTo(this, 'm_objectList')

    // link object to master list at the head of it's priority section
    if (list.value === null) list.value = newObj // trivial case, an empty list
    else {
      let prevObject: RadarObject | null = null
      let prevPriority: RadarPriorityType = RadarPriorityType.RADAR_PRIORITY_INVALID
      let nextObject: RadarObject | null
      for (let currObject: RadarObject | null = list.value; currObject; currObject = nextObject) {
        // get the next object
        nextObject = currObject.friend_getNext()

        // get the priority of this entry in the list (currPriority)
        const currPriority = currObject.friend_getObject()!.getRadarPriority()

        //
        // if there is no previous object, or the previous priority is less than the
        // our new priority, and the current object in the list has a priority
        // higher than our equal to our own we need to be inserted here
        //
        if ((prevObject === null || prevPriority < newPriority) && currPriority >= newPriority) {
          // insert into the list just ahead of currObject
          if (prevObject) {
            // the new entry next points to what the previous one used to point to
            newObj.friend_setNext(prevObject.friend_getNext())

            // the previous one next now points to the new entry
            prevObject.friend_setNext(newObj)
          } else {
            // the new object next points to the current object
            newObj.friend_setNext(currObject)

            // new list head is now newObj
            list.value = newObj
          }

          break
        } else if (nextObject === null) {
          // at the end of the list, put object here
          currObject.friend_setNext(newObj)
        }

        // our current object is now the previous object
        prevObject = currObject
        prevPriority = currPriority
      }
    }
  }

  /** Try to delete an object from a specific list */
  deleteFromList(obj: Object | null, list: Ref<RadarObject | null>): boolean {
    let prevObject: RadarObject | null = null

    // find the object in list
    for (let radarObject = list.value; radarObject; radarObject = radarObject.friend_getNext()) {
      if (radarObject.friend_getObject() === obj) {
        // unlink the object from list
        if (prevObject === null) list.value = radarObject.friend_getNext() // removing head of list
        else prevObject.friend_setNext(radarObject.friend_getNext())

        // set the object radar data to NULL
        obj!.friend_setRadarData(null)

        // delete the object instance
        radarObject.destroy()

        // all done, object found and deleted
        return true
      }

      // save this object as previous one encountered in the list
      prevObject = radarObject
    }

    // object was not found in this list
    return false
  }

  /** Remove an object from the radar, the object may reside in any list */
  removeObject(obj: Object | null): void {
    // sanity
    if (obj!.friend_getRadarData() === null) return

    if (this.deleteFromList(obj, refTo(this, 'm_localObjectList'))) return
    else if (this.deleteFromList(obj, refTo(this, 'm_objectList'))) return
  }

  /**
   * Translate a 2D spot on the radar (from (0,0) to (RADAR_CELL_WIDTH,RADAR_CELL_HEIGHT)
   * to a 3D spot in the world. Does not determine Z value!
   * Return TRUE if the radar points translates to a valid world position
   * Return FALSE if the radar point is not a valid world position
   */
  radarToWorld2D(radar: ICoord2D | null, world: Coord3D | null): boolean {
    // sanity
    if (radar === null || world === null) return false

    // get the coords
    let x = radar.x
    let y = radar.y

    // more sanity
    if (x < 0) x = 0
    if (x >= RADAR_CELL_WIDTH) x = RADAR_CELL_WIDTH - 1
    if (y < 0) y = 0
    if (y >= RADAR_CELL_HEIGHT) y = RADAR_CELL_HEIGHT - 1

    // translate to world
    world.x = fround(x * this.m_xSample)
    world.y = fround(y * this.m_ySample)
    return true
  }

  /**
   * Translate a 2D spot on the radar (from (0,0) to (RADAR_CELL_WIDTH,RADAR_CELL_HEIGHT)
   * to a 3D spot in the world on the terrain
   * Return TRUE if the radar points translates to a valid world position
   * Return FALSE if the radar point is not a valid world position
   */
  radarToWorld(radar: ICoord2D | null, world: Coord3D | null): boolean {
    if (!this.radarToWorld2D(radar, world)) return false

    // find the terrain height here
    world!.z = G.TheTerrainLogic!.getGroundHeight(world!.x, world!.y)

    return true // valid translation
  }

  /**
   * Translate a point in the world to the 2D radar (x,y)
   * Return TRUE if the world point successfully translates to a radar point.
   * A point off the map is bound to the edge of the radar.
   */
  worldToRadar(world: Coord3D | null, radar: ICoord2D | null): boolean {
    // sanity
    if (world === null || radar === null) return false

    // convert
    radar.x = REAL_TO_INT(fround(world.x / this.m_xSample))
    radar.y = REAL_TO_INT(fround(world.y / this.m_ySample))

    // keep it in bounds
    if (radar.x < 0) radar.x = 0
    if (radar.x >= RADAR_CELL_WIDTH) radar.x = RADAR_CELL_WIDTH - 1
    if (radar.y < 0) radar.y = 0
    if (radar.y >= RADAR_CELL_HEIGHT) radar.y = RADAR_CELL_HEIGHT - 1

    return true // valid translation
  }

  /**
   * Translate an actual pixel location (relative pixel with (0,0) being the top left of
   * the radar area) to the "logical" radar coords that would cover the entire area of display
   * on the screen.  This is needed because some maps are "long" or "tall" and need a translation
   * to any radar image that has been scaled to preserve the map aspect ratio
   */
  localPixelToRadar(pixel: ICoord2D | null, radar: ICoord2D | null): boolean {
    // sanity
    if (pixel === null || radar === null) return false

    // get window size of the radar
    const size = new ICoord2D()
    this.m_radarWindow!.winGetSize(refTo(size, 'x'), refTo(size, 'y'))

    //
    // act like we're going to draw and find the aspect ratio adjusted points of the
    // terrain radar positions
    //
    const start = new ICoord2D()
    const ul = new ICoord2D()
    const lr = new ICoord2D()
    this.findDrawPositions(start.x, start.y, size.x, size.y, ul, lr)

    // get the scaled width and height
    const scaledWidth = lr.x - ul.x
    const scaledHeight = lr.y - ul.y

    // if the pixel is outsize of the adjusted radar area there are no logical coords
    if (pixel.x < ul.x || pixel.x > lr.x || pixel.y < ul.y || pixel.y > lr.y) return false

    if (scaledWidth >= scaledHeight) {
      // just normal conversion from full stretched to radar cells
      radar.x = (((pixel.x - ul.x) * RADAR_CELL_WIDTH) / scaledWidth) | 0

      // conversion for scaled Y direction in map
      radar.y = REAL_TO_INT(fround(fround(fround(pixel.y - ul.y) / INT_TO_REAL(scaledHeight)) * fround(size.y)))

      //
      // radar->y now refers to a point that was "as if" the map was square, translate to radar
      // note that y is inverted to have the radar align with the world (+x = right, -y = down)
      //
      radar.y = (((size.y - radar.y) * RADAR_CELL_HEIGHT) / size.y) | 0
    } else {
      // conversion for scaled Y direction in map
      radar.x = REAL_TO_INT(fround(fround(fround(pixel.x - ul.x) / INT_TO_REAL(scaledWidth)) * fround(size.x)))

      // radar->x now refers to a point that was "as if" the map was square, translate to radar
      radar.x = ((radar.x * RADAR_CELL_WIDTH) / size.x) | 0

      //
      // just normal conversion from full stretched to radar cells, note that y is inverted
      // to have the radar align with the world (+x = right, -y = down)
      //
      radar.y = (((size.y - pixel.y) * RADAR_CELL_HEIGHT) / size.y) | 0
    }

    return true
  }

  /**
   * Translate a screen mouse position to world coords if the screen position is within
   * the radar window and that spot in the radar corresponds to a point in the world
   */
  screenPixelToWorld(pixel: ICoord2D | null, world: Coord3D | null): boolean {
    // sanity
    if (pixel === null || world === null) return false

    // if we have no radar window can't do the conversion
    if (this.m_radarWindow === null) return false

    // translate pixel coords to local pixel coords relative to the radar window
    const localPixel = new ICoord2D()
    const screenPos = new ICoord2D()
    this.m_radarWindow.winGetScreenPosition(refTo(screenPos, 'x'), refTo(screenPos, 'y'))
    localPixel.x = pixel.x - screenPos.x
    localPixel.y = pixel.y - screenPos.y

    // translate local pixel to radar
    const radar = new ICoord2D()
    if (!this.localPixelToRadar(localPixel, radar)) return false

    // translate radar to world
    return this.radarToWorld(radar, world)
  }

  /**
   * Given the pixel coordinates, see if there is an object that is exactly in this
   * spot represented on the radar
   */
  objectUnderRadarPixel(pixel: ICoord2D | null): Object | null {
    // sanity
    if (pixel === null) return null

    // convert pixel location to radar logical radar location
    const radar = new ICoord2D()
    if (!this.localPixelToRadar(pixel, radar)) return null

    //
    // scan the objects on the radar list and return any object that maps its world location
    // to the radar location
    //

    // search the local object list
    let obj = this.searchListForRadarLocationMatch(this.m_localObjectList, radar)

    // search all other objects if not found
    if (obj === null) obj = this.searchListForRadarLocationMatch(this.m_objectList, radar)

    // return the object found (if any)
    return obj
  }

  /** Search the object list for an object that maps to the given logical radar coords */
  searchListForRadarLocationMatch(listHead: RadarObject | null, radarMatch: ICoord2D | null): Object | null {
    // sanity
    if (listHead === null || radarMatch === null) return null

    // scan the list
    const radar = new ICoord2D()
    for (let radarObject: RadarObject | null = listHead; radarObject; radarObject = radarObject.friend_getNext()) {
      // get object
      const obj = radarObject.friend_getObject()

      // sanity
      if (obj === null) continue

      // convert object position to logical radar
      this.worldToRadar(obj.getPosition(), radar)

      // see if this matches our match radar location
      if (radar.x >= radarMatch.x - 1 && radar.x <= radarMatch.x + 1 && radar.y >= radarMatch.y - 1 && radar.y <= radarMatch.y + 1) return obj
    }

    // no match found
    return null
  }

  /**
   * Given the RELATIVE SCREEN start X and Y, the width and height of the area to draw the whole
   * radar in, compute what the upper left (ul) and lower right (lr) local coordinates are
   * that represent the actual terrain image part of the radar that will preserve the
   * aspect ratio of the map
   */
  findDrawPositions(startX: number, startY: number, width: number, height: number, ul: ICoord2D | null, lr: ICoord2D | null): void {
    const radar = new Coord2D()
    const ratioWidth = fround(this.m_mapExtent.width() / fround(width))
    const ratioHeight = fround(this.m_mapExtent.height() / fround(height))

    if (ratioWidth >= ratioHeight) {
      radar.x = fround(this.m_mapExtent.width() / ratioWidth)
      radar.y = fround(this.m_mapExtent.height() / ratioWidth)
      ul!.x = 0
      ul!.y = REAL_TO_INT(fround(fround(fround(height) - radar.y) / 2))
      lr!.x = REAL_TO_INT(radar.x)
      lr!.y = height - ul!.y
    } else {
      radar.x = fround(this.m_mapExtent.width() / ratioHeight)
      radar.y = fround(this.m_mapExtent.height() / ratioHeight)
      ul!.x = REAL_TO_INT(fround(fround(fround(width) - radar.x) / 2))
      ul!.y = 0
      lr!.x = width - ul!.x
      lr!.y = REAL_TO_INT(radar.y)
    }

    // make them pixel positions
    ul!.x += startX
    ul!.y += startY
    lr!.x += startX
    lr!.y += startY
  }

  /** Create a new radar event */
  createEvent(world: Coord3D | null, type: RadarEventType, secondsToLive: number = 4): void {
    // sanity
    if (world === null) return

    // lookup the colors we are to used based on the event
    let i = 0
    for (; radarColorLookupTable[i]!.event !== RadarEventType.RADAR_EVENT_INVALID; ++i) {
      if (radarColorLookupTable[i]!.event === type) break
    }

    // check for no match found in color table
    if (radarColorLookupTable[i]!.event === RadarEventType.RADAR_EVENT_INVALID) {
      this.internalCreateEvent(world, type, secondsToLive, defaultColor, defaultColor)
      return
    }

    // call the internal method to create the event with these colors
    this.internalCreateEvent(world, type, secondsToLive, radarColorLookupTable[i]!.color1, radarColorLookupTable[i]!.color2)
  }

  /** Create radar event using a specific colors from the player */
  createPlayerEvent(player: Player | null, world: Coord3D | null, type: RadarEventType, secondsToLive: number = 4): void {
    // sanity
    if (player === null || world === null) return

    // figure out the two colors we should use
    const color = [new RGBAColorInt(), new RGBAColorInt()] as const

    // color 1
    const c = player.getPlayerColor()
    GameGetColorComponents(c, refTo(color[0], 'red'), refTo(color[0], 'green'), refTo(color[0], 'blue'), refTo(color[0], 'alpha'))

    // the second will be a darker color 1. The C++ also looks for values below 0, which an UnsignedInt never has.
    const darkScale = 0.75
    color[1].set(color[0])
    color[1].red -= REAL_TO_INT(fround(color[0].red * darkScale))
    color[1].green -= REAL_TO_INT(fround(color[0].green * darkScale))
    color[1].blue -= REAL_TO_INT(fround(color[0].blue * darkScale))

    // create the events using these colors
    this.internalCreateEvent(world, type, secondsToLive, color[0], color[1])
  }

  /** Create a new radar event with specific colors */
  internalCreateEvent(world: Coord3D | null, type: RadarEventType, secondsToLive: number, color1: RGBAColorInt | null, color2: RGBAColorInt | null): void {
    /** this many seconds before we hit the die frame we start to fade away */
    const secondsBeforeDieToFade = 0.5

    // sanity
    if (world === null || color1 === null || color2 === null) return

    // translate the world coord to radar coords
    const radar = new ICoord2D()
    this.worldToRadar(world, radar)

    // add to the list of radar events
    const event = this.m_event[this.m_nextFreeRadarEvent]!
    event.type = type
    event.active = true
    event.createFrame = G.TheGameLogic!.getFrame()
    event.dieFrame = REAL_TO_UNSIGNEDINT(fround(fround(G.TheGameLogic!.getFrame()) + fround(LOGICFRAMES_PER_SECOND * secondsToLive)))
    event.fadeFrame = REAL_TO_UNSIGNEDINT(fround(fround(event.dieFrame) - fround(LOGICFRAMES_PER_SECOND * secondsBeforeDieToFade)))
    event.color1.set(color1)
    event.color2.set(color2)
    event.worldLoc.set(world)
    event.radarLoc.set(radar)
    event.soundPlayed = false

    // record the index of this, our "last" radar event.
    if (type !== RadarEventType.RADAR_EVENT_BEACON_PULSE) this.m_lastRadarEvent = this.m_nextFreeRadarEvent

    //
    // increment the next radar event index, wrapping to the beginning.  If we ever have so many
    // events that they fill up the buffer the oldest ones will just drop off, eh ... should be fine.
    //
    this.m_nextFreeRadarEvent++
    if (this.m_nextFreeRadarEvent >= Radar_MAX_RADAR_EVENTS) this.m_nextFreeRadarEvent = 0
  }

  /**
   * Get the last event position, if any.
   * Returns TRUE if event was found
   * Returns FALSE if there is no "last event"
   */
  getLastEventLoc(eventPos: Coord3D | null): boolean {
    // if we have an index for the last event, one was present
    if (this.m_lastRadarEvent !== -1) {
      if (eventPos) eventPos.set(this.m_event[this.m_lastRadarEvent]!.worldLoc)
      return true
    }

    return false // no last event
  }

  /**
   * Try to create a radar event for "we're under attack".  This will be called every time
   * actual damage is dealt to an object that the player owns that shows up on the radar.
   * We don't want to create under attack events every time we are damaged and we also want
   * to limit them based on time and local area of other recent attack events
   */
  tryUnderAttackEvent(obj: Object | null): void {
    // sanity
    if (obj === null) return

    // try to create the event
    const eventCreated = this.tryEvent(RadarEventType.RADAR_EVENT_UNDER_ATTACK, obj.getPosition())

    // if event created, do some more feedback
    if (eventCreated) {
      G.TheControlBar!.triggerRadarAttackGlow()
      //
      // UI feedback for being under attack (note that we display these messages and audio
      // queues even if we don't have a radar)
      //
      const player = G.ThePlayerList!.getLocalPlayer()!

      // create a message for the attack event
      if (obj.isKindOf(KindOfType.KINDOF_INFANTRY) || obj.isKindOf(KindOfType.KINDOF_VEHICLE)) {
        const unitAttackSound = new AudioEventRTS()
        if (obj.isKindOf(KindOfType.KINDOF_HARVESTER)) {
          // display special message
          G.TheInGameUI!.message_AsciiString('RADAR:HarvesterUnderAttack')

          // play special audio event
          unitAttackSound.set(G.TheAudio!.getMiscAudio()!.m_radarHarvesterUnderAttackSound)
        } else {
          // display message
          G.TheInGameUI!.message_AsciiString('RADAR:UnitUnderAttack')

          // play audio event
          unitAttackSound.set(G.TheAudio!.getMiscAudio()!.m_radarStructureUnderAttackSound)
        }
        unitAttackSound.setPlayerIndex(player.getPlayerIndex())
        G.TheAudio!.addAudioEvent(unitAttackSound)
      } else if (obj.isKindOf(KindOfType.KINDOF_STRUCTURE) && obj.isKindOf(KindOfType.KINDOF_MP_COUNT_FOR_VICTORY)) {
        // play EVA. If its our object, play Base under attack.
        if (obj.getControllingPlayer()!.isLocalPlayer()) G.TheEva!.setShouldPlay(EvaMessage.EVA_BaseUnderAttack)
        else if (G.ThePlayerList!.getLocalPlayer()!.getRelationship(obj.getTeam()) === Relationship.ALLIES) G.TheEva!.setShouldPlay(EvaMessage.EVA_AllyUnderAttack)

        // display message
        G.TheInGameUI!.message_AsciiString('RADAR:StructureUnderAttack')

        // play audio event
        const structureAttackSound = (RadarFile.structureAttackSound ??= G.TheAudio!.getMiscAudio()!.m_radarStructureUnderAttackSound.clone())
        structureAttackSound.setPlayerIndex(player.getPlayerIndex())
        G.TheAudio!.addAudioEvent(structureAttackSound)
      } else {
        // display message
        G.TheInGameUI!.message_AsciiString('RADAR:UnderAttack')

        // play audio event
        const underAttackSound = (RadarFile.underAttackSound ??= G.TheAudio!.getMiscAudio()!.m_radarStructureUnderAttackSound.clone())
        underAttackSound.setPlayerIndex(player.getPlayerIndex())
        G.TheAudio!.addAudioEvent(underAttackSound)
      }
    }
  }

  /**
   * Try to create a radar event for "infiltration".
   * This happens whenever a unit is hijacked, defected, converted to carbomb, hacked, or
   * otherwise snuck into
   */
  tryInfiltrationEvent(obj: Object | null): void {
    //Sanity!
    if (!obj) return

    // We should only be warned against infiltrations that are taking place against us.
    if (obj.getControllingPlayer() !== G.ThePlayerList!.getLocalPlayer()) return

    // create the radar event
    this.createEvent(obj.getPosition(), RadarEventType.RADAR_EVENT_INFILTRATION)

    //
    // UI feedback for being under attack (note that we display these messages and audio
    // queues even if we don't have a radar)
    //
    const player = G.ThePlayerList!.getLocalPlayer()!

    // display message
    G.TheInGameUI!.message_AsciiString('RADAR:Infiltration')

    // play audio event
    const infiltrationWarningSound = (RadarFile.infiltrationWarningSound ??= G.TheAudio!.getMiscAudio()!.m_radarInfiltrationSound.clone())
    infiltrationWarningSound.setPlayerIndex(player.getPlayerIndex())
    G.TheAudio!.addAudioEvent(infiltrationWarningSound)
  }

  /** try to make an event, unless there was one of its type nearby a short time ago */
  tryEvent(event: RadarEventType, pos: Coord3D | null): boolean {
    // sanity
    if (event <= RadarEventType.RADAR_EVENT_INVALID || event >= RadarEventType.RADAR_EVENT_NUM_EVENTS || pos === null) return false

    // see if there was an event of this type within the given range within the given time
    const currentFrame = G.TheGameLogic!.getFrame()
    const closeEnoughDistanceSq = 250 * 250
    const framesBetweenEvents = LOGICFRAMES_PER_SECOND * 10

    //
    // see if there was any matching radar event within range of this one
    // that wasn't too long ago, if there was we won't create another and get outta here
    //
    for (let i = 0; i < Radar_MAX_RADAR_EVENTS; ++i) {
      // only pay attention to events of this type
      if (this.m_event[i]!.type === event) {
        // The distance lacks its brackets in the C++. On a map it is nearly always below 0, so an event holds off all others of its type, wherever they are.
        const { x, y } = this.m_event[i]!.worldLoc
        const distSquared = fround(fround(fround(fround(fround(x - fround(pos.x * x)) - pos.x) + y) - fround(pos.y * y)) - pos.y)

        if (distSquared <= closeEnoughDistanceSq) {
          // finally only reject making a new event of this existing one is "recent enough"
          if ((currentFrame - this.m_event[i]!.createFrame) >>> 0 < framesBetweenEvents) return false // reject it
        }
      }
    }

    // if we got here then we want to create a new event
    this.createEvent(pos, event)

    // return TRUE for successfully created event
    return true
  }

  refreshTerrain(_terrain: TerrainLogic | null): void {
    // no future queue is valid now
    this.m_queueTerrainRefreshFrame = 0
  }

  /**
   * Queue a refresh of the radar terrain, we have this so that if there is code that
   * rapidly needs to refresh the radar, it should use this so we aren't continually
   * rebuilding the radar graphic because that process is slow.  If you need to update
   * the terrain on the radar immediately use refreshTerrain()
   */
  queueTerrainRefresh(): void {
    // A refresh that was queued already is forgotten: whatever changes the terrain this quickly has to wait until it is done.
    this.m_queueTerrainRefreshFrame = G.TheGameLogic!.getFrame()
  }

  override crc(_xfer: Xfer): void {}

  /**
   * Version Info:
   * 1: Initial version
   */
  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // radar hidden
    xfer.xferBool(refTo(this, 'm_radarHidden'))

    // radar force on
    xfer.xferBool(refTo(this, 'm_radarForceOn'))

    // save our local object list
    xferRadarObjectList(xfer, refTo(this, 'm_localObjectList'))

    // save the regular object list
    xferRadarObjectList(xfer, refTo(this, 'm_objectList'))

    // save the radar event count and data
    const eventCountVerify = Radar_MAX_RADAR_EVENTS
    const eventCount = ref<number>(eventCountVerify)
    xfer.xferUnsignedShort(eventCount)
    if (eventCount.value !== eventCountVerify) throw new Error('SC_INVALID_DATA')
    for (let i = 0; i < eventCount.value; ++i) {
      const event = this.m_event[i]!
      xfer.xferUser_Ref(refTo(event, 'type'), XferType.Enum)
      xfer.xferBool(refTo(event, 'active'))
      xfer.xferUnsignedInt(refTo(event, 'createFrame'))
      xfer.xferUnsignedInt(refTo(event, 'dieFrame'))
      xfer.xferUnsignedInt(refTo(event, 'fadeFrame'))
      xfer.xferRGBAColorInt(event.color1)
      xfer.xferRGBAColorInt(event.color2)
      xfer.xferCoord3D(event.worldLoc)
      xfer.xferICoord2D(event.radarLoc)
      xfer.xferBool(refTo(event, 'soundPlayed'))
    }

    // next event index
    xfer.xferInt(refTo(this, 'm_nextFreeRadarEvent'))

    // last event index
    xfer.xferInt(refTo(this, 'm_lastRadarEvent'))
  }

  override loadPostProcess(): void {
    //
    // refresh the radar texture now that all the objects (specifically bridges) have
    // been loaded with their correct damage states from save game file
    //
    this.refreshTerrain(G.TheTerrainLogic)
  }

  /** Is the priority type passed in a "visible" one that can show up on the radar */
  isPriorityVisible(priority: RadarPriorityType): boolean {
    switch (priority) {
      case RadarPriorityType.RADAR_PRIORITY_INVALID:
      case RadarPriorityType.RADAR_PRIORITY_NOT_ON_RADAR:
        return false

      default:
        return true
    }
  }
}
mixin(Radar, SubsystemInterface)

/** Of the reference: the radar of a game without a screen. */
export class RadarDummy extends Radar {
  override draw_Int_Int_Int_Int(): void {}
  override clearShroud(): void {}
  override setShroudLevel(): void {}
}

interface RadarColorLookup {
  event: RadarEventType
  color1: RGBAColorInt
  color2: RGBAColorInt
}
const radarColorLookupTable: readonly RadarColorLookup[] = [
  { event: RadarEventType.RADAR_EVENT_CONSTRUCTION, color1: new RGBAColorInt(128, 128, 255, 255), color2: new RGBAColorInt(128, 255, 255, 255) },
  { event: RadarEventType.RADAR_EVENT_UPGRADE, color1: new RGBAColorInt(128, 0, 64, 255), color2: new RGBAColorInt(255, 185, 220, 255) },
  { event: RadarEventType.RADAR_EVENT_UNDER_ATTACK, color1: new RGBAColorInt(255, 0, 0, 255), color2: new RGBAColorInt(255, 128, 128, 255) },
  { event: RadarEventType.RADAR_EVENT_INFORMATION, color1: new RGBAColorInt(255, 255, 0, 255), color2: new RGBAColorInt(255, 255, 128, 255) },
  { event: RadarEventType.RADAR_EVENT_BEACON_PULSE, color1: new RGBAColorInt(255, 255, 0, 255), color2: new RGBAColorInt(255, 255, 128, 255) },
  { event: RadarEventType.RADAR_EVENT_INFILTRATION, color1: new RGBAColorInt(0, 255, 255, 255), color2: new RGBAColorInt(128, 255, 255, 255) },
  { event: RadarEventType.RADAR_EVENT_BATTLE_PLAN, color1: new RGBAColorInt(255, 255, 255, 255), color2: new RGBAColorInt(255, 255, 255, 255) },
  { event: RadarEventType.RADAR_EVENT_STEALTH_DISCOVERED, color1: new RGBAColorInt(0, 255, 0, 255), color2: new RGBAColorInt(0, 128, 0, 255) },
  { event: RadarEventType.RADAR_EVENT_STEALTH_NEUTRALIZED, color1: new RGBAColorInt(0, 255, 0, 255), color2: new RGBAColorInt(0, 128, 0, 255) },
  { event: RadarEventType.RADAR_EVENT_FAKE, color1: new RGBAColorInt(0, 0, 0, 0), color2: new RGBAColorInt(0, 0, 0, 0) },
  { event: RadarEventType.RADAR_EVENT_INVALID, color1: new RGBAColorInt(0, 0, 0, 0), color2: new RGBAColorInt(0, 0, 0, 0) },
]
const defaultColor = new RGBAColorInt(255, 255, 255, 255)

/**
 * Xfer a radar object list given the head pointer as a parameter
 * Version Info;
 * 1: Initial version
 */
function xferRadarObjectList(xfer: Xfer, head: Ref<RadarObject | null>): void {
  let radarObject: RadarObject | null

  // version
  const currentVersion = 1
  const version = ref<number>(currentVersion)
  xfer.xferVersion(version, currentVersion)

  // write could of objects in list
  const count = ref(0)
  for (radarObject = head.value; radarObject; radarObject = radarObject.friend_getNext()) count.value = (count.value + 1) & 0xffff
  xfer.xferUnsignedShort(count)

  // xfer the list data
  if (xfer.getXferMode() === XferMode.XFER_SAVE) {
    // save each object
    for (radarObject = head.value; radarObject; radarObject = radarObject.friend_getNext()) xfer.xferSnapshot(radarObject)
  } else {
    // the list should be empty at this point as we are loading it as a whole
    if (head.value !== null) {
      // srj sez: yeah, it SHOULD be, but a few rogue things come into existence (via their ctor) preloaded
      // with stuff (eg, "CabooseFullOfTerrorists"). we immediately destroy 'em, but they don't go away just yet.
      // so just ignore 'em if possible.
      for (radarObject = head.value; radarObject; radarObject = radarObject.friend_getNext()) {
        if (!radarObject.friend_getObject()!.isDestroyed()) throw new Error('SC_INVALID_DATA')
      }
    }

    // read each element
    for (let i = 0; i < count.value; ++i) {
      // alloate a new radar object
      radarObject = new RadarObject()

      // link to the end of the list
      if (head.value === null) head.value = radarObject
      else {
        let other: RadarObject
        for (other = head.value; other.friend_getNext() !== null; other = other.friend_getNext()!) {}

        // set the end of the list to point to the new object
        other.friend_setNext(radarObject)
      }

      // load the data
      xfer.xferSnapshot(radarObject)
    }
  }
}
