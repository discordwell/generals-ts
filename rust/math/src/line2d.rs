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

//! Translated to Rust and changed: of Line2D.cpp whether two lines meet, and whether a point lies in an area. Heights do not count.

use crate::basetype::{Coord2D, Coord3D};

/// A place on the map
pub trait Point {
    fn xy(&self) -> (f32, f32);
}
impl Point for Coord2D {
    fn xy(&self) -> (f32, f32) {
        (self.x, self.y)
    }
}
impl Point for Coord3D {
    fn xy(&self) -> (f32, f32) {
        (self.x, self.y)
    }
}

/// Do the segments ab and cd intersect, and where? http://www.faqs.org/faqs/graphics/algorithms-faq/ Subject 1.03
pub fn IntersectLine2D(a: &impl Point, b: &impl Point, c: &impl Point, d: &impl Point) -> Option<Coord2D> {
    let ((ax, ay), (bx, by), (cx, cy), (dx, dy)) = (a.xy(), b.xy(), c.xy(), d.xy());
    let denom = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx);
    if denom == 0.0 {
        return None; // the lines are parallel.
    }
    let r = ((ay - cy) * (dx - cx) - (ax - cx) * (dy - cy)) / denom;
    let s = ((ay - cy) * (bx - ax) - (ax - cx) * (by - ay)) / denom;
    let isBetween = |it: f32| (0.0..=1.0).contains(&it);
    (isBetween(r) && isBetween(s)).then_some(Coord2D { x: ax + r * (bx - ax), y: ay + r * (by - ay) })
}

/// This function uses even-odd winding to determine whether a point is inside an area. If the area is not closed, it will be closed for this check.
pub fn PointInsideArea2D(ptToTest: &impl Point, area: &[impl Point]) -> bool {
    const reallyFarPoint: Coord2D = Coord2D { x: 1000000.0, y: 1000000.0 };
    let meets = |i: &usize| IntersectLine2D(ptToTest, &reallyFarPoint, &area[*i], &area[(*i + 1) % area.len()]).is_some();
    (0..area.len()).filter(meets).count() % 2 == 1
}
