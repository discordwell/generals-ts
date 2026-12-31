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

// Translated to Rust and changed: frustum.h and frustum.cpp of WWMath.

use crate::matrix3d::Matrix3D;
use crate::plane::PlaneClass;
use crate::vector2::Vector2;
use crate::vector3::Vector3;

#[repr(C)]
#[derive(Clone, Copy, Default, Debug, PartialEq)]
pub struct FrustumClass {
    pub CameraTransform: Matrix3D,
    /** The normals point outward: near, bottom, right, top, left, far. */
    pub Planes: [PlaneClass; 6],
    /** Upper left, upper right, lower left and lower right of the near plane, then those of the far one. */
    pub Corners: [Vector3; 8],
    pub BoundMin: Vector3,
    pub BoundMax: Vector3,
}

impl FrustumClass {
    pub fn Get_Bound_Min(&self) -> &Vector3 {
        &self.BoundMin
    }
    pub fn Get_Bound_Max(&self) -> &Vector3 {
        &self.BoundMax
    }

    /** The viewport lies at a distance of 1. The planes are at negative z; positive ones are turned around. */
    pub fn new(camera: &Matrix3D, vpmin: &Vector2, vpmax: &Vector2, znear: f32, zfar: f32) -> FrustumClass {
        // Forward is negative Z in our viewspace coordinate system.
        let (znear, zfar) = if znear > 0.0 && zfar > 0.0 { (-znear, -zfar) } else { (znear, zfar) };

        // The corners are multiplied with a negative z, which exchanges least and greatest. The reference turns them around before; Electronic Arts' code has
        // an oblique frustum at the wrong side.
        let (left, right, bottom, top) = (-vpmax.X, -vpmin.X, -vpmax.Y, -vpmin.Y);
        let mut flat = [Vector3::new(left, top, 1.0), Vector3::new(right, top, 1.0), Vector3::new(left, bottom, 1.0), Vector3::new(right, bottom, 1.0)];

        // If the z-vector of the camera does not point where a right-handed one would, we have a reflected matrix: flip the corners horizontally.
        let zv = Vector3::Cross_Product(&camera.Get_X_Vector(), &camera.Get_Y_Vector());
        if Vector3::Dot_Product(&camera.Get_Z_Vector(), &zv) < 0.0 {
            flat.swap(0, 1);
            flat.swap(2, 3);
        }

        // Transform the eight corners of the view frustum from camera space to world space.
        let Corners: [Vector3; 8] = std::array::from_fn(|i| *camera * (flat[i % 4] * if i < 4 { znear } else { zfar }));
        let plane = |a: usize, b: usize, c: usize| PlaneClass::of_Vector3_Vector3_Vector3(&Corners[a], &Corners[b], &Corners[c]);
        let Planes = [plane(0, 3, 1), plane(0, 5, 4), plane(0, 6, 2), plane(2, 7, 3), plane(1, 7, 5), plane(4, 7, 6)];

        // find the bounding box of the entire frustum (may be used for sloppy quick rejection)
        let (mut BoundMin, mut BoundMax) = (Corners[0], Corners[0]);
        for corner in &Corners[1..] {
            BoundMin.Update_Min(corner);
            BoundMax.Update_Max(corner);
        }
        FrustumClass { CameraTransform: *camera, Planes, Corners, BoundMin, BoundMax }
    }
}
