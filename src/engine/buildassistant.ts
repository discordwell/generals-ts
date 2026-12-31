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

// Translated to TypeScript and changed: BuildAssistant.h and BuildAssistant.cpp.

import {
  BuildAssistant_LocalLegalToBuildOptions, CanMakeType, CellShroudStatus, type CommandButton, CommandSourceType, Coord2D, Coord3D, DistanceCalculationType, G, GameLogicRandomValueReal, GeometryInfo,
  GeometryType, GUICommandType, KindOfType, KINDOFMASK_NONE, LegalBuildCode, LOGICFRAMES_PER_SECOND, MAKE_KINDOF_MASK, MAKE_MODELCONDITION_MASK, MAKE_OBJECT_STATUS_MASK, MAP_XY_FACTOR, Matrix3D,
  MAX_COMMANDS_PER_SET, ModelConditionFlagType, Object, ObjectID, ObjectScriptStatusBit, ObjectStatusMaskType, ObjectStatusTypes, PartitionFilterAcceptByKindOf, PATHFIND_CELL_SIZE,
  PATHFIND_CELL_SIZE_F, PathfindCell_CellType, PathfindLayerEnum, PI, Player, PLAYERMASK_ALL, PlayerType, REAL_TO_INT, REAL_TO_INT_FLOOR, REAL_TO_UNSIGNEDINT, ref, refTo, Region3D, Relationship,
  SubsystemInterface, ThingTemplate, Vector3, WWMath, Xfer, XferMode,
} from './all.ts'

const fround = Math.fround
const { INVALID_ID } = ObjectID
const { ALLIES, ENEMIES, NEUTRAL } = Relationship
const { GEOMETRY_BOX, GEOMETRY_SPHERE, GEOMETRY_CYLINDER } = GeometryType
const { LBC_OK, LBC_RESTRICTED_TERRAIN, LBC_NOT_FLAT_ENOUGH, LBC_OBJECTS_IN_THE_WAY, LBC_NO_CLEAR_PATH, LBC_SHROUD, LBC_TOO_CLOSE_TO_SUPPLIES, LBC_GENERIC_FAILURE } = LegalBuildCode
const {
  TERRAIN_RESTRICTIONS, CLEAR_PATH, NO_OBJECT_OVERLAP, USE_QUICK_PATHFIND, SHROUD_REVEALED, NO_ENEMY_OBJECT_OVERLAP, IGNORE_STEALTHED, FAIL_STEALTHED_WITHOUT_FEEDBACK,
} = BuildAssistant_LocalLegalToBuildOptions

const FRAMES_TO_ALLOW_SCAFFOLD = fround(LOGICFRAMES_PER_SECOND * 1.5)
const TOTAL_FRAMES_TO_SELL_OBJECT = fround(LOGICFRAMES_PER_SECOND * 3)

const BitTest = (x: number, i: number): boolean => (x & i) !== 0

export type IterateFootprintFunc = (samplePoint: Coord3D, userData: unknown) => void

export class ObjectSellInfo {
  /** id of object to sell */
  m_id: ObjectID = INVALID_ID
  /** frame the sell occurred on */
  m_sellFrame: number = 0
  destroy(): void {}
}

/** Is this object a dozer */
function isDozer(obj: Object | null): boolean {
  if (obj === null) return false

  if (obj.isKindOf(KindOfType.KINDOF_DOZER)) return true

  return false
}

/** Passed along to checkSampleBuildLocation while the footprint is walked, to find out whether all of it is a legal place to build. */
class SampleBuildData {
  mapRegion = new Region3D()
  /** one of the terrain tiles prevents building */
  terrainRestricted = false
  /** highest sample point used */
  hiZ = 0
  /** lowest sample point used */
  loZ = 0
}

/** Checks the build conditions at the sample point. */
function checkSampleBuildLocation(samplePoint: Coord3D, userData: unknown): void {
  const sampleData = userData as SampleBuildData

  // get the terrain tile here
  const terrain = G.TheTerrainVisual!.getTerrainTile(samplePoint.x, samplePoint.y)
  if (terrain) {
    // check for the restricts building flag
    if (terrain.getRestrictConstruction()) sampleData.terrainRestricted = true
  }

  const cellX = REAL_TO_INT_FLOOR(fround(samplePoint.x / PATHFIND_CELL_SIZE))
  const cellY = REAL_TO_INT_FLOOR(fround(samplePoint.y / PATHFIND_CELL_SIZE))

  const cell = G.TheAI!.pathfinder()!.getCell(PathfindLayerEnum.LAYER_GROUND, cellX, cellY)
  if (!cell) {
    sampleData.terrainRestricted = true
  } else {
    const type = cell.getType()
    if (type === PathfindCell_CellType.CELL_WATER || type === PathfindCell_CellType.CELL_CLIFF || type === PathfindCell_CellType.CELL_IMPASSABLE) {
      sampleData.terrainRestricted = true
    }
  }

  // record the highest and lowest Z points from all the samples and do not allow
  // building when the difference between them is too great
  if (samplePoint.z < sampleData.loZ) sampleData.loZ = samplePoint.z
  if (samplePoint.z > sampleData.hiZ) sampleData.hiZ = samplePoint.z

  // too close to edge of map?
  const dist = G.TheWritableGlobalData!.m_MinDistFromEdgeOfMapForBuild
  if (dist > 0) {
    if (
      samplePoint.x < fround(sampleData.mapRegion.lo.x + dist) ||
      samplePoint.x > fround(sampleData.mapRegion.hi.x - dist) ||
      samplePoint.y < fround(sampleData.mapRegion.lo.y + dist) ||
      samplePoint.y > fround(sampleData.mapRegion.hi.y - dist)
    ) {
      sampleData.terrainRestricted = true
    }
  }
}

export class BuildAssistant_TileBuildInfo {
  tilesUsed: number = 0
  positions: Coord3D[] | null = null
}

// iterateFootprint
const transform = new Matrix3D()
const translation = new Vector3()
const v = new Vector3()
const vector = new Coord2D()
const samplePos = new Coord3D()
// isLocationLegalToBuild
const mapExtent = new Region3D()
const terrainExtent = new Region3D()
const sampleData = new SampleBuildData()
const cellRefX = ref(0)
const cellRefY = ref(0)
/** The static variable of buildTiledLocations. */
const tileInfo = new BuildAssistant_TileBuildInfo()

/** Encapsulates some of the more common functions or rules that apply to building structures and units. */
export class BuildAssistant extends SubsystemInterface {
  /** array used to create a line of build locations (think walls) */
  m_buildPositions: Coord3D[] | null = null
  /** number of elements in the build position array */
  m_buildPositionSize: number = 0
  /** list of objects currently going through the "sell process" */
  m_sellList: ObjectSellInfo[] = []

  override destroy(): void {
    // delete build position array if we used it
    if (this.m_buildPositions) {
      this.m_buildPositions = null
      this.m_buildPositionSize = 0
    }
    super.destroy()
  }

  override init(): void {
    // allocate our array of positions that we use to assist ourselves when constructing
    // a tiled array of locations to build things like walls
    this.m_buildPositionSize = G.TheWritableGlobalData!.m_maxLineBuildObjects
    this.m_buildPositions = Array.from({ length: this.m_buildPositionSize }, () => new Coord3D())
  }

  override reset(): void {
    for (const sellInfo of this.m_sellList) sellInfo.destroy()

    this.m_sellList.length = 0
  }

  override update(): void {
    // remove any objects from the sell list who's "sell time" is up
    for (let it = 0; it < this.m_sellList.length; ) {
      const sellInfo = this.m_sellList[it]!

      // increment the iterator to the next as we may remove it
      const thisIterator = it
      ++it

      const obj = G.TheGameLogic!.findObjectByID(sellInfo.m_id)

      // if object is not found, remove it from the list immediately ... this is valid as
      // the object maybe was destroyed by other means during the sell process
      if (obj === null) {
        sellInfo.destroy()
        this.m_sellList.splice(thisIterator, 1)
        --it
        continue
      }

      // decrement the construction percent
      if (fround((G.TheGameLogic!.getFrame() - sellInfo.m_sellFrame) >>> 0) >= FRAMES_TO_ALLOW_SCAFFOLD) {
        const previousConstructionPercent = obj.getConstructionPercent()

        // do the construction
        obj.setConstructionPercent(fround(previousConstructionPercent - fround(100 / TOTAL_FRAMES_TO_SELL_OBJECT)))

        // did we cross the threshold from positive to negative ... if so, we will clear
        // visual construction indicators
        if (previousConstructionPercent > 0 && obj.getConstructionPercent() <= 0) {
          obj.clearAndSetModelConditionFlags(
            MAKE_MODELCONDITION_MASK(ModelConditionFlagType.MODELCONDITION_PARTIALLY_CONSTRUCTED, ModelConditionFlagType.MODELCONDITION_ACTIVELY_BEING_CONSTRUCTED),
            MAKE_MODELCONDITION_MASK(ModelConditionFlagType.MODELCONDITION_SOLD),
          )

          // set the animation durations so that the regular build up loop animations can be
          // done a bit faster for selling
          const draw = obj.getDrawable()
          if (draw) draw.setAnimationLoopDuration(fround(TOTAL_FRAMES_TO_SELL_OBJECT / 2) >>> 0)
        }
      }

      // after we've reached zero ... the object has "sunk" back down into the ground ... but
      // we need to keep the object around for a little while longer so that the scaffold
      // animation can finish up and sink itself back into the ground
      if (obj.getConstructionPercent() <= -50) {
        // refund the money to the controlling player
        const player = obj.getControllingPlayer()
        if (player) {
          let sellValue: number
          // 0 is the init, and means you have no override.  We would be marked unsellable if someone wanted us to not sell
          if (obj.getTemplate()!.getRefundValue() !== 0) sellValue = obj.getTemplate()!.getRefundValue() >>> 0
          else sellValue = REAL_TO_UNSIGNEDINT(fround(fround(obj.getTemplate()!.calcCostToBuild(player)) * G.TheWritableGlobalData!.m_sellPercentage))

          // this money shouldn't be scored since it wasn't really "earned."
          player.getMoney()!.deposit(sellValue)
        }

        // cancel any of the production items and refund to the controlling player
        const pui = obj.getProductionUpdateInterface()
        if (pui) pui.cancelAndRefundAllProduction()

        G.TheGameLogic!.destroyObject(obj)

        // remove this object from the sell list
        sellInfo.destroy()
        this.m_sellList.splice(thisIterator, 1)
        --it
      }
    }
  }

  xferTheSellList(xfer: Xfer): void {
    const count = ref(this.m_sellList.length)
    xfer.xferInt(count)

    if (xfer.getXferMode() === XferMode.XFER_LOAD) {
      this.m_sellList.length = 0
      for (let i = 0; i < count.value; i++) {
        // add this object to the list of objects being sold
        const sellInfo = new ObjectSellInfo()
        xfer.xferObjectID(refTo(sellInfo, 'm_id'))
        xfer.xferUnsignedInt(refTo(sellInfo, 'm_sellFrame'))
        this.m_sellList.push(sellInfo)
      }
    } else {
      for (const sellInfo of this.m_sellList) {
        xfer.xferObjectID(refTo(sellInfo, 'm_id'))
        xfer.xferUnsignedInt(refTo(sellInfo, 'm_sellFrame'))
      }
    }
  }

  /** create object from a build and put it in the world now */
  buildObjectNow(constructorObject: Object | null, what: ThingTemplate | null, pos: Coord3D | null, angle: number, owningPlayer: Player | null): Object | null {
    if (what === null || pos === null) return null

    if (owningPlayer === null) return null

    // Need to validate that we can make this in case someone fakes their CommandSet
    // A NULL constructor Object means a script built building so let it slide.
    if (constructorObject !== null && !this.isPossibleToMakeUnit(constructorObject, what)) return null

    // clear out any objects from the building area that are "auto-clearable" when building
    this.clearRemovableForConstruction(what, pos, angle)

    if (this.moveObjectsForConstruction(what, pos, angle, owningPlayer) === false) {
      // totally bogus. We tried to move our units out of the way, but they wouldn't.
      if (owningPlayer.getPlayerType() === PlayerType.PLAYER_HUMAN) {
        return null // ai gets to cheat.  jba.
      }
    }

    // do the build
    if (isDozer(constructorObject) && this.isLineBuildTemplate(what) === false) {
      const ai = constructorObject!.getAIUpdateInterface()

      if (ai) {
        ai.aiIdle(CommandSourceType.CMD_FROM_AI) // stop any current behavior.
        return ai.construct(what, pos, angle, owningPlayer, false)
      }
      return null
    } else {
      // create the new object.  We need to construct it with UnderConstruction set, since we are going to insta build it,
      // but we don't want to send double construction type events like power creation. onStructureConstructionComplete
      // is called below, so we need to simulate the proper object creation flow from the start.  Be like Dozer.
      const startingStatus = new ObjectStatusMaskType()
      if (what.isKindOf(KindOfType.KINDOF_STRUCTURE)) startingStatus.set_BitFlags(MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION))

      const obj = G.TheThingFactory!.newObject(what, owningPlayer.getDefaultTeam(), startingStatus)!
      obj.setProducer(constructorObject)

      // place on terrain surface
      const groundPos = new Coord3D()
      groundPos.x = pos.x
      groundPos.y = pos.y
      groundPos.z = G.TheTerrainLogic!.getGroundHeight(groundPos.x, groundPos.y)
      obj.setPosition(groundPos)

      obj.setOrientation(angle)

      G.TheAI!.pathfinder()!.addObjectToPathfindMap(obj)

      // notify the player that this thing has come into existence
      if (obj.isKindOf(KindOfType.KINDOF_STRUCTURE)) {
        // this is a cheat since this method is currently used by the solo AI to make
        // buildings out of thin air
        owningPlayer.onStructureCreated(constructorObject, obj)
        owningPlayer.onStructureConstructionComplete(constructorObject, obj, false)
      } else {
        owningPlayer.onUnitCreated(constructorObject, obj)

        // Call the voice created for the 1st object -- because it's possible to create multiple objects like redguards!
        const sound = obj.getTemplate()!.getPerUnitSound('VoiceCreated')!.clone()
        sound.setObjectID(obj.getID())
        G.TheAudio!.addAudioEvent(sound)
      }

      // Now onCreates were called at the constructor.  This magically created
      // thing needs to be considered as Built for Game specific stuff.
      for (const m of obj.getBehaviorModules()) {
        const create = m.getCreate()
        if (!create) continue

        create.onBuildComplete()
      }

      // Creation is another valid and essential time to call this. This building now Looks.
      obj.handlePartitionCellMaintenance()

      return obj
    }
  }

  /** using the "line placement" for objects (like walls etc) create that line of objects line */
  buildObjectLineNow(constructorObject: Object | null, what: ThingTemplate | null, start: Coord3D | null, end: Coord3D | null, angle: number, owningPlayer: Player | null): void {
    if (what === null || start === null || end === null) return

    // how big are each of our objects
    const objectSize = fround(what.getTemplateGeometryInfo().getMajorRadius() * 2)

    // what is our max tiling length we can make
    const maxObjects = G.TheWritableGlobalData!.m_maxLineBuildObjects

    // build an array of locations that we want to build from start to end
    const tileBuildInfo = this.buildTiledLocations(what, angle, start, end, objectSize, maxObjects, constructorObject)!

    // create an object at each position
    for (let i = 0; i < tileBuildInfo.tilesUsed; i++) this.buildObjectNow(constructorObject, what, tileBuildInfo.positions![i]!, angle, owningPlayer)
  }

  /**
   * This function will call the user callback at each "sample point" across the footprint
   * of where this object would be in the world.  The smaller the sample resolution param is
   * the more samples will be taken across the footprint area
   */
  iterateFootprint(build: ThingTemplate | null, buildOrientation: number, worldPos: Coord3D | null, sampleResolution: number, func: IterateFootprintFunc | null, funcUserData: unknown): void {
    if (build === null || worldPos === null || func === null) return

    // create a transform matrix for the object position at the specified angle, we will
    // iterate the object footprints in "local object extent space" and transform those
    // points using this matrix into the world coords for the object at the real
    // location and specified angle
    transform.Make_Identity()
    translation.Set(worldPos.x, worldPos.y, worldPos.z)
    transform.Adjust_Translation(translation)
    transform.Rotate_Z(buildOrientation)

    // get the bounding footprint rectangle for the geometry we're looking at
    let halfFootprintHeight: number
    let halfFootprintWidth: number
    if (build.getTemplateGeometryInfo().getGeomType() === GEOMETRY_BOX) {
      halfFootprintHeight = build.getTemplateGeometryInfo().getMinorRadius()
      halfFootprintWidth = build.getTemplateGeometryInfo().getMajorRadius()
    } else if (build.getTemplateGeometryInfo().getGeomType() === GEOMETRY_SPHERE || build.getTemplateGeometryInfo().getGeomType() === GEOMETRY_CYLINDER) {
      halfFootprintHeight = build.getTemplateGeometryInfo().getBoundingCircleRadius()
      halfFootprintWidth = build.getTemplateGeometryInfo().getBoundingCircleRadius()
    } else {
      return
    }

    // start at a corner of the extent ... box geometries have a major radius down
    // the X axis with the minor radius on the Y axis.  Note that we are allowing
    // the sample process to go an "extra" sample resolution outside of the
    // real extent here.  This is so that we can be sure to sample all of the
    // footprint area, if our sample point is outside of the actual extent footprint
    // area because of this we snap it back to sample on the exact edge
    for (let y = -halfFootprintHeight; y < fround(halfFootprintHeight + sampleResolution); y = fround(y + sampleResolution)) {
      // snap it to the actual extent since we can go over by one sample resolution
      if (y > halfFootprintHeight) y = halfFootprintHeight

      for (let x = -halfFootprintWidth; x < fround(halfFootprintWidth + sampleResolution); x = fround(x + sampleResolution)) {
        // snap it to the actual extent since we can go over by one sample resolution
        if (x > halfFootprintWidth) x = halfFootprintWidth

        // transform to world
        v.Set(x, y, G.TheTerrainLogic!.getGroundHeight(x, y))
        Matrix3D.Transform_Vector(transform, v, v)

        // for circular geometries we must actually be within the circle
        if (build.getTemplateGeometryInfo().getGeomType() === GEOMETRY_SPHERE || build.getTemplateGeometryInfo().getGeomType() === GEOMETRY_CYLINDER) {
          vector.x = fround(v.X - worldPos.x)
          vector.y = fround(v.Y - worldPos.y)
          // could be height too, radius is all the same for circles
          if (vector.length() > halfFootprintWidth) continue // ignore this point
        }

        samplePos.x = v.X
        samplePos.y = v.Y
        samplePos.z = G.TheTerrainLogic!.getGroundHeight(samplePos.x, samplePos.y)
        func(samplePos, funcUserData)
      }
    }
  }

  /** Check for objects preventing building at this location. */
  isLocationClearOfObjects(worldPos: Coord3D | null, build: ThingTemplate | null, angle: number, builderObject: Object | null, options: number, thePlayer: Player | null): LegalBuildCode {
    const onlyCheckEnemies = options === NO_ENEMY_OBJECT_OVERLAP
    const iter = G.ThePartitionManager!.iteratePotentialCollisions(worldPos, build!.getTemplateGeometryInfo(), angle)!
    for (let them = iter.first(); them; them = iter.next()) {
      let feedbackWithFailure = true

      const rel = builderObject ? builderObject.getRelationship(them) : NEUTRAL

      // Kris: If the object is stealthed and we can't see it, pretend we can build there.
      if (BitTest(options, IGNORE_STEALTHED)) {
        if (rel !== ALLIES) {
          if (
            them.testStatus(ObjectStatusTypes.OBJECT_STATUS_STEALTHED) &&
            !them.testStatus(ObjectStatusTypes.OBJECT_STATUS_DETECTED) &&
            !them.testStatus(ObjectStatusTypes.OBJECT_STATUS_DISGUISED)
          ) {
            if (BitTest(options, FAIL_STEALTHED_WITHOUT_FEEDBACK)) {
              feedbackWithFailure = false // We want to fail now but without feedback
            } else {
              continue
            }
          }
        }
      }

      // Kris: Patch 1.01 - November 5, 2003
      // Prevent busy units (black lotus hacking from being moved by trying to place a building -- exploit).
      if (rel === ALLIES) {
        if (them.testStatus(ObjectStatusTypes.OBJECT_STATUS_IS_USING_ABILITY) || (them.getAI() && them.getAI()!.isBusy())) {
          return LBC_OBJECTS_IN_THE_WAY
        }
      }

      // ignore any kind of class of objects that we will "remove" for building
      if (this.isRemovableForConstruction(them) === true) continue

      // ignore land mines, cluster mines and demo traps, since you can build on them
      // doing so will damage them during construction, by the way
      if (them.isKindOf(KindOfType.KINDOF_MINE)) continue

      // same story for inert things: ie, radiation fields, pings, and projectile streams (!)...
      if (them.isKindOf(KindOfType.KINDOF_INERT)) continue

      // an immobile object may obstruct our building depending on flags.
      if (them.isKindOf(KindOfType.KINDOF_IMMOBILE)) {
        if (onlyCheckEnemies && builderObject && rel !== ENEMIES) {
          continue
        }
        if (feedbackWithFailure) {
          G.TheTerrainVisual!.addFactionBib(them, true)
          return LBC_OBJECTS_IN_THE_WAY
        }
        return LBC_GENERIC_FAILURE
      }

      if (them.isDisabled()) {
        // Kris: If object is disabled, it can't move out of the way, thus you can't build there.
        if (feedbackWithFailure) {
          G.TheTerrainVisual!.addFactionBib(them, true)
          return LBC_OBJECTS_IN_THE_WAY
        }
        return LBC_GENERIC_FAILURE
      }

      // if this is an enemy object of the builder object (and therefore the thing
      // that will be constructed) we can't build here
      if (builderObject && rel === ENEMIES) {
        if (feedbackWithFailure) {
          G.TheTerrainVisual!.addFactionBib(them, true)
          return LBC_OBJECTS_IN_THE_WAY
        }
        return LBC_GENERIC_FAILURE
      }
    }

    if (onlyCheckEnemies) {
      return LBC_OK
    }
    // Check for overlapping exit areas.

    const range = fround(2 * fround(build!.getTemplateGeometryInfo().getMajorRadius() + build!.getTemplateGeometryInfo().getMinorRadius()))

    const f1 = new PartitionFilterAcceptByKindOf(MAKE_KINDOF_MASK(KindOfType.KINDOF_STRUCTURE), KINDOFMASK_NONE)

    const iter2 = G.ThePartitionManager!.iterateObjectsInRange_Coord3D_Real_DistanceCalculationType_PartitionFilter_IterOrderType(
      worldPos, range, DistanceCalculationType.FROM_BOUNDINGSPHERE_2D, [f1])!

    let myFactoryExitWidth = build!.getFactoryExitWidth()
    let myExtraWidth = build!.getFactoryExtraBibWidth()

    if (thePlayer && thePlayer.isSkirmishAIPlayer()) {
      // Skirmish ai adds a little extra around the edges so it doesn't build itself into a corner.
      if (myExtraWidth < fround(3 * PATHFIND_CELL_SIZE_F)) {
        myExtraWidth = fround(3 * PATHFIND_CELL_SIZE_F)
        myFactoryExitWidth = fround(myFactoryExitWidth - myExtraWidth)
        if (myFactoryExitWidth < 0) myFactoryExitWidth = 0
      }
    }

    let checkMyExit = false
    const myExitPos = new Coord3D()
    const myBounds = build!.getTemplateGeometryInfo().clone()
    myBounds.setMajorRadius(fround(myBounds.getMajorRadius() + myExtraWidth))
    if (myBounds.getGeomType() !== GEOMETRY_BOX) {
      myBounds.set(GEOMETRY_BOX, false, 40, myBounds.getMajorRadius(), myBounds.getMajorRadius())
    } else {
      myBounds.setMinorRadius(fround(myBounds.getMinorRadius() + myExtraWidth))
    }
    const myGeom = build!.getTemplateGeometryInfo().clone()
    if (myGeom.getGeomType() !== GEOMETRY_BOX) {
      myGeom.setMinorRadius(myGeom.getMajorRadius())
    }
    myGeom.setMajorRadius(fround(myFactoryExitWidth / 2))
    if (myFactoryExitWidth > 0) {
      myExitPos.set(worldPos!)
      checkMyExit = true
      const c = WWMath.Cos(angle)
      const s = WWMath.Sin(angle)
      const offset = fround(build!.getTemplateGeometryInfo().getMajorRadius() + fround(myFactoryExitWidth / 2))
      myExitPos.x = fround(myExitPos.x + fround(c * offset))
      myExitPos.y = fround(myExitPos.y + fround(s * offset))
    }

    const hisExitPos = new Coord3D()
    const hisBounds = myBounds.clone()
    const hisGeom = myGeom.clone()
    for (let them = iter2.first(); them; them = iter2.next()) {
      const rel = builderObject ? builderObject.getRelationship(them) : NEUTRAL
      // Kris: If the building is stealthed and we can't see it, pretend we can build there.
      if (BitTest(options, IGNORE_STEALTHED)) {
        if (rel !== ALLIES) {
          if (
            them.testStatus(ObjectStatusTypes.OBJECT_STATUS_STEALTHED) &&
            !them.testStatus(ObjectStatusTypes.OBJECT_STATUS_DETECTED) &&
            !them.testStatus(ObjectStatusTypes.OBJECT_STATUS_DISGUISED)
          ) {
            continue
          }
        }
      }

      // ignore any kind of class of objects that we will "remove" for building
      if (this.isRemovableForConstruction(them) === true) continue

      const themFactoryExitWidth = them.getTemplate()!.getFactoryExitWidth()
      const hisExtraWidth = them.getTemplate()!.getFactoryExtraBibWidth()

      let checkHisExit = false
      hisBounds.assign(them.getGeometryInfo())
      hisBounds.setMajorRadius(fround(hisBounds.getMajorRadius() + hisExtraWidth))
      if (hisBounds.getGeomType() !== GEOMETRY_BOX) {
        hisBounds.set(GEOMETRY_BOX, false, 40, hisBounds.getMajorRadius(), hisBounds.getMajorRadius())
      } else {
        hisBounds.setMinorRadius(fround(hisBounds.getMinorRadius() + myExtraWidth)) // a fault of the C++: not hisExtraWidth
      }
      hisGeom.assign(them.getGeometryInfo())
      hisGeom.setMajorRadius(fround(themFactoryExitWidth / 2))
      if (hisGeom.getGeomType() !== GEOMETRY_BOX) {
        hisGeom.setMinorRadius(them.getGeometryInfo().getMajorRadius())
      }
      if (themFactoryExitWidth > 0) {
        hisExitPos.set(them.getPosition()!)
        checkHisExit = true
        const c = WWMath.Cos(them.getOrientation())
        const s = WWMath.Sin(them.getOrientation())
        const offset = fround(them.getGeometryInfo().getMajorRadius() + fround(themFactoryExitWidth / 2))
        hisExitPos.x = fround(hisExitPos.x + fround(c * offset))
        hisExitPos.y = fround(hisExitPos.y + fround(s * offset))
      }
      if (G.ThePartitionManager!.geomCollidesWithGeom(them.getPosition(), hisBounds, them.getOrientation(), worldPos, myBounds, angle)) {
        G.TheTerrainVisual!.addFactionBib(them, true)
        return LBC_OBJECTS_IN_THE_WAY
      }
      if (!checkMyExit && !checkHisExit && !hisExtraWidth && !myExtraWidth) {
        continue // neither has extra exit space.
      }

      // an immobile object will obstruct our building no matter what team it's on
      if (them.isKindOf(KindOfType.KINDOF_IMMOBILE)) {
        // Check for overlap of my exit rectangle to his geom info.
        if (checkMyExit && G.ThePartitionManager!.geomCollidesWithGeom(them.getPosition(), hisBounds, them.getOrientation(), myExitPos, myGeom, angle)) {
          G.TheTerrainVisual!.addFactionBib(them, true)
          return LBC_OBJECTS_IN_THE_WAY
        }
        // Check for overlap of his exit rectangle with my geom info
        if (checkHisExit && G.ThePartitionManager!.geomCollidesWithGeom(hisExitPos, hisGeom, them.getOrientation(), worldPos, myBounds, angle)) {
          G.TheTerrainVisual!.addFactionBib(them, true)
          return LBC_OBJECTS_IN_THE_WAY
        }
        // Check both exit rectangles together.
        if (checkMyExit && checkHisExit && G.ThePartitionManager!.geomCollidesWithGeom(hisExitPos, hisGeom, them.getOrientation(), myExitPos, myGeom, angle)) {
          G.TheTerrainVisual!.addFactionBib(them, true)
          return LBC_OBJECTS_IN_THE_WAY
        }
      }
    }
    return LBC_OK
  }

  /** Query if we can build at this location.  'builderObject' is used for queries that require a pathfind check and should be null if not required */
  isLocationLegalToBuild(worldPos: Coord3D | null, build: ThingTemplate | null, angle: number, options: number, builderObject: Object | null, player: Player | null): LegalBuildCode {
    // You just can't never build off the map, regardless of options.  jba.
    G.TheTerrainLogic!.getMaximumPathfindExtent(mapExtent)
    if (!mapExtent.isInRegionNoZ(worldPos!)) {
      return LBC_RESTRICTED_TERRAIN
    }

    // check shroud level
    // This should be the first check, since returning other errors for shrouded areas could be used to game the system
    if (BitTest(options, SHROUD_REVEALED)) {
      G.ThePartitionManager!.worldToCell(worldPos!.x, worldPos!.y, cellRefX, cellRefY)
      let playerIndex = -1
      if (builderObject && builderObject.getControllingPlayer()) playerIndex = builderObject.getControllingPlayer()!.getPlayerIndex()
      if (G.ThePartitionManager!.getShroudStatusForPlayer(playerIndex, cellRefX.value, cellRefY.value) !== CellShroudStatus.CELLSHROUD_CLEAR) {
        return LBC_SHROUD
      }
    }

    // if NO_OBJECT_OVERLAP is set, we are not allowed to construct 'build' if it would overlap
    // any immobile objects, or an enemy object.  Friendly objects should politely
    // "move out of the way" when you build something where they're standing
    if (BitTest(options, NO_OBJECT_OVERLAP)) {
      const code = this.isLocationClearOfObjects(worldPos, build, angle, builderObject, options, player)
      if (code !== LBC_OK) {
        return code
      }
    }
    // if NO_ENEMY_OBJECT_OVERLAP is set, we are not allowed to construct 'build' if it would overlap
    // any enemy objects.  Friendly objects are ignored.
    if (BitTest(options, NO_ENEMY_OBJECT_OVERLAP)) {
      const code = this.isLocationClearOfObjects(worldPos, build, angle, builderObject, options, player)
      if (code !== LBC_OK) {
        return code
      }
    }

    if (build!.isKindOf(KindOfType.KINDOF_CANNOT_BUILD_NEAR_SUPPLIES) && G.TheWritableGlobalData!.m_SupplyBuildBorder > 0) {
      // special case for supply centers: can't build too close to supply sources
      const f1 = new PartitionFilterAcceptByKindOf(MAKE_KINDOF_MASK(KindOfType.KINDOF_SUPPLY_SOURCE), KINDOFMASK_NONE)

      // see if there are any reasonably close by
      const range = fround(build!.getTemplateGeometryInfo().getBoundingCircleRadius() + fround(G.TheWritableGlobalData!.m_SupplyBuildBorder * 2))
      const tooClose = G.ThePartitionManager!.getClosestObject_Coord3D_Real_DistanceCalculationType_PartitionFilter_Real_Coord3D(
        worldPos, range, DistanceCalculationType.FROM_BOUNDINGSPHERE_2D, [f1])
      if (tooClose !== null) {
        // yep, see if we would collide with an expanded version
        const tooCloseGeom = tooClose.getGeometryInfo().clone()
        tooCloseGeom.expandFootprint(G.TheWritableGlobalData!.m_SupplyBuildBorder)
        if (G.ThePartitionManager!.geomCollidesWithGeom(worldPos, build!.getTemplateGeometryInfo(), angle, tooClose.getPosition(), tooCloseGeom, tooClose.getOrientation())) {
          G.TheTerrainVisual!.addFactionBib(tooClose, true, G.TheWritableGlobalData!.m_SupplyBuildBorder)
          return LBC_TOO_CLOSE_TO_SUPPLIES
        }
      }
    }

    // if clear path is requested check to see if the builder object can get there (unless it's a structure)
    if (BitTest(options, CLEAR_PATH) && builderObject && !builderObject.isKindOf(KindOfType.KINDOF_IMMOBILE)) {
      const ai = builderObject.getAIUpdateInterface()

      // if there is no AI interface for this object, it cannot possible pass a clear path
      // check since it will never be able to move there
      if (ai === null) return LBC_NO_CLEAR_PATH

      if (ai.isQuickPathAvailable(worldPos) === false) return LBC_NO_CLEAR_PATH
    }

    // check basic terrain restrctions
    if (BitTest(options, TERRAIN_RESTRICTIONS)) {
      // we will take "samples" at this resolution across the footprint of where we are
      // going to build the structure
      const sampleResolution = MAP_XY_FACTOR

      // get the terrain extents
      G.TheTerrainLogic!.getExtent(terrainExtent)

      if (G.TheTerrainLogic!.getLayerForDestination(worldPos) !== PathfindLayerEnum.LAYER_GROUND) {
        // we're on a bridge.   This is somewhat restricted.
        return LBC_RESTRICTED_TERRAIN
      }

      // check the footprint of where the structure would go to be clear of any non-buildable
      // tiles and to make sure there isn't a restricted tile and to make sure it's "flat" enough
      G.TheTerrainLogic!.getExtent(sampleData.mapRegion)
      sampleData.terrainRestricted = false
      sampleData.hiZ = terrainExtent.lo.z // note we set hi point to lowest point
      sampleData.loZ = terrainExtent.hi.z // note we set lo point to highest point

      // quick check at triple res.
      this.iterateFootprint(build, angle, worldPos, fround(3 * sampleResolution), checkSampleBuildLocation, sampleData)
      if (sampleData.terrainRestricted) return LBC_RESTRICTED_TERRAIN
      // check if the height across the whole footprint area is too varied (not flat enough)
      if (fround(sampleData.hiZ - sampleData.loZ) > G.TheWritableGlobalData!.m_allowedHeightVariationForBuilding) return LBC_NOT_FLAT_ENOUGH

      // careful check at full res.
      this.iterateFootprint(build, angle, worldPos, sampleResolution, checkSampleBuildLocation, sampleData)
      if (sampleData.terrainRestricted) return LBC_RESTRICTED_TERRAIN
      // check if the height across the whole footprint area is too varied (not flat enough)
      if (fround(sampleData.hiZ - sampleData.loZ) > G.TheWritableGlobalData!.m_allowedHeightVariationForBuilding) return LBC_NOT_FLAT_ENOUGH
    }

    // we passed all the checks
    return LBC_OK
  }

  /** Adds bib highlighting for this location. */
  addBibs(worldPos: Coord3D | null, build: ThingTemplate | null): void {
    let range = build!.friend_calcVisionRange()
    range = fround(range + fround(3 * build!.getTemplateGeometryInfo().getMajorRadius()))

    const f1 = new PartitionFilterAcceptByKindOf(MAKE_KINDOF_MASK(KindOfType.KINDOF_STRUCTURE), KINDOFMASK_NONE)

    const iter = G.ThePartitionManager!.iterateObjectsInRange_Coord3D_Real_DistanceCalculationType_PartitionFilter_IterOrderType(
      worldPos, range, DistanceCalculationType.FROM_BOUNDINGSPHERE_2D, [f1])!
    for (let them = iter.first(); them; them = iter.next()) {
      // ignore any kind of class of objects that we will "remove" for building
      if (this.isRemovableForConstruction(them) === true) continue

      if (them.isKindOf(KindOfType.KINDOF_IMMOBILE)) {
        G.TheTerrainVisual!.addFactionBib(them, true)
      }
    }
  }

  /**
   * Tiling wall object helper function, we can use this to "tile" walls when building.
   * This function will fill out the ARRAY world positions named 'positions' starting
   * at the 'start' point in the world and going to the 'end' point in the world.  No
   * more than 'maxTiles' will be considered and if the position of any one of
   * the objects in the chain is illegal the chain stops there.  The number of objects
   * actually used for the tiling is returned along with a pointer to the array
   * of positions in the tile build info.
   */
  buildTiledLocations(
    thingBeingTiled: ThingTemplate | null, angle: number, start: Coord3D | null, end: Coord3D | null, tilingSize: number, maxTiles: number, builderObject: Object | null,
  ): BuildAssistant_TileBuildInfo | null {
    if (start === null || end === null) return null

    // we will fill out our own internal array of positions, it better be big enough to
    // accomodate max tiles, if it's not lets make it bigger!
    if (maxTiles > this.m_buildPositionSize) {
      this.m_buildPositions = Array.from({ length: maxTiles }, () => new Coord3D())
      this.m_buildPositionSize = maxTiles
    }
    const positions = this.m_buildPositions!

    // compute a vector from the start of the line in the world to the end
    const placementVector = new Coord3D()
    placementVector.x = fround(end.x - start.x)
    placementVector.y = fround(end.y - start.y)
    placementVector.z = 0 // end->z - start->z;

    // get the lengh of the placement vector in the world, we'll use this to see how
    // many objects we'll need to fill the entire line
    const placementLength = placementVector.length()

    // first see how many objects we're going to need to go from the placement
    // line start to the placement line end, we are guaranteed to have one thing (+1)
    let tilesNeeded = (REAL_TO_INT(fround(placementLength / tilingSize)) + 1) | 0

    // we have a max that we are allowed to build to
    if (tilesNeeded > maxTiles) tilesNeeded = maxTiles

    // we're guaranteed to have at least one object so lets take care of that position now
    positions[0]!.set(start)

    // march down each object and set the position based on its position in the line.
    // note that we're skipping the first one because we've already set it explicitly
    // and are guaranteed to have at least one object
    let tilesUsed = 1 // actual objects "tiled", we are guaranteed to have at least one
    const pos = new Coord3D()
    const v = placementVector.clone()
    v.normalize()
    for (let i = 1; i < tilesNeeded; i++) {
      // compute position of object
      pos.x = fround(fround(v.x * fround(tilingSize * i)) + start.x)
      pos.y = fround(fround(v.y * fround(tilingSize * i)) + start.y)
      pos.z = G.TheTerrainLogic!.getGroundHeight(pos.x, pos.y)

      // check for a legal position to be at and stop the tiling process if that becomes broken
      if (
        this.isLocationLegalToBuild(
          pos, thingBeingTiled, angle, USE_QUICK_PATHFIND | TERRAIN_RESTRICTIONS | CLEAR_PATH | NO_OBJECT_OVERLAP | SHROUD_REVEALED, builderObject, null,
        ) !== LBC_OK
      ) {
        break
      }

      // save the position in the output array
      positions[i]!.set(pos)

      // we have now actually used one more "tile"
      tilesUsed++
    }

    // return a struct filled out with the actual tiles used and the array of locations
    tileInfo.tilesUsed = tilesUsed
    tileInfo.positions = positions
    return tileInfo
  }

  /** return the "scratch pad" array that can be used to create a line of build locations */
  getBuildLocations(): Coord3D[] | null { return this.m_buildPositions }

  /** is the template a line build object, like a wall */
  isLineBuildTemplate(tTemplate: ThingTemplate | null): boolean {
    if (tTemplate === null) return false

    if (tTemplate.isKindOf(KindOfType.KINDOF_LINEBUILD)) return true

    return false // not a line build object
  }

  /**
   * This method will check to make sure it is possible to build the requested unit.  The
   * builder object MUST be present since all construction comes comes from either a Dozer or
   * a production building.  The player must have satisfied the prereqs for 'whatToBuild'
   * This does NOT check available money (see canMakeUnit)
   */
  isPossibleToMakeUnit(builder: Object | null, whatToBuild: ThingTemplate | null): boolean {
    if (builder === null || whatToBuild === null) return false

    // get the command set for the producer object
    const commandSet = G.TheControlBar!.findCommandSet(builder.getCommandSetString())

    // if no command set we cannot build anything
    if (commandSet === null) return false

    // scan the command set, we must find whatToBuild as one of the "build" commands available
    // in the command set.  We want to have all players run this logic on all their machines
    // so that nobody can hack one game and cheat to make stuff that they can't usually make
    let foundCommand: CommandButton | null = null
    for (let i = 0; i < MAX_COMMANDS_PER_SET; i++) {
      // get this button
      const commandButton = commandSet.getCommandButton(i)
      if (
        commandButton &&
        (commandButton.getCommandType() === GUICommandType.GUI_COMMAND_UNIT_BUILD || commandButton.getCommandType() === GUICommandType.GUI_COMMAND_DOZER_CONSTRUCT) &&
        commandButton.getThingTemplate() &&
        commandButton.getThingTemplate()!.isEquivalentTo(whatToBuild)
      ) {
        foundCommand = commandButton
      }
    }
    if (foundCommand === null) return false

    // make sure that the player can actually make this unit by checking prereqs and such
    const player = builder.getControllingPlayer()!
    if (player.canBuild(foundCommand.getThingTemplate()) === false) return false

    // all is well
    return true
  }

  /**
   * This method will check to make sure it is possible to build the requested unit. and
   * that the player has enough money for 'whatToBuild'
   */
  canMakeUnit(builder: Object | null, whatToBuild: ThingTemplate | null): CanMakeType {
    if (builder === null || whatToBuild === null) return CanMakeType.CANMAKE_NO_PREREQ

    if (builder.testScriptStatusBit(ObjectScriptStatusBit.OBJECT_STATUS_SCRIPT_DISABLED) || builder.testScriptStatusBit(ObjectScriptStatusBit.OBJECT_STATUS_SCRIPT_UNPOWERED)) {
      return CanMakeType.CANMAKE_FACTORY_IS_DISABLED
    }

    const pu = builder.getProductionUpdateInterface()

    // If our builder is actually constructing an object via a special power, then allow it if the templates match.
    // It's possible they won't match because a GLA command center could be in "place sneak attack" mode, and queue
    // up a worker in the meantime.
    if (pu && pu.getSpecialPowerConstructionCommandButton() && pu.getSpecialPowerConstructionCommandButton()!.getThingTemplate() === whatToBuild) {
      return CanMakeType.CANMAKE_OK
    }

    const player = builder.getControllingPlayer()

    // make sure we're not maxed out for this type of unit.
    // Warning: isPossibleToMakeUnit() now implicitly calls
    // canBuildMoreOfType(), so do this check first
    if (player && !player.canBuildMoreOfType(whatToBuild)) return CanMakeType.CANMAKE_MAXED_OUT_FOR_PLAYER

    if (!this.isPossibleToMakeUnit(builder, whatToBuild)) return CanMakeType.CANMAKE_NO_PREREQ

    if (pu !== null) {
      const cmt = pu.canQueueCreateUnit(whatToBuild)
      if (cmt !== CanMakeType.CANMAKE_OK) return cmt
    }

    // make sure we have enough money to build this
    const money = player!.getMoney()!
    if (whatToBuild.calcCostToBuild(player) >>> 0 > money.countMoney()) return CanMakeType.CANMAKE_NO_MONEY

    return CanMakeType.CANMAKE_OK
  }

  /**
   * Some objects will be automatically removed when something is built on them so they
   * aren't considered as obstacles when placing them
   */
  isRemovableForConstruction(obj: Object | null): boolean {
    if (obj === null) return false

    if (obj.isKindOf(KindOfType.KINDOF_INERT)) return false

    // all shrubbery can be removed
    if (obj.isKindOf(KindOfType.KINDOF_SHRUBBERY)) return true

    // anything with a kindof marked as cleared by build can be removed
    if (obj.isKindOf(KindOfType.KINDOF_CLEARED_BY_BUILD)) return true

    // Rubble, scrap & dead units can be cleared.
    if (obj.isEffectivelyDead()) return true

    // not removable
    return false
  }

  /**
   * Given that we are about to build 'whatToBuild' remove all the objects that are in the
   * 'footprint' of where the build will take place that can be auto-removed for construction
   */
  clearRemovableForConstruction(whatToBuild: ThingTemplate, pos: Coord3D, angle: number): void {
    const iter = G.ThePartitionManager!.iteratePotentialCollisions(pos, whatToBuild.getTemplateGeometryInfo(), angle)!
    for (let them = iter.first(); them; them = iter.next()) {
      // UI feedback objects (always selectable) never get destroyed by construction, but also should never
      // trip any of the other side effects of placing them in isRemovableForConstruction()
      if (this.isRemovableForConstruction(them) === true && !them.isKindOf(KindOfType.KINDOF_ALWAYS_SELECTABLE)) G.TheGameLogic!.destroyObject(them)
    }
    G.TheTerrainVisual!.removeTreesAndPropsForConstruction(pos, whatToBuild.getTemplateGeometryInfo(), angle)
  }

  /**
   * clearRemovable is set up to delete objects that should cease to exist (for instance, trees).
   * moveObjects will move objects that are owned by the player. It will also return false if
   * the association with the object is enemy. (We can move neutral things)
   */
  moveObjectsForConstruction(whatToBuild: ThingTemplate, pos: Coord3D, angle: number, playerToBuild: Player): boolean {
    const gi = new GeometryInfo(GEOMETRY_BOX, false, 10, whatToBuild.getTemplateGeometryInfo().getMajorRadius(), whatToBuild.getTemplateGeometryInfo().getMajorRadius())
    if (whatToBuild.getTemplateGeometryInfo().getGeomType() === GEOMETRY_BOX) {
      gi.assign(whatToBuild.getTemplateGeometryInfo())
    }
    const iter = G.ThePartitionManager!.iteratePotentialCollisions(pos, gi, angle)!
    let anyUnmovables = false

    let radius = fround(WWMath.Sqrt_double(WWMath.Pow(gi.getMajorRadius(), 2) + WWMath.Pow(gi.getMinorRadius(), 2)))
    radius = fround(radius * fround(1.4)) // Fudge the distance,

    for (let them = iter.first(); them; them = iter.next()) {
      // ignore land mines, cluster mines and demo traps, since you can build on them
      // doing so will damage them during construction, by the way
      if (them.isKindOf(KindOfType.KINDOF_MINE)) continue

      // same story for inert things: ie, radiation fields, pings, and projectile streams (!)...
      if (them.isKindOf(KindOfType.KINDOF_INERT)) continue

      // Skip KINDOF_ALWAYS_SELECTABLE and isRemovableForConstruction, because if it is
      // RemovableForConstruction, it just got destroyed, and won't actually be gone until
      // the end of the frame.  jba.
      if (!them.isKindOf(KindOfType.KINDOF_ALWAYS_SELECTABLE) && !this.isRemovableForConstruction(them)) {
        const rel = playerToBuild.getRelationship(them.getTeam())

        if (rel === NEUTRAL || rel === ALLIES) {
          // Pick a point outside of the construction and tell those fools to move there.
          // Pick an arbitrary direction and tell the unit to move there, at a distance greater
          // than the object's radius.
          const ai = them.getAIUpdateInterface()
          if (ai) {
            // Vary the distance to move between one half the diameter of the building (roughly)
            // and 1.5 times the diameter of the building
            const variedRadius = fround(GameLogicRandomValueReal(0.5, 1.5) * radius)

            const destPos = new Coord3D()
            const dir = GameLogicRandomValueReal(-PI, PI)
            const vec = new Vector3(variedRadius, 0, 0)
            vec.Rotate_Z(dir)

            destPos.x = fround(pos.x + vec.X)
            destPos.y = fround(pos.y + vec.Y)
            destPos.z = fround(pos.z + vec.Z)

            // note that this is an extra-special case... even if the unit's mood is "sleep"
            // it still needs to move here. (units with an ai mood of "sleep" won't respond to
            // any AI commands. this is a special case that ignores the "sleep" ai mood.) (srj)
            ai.aiMoveToPositionEvenIfSleeping(destPos, CommandSourceType.CMD_FROM_AI)
          } else {
            anyUnmovables = true
          }
        } else {
          anyUnmovables = true
        }
      }
    }

    return !anyUnmovables
  }

  /** Start the process for selling the object in question */
  sellObject(obj: Object | null): void {
    if (obj === null) return

    // we can only sell structures ... sanity check this
    if (obj.isKindOf(KindOfType.KINDOF_STRUCTURE) === false) return

    // if object already has an entry in the sell list, we shouldn't try to sell it again
    for (const sellInfo of this.m_sellList) {
      if (sellInfo.m_id === obj.getID()) return
    }

    // set the construction percent of this object just below 100.0% so we can start counting down
    obj.setConstructionPercent(fround(99.9))

    // add this object to the list of objects being sold
    const sellInfo = new ObjectSellInfo()
    sellInfo.m_id = obj.getID()
    sellInfo.m_sellFrame = G.TheGameLogic!.getFrame()
    this.m_sellList.unshift(sellInfo)

    // set the model condition in the drawable for this object that will show the buildup
    // scaffold and adjust the model height by construction percent
    obj.setModelConditionFlags(
      MAKE_MODELCONDITION_MASK(ModelConditionFlagType.MODELCONDITION_PARTIALLY_CONSTRUCTED, ModelConditionFlagType.MODELCONDITION_ACTIVELY_BEING_CONSTRUCTED),
    )

    // set this object as under de-construction (sold).  It is still a legal target, since you get the money at
    // the completion of sale.
    obj.setStatus(MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_SOLD, ObjectStatusTypes.OBJECT_STATUS_UNSELECTABLE))

    // for everybody, unselect them at this time.  You can't just deselect a drawable.  Selection is a logic property.
    G.TheGameLogic!.deselectObject(obj, PLAYERMASK_ALL, true)

    // set the animation durations so that the regular build up loop animations can be
    // done a bit faster for selling
    const draw = obj.getDrawable()
    if (draw) draw.setAnimationLoopDuration(fround(TOTAL_FRAMES_TO_SELL_OBJECT / 2) >>> 0)

    // We also need to refund all production for the object at start-of-sell time
    const production = obj.getProductionUpdateInterface()
    if (production) {
      production.cancelAndRefundAllProduction()
    }

    // Tell the contain module so it can decide what to do.
    const contain = obj.getContain()
    if (contain) {
      contain.onSelling()
    }

    // Tell it to stop attacking or anything else it is doing
    if (obj.getAI()) obj.getAI()!.aiIdle(CommandSourceType.CMD_FROM_AI)

    // if it has parking places, kill anything parked there.
    for (const i of obj.getBehaviorModules()) {
      const pp = i.getParkingPlaceBehaviorInterface()
      if (pp) {
        pp.killAllParkedUnits()
        break
      }
    }

    // destroy any mines that are owned by this structure, right now.
    // unfortunately, structures don't keep list of mines they own, so we must do
    // this the hard way :-( [fortunately, this doens't happen very often, so this
    // is probably an acceptable, if icky, solution.] (srj)
    for (let mine = G.TheGameLogic!.getFirstObject(); mine; mine = mine.getNextObject()) {
      if (mine.isKindOf(KindOfType.KINDOF_MINE)) {
        if (mine.getProducerID() === obj.getID()) {
          G.TheGameLogic!.destroyObject(mine)
        }
      }
    }
  }
}
