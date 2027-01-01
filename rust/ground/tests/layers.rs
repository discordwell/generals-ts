//! On which layer of the map a place is, where a wall stands.

use enums::PathfindLayerEnum;
use ground::{TerrainLogic, WorldHeightMap};
use math::basetype::Coord3D;
use object::slots;
use std::sync::Arc;
use threads::Threads;
use world::{Order, World};

/// An order to go to a place says it with the height 0, and the ground is far above that: then the wall counts when it is nearer, as in the original.
#[test]
fn a_place_below_the_ground_is_on_the_wall_too() {
    slots::Pathfinder_isPointOnWall.fill(|_, _| true);
    slots::Pathfinder_getWallHeight.fill(|_| 20.0);
    let ground = TerrainLogic::new(WorldHeightMap::flat(20, 20, 100));
    let mut w = World::new(Order::Exact, 1, Arc::new(()), Arc::new(Threads::new(1)));
    let level = ground.getGroundHeight(50.0, 50.0);
    assert!(level > 40.0, "{level}");
    let layers = [0.0, level, level + 50.0].map(|z| w.ask(|w| ground.getLayerForDestination(w, &Coord3D { x: 50.0, y: 50.0, z })));
    assert_eq!(layers, [PathfindLayerEnum::LAYER_WALL, PathfindLayerEnum::LAYER_GROUND, PathfindLayerEnum::LAYER_GROUND])
}
