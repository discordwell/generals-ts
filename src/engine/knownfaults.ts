// Ours and not translated: what the repairs of the original's known faults (Pro.repairs, prorules.ts) ask at more than one of the places where a fault begins. docs/repairs.md says what each fault is.

import {
  AttackNugget, CommandSourceType, Coord2D, Coord3D, Cos, type DamageInfoInput, DamageType, FindPositionOptions, G, type GeometryInfo, GeometryType, ICoord2D, KindOfType, type Object, ObjectStatusTypes, OCLSpecialPower, PATHFIND_CELL_SIZE_F, type Path, type PathfindCell, PathfindCell_CellType, PathfindZoneManager_UNINITIALIZED_ZONE,
  PathfindLayerEnum, Pro, REAL_TO_INT_FLOOR, type ScienceType, Sin, type ThingTemplate, CrushDie, type DamageInfo, DestroyDie, InstantDeathBehavior, KeepObjectDie, AIStateType,
} from './all.ts'

const fround = Math.fround
const { CELL_CLEAR, CELL_RUBBLE, CELL_OBSTACLE } = PathfindCell_CellType

/** A building that somebody is still putting up */
export const isUnfinished = (object: Object | null): boolean => object !== null && object.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)

/** A crate that gives something to anybody. What the vehicles of one side leave for another is scrap, and to clear that away is fair. */
export const isPrize = (object: Object): boolean => object.isKindOf(KindOfType.KINDOF_CRATE) && !object.getBehaviorModules().some(module => module.getCollide()?.isSalvageCrateCollide())

/** The heat of a microwave tank cooks soldiers. Of a building with men it hurt the walls a little, and all the men through them. */
export const isHeatOnWalls = (object: Object, damage: DamageInfoInput): boolean => Pro.repairs !== 0 && damage.m_damageType === DamageType.DAMAGE_MICROWAVE && object.isKindOf(KindOfType.KINDOF_STRUCTURE)

/**
 * A general whose own version of a unit needs no promotion cannot build the version of a sister general in her captured factory, since that one needs it, and he cannot choose it.
 * He has it from the start. The versions of a unit have the same picture on their buttons.
 */
export function sciencesOfOwnUnits(side: string): ScienceType[] {
  const sciences = (thing: ThingTemplate): ScienceType[] => thing.m_prereqInfo.flatMap(({ m_prereqSciences }) => m_prereqSciences)
  const buildable: ThingTemplate[] = []
  for (let thing = G.TheThingFactory!.firstTemplate(); thing; thing = thing.friend_getNextTemplate()) if (thing.m_pictureName !== '' && !thing.isKindOf(KindOfType.KINDOF_STRUCTURE) && thing.isBuildableItem()) buildable.push(thing)
  const own = new Set(buildable.filter(thing => thing.getDefaultOwningSide() === side && sciences(thing).length === 0).map(({ m_pictureName }) => m_pictureName))
  return [...new Set(buildable.filter(({ m_pictureName }) => own.has(m_pictureName)).flatMap(sciences))].sort((a, b) => a - b)
}

/** Does he clear a mine or a trap away? */
export const isClearing = (object: Object, victim: Object): boolean => object.getCurrentWeapon()?.getDamageType() === DamageType.DAMAGE_DISARM && (victim.isKindOf(KindOfType.KINDOF_MINE) || victim.isKindOf(KindOfType.KINDOF_BOOBY_TRAP) || victim.isKindOf(KindOfType.KINDOF_DEMOTRAP))

/** Has this unit no module that ends it after such a death? A bomb that has burst may have to burst once more. */
export const isLeftLying = (unit: Object, damage: DamageInfo | null): boolean => unit.getAI() !== null && !unit.isKindOf(KindOfType.KINDOF_PROJECTILE) && !unit.getBehaviorModules().some(module =>
  module.getSlowDeathBehaviorInterface()?.isDieApplicable(damage) || ((module instanceof DestroyDie || module instanceof InstantDeathBehavior || module instanceof KeepObjectDie || module instanceof CrushDie) && module.isDieApplicable(damage)))

/** What somebody has dropped or left behind, as a fire or a mine, gives its kills to him, or to the one who learns from him. What has an AI, as a drone or a soldier who is sent for, is somebody of his own. */
export function learnFrom(maker: Object, made: Object): void {
  const his = maker.getExperienceTracker(), its = made.getExperienceTracker()
  if (his?.isAcceptingExperiencePoints() && its && made.getAI() === null) its.setExperienceSink(his.getExperienceSink() || maker.getID())
}

/** Is it inside of something, itself or what carries it? */
export function isShutUp(object: Object): boolean {
  for (let inside = object, outside = inside.getContainedBy(); outside; inside = outside, outside = inside.getContainedBy()) if (outside.getContain()?.isEnclosingContainerFor(inside)) return true
  return false
}

/** The special power to which its weapon belongs, which fires it when its time has come */
export function powerThatArms(object: Object): OCLSpecialPower | null {
  if (!object.isKindOf(KindOfType.KINDOF_STRUCTURE)) return null
  return object.getBehaviorModules().find((module): module is OCLSpecialPower => module instanceof OCLSpecialPower && (module.findOCL()?.m_nuggets.some(nugget => nugget instanceof AttackNugget) ?? false)) ?? null
}

/** Is this point on the ground that something of this shape covers there, or nearer to it than `margin`? */
function isCovered(point: Coord3D, place: Coord3D, shape: GeometryInfo, angle: number, margin = 0): boolean {
  const x = point.x - place.x, y = point.y - place.y
  if (shape.getGeomType() !== GeometryType.GEOMETRY_BOX) return Math.sqrt(x * x + y * y) < shape.getMajorRadius() + margin
  const cos = Cos(angle), sin = Sin(angle)
  return Math.abs(x * cos + y * sin) < shape.getMajorRadius() + margin && Math.abs(y * cos - x * sin) < shape.getMinorRadius() + margin
}

/** As far apart are the places that placeBeside tries, and so far from the building it looks. */
const STEP = 10
const FAR = 100
/** No place at the other end of a cliff, as in DozerAIUpdate::findGoodBuildOrRepairPosition */
const HIGHER = 10

/**
 * Where a building was begun, or has gone, the zones of the ground are worked out anew after ten seconds, and until then nobody knows what can be reached from there. This is the unit's own place when its zone is known, and otherwise
 * the first ground with a zone that one comes to over the cells without one, or null when they are shut in.
 */
function knownGround(unit: Object): Coord3D | null {
  const at = unit.getPosition()!, pathfinder = G.TheAI!.pathfinder()!, surfaces = unit.getAI()!.getLocomotorSet().getValidSurfaces()
  const isKnown = (cell: PathfindCell): boolean => pathfinder.m_zoneManager.getEffectiveZone(surfaces, false, cell.getZone()) !== PathfindZoneManager_UNINITIALIZED_ZONE
  const own = pathfinder.getClippedCell(unit.getLayer(), at)
  if (own === null || isKnown(own)) return at
  const cells = [new ICoord2D(REAL_TO_INT_FLOOR(fround(at.x / PATHFIND_CELL_SIZE_F)), REAL_TO_INT_FLOOR(fround(at.y / PATHFIND_CELL_SIZE_F)))], seen = new Set([own])
  for (const { x, y } of cells) {
    for (const [i, j] of [[x + 1, y], [x, y + 1], [x - 1, y], [x, y - 1]] as const) {
      const cell = pathfinder.getCell(PathfindLayerEnum.LAYER_GROUND, i, j)
      if (cell === null || seen.has(cell)) continue
      seen.add(cell)
      const type = cell.getType(), isFlat = type === CELL_CLEAR || type === CELL_RUBBLE
      if (!isKnown(cell)) {
        if (isFlat || type === CELL_OBSTACLE) cells.push(new ICoord2D(i, j))
      } else if (isFlat) {
        const place = new Coord3D(fround((i + 0.5) * PATHFIND_CELL_SIZE_F), fround((j + 0.5) * PATHFIND_CELL_SIZE_F))
        place.z = G.TheTerrainLogic!.getGroundHeight(place.x, place.y)
        return place
      }
    }
  }
  return null
}

/** The first free place beside a building, or where one is to stand, that this unit can reach: from its own side on around the building, then farther out. */
function placeBeside(unit: Object, place: Coord3D, shape: GeometryInfo, angle: number): Coord3D | null {
  const options = new FindPositionOptions(), result = new Coord3D(), margin = unit.getGeometryInfo().getMajorRadius()
  const pathfinder = G.TheAI!.pathfinder()!, ground = knownGround(unit)
  if (ground === null) return null
  options.ignoreObject = unit
  options.maxZDelta = HIGHER
  const from = unit.getPosition()!, side = new Coord2D(fround(from.x - place.x), fround(from.y - place.y)).toAngle()
  const nearest = shape.getGeomType() === GeometryType.GEOMETRY_BOX ? Math.min(shape.getMajorRadius(), shape.getMinorRadius()) : shape.getMajorRadius()
  for (let distance = fround(nearest + margin); distance < shape.getBoundingCircleRadius() + FAR; distance = fround(distance + STEP)) {
    const count = Math.ceil(6 * distance / STEP)
    for (let i = 0; i < count; i++) {
      const turn = fround(side + fround((i & 1 ? -(i + 1) : i) * Math.PI / count))
      if (
        G.ThePartitionManager!.tryPosition(place, distance, turn, options, result) && !isCovered(result, place, shape, angle, margin) &&
        pathfinder.clientSafeQuickDoesPathExist(unit.getAI()!.getLocomotorSet(), ground, result)
      ) return result
    }
  }
  return null
}

/** A builder who stands where his building is to stand: where he gets out from under it. 'boxed in' when he does not, null when he stands somewhere else. */
export function wayOutOfSite(builder: Object, place: Coord3D, shape: GeometryInfo, angle: number): Coord3D | 'boxed in' | null {
  return isCovered(builder.getPosition()!, place, shape, angle) ? placeBeside(builder, place, shape, angle) ?? 'boxed in' : null
}

/** Can the unit not get to this place, although the original says yes because the zone of the ground below it is not known? */
export function isCutOff(unit: Object, place: Coord3D): boolean {
  const from = knownGround(unit)
  return from === null || (from !== unit.getPosition() && !G.TheAI!.pathfinder()!.clientSafeQuickDoesPathExistForUI(unit.getAI()!.getLocomotorSet(), from, place))
}

/** Whoever has done what his player ordered and stands inside the walls of a building, without having gone into it, comes out. A map may put others there on purpose. */
export function leaveWalls(unit: Object): boolean {
  const ai = unit.getAI()!
  if (ai.getLastCommandSource() !== CommandSourceType.CMD_FROM_PLAYER || unit.getContainedBy() || unit.getLayer() !== PathfindLayerEnum.LAYER_GROUND || !unit.isMobile() || unit.isKindOf(KindOfType.KINDOF_AIRCRAFT) || !ai.isDoingGroundMovement()) return false
  const at = unit.getPosition()!
  const cell = G.TheAI!.pathfinder()!.getCell(PathfindLayerEnum.LAYER_GROUND, REAL_TO_INT_FLOOR(fround(at.x / PATHFIND_CELL_SIZE_F)), REAL_TO_INT_FLOOR(fround(at.y / PATHFIND_CELL_SIZE_F)))
  const building = cell && G.TheGameLogic!.findObjectByID(cell.getObstacleID())
  if (!building || !isCovered(at, building.getPosition()!, building.getGeometryInfo(), building.getOrientation())) return false
  // A builder at his work, who captures or lays charges, or who is a part of the building
  if (unit.testStatus(ObjectStatusTypes.OBJECT_STATUS_IS_USING_ABILITY) || ai.getDozerAIInterface()?.isAnyTaskPending()) return false
  if (unit.getBehaviorModules().some(module => module.getSlavedUpdateInterface()?.getSlaverID() === building.getID())) return false
  const place = placeBeside(unit, building.getPosition()!, building.getGeometryInfo(), building.getOrientation())
  if (place) ai.aiMoveToPosition(place, CommandSourceType.CMD_FROM_AI)
  return place !== null
}

function leadsThrough(path: Path, place: Coord3D, radius: number): boolean {
  for (let node = path.getFirstNode(), next; node && (next = node.getNextOptimized()); node = next) {
    const from = node.getPosition()!, to = next.getPosition()!
    const x = to.x - from.x, y = to.y - from.y, length = x * x + y * y
    const part = length === 0 ? 0 : Math.min(1, Math.max(0, ((place.x - from.x) * x + (place.y - from.y) * y) / length))
    const dx = from.x + part * x - place.x, dy = from.y + part * y - place.y
    if (dx * dx + dy * dy < radius * radius) return true
  }
  return false
}

/** A building stands now where others have their way. */
export function lookForOtherWays(building: Object): void {
  if (G.TheGameLogic!.getFrame() === 0) return // The map is still being filled.
  const radius = building.getGeometryInfo().getBoundingCircleRadius() + PATHFIND_CELL_SIZE_F
  for (let unit = G.TheGameLogic!.getFirstObject(); unit; unit = unit.getNextObject()) {
    const ai = unit.getAI(), path = ai?.getPath()
    if (path && ai!.isDoingGroundMovement() && ai!.getIgnoredObstacleID() !== building.getID() && leadsThrough(path, building.getPosition()!, radius)) ai!.lookForWayAgain()
  }
}

/** A closed fault: whoever had laid a charge on an empty car got in when he touched it on his way off, and was gone for ever. */
export function wantsToGetIn(soldier: Object): boolean {
  return soldier.getAI()!.getStateMachine()!.getCurrentStateID() === AIStateType.AI_ENTER
}
