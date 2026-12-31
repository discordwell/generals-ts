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

// Translated to Rust and changed: aabox.h and aabox.cpp of WWMath, as far as the TypeScript has them.

use crate::matrix3d::Matrix3D;
use crate::vector3::Vector3;
use crate::wwmath::WWMATH_FLOAT_MAX;

/** A box along the axes, given by its center and half of its size. */
#[repr(C)]
#[derive(Clone, Copy, Default, Debug, PartialEq)]
pub struct AABoxClass {
    pub Center: Vector3,
    pub Extent: Vector3,
}

impl AABoxClass {
    pub const fn new(center: Vector3, extent: Vector3) -> AABoxClass {
        AABoxClass { Center: center, Extent: extent }
    }
    /** Around some points. */
    pub fn of_Vector3_int(points: &[Vector3]) -> AABoxClass {
        let mut box_ = MinMaxAABoxClass { MinCorner: points[0], MaxCorner: points[0] };
        points[1..].iter().for_each(|p| box_.Add_Point(p));
        AABoxClass::from(&box_)
    }
    pub fn of_Min_Max(min: &Vector3, max: &Vector3) -> AABoxClass {
        AABoxClass { Center: (*max + *min) * 0.5, Extent: (*max - *min) * 0.5 }
    }

    /** The box around the turned box. */
    pub fn Transform(&self, tm: &Matrix3D) -> AABoxClass {
        let (Center, Extent) = tm.Transform_Center_Extent_AABox(&self.Center, &self.Extent);
        AABoxClass { Center, Extent }
    }
    pub fn Translate(&mut self, trans: &Vector3) {
        self.Center += *trans;
    }
}

impl From<&MinMaxAABoxClass> for AABoxClass {
    fn from(mmbox: &MinMaxAABoxClass) -> AABoxClass {
        AABoxClass::of_Min_Max(&mmbox.MinCorner, &mmbox.MaxCorner)
    }
}

/** The same box given by two corners. It can be faster to build one of these and then convert it. */
#[repr(C)]
#[derive(Clone, Copy, Default, Debug, PartialEq)]
pub struct MinMaxAABoxClass {
    pub MinCorner: Vector3,
    pub MaxCorner: Vector3,
}

impl From<&AABoxClass> for MinMaxAABoxClass {
    fn from(b: &AABoxClass) -> MinMaxAABoxClass {
        MinMaxAABoxClass { MinCorner: b.Center - b.Extent, MaxCorner: b.Center + b.Extent }
    }
}

impl MinMaxAABoxClass {
    pub const Empty: MinMaxAABoxClass = MinMaxAABoxClass {
        MinCorner: Vector3::new(WWMATH_FLOAT_MAX, WWMATH_FLOAT_MAX, WWMATH_FLOAT_MAX),
        MaxCorner: Vector3::new(-WWMATH_FLOAT_MAX, -WWMATH_FLOAT_MAX, -WWMATH_FLOAT_MAX),
    };

    pub fn Add_Point(&mut self, point: &Vector3) {
        self.MinCorner.Update_Min(point);
        self.MaxCorner.Update_Max(point);
    }
    pub fn Add_Box_AABoxClass(&mut self, b: &AABoxClass) {
        if b.Extent == Vector3::default() {
            return;
        }
        self.MinCorner.Update_Min(&(b.Center - b.Extent));
        self.MaxCorner.Update_Max(&(b.Center + b.Extent));
    }

    pub fn Transform(&self, tm: &Matrix3D) -> MinMaxAABoxClass {
        let (MinCorner, MaxCorner) = tm.Transform_Min_Max_AABox(&self.MinCorner, &self.MaxCorner);
        MinMaxAABoxClass { MinCorner, MaxCorner }
    }
}
