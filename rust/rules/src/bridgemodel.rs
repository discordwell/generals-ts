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

//! Translated to Rust and changed: of W3DBridgeBuffer.cpp what the logic has from the model of a bridge that is drawn on the map between two points: how wide it is.

use crate::*;
use formats::chunkio::Chunks;
use formats::w3d::W3dPrototype;
use formats::w3d_file::*;
use math::vector3::Vector3;

impl Rules {
    /// Of W3DBridge::load for a bridge that is whole: between which y the first piece of its model lies. None if there is no such bridge: then the map has none there.
    pub fn bridgeSides(&self, bridge: &TerrainRoadType) -> Option<(Real, Real)> {
        let model = &bridge.m_bridgeModelName;
        let (parts, bytes) = self.theBones.partsOf(model)?;
        let mut left = [&model[..], b".BRIDGE_LEFT"].concat();
        let mut mtx = math::matrix3d::Matrix3D::Identity;
        for (name, transform) in &parts {
            if name.len() >= left.len() && equalNoCase(&name[..left.len()], &left) {
                (left, mtx) = (name.to_vec(), *transform)
            }
        }
        let mesh = Chunks(&bytes).filter(|chunk| chunk.id == W3D_CHUNK_MESH).find_map(|chunk| match W3dPrototype::Load_W3D(&chunk) {
            Some(W3dPrototype::Mesh(mesh)) if equalNoCase(&mesh.Name, &left) => Some(mesh),
            _ => None,
        })?;
        let sides = mesh.Vertex.iter().map(|[X, Y, Z]| (mtx * Vector3 { X: *X, Y: *Y, Z: *Z }).Y);
        Some(sides.fold((Real::MAX, -Real::MAX), |(low, high), y| (if y < low { y } else { low }, if y > high { y } else { high })))
    }
}
