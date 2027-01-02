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

// Translated to TypeScript and changed: W3DRadar.h and W3DRadar.cpp.

import {
  AudioEventRTS, BodyDamageType, CellShroudStatus, ClipLine2D, Coord3D, Cos, DX8Wrapper, G, GameGetColorComponents, GameMakeColor, ICoord2D, INT_TO_REAL, IRegion2D, Image,
  ImageStatus, LOGICFRAMES_PER_SECOND, MIP_LEVELS_1, ObjectShroudStatus, ObjectStatusTypes, PI, RADAR_CELL_HEIGHT, RADAR_CELL_WIDTH, REAL_TO_INT, REAL_TO_UNSIGNEDBYTE, RGBColor,
  Radar, RadarEventType, RadarObject, RadarPriorityType, Radar_MAX_RADAR_EVENTS, Region2D, Relationship, Sin, type SurfaceClass, TerrainLogic, TextureClass,
  TextureFilterClass_FILTER_TYPE_DEFAULT, type W3DShroud, Comfort, PixelSize, ref, shownColor, toInt, RTS, partWidth, partHeight,
} from './all.ts'
import { WW3DFormat } from '../formats/dds.ts'

const fround = Math.fround

/** over updates once this many frames */
const OVERLAY_REFRESH_RATE = 6

/** Not in the C++, which has no more: with more players than this the radar is crowded. */
const MANY = 16
/** What belongs to nobody is this dark there, */
const NOBODYS = GameMakeColor(96, 96, 88, 140)
/** and each player's thing has these points beside its four. */
const BESIDE = [[-1, -1], [0, -1], [1, -1], [-1, 0], [-1, 1]] as const

/** Not in the C++: with the better graphics so many points of the radar's pictures lie along one of its cells. On a large screen a cell covers four or five points. All that is drawn anew several times a second has fewer. */
const FINE_GROUND = 4, FINE_THINGS = 2
/** So many rows of the ground come with each picture, when it has changed in the middle of a game. */
const ROWS = 12

/** Static variables of functions. */
export const W3DRadarFile = {
  /** of drawHeroIcon */
  image: undefined as Image | null | undefined,
  /** of drawEvents */
  eventSound: null as AudioEventRTS | null,
}

/** Is the point legal, that is, inside the resolution of the radar cells */
function legalRadarPoint(px: number, py: number): boolean {
  return px >= 0 && py >= 0 && px < RADAR_CELL_WIDTH && py < RADAR_CELL_HEIGHT
}

/** The first of the formats that the graphics card has. */
function findFormat(formats: readonly WW3DFormat[]): WW3DFormat {
  for (const format of formats) {
    if (DX8Wrapper.Get_Current_Caps()!.Support_Texture_Format(format)) return format
  }
  return WW3DFormat.WW3D_FORMAT_UNKNOWN
}

const terrainFormats = [WW3DFormat.WW3D_FORMAT_R8G8B8, WW3DFormat.WW3D_FORMAT_X8R8G8B8, WW3DFormat.WW3D_FORMAT_R5G6B5, WW3DFormat.WW3D_FORMAT_X1R5G5B5]
const overlayFormats = [WW3DFormat.WW3D_FORMAT_A8R8G8B8, WW3DFormat.WW3D_FORMAT_A4R4G4B4]
const shroudFormats = overlayFormats

// What the C++ has on its stack.
const world = [new Coord3D(), new Coord3D(), new Coord3D(), new Coord3D()] as const
const radar = new ICoord2D()
const ulRadar = new ICoord2D()
const ulStart = new ICoord2D()
const start = new ICoord2D()
const end = new ICoord2D()
const clipStart = new ICoord2D()
const clipEnd = new ICoord2D()
const clipRegion = new IRegion2D()
const tri = [new ICoord2D(), new ICoord2D(), new ICoord2D()] as const
const drawUL = new ICoord2D()
const drawLR = new ICoord2D()
const worldPoint = new Coord3D()
const radarPoint = new ICoord2D()
const red = ref(0)
const green = ref(0)
const blue = ref(0)
const alpha = ref(0)
const refX = ref(0)
const refY = ref(0)

/**
 * adjust the alpha for stealth units so they "fade/blink" on the radar for the controller
 * Now it twinkles for any stealthed object, whether locally controlled or neutral-observier-viewed
 */
function fading(c: number): number {
  GameGetColorComponents(c, red, green, blue, alpha)

  const framesForTransition = LOGICFRAMES_PER_SECOND
  const minAlpha = 32

  const alphaScale = fround(INT_TO_REAL(G.TheGameLogic!.getFrame() % framesForTransition) / fround(framesForTransition / 2))
  if (alphaScale > 0) alpha.value = REAL_TO_UNSIGNEDBYTE(fround(fround(fround(alphaScale - 1) * (255 - minAlpha)) + minAlpha))
  else alpha.value = REAL_TO_UNSIGNEDBYTE(fround(fround(alphaScale * (255 - minAlpha)) + minAlpha))
  return GameMakeColor(red.value, green.value, blue.value, alpha.value)
}

/** draw the blip, but make sure the points are legal */
function drawBlip(surface: SurfaceClass, { x, y }: ICoord2D, c: number, isCrowded: boolean): void {
  if (isCrowded) for (const [right, up] of BESIDE) if (legalRadarPoint(x + right, y + up)) surface.DrawPixel(x + right, y + up, c)
  if (legalRadarPoint(x, y)) surface.DrawPixel(x, y, c)
  if (legalRadarPoint(x, y + 1)) surface.DrawPixel(x, y + 1, c)
  if (legalRadarPoint(x + 1, y + 1)) surface.DrawPixel(x + 1, y + 1, c)
  if (legalRadarPoint(x + 1, y)) surface.DrawPixel(x + 1, y, c)
}

/** The same with finer points, around the very place and not in the cell where it lies. */
function drawFineBlip(surface: SurfaceClass, x: number, y: number, c: number, cells: number): void {
  const half = (cells * FINE_THINGS) >> 1, last = RADAR_CELL_WIDTH * FINE_THINGS - 1, left = Math.max(0, x - half), right = Math.min(last, x - half + cells * FINE_THINGS - 1)
  if (left > right) return
  for (let row = Math.max(0, y - half); row <= Math.min(last, y - half + cells * FINE_THINGS - 1); row++) surface.DrawHLine(row, left, right, c)
}

/** Each point mixed with the eight around it. Blue first, as Direct3D has it */
function paintRow(u8: Uint8Array, to: number, size: number, all: Float32Array, at: number, wide: number, up: number, down: number): void {
  for (let x = 0; x < wide; x++, at += 3, to += size) {
    const left = x > 0 ? 3 : 0, right = x < wide - 1 ? 3 : 0
    for (let part = 0; part < 3; part++) {
      const i = at + part
      u8[to + 2 - part] = (255 / 9) * (all[i]! + all[i - left]! + all[i + right]! + all[i - up]! + all[i - up - left]! + all[i - up + right]! + all[i + down]! + all[i + down - left]! + all[i + down + right]!)
    }
    if (size === 4) u8[to + 3] = 255
  }
}

/** The radar as it is drawn. */
export class W3DRadar extends Radar {
  /** format to use for terrain texture */
  m_terrainTextureFormat: WW3DFormat = WW3DFormat.WW3D_FORMAT_UNKNOWN
  /** terrain image abstraction for drawing */
  m_terrainImage: Image | null = null
  /** terrain background texture */
  m_terrainTexture: TextureClass | null = null

  /** format to use for overlay texture */
  m_overlayTextureFormat: WW3DFormat = WW3DFormat.WW3D_FORMAT_UNKNOWN
  m_overlayImage: Image | null = null
  m_overlayTexture: TextureClass | null = null

  /** format to use for shroud texture */
  m_shroudTextureFormat: WW3DFormat = WW3DFormat.WW3D_FORMAT_UNKNOWN
  m_shroudImage: Image | null = null
  m_shroudTexture: TextureClass | null = null
  /** The pixels of m_shroudTexture, kept here since many cells change in each frame. The C++ asks for them anew each time. */
  m_shroudSurface: SurfaceClass | null = null

  /** width for all radar textures */
  m_textureWidth = RADAR_CELL_WIDTH
  /** height for all radar textures */
  m_textureHeight = RADAR_CELL_HEIGHT
  /** Ground and things have finer pictures than these. */
  private isFine = false

  //
  // we want to keep a flag that tells us when to reconstruct the view box, we want
  // to reconstruct the box on map change, and when the camera changes height
  // or orientation.  We want to avoid making the view box every frame because
  // the 4 points visible on the edge of the screen will "jitter" unevenly as we
  // translate real world coords to integer radar spots
  //
  /** true when we need to reconstruct the box */
  m_reconstructViewBox = true
  /** camera angle used for the view box we have */
  m_viewAngle = 0
  /** camera zoom used for the view box we have */
  m_viewZoom = 0
  /** radar cell points for the 4 corners of view box */
  readonly m_viewBox = [new ICoord2D(), new ICoord2D(), new ICoord2D(), new ICoord2D()] as const

  /**
   * Find the texture format we're going to use for the radar.  The texture format must
   * be supported by the hardware.  The "more preferred" formats appear at the top of
   * the format tables in order from most preferred to least preferred
   */
  initializeTextureFormats(): void {
    // find a format for the terrain texture
    this.m_terrainTextureFormat = findFormat(terrainFormats)

    // find a format for the overlay texture
    this.m_overlayTextureFormat = findFormat(overlayFormats)

    // find a format for the shroud texture
    this.m_shroudTextureFormat = findFormat(shroudFormats)
  }

  /** The cell of the radar for a point in the world, which may lie beyond the edge. */
  private worldToCell(point: Coord3D, cell: ICoord2D, fine = 1): void {
    cell.x = toInt(fround(point.x / fround(this.m_mapExtent.width() / (RADAR_CELL_WIDTH * fine))))
    cell.y = toInt(fround(point.y / fround(this.m_mapExtent.height() / (RADAR_CELL_HEIGHT * fine))))
  }
  /** At radarPoint */
  private blip(surface: SurfaceClass, color: number, isCrowded: boolean): void {
    if (this.isFine) drawFineBlip(surface, radarPoint.x, radarPoint.y, color, isCrowded ? 3 : 2)
    else drawBlip(surface, radarPoint, color, isCrowded)
  }

  /** Reconstruct the view box given the current camera settings */
  reconstructViewBox(): void {
    const TheTacticalView = G.TheTacticalView!

    // get the 4 points of the view corners in the 3D world at the average Z height in the map
    TheTacticalView.getScreenCornerWorldPointsAtZ(world[0], world[1], world[2], world[3], this.getTerrainAverageZ())

    // convert each of the 4 points in the world to radar cell positions
    let beforeX = 0
    let beforeY = 0
    for (let i = 0; i < 4; i++) {
      // first convert to radar cells
      this.worldToCell(world[i]!, radar)

      //
      // store these points in the view box array which contains a first position
      // of (0,0) and then offsets for each additional entry point
      //
      const box = this.m_viewBox[i]!
      box.x = i === 0 ? 0 : (radar.x - beforeX) | 0
      box.y = i === 0 ? 0 : (radar.y - beforeY) | 0
      beforeX = radar.x
      beforeY = radar.y
    }

    //
    // save the camera settings for this view box, we will need to make it again only
    // if some of these change
    //
    this.m_viewAngle = TheTacticalView.getAngle()
    this.m_viewZoom = TheTacticalView.getZoom()
    this.m_reconstructViewBox = false
  }

  /** Convert radar position to actual pixel coord */
  radarToPixel(radar: ICoord2D | null, pixel: ICoord2D | null, radarUpperLeftX: number, radarUpperLeftY: number, radarWidth: number, radarHeight: number): void {
    // sanity
    if (radar === null || pixel === null) return

    pixel.x = (((Math.imul(radar.x, radarWidth) / RADAR_CELL_WIDTH) | 0) + radarUpperLeftX) | 0
    // note the "inverted" y here to orient the way our world looks with +x=right and -y=down
    pixel.y = (((Math.imul(RADAR_CELL_HEIGHT - 1 - radar.y, radarHeight) / RADAR_CELL_HEIGHT) | 0) + radarUpperLeftY) | 0
  }

  /** Draw a hero icon at a position, given radar box upper left location and dimensions. */
  drawHeroIcon(pixelX: number, pixelY: number, width: number, height: number, pos: Coord3D | null): void {
    // get the hero icon image
    if (W3DRadarFile.image === undefined) W3DRadarFile.image = G.TheMappedImageCollection!.findImageByName('HeroReticle')
    const image = W3DRadarFile.image
    if (image !== null) {
      // convert world to radar coords
      this.worldToCell(pos!, ulRadar)

      // convert radar to screen coords
      const offsetScreen = start
      this.radarToPixel(ulRadar, offsetScreen, pixelX, pixelY, width, height)

      // shift from an upper left to a center focus for the icon
      const iconWidth = partWidth(image)
      const iconHeight = partHeight(image)
      offsetScreen.x -= ((iconWidth / 2) | 0) - 1
      offsetScreen.y -= (iconHeight / 2) | 0

      // draw the icon
      G.TheDisplay!.drawImage(image, offsetScreen.x, offsetScreen.y, offsetScreen.x + iconWidth, offsetScreen.y + iconHeight)
    }
  }

  /**
   * Draw a "box" into the texture passed in that represents the viewable area for
   * the tactical display into the game world
   */
  drawViewBox(pixelX: number, pixelY: number, width: number, height: number): void {
    const TheTacticalView = G.TheTacticalView!
    const lineWidth = 1
    const topColor = GameMakeColor(225, 225, 0, 255)
    const bottomColor = GameMakeColor(158, 158, 0, 255)

    //
    // setup the clipping region ... note that this clipping region is not over just the
    // radar image area ... it's in the WHOLE window available for the radar
    //
    this.m_radarWindow!.winGetScreenPosition(refX, refY)
    clipRegion.lo.x = refX.value
    clipRegion.lo.y = refY.value
    this.m_radarWindow!.winGetSize(refX, refY)
    clipRegion.hi.x = clipRegion.lo.x + refX.value
    clipRegion.hi.y = clipRegion.lo.y + refY.value

    // convert top left of screen into world position
    TheTacticalView.getOrigin(refX, refY)
    radar.x = refX.value
    radar.y = refY.value
    TheTacticalView.screenToWorldAtZ(radar, worldPoint, this.getTerrainAverageZ())

    // convert world to radar coords
    this.worldToCell(worldPoint, radar)

    //
    // convert radar point to actual pixel coords on the screen, shifted
    // into position on the radar for where the radar is drawn and the size of the
    // area that the radar is drawn in
    //
    this.radarToPixel(radar, ulStart, pixelX, pixelY, width, height)

    //
    // using our view box offset array, convert each of those radar cell offset points
    // into screen pixels and draw the box.  The view box array is setup with the
    // first index containing (0,0) (the point we just converted in theory), with cell
    // offsets to each of the other corners in the following order
    // (upper left, upper right, lower right, lower left)
    //
    end.set(ulStart)
    for (let i = 1; i <= 4; i++) {
      start.set(end)
      if (i < 4) {
        radar.x = (radar.x + this.m_viewBox[i]!.x) | 0
        radar.y = (radar.y + this.m_viewBox[i]!.y) | 0
        this.radarToPixel(radar, end, pixelX, pixelY, width, height)
      } else end.set(ulStart)
      if (!ClipLine2D(start, end, clipStart, clipEnd, clipRegion)) continue

      // top, right, bottom and left line
      const from = i <= 2 ? topColor : bottomColor
      const to = i === 1 || i === 4 ? topColor : bottomColor
      if (from === to) G.TheDisplay!.drawLine(clipStart.x, clipStart.y, clipEnd.x, clipEnd.y, lineWidth, from)
      else G.TheDisplay!.drawLine_Int_Int_Int_Int_Real_UnsignedInt_UnsignedInt(clipStart.x, clipStart.y, clipEnd.x, clipEnd.y, lineWidth, from, to)
    }
  }

  drawSingleBeaconEvent(pixelX: number, pixelY: number, width: number, height: number, index: number): void {
    this.drawSingleEvent(pixelX, pixelY, width, height, index, fround(width / 10), fround(-2 * PI))
  }

  drawSingleGenericEvent(pixelX: number, pixelY: number, width: number, height: number, index: number): void {
    this.drawSingleEvent(pixelX, pixelY, width, height, index, fround(width / 2), fround(2 * PI))
  }

  /**
   * The body of both functions above, which only differ in these two:
   * maxEventSize the max size of the event marker, totalAnglesToSpin spin around this many angles going from big to small
   */
  private drawSingleEvent(pixelX: number, pixelY: number, width: number, height: number, index: number, maxEventSize: number, totalAnglesToSpin: number): void {
    const event = this.m_event[index]!
    const lineWidth = 1
    const currentFrame = G.TheGameLogic!.getFrame()
    const minEventSize = 6 // min size of the event marker
    const TIME_FROM_FULL_SIZE_TO_SMALL_SIZE = fround(LOGICFRAMES_PER_SECOND * 1.5)

    // setup screen clipping region
    clipRegion.lo.x = pixelX
    clipRegion.lo.y = pixelY
    clipRegion.hi.x = pixelX + width
    clipRegion.hi.y = pixelY + height

    // get the difference in frame from the current frame to the frame we were created on
    const frameDiff = (currentFrame - event.createFrame) >>> 0
    const done = fround(fround(frameDiff) / TIME_FROM_FULL_SIZE_TO_SMALL_SIZE)

    // compute the size of the event marker, it is largest when it starts and smallest at the end
    let eventSize = REAL_TO_INT(fround(maxEventSize * fround(1 - done)))

    // we never let the event size get too small
    if (eventSize < minEventSize) eventSize = minEventSize

    // compute how much "angle" we will add to each point to make it rotate as it's getting small
    const addAngle = fround(totalAnglesToSpin * done)

    // create a triangle around the event
    for (let i = 0; i < 3; i++) {
      const angle = fround((i === 0 ? 0 : fround(fround(i === 1 ? 2 * PI : -2 * PI) / 3)) - addAngle)
      const corner = tri[i]!
      corner.x = REAL_TO_INT(fround(fround(Cos(angle) * eventSize) + event.radarLoc.x))
      corner.y = REAL_TO_INT(fround(fround(Sin(angle) * eventSize) + event.radarLoc.y))

      // translate radar coords to screen coords
      this.radarToPixel(corner, corner, pixelX, pixelY, width, height)
    }

    //
    // make the colors we're going to use, when we're at our smallest size we will start to
    // fade the alpha away to transparent so that at our lifetime frame we are completely gone
    //
    let a1 = event.color1.alpha & 0xff
    let a2 = event.color2.alpha & 0xff
    if (currentFrame > event.fadeFrame) {
      const fade = fround(1 - fround(fround(currentFrame - event.fadeFrame) / fround((event.dieFrame - event.fadeFrame) >>> 0)))
      a1 = REAL_TO_UNSIGNEDBYTE(fround(a1 * fade))
      a2 = REAL_TO_UNSIGNEDBYTE(fround(a2 * fade))
    }
    const startColor = GameMakeColor(event.color1.red, event.color1.green, event.color1.blue, a1)
    const endColor = GameMakeColor(event.color2.red, event.color2.green, event.color2.blue, a2)

    // draw the lines
    for (let i = 0; i < 3; i++) {
      if (ClipLine2D(tri[i]!, tri[(i + 1) % 3]!, start, end, clipRegion)) {
        G.TheDisplay!.drawLine_Int_Int_Int_Int_Real_UnsignedInt_UnsignedInt(start.x, start.y, end.x, end.y, lineWidth, startColor, endColor)
      }
    }
  }

  /** Draw all the radar events */
  drawEvents(pixelX: number, pixelY: number, width: number, height: number): void {
    for (let i = 0; i < Radar_MAX_RADAR_EVENTS; i++) {
      const event = this.m_event[i]!
      // only 'active' events actually have something to draw
      if (event.active && event.type !== RadarEventType.RADAR_EVENT_FAKE) {
        // if we haven't played the sound for this event, do it now that we can see it
        if (!event.soundPlayed && event.type !== RadarEventType.RADAR_EVENT_BEACON_PULSE) {
          G.TheAudio!.addAudioEvent((W3DRadarFile.eventSound ??= new AudioEventRTS('RadarEvent')))
        }

        event.soundPlayed = true

        if (event.type === RadarEventType.RADAR_EVENT_BEACON_PULSE) this.drawSingleBeaconEvent(pixelX, pixelY, width, height, i)
        else this.drawSingleGenericEvent(pixelX, pixelY, width, height, i)
      }
    }
  }

  /** Draw all the radar icons */
  drawIcons(pixelX: number, pixelY: number, width: number, height: number): void {
    // draw the hero icons. As in the reference: Electronic Arts' code keeps pointers to the positions of objects, which outlive them.
    for (let rObj = this.getLocalObjectList(); rObj; rObj = rObj.friend_getNext()) {
      const obj = rObj.friend_getObject()!
      if (obj.isHero() && !rObj.isTemporarilyHidden()) this.drawHeroIcon(pixelX, pixelY, width, height, obj.getPosition())
    }
  }

  /** Render an object list into the texture passed in */
  renderObjectList(listHead: RadarObject | null, texture: TextureClass | null): void {
    // sanity
    if (listHead === null || texture === null) return

    // get surface for texture to render into
    const surface = texture.Get_Surface_Level()!

    // loop through all objects and draw
    const player = G.ThePlayerList!.getLocalPlayer()!
    const playerIndex = player.getPlayerIndex()

    // Not in the C++: among many players trees, houses and supplies would cover them. So these come first and dark, and then each of the players' things a point larger.
    const isCrowded = G.ThePlayerList!.getPlayerCount() > MANY
    for (let round = isCrowded ? 0 : 1; round < 2; round++) for (let rObj: RadarObject | null = listHead; rObj; rObj = rObj.friend_getNext()) {
      if (rObj.isTemporarilyHidden()) continue
      if (isCrowded && Boolean(rObj.friend_getObject()!.getControllingPlayer()?.isPlayableSide()) !== (round === 1)) continue

      // get object
      const obj = rObj.friend_getObject()!

      // check for shrouded status
      if (obj.getShroudedStatus(playerIndex) > ObjectShroudStatus.OBJECTSHROUD_PARTIAL_CLEAR) continue //object is fogged or shrouded, don't render it.

      //
      // objects with a local only unit priority will only appear on the radar if they
      // are controlled by the local player, or if the local player is an observer (cause
      // they are godlike and can see everything)
      //
      if (obj.getRadarPriority() === RadarPriorityType.RADAR_PRIORITY_LOCAL_UNIT_ONLY && obj.getControllingPlayer() !== player && player.isPlayerActive()) continue

      // compute object position as a radar blip
      this.worldToCell(obj.getPosition(), radarPoint, this.isFine ? FINE_THINGS : 1)

      // get the color we're going to draw in
      let c = shownColor(rObj.getColor())

      if (obj.testStatus(ObjectStatusTypes.OBJECT_STATUS_STEALTHED)) {
        const isEnemy = player.getRelationship(obj.getTeam()) === Relationship.ENEMIES, isDisguised = RTS.GENERALS ? obj.getStealth()?.isDisguised() : obj.testStatus(ObjectStatusTypes.OBJECT_STATUS_DISGUISED)
        if (isEnemy && !obj.testStatus(ObjectStatusTypes.OBJECT_STATUS_DETECTED) && !isDisguised) continue
        c = fading(c)
      }
      if (isCrowded && round === 0) {
        if (this.isFine) drawFineBlip(surface, radarPoint.x, radarPoint.y, NOBODYS, 1)
        else if (legalRadarPoint(radarPoint.x, radarPoint.y)) surface.DrawPixel(radarPoint.x, radarPoint.y, NOBODYS)
        continue
      }
      this.blip(surface, c, isCrowded)
    }
    surface.Release_Ref()
  }

  /** Not in the C++: units of the others that are no objects here, by the same rules. They belong behind the houses of their players. */
  private renderFar(texture: TextureClass): void {
    const elsewhere = G.TheGameEngine!.m_logicElsewhere
    if (!elsewhere?.forEachFar) return
    const surface = texture.Get_Surface_Level()!, player = G.ThePlayerList!.getLocalPlayer()!, place = player.getPlayerIndex(), isCrowded = G.ThePlayerList!.getPlayerCount() > MANY, at = new Coord3D()
    elsewhere.forEachFar(({ x, y, template, player: owner, status }) => {
      if (status.test(ObjectStatusTypes.OBJECT_STATUS_MASKED)) return // He is in something.
      const priority = status.test(ObjectStatusTypes.OBJECT_STATUS_IS_CARBOMB) ? RadarPriorityType.RADAR_PRIORITY_UNIT : template.getDefaultRadarPriority()
      if (!this.isPriorityVisible(priority) || (priority === RadarPriorityType.RADAR_PRIORITY_LOCAL_UNIT_ONLY && player.isPlayerActive())) return
      at.set_Real_Real_Real(x, y, 0)
      if (G.ThePartitionManager!.getShroudStatusForPlayer_Int_Coord3D(place, at) !== CellShroudStatus.CELLSHROUD_CLEAR) return
      const isStealthed = status.test(ObjectStatusTypes.OBJECT_STATUS_STEALTHED)
      if (isStealthed && !status.test(ObjectStatusTypes.OBJECT_STATUS_DETECTED) && player.getRelationship(owner.getDefaultTeam()) === Relationship.ENEMIES) return
      this.worldToCell(at, radarPoint, this.isFine ? FINE_THINGS : 1)
      const colour = shownColor(owner.getPlayerColor())
      this.blip(surface, isStealthed ? fading(colour) : colour, isCrowded)
    })
    surface.Release_Ref()
  }

  /**
   * Shade the color passed in using the height parameter to lighten and darken it.  Colors
   * will be interpolated using the value "height" across the range from loZ to hiZ.  The
   * midZ is the "middle" point, height values above it will be lightened, while
   * lower ones are darkened.
   */
  interpolateColorForHeight(color: RGBColor, height: number, hiZ: number, midZ: number, loZ: number): void {
    const howBright = fround(0.95) // bigger is brighter (0.0 to 1.0)
    const howDark = fround(0.6) // bigger is darker (0.0 to 1.0)

    // sanity on map height (flat maps bomb)
    if (hiZ === midZ) hiZ = fround(midZ + fround(0.1))
    if (midZ === loZ) loZ = fround(midZ - fround(0.1))
    if (hiZ === loZ) hiZ = fround(loZ + fround(0.2))

    let t: number
    let target: number
    let much: number

    // if "over" the middle height, interpolate lighter
    if (height >= midZ) {
      // how far are we from the middleZ towards the hi Z
      t = fround(fround(height - midZ) / fround(hiZ - midZ))
      target = 1
      much = howBright
    } // interpolate darker
    else {
      // how far are we from the middleZ towards the low Z
      t = fround(fround(midZ - height) / fround(midZ - loZ))
      target = 0
      much = howDark
    }

    color.red = interpolate(color.red, target, much, t)
    color.green = interpolate(color.green, target, much, t)
    color.blue = interpolate(color.blue, target, much, t)
  }

  /** Radar initialization */
  override init(): void {
    // extending functionality
    super.init()

    // gather specific texture format information
    this.initializeTextureFormats()

    this.makePictures()

    // allocate our shroud texture
    this.m_shroudTexture = new TextureClass(this.m_textureWidth, this.m_textureHeight, this.m_shroudTextureFormat, MIP_LEVELS_1)
    this.m_shroudTexture.Get_Filter().Set_Min_Filter(TextureFilterClass_FILTER_TYPE_DEFAULT)
    this.m_shroudTexture.Get_Filter().Set_Mag_Filter(TextureFilterClass_FILTER_TYPE_DEFAULT)
    this.m_shroudSurface = this.m_shroudTexture.Get_Surface_Level()

    //
    // create images used for rendering and set them up with the textures
    //
    this.m_shroudImage = this.newImage(this.m_shroudTexture)
  }
  /** The terrain texture, the overlay texture, and their images */
  private makePictures(): void {
    this.isFine = Comfort.m_fineRadar && PixelSize(this.m_terrainTextureFormat) >= 3
    this.nextRow = Infinity
    this.m_terrainTexture?.Release_Ref()
    this.m_overlayTexture?.Release_Ref()
    const [ground, things] = this.isFine ? [FINE_GROUND, FINE_THINGS] : [1, 1]
    this.m_terrainTexture = new TextureClass(this.m_textureWidth * ground, this.m_textureHeight * ground, this.m_terrainTextureFormat, MIP_LEVELS_1)
    this.m_overlayTexture = new TextureClass(this.m_textureWidth * things, this.m_textureHeight * things, this.m_overlayTextureFormat, MIP_LEVELS_1)
    this.m_terrainImage = this.newImage(this.m_terrainTexture, ground)
    this.m_overlayImage = this.newImage(this.m_overlayTexture, things)
  }

  /**
   * note the UV coords change it from (0,0) in the upper left
   * to (0,0) in the lower left cause that's how we are initially oriented in the
   * world (positive X to the right and positive Y up)
   */
  private newImage(texture: TextureClass, fine = 1): Image {
    const image = new Image()
    const uv = new Region2D()
    uv.lo.x = 0
    uv.lo.y = 1
    uv.hi.x = 1
    uv.hi.y = 0
    image.setStatus(ImageStatus.IMAGE_STATUS_RAW_TEXTURE)
    image.setRawTextureData(texture)
    image.setUV(uv)
    image.setTextureWidth(this.m_textureWidth * fine)
    image.setTextureHeight(this.m_textureHeight * fine)
    image.setImageSize(new ICoord2D(this.m_textureWidth * fine, this.m_textureHeight * fine))
    return image
  }

  /** Reset the radar to the initial empty state ready for new data */
  override reset(): void {
    // extending functionality, call base class
    super.reset()

    // clear our texture data, but do not delete the resources
    clear(this.m_terrainTexture!)
    clear(this.m_overlayTexture!)

    // don't call Clear(); that wips to transparent. do this instead.
    //gs Dude, it's called CLEARshroud.  It needs to clear the shroud.
    this.clearShroud()
  }

  /** Reset the radar for the new map data being given to it */
  override newMap(terrain: TerrainLogic | null): void {
    //
    // extending functionality, call the base class ... this will cause a reset of the
    // system which will clear out our textures but not free them
    //
    super.newMap(terrain)

    // sanity
    if (terrain === null) return
    if (this.isFine !== (Comfort.m_fineRadar && PixelSize(this.m_terrainTextureFormat) >= 3)) this.makePictures()

    // build terrain texture
    this.buildTerrainTexture(terrain)
    // A script has given the map another border, as behind each film of a mission. The picture is empty, and until the fine one is there a coarse one does.
    if (this.nextRow !== Infinity) {
      this.lookAtGround(terrain, 0, this.m_textureHeight * FINE_GROUND, FINE_GROUND)
      this.paintGround()
    }
  }

  /** create the terrain texture of the radar */
  buildTerrainTexture(terrain: TerrainLogic | null): void {
    const TheTerrainLogic = G.TheTerrainLogic!
    const m_mapExtent = this.m_mapExtent

    // we will want to reconstruct our new view box now
    this.m_reconstructViewBox = true

    // setup our water color
    const waterColor = RTS.GENERALS ? new RGBColor(fround(0.55), fround(0.55), 1) : G.TheWaterTransparency!.getFinalOverride().m_radarColor

    if (this.isFine) {
      // While the map is loaded nobody waits for one picture of many. Later, as when a dam has burst, a part of it comes with each.
      this.nextRow = 0
      if (G.TheGameLogic!.isLoadingMap()) this.goOnWithFineTerrain(terrain!, Infinity)
      return
    }

    // get the terrain surface to draw in
    const surface = this.m_terrainTexture!.Get_Surface_Level()!

    // build the terrain
    const sampleColor = new RGBColor()
    const color = new RGBColor()
    const waterZ = ref(0)
    const underwaterZ = ref(0)
    for (let y = 0; y < this.m_textureHeight; y++) {
      for (let x = 0; x < this.m_textureWidth; x++) {
        // what point are we inspecting
        radarPoint.x = x
        radarPoint.y = y
        this.radarToWorld2D(radarPoint, worldPoint)

        // check to see if this point is part of a working bridge
        let workingBridge = false
        const bridge = TheTerrainLogic.findBridgeAt(worldPoint)
        if (bridge !== null) {
          const obj = G.TheGameLogic!.findObjectByID(bridge.peekBridgeInfo()!.bridgeObjectID)
          if (obj && obj.getBodyModule()!.getDamageState() !== BodyDamageType.BODY_RUBBLE) workingBridge = true
        }

        // create a color based on the Z height of the map
        const underwater = !workingBridge && terrain!.isUnderwater(worldPoint.x, worldPoint.y, waterZ)

        // how many "tiles" from the center tile we will sample away to average a color for the tile color
        const samplesAway = 1

        sampleColor.red = sampleColor.green = sampleColor.blue = 0
        let samples = 0

        for (let j = y - samplesAway; j <= y + samplesAway; j++) {
          if (j < 0 || j >= this.m_textureHeight) continue
          for (let i = x - samplesAway; i <= x + samplesAway; i++) {
            if (i < 0 || i >= this.m_textureWidth) continue

            // the the world point we are concerned with
            radarPoint.x = i
            radarPoint.y = j

            if (underwater) {
              this.radarToWorld2D(radarPoint, worldPoint)

              // get color for this Z and add to our sample color
              if (!terrain!.isUnderwater(worldPoint.x, worldPoint.y, null, underwaterZ)) continue

              // this is our "color" for water
              color.set(waterColor)

              // interpolate the water color for height in the water table
              this.interpolateColorForHeight(color, underwaterZ.value, waterZ.value, waterZ.value, m_mapExtent.lo.z)
            } // regular terrain ...
            else {
              this.radarToWorld(radarPoint, worldPoint)

              // get the color we're going to use here
              if (workingBridge) {
                const bridgeTemplate = G.TheTerrainRoads!.findBridge(bridge!.getBridgeTemplateName())

                // use bridge color
                if (bridgeTemplate) color.set(bridgeTemplate.getRadarColor())
                else color.setFromInt(0xffffffff)
                //
                // we won't use the height of the terrain at this sample point, we will
                // instead use the height for the entire bridge
                //
                const { fromLeft, fromRight, toLeft, toRight } = bridge!.peekBridgeInfo()!
                const bridgeHeight = fround(fround(fround(fround(fromLeft.z + fromRight.z) + toLeft.z) + toRight.z) / 4)

                // interpolate the color, but use the bridge height, not the terrain height
                this.interpolateColorForHeight(color, bridgeHeight, this.getTerrainAverageZ(), m_mapExtent.hi.z, m_mapExtent.lo.z)
              } else {
                // get the color at this point
                G.TheTerrainVisual!.getTerrainColorAt(worldPoint.x, worldPoint.y, color)

                // interpolate the color for height
                this.interpolateColorForHeight(color, worldPoint.z, this.getTerrainAverageZ(), m_mapExtent.hi.z, m_mapExtent.lo.z)
              }
            }

            // add color to our samples
            sampleColor.red = fround(sampleColor.red + color.red)
            sampleColor.green = fround(sampleColor.green + color.green)
            sampleColor.blue = fround(sampleColor.blue + color.blue)
            samples++
          }
        }

        // prevent divide by zeros
        if (samples === 0) samples = 1

        // set the color to an average of the colors read
        color.red = fround(sampleColor.red / samples)
        color.green = fround(sampleColor.green / samples)
        color.blue = fround(sampleColor.blue / samples)

        //
        // draw the pixel for the terrain at this point, note that because of the orientation
        // of our world we draw it with positive y in the "up" direction
        //
        surface.DrawPixel(x, y, GameMakeColor(fround(color.red * 255), fround(color.green * 255), fround(color.blue * 255), 255))
      }
    }

    // all done with the surface
    surface.Release_Ref()
  }

  /** The fine ground: what was seen of it, and the row at which it goes on. */
  private readonly groundColors = { all: new Float32Array(0) }
  private nextRow = Infinity
  /** Not in the C++: by the same colors, but each point of the ground is looked at once and mixed with those beside it alone. */
  private goOnWithFineTerrain(terrain: TerrainLogic, rows: number): void {
    const high = this.m_textureHeight * FINE_GROUND, last = Math.min(high, this.nextRow + rows)
    this.lookAtGround(terrain, this.nextRow, last, 1)
    this.nextRow = last < high ? last : Infinity
    if (last === high) this.paintGround()
  }
  /** What the ground is like in these rows, at each `step`th point for all up to the next one. */
  private lookAtGround(terrain: TerrainLogic, from: number, to: number, step: number): void {
    const { m_mapExtent: { lo, hi } } = this, middle = this.getTerrainAverageZ(), wide = this.m_textureWidth * FINE_GROUND, row = 3 * wide
    const waterColor = RTS.GENERALS ? new RGBColor(fround(0.55), fround(0.55), 1) : G.TheWaterTransparency!.getFinalOverride().m_radarColor, color = new RGBColor(), waterZ = ref(0), groundZ = ref(0), point = new Coord3D()
    if (this.groundColors.all.length === 0) this.groundColors.all = new Float32Array(row * this.m_textureHeight * FINE_GROUND)
    const { all } = this.groundColors
    for (let y = from; y < to; y += step) {
      for (let x = 0, at = row * y; x < wide; x += step) {
        point.x = fround((x * this.m_xSample) / FINE_GROUND)
        point.y = fround((y * this.m_ySample) / FINE_GROUND)
        const bridge = G.TheTerrainLogic!.findBridgeAt(point), info = bridge?.peekBridgeInfo(), object = info && G.TheGameLogic!.findObjectByID(info.bridgeObjectID)
        if (object && object.getBodyModule()!.getDamageState() !== BodyDamageType.BODY_RUBBLE) {
          const template = G.TheTerrainRoads!.findBridge(bridge!.getBridgeTemplateName())
          if (template) color.set(template.getRadarColor())
          else color.setFromInt(0xffffffff)
          this.interpolateColorForHeight(color, (info.fromLeft.z + info.fromRight.z + info.toLeft.z + info.toRight.z) / 4, middle, hi.z, lo.z)
        } else if (terrain.isUnderwater(point.x, point.y, waterZ, groundZ)) {
          color.set(waterColor)
          this.interpolateColorForHeight(color, groundZ.value, waterZ.value, waterZ.value, lo.z)
        } else {
          G.TheTerrainVisual!.getTerrainColorAt(point.x, point.y, color)
          this.interpolateColorForHeight(color, groundZ.value, middle, hi.z, lo.z)
        }
        for (let more = 0; more < step; more++, at += 3) {
          all[at] = color.red
          all[at + 1] = color.green
          all[at + 2] = color.blue
        }
      }
      for (let more = 1; more < step; more++) all.copyWithin(row * (y + more), row * y, row * (y + 1))
    }
  }
  private paintGround(): void {
    const { all } = this.groundColors, wide = this.m_textureWidth * FINE_GROUND, high = this.m_textureHeight * FINE_GROUND
    const surface = this.m_terrainTexture!.Get_Surface_Level()!, { u8, offset, Pitch } = surface.Lock(), size = PixelSize(this.m_terrainTextureFormat), row = 3 * wide
    // Row by row in a function of its own: as one loop the browser never got round to translating it, and each sum was an object, 170 MB of them.
    for (let y = 0; y < high; y++) paintRow(u8, offset + y * Pitch, size, all, y * row, wide, y > 0 ? row : 0, y < high - 1 ? row : 0)
    surface.Unlock()
    surface.Release_Ref()
  }

  override clearShroud(): void {
    // fill to clear, shroud will make black.  Don't want to make something black that logic can't clear
    const color = GameMakeColor(0, 0, 0, 0)
    for (let y = 0; y < this.m_textureHeight; y++) this.m_shroudSurface!.DrawHLine(y, 0, this.m_textureWidth - 1, color)
  }

  override setShroudLevel(shroudX: number, shroudY: number, setting: CellShroudStatus): void {
    const shroud = (G.TheTerrainRenderObject ? G.TheTerrainRenderObject.getShroud() : null) as W3DShroud | null
    if (!shroud) return

    worldPoint.x = toInt(fround(shroudX * shroud.getCellWidth()))
    worldPoint.y = toInt(fround(shroudY * shroud.getCellHeight()))
    this.worldToRadar(worldPoint, radarPoint)
    const radarMinX = radarPoint.x
    const radarMinY = radarPoint.y

    worldPoint.x = toInt(fround((shroudX + 1) * shroud.getCellWidth()))
    worldPoint.y = toInt(fround((shroudY + 1) * shroud.getCellHeight()))
    this.worldToRadar(worldPoint, radarPoint)
    const radarMaxX = radarPoint.x
    const radarMaxY = radarPoint.y

    /// @todo srj -- this really needs to smooth the display!

    //Logic is saying shroud.  We can add alpha levels here in client if needed.
    // W3DShroud is a 0-255 alpha byte.  Logic shroud is a double reference count.
    let alpha: number
    if (setting === CellShroudStatus.CELLSHROUD_SHROUDED) alpha = 255
    else if (setting === CellShroudStatus.CELLSHROUD_FOGGED) alpha = 127 ///< @todo placeholder to get feedback on logic work while graphic side being decided
    else alpha = 0

    // worldToRadar gives legal points only
    const color = GameMakeColor(0, 0, 0, alpha)
    for (let y = radarMinY; y <= radarMaxY; y++) this.m_shroudSurface!.DrawHLine(y, radarMinX, radarMaxX, color)
  }

  /**
   * Actually draw the radar at the screen coordinates provided
   * NOTE about how drawing works: The radar images are computed at samples across the
   * map and are built into a "square" texture area.  At the time of drawing and computing
   * radar<->world coords we consider the "ratio" of width to height of the map dimensions
   * so that when we draw we preserve the aspect ratio of the map and don't squish it in
   * any direction that would cause the map to be distorted.  Extra blank space is drawn
   * around the radar images to keep the whole radar area covered when the map displayed
   * is "long" or "tall"
   */
  override draw_Int_Int_Int_Int(pixelX: number, pixelY: number, width: number, height: number): void {
    const TheDisplay = G.TheDisplay!

    // if the local player does not have a radar then we can't draw anything
    const player = G.ThePlayerList!.getLocalPlayer()!
    if (!player.hasRadar() && !G.TheRadar!.isRadarForced()) return

    //
    // given a upper left corner at pixelX|Y and a width and height to draw into, figure out
    // where we should start and end the image so that the final drawn image has the
    // same ratio as the map and isn't stretched or distorted
    //
    const ul = drawUL
    const lr = drawLR
    this.findDrawPositions(pixelX, pixelY, width, height, ul, lr)

    const scaledWidth = lr.x - ul.x
    const scaledHeight = lr.y - ul.y

    // draw black border areas where we need map
    const fillColor = GameMakeColor(0, 0, 0, 255)
    const lineColor = GameMakeColor(50, 50, 50, 255)
    if (fround(this.m_mapExtent.width() / width) >= fround(this.m_mapExtent.height() / height)) {
      // draw horizontal bars at top and bottom
      TheDisplay.drawFillRect(pixelX, pixelY, width, ul.y - pixelY - 1, fillColor)
      TheDisplay.drawFillRect(pixelX, lr.y + 1, width, pixelY + height - lr.y - 1, fillColor)
      TheDisplay.drawLine(pixelX, ul.y, pixelX + width, ul.y, 1, lineColor)
      TheDisplay.drawLine(pixelX, lr.y + 1, pixelX + width, lr.y + 1, 1, lineColor)
    } else {
      // draw vertical bars to the left and right
      TheDisplay.drawFillRect(pixelX, pixelY, ul.x - pixelX - 1, height, fillColor)
      TheDisplay.drawFillRect(lr.x + 1, pixelY, width - (lr.x - pixelX) - 1, height, fillColor)
      TheDisplay.drawLine(ul.x, pixelY, ul.x, pixelY + height, 1, lineColor)
      TheDisplay.drawLine(lr.x + 1, pixelY, lr.x + 1, pixelY + height, 1, lineColor)
    }

    // draw the terrain texture
    if (this.nextRow !== Infinity) this.goOnWithFineTerrain(G.TheTerrainLogic!, ROWS)
    TheDisplay.drawImage(this.m_terrainImage, ul.x, ul.y, lr.x, lr.y)

    // refresh the overlay texture once every so many frames
    if (G.TheGameClient!.getFrame() % OVERLAY_REFRESH_RATE === 0) {
      // reset the overlay texture
      clear(this.m_overlayTexture!)

      // rebuild the object overlay
      this.renderObjectList(this.getObjectList(), this.m_overlayTexture)
      this.renderFar(this.m_overlayTexture!)
      this.renderObjectList(this.getLocalObjectList(), this.m_overlayTexture)
    }

    // draw the overlay image
    TheDisplay.drawImage(this.m_overlayImage, ul.x, ul.y, lr.x, lr.y)

    // draw the shroud image
    TheDisplay.drawImage(this.m_shroudImage, ul.x, ul.y, lr.x, lr.y)

    // draw any icons
    this.drawIcons(ul.x, ul.y, scaledWidth, scaledHeight)

    // draw any radar events
    this.drawEvents(ul.x, ul.y, scaledWidth, scaledHeight)

    // see if we need to reconstruct the view box
    if (G.TheTacticalView!.getZoom() !== this.m_viewZoom) this.m_reconstructViewBox = true
    if (G.TheTacticalView!.getAngle() !== this.m_viewAngle) this.m_reconstructViewBox = true

    if (this.m_reconstructViewBox) this.reconstructViewBox()

    // draw the view region on top of the radar reconstructing if necessary
    this.drawViewBox(ul.x, ul.y, scaledWidth, scaledHeight)
  }

  override refreshTerrain(terrain: TerrainLogic | null): void {
    // extend base class
    super.refreshTerrain(terrain)

    // rebuild the entire terrain texture
    this.buildTerrainTexture(terrain)
  }
}

/** One of the three colours of interpolateColorForHeight. */
function interpolate(color: number, target: number, much: number, t: number): number {
  // compute what our "lightest" or "darkest" color possible we want to use is
  const colorTarget = fround(color + fround(fround(target - color) * much))

  // interpolate toward the target color
  color = fround(color + fround(fround(colorTarget - color) * t))

  // keep the color real
  return color < 0 ? 0 : color > 1 ? 1 : color
}

function clear(texture: TextureClass): void {
  const surface = texture.Get_Surface_Level()
  if (surface) {
    surface.Clear()
    surface.Release_Ref()
  }
}
