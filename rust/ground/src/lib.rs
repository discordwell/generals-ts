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

//! Translated to Rust and changed: TerrainLogic.cpp, W3DTerrainLogic.cpp, WorldHeightMap.cpp, BaseHeightMap.cpp, PolygonTrigger.cpp, MapObject.h and SidesList.cpp, as far as the logic asks: the ground with its heights, cliffs, water and
//! bridges, the areas and waypoints of scripts, and what else a map's file says.
//!
//! `w.the::<TerrainLogic>()` has it; whoever lies below this crate asks by the slots `TerrainLogic_...`.

mod bridge;
mod heightmap;
mod loadbridges;
mod mapfile;
mod polygontrigger;
mod slots;
mod terrainlogic;
mod traintrack;
mod waypoint;
pub use bridge::{Bridge, LineInRegion};
pub use heightmap::{MAP_HEIGHT_SCALE, MAP_XY_FACTOR, WorldHeightMap};
pub use loadbridges::{loadBridges, settleBridges};
pub use mapfile::{BuildListInfo, MapFile, MapObject, ParseSidesDataChunk, SidesInfo, timeAndWeather, word};
pub use polygontrigger::{Areas, PolygonTrigger};
pub use slots::fill;
pub use terrainlogic::*;
pub use traintrack::{TrackPoint, TrainTrack};
pub use waypoint::{Waypoint, Waypoints};
