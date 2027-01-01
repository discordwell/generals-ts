//! Ours and not translated: of knownfaults.ts what the repairs around a building site ask. docs/repairs.md says what each fault is.

use crate::*;
use ai::AIUpdateInterfaceMembers;
use enums::{CommandSourceType, GeometryType, KindOfType, ObjectStatusTypes, PathfindCell_CellType, PathfindLayerEnum};
use math::basetype::{Coord2D, Coord3D};
use math::trig::{Cos, Sin};
use object::*;
use partition::tryPosition;
use world::W;

/// A crate that gives something to anybody. What the vehicles of one side leave for another is scrap, and to clear that away is fair.
pub fn isPrize(w: &W, object: Obj) -> bool {
    Object::isKindOf(w, object, KindOfType::KINDOF_CRATE) && w[object].m_behaviors.iter().all(|module| module.class() != classes::SALVAGE_CRATE_COLLIDE)
}

/// Is this point on the ground that something of this shape covers there, or nearer to it than `margin`?
fn isCovered(point: &Coord3D, place: &Coord3D, shape: &GeometryInfo, angle: Real, margin: Real) -> bool {
    let (x, y) = (point.x - place.x, point.y - place.y);
    if shape.m_type != GeometryType::GEOMETRY_BOX {
        return (x * x + y * y).sqrt() < shape.m_majorRadius + margin;
    }
    let (cos, sin) = (Cos(angle), Sin(angle));
    (x * cos + y * sin).abs() < shape.m_majorRadius + margin && (y * cos - x * sin).abs() < shape.m_minorRadius + margin
}
/// As far apart are the places that placeBeside tries, and so far from the building it looks.
const STEP: Real = 10.0;
const FAR: Real = 100.0;
/// No place at the other end of a cliff, as in DozerAIUpdate::findGoodBuildOrRepairPosition
const HIGHER: Real = 10.0;
/// The first free place beside a building, or where one is to stand, that this unit can reach: from its own side on around the building, then farther out.
fn placeBeside(w: &W, unit: Obj, place: &Coord3D, shape: &GeometryInfo, angle: Real) -> Option<Coord3D> {
    let margin = w[unit].m_geometryInfo.m_majorRadius;
    let ground = Pathfinder_knownGround(w, unit)?;
    let options = FindPositionOptions { ignoreObject: Some(unit), maxZDelta: HIGHER, ..Default::default() };
    let from = w[unit].getPosition();
    let side = Coord2D { x: from.x - place.x, y: from.y - place.y }.toAngle();
    let isNarrow = shape.m_type == GeometryType::GEOMETRY_BOX && shape.m_minorRadius < shape.m_majorRadius;
    let nearest = if isNarrow { shape.m_minorRadius } else { shape.m_majorRadius };
    let mut distance = nearest + margin;
    while distance < shape.m_boundingCircleRadius + FAR {
        let count = (6.0 * distance / STEP).ceil() as i32;
        for i in 0..count {
            // to the left and to the right by turns
            let turn = (if i & 1 == 1 { -(i + 1) } else { i }) as Real * std::f32::consts::PI / count as Real;
            if let Some(found) = tryPosition(w, place, distance, side + turn, &options)
                && !isCovered(&found, place, shape, angle, margin)
                && Pathfinder_canReach(w, unit, &ground, &found)
            {
                return Some(found);
            }
        }
        distance += STEP
    }
    None
}
pub enum WayOut {
    StandsElsewhere,
    To(Coord3D),
    BoxedIn,
}
/// A builder who stands where his building is to stand: where he gets out from under it.
pub fn wayOutOfSite(w: &W, builder: Obj, place: &Coord3D, shape: &GeometryInfo, angle: Real) -> WayOut {
    if !isCovered(w[builder].getPosition(), place, shape, angle, 0.0) {
        return WayOut::StandsElsewhere;
    }
    placeBeside(w, builder, place, shape, angle).map_or(WayOut::BoxedIn, WayOut::To)
}
/// Whoever has done what his player ordered and stands inside the walls of a building, without having gone into it, comes out, and this is where to. A map may put others there on purpose.
pub fn outOfWalls(w: &W, unit: Obj) -> Option<Coord3D> {
    let ai = w[unit].m_ai?;
    let object = &w[unit];
    let isHere = w[ai].m_lastCommandSource == CommandSourceType::CMD_FROM_PLAYER
        && object.m_containedBy.is_none()
        && object.m_layer == PathfindLayerEnum::LAYER_GROUND
        && Pathfinder_getCellType(w, object.m_layer, object.getPosition()) == Some(PathfindCell_CellType::CELL_OBSTACLE)
        && Object::isMobile(w, unit)
        && !Object::isKindOf(w, unit, KindOfType::KINDOF_AIRCRAFT)
        && AIUpdateInterface::isDoingGroundMovement(w, ai)
        // A builder at his work, who captures or lays charges
        && !object.testStatus(ObjectStatusTypes::OBJECT_STATUS_IS_USING_ABILITY)
        && !workOf(w, unit).is_some_and(DozerWork::isAnyTaskPending);
    if !isHere {
        return None;
    }
    let point = GeometryInfo::new(GeometryType::GEOMETRY_SPHERE, true, 1.0, 1.0, 1.0);
    let isOver = |it: &Obj| {
        Object::isKindOf(w, *it, KindOfType::KINDOF_STRUCTURE)
            // or who is a part of the building
            && w.getID(*it) != object.m_producerID
            && isCovered(object.getPosition(), w[*it].getPosition(), &w[*it].m_geometryInfo, w[*it].getOrientation(), 0.0)
    };
    let building = PartitionManager_iteratePotentialCollisions(w, object.getPosition(), &point, 0.0, true).into_iter().find(isOver)?;
    placeBeside(w, unit, w[building].getPosition(), &w[building].m_geometryInfo, w[building].getOrientation())
}
