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

//! Translated to Rust and changed: BezierSegment.cpp and BezFwdIterator.cpp of Common/Bezier: the way of a shell.

use crate::basetype::Coord3D;

const USUAL_TOLERANCE: f32 = 1.0;

/// Four control points
#[derive(Clone, Copy, Debug, Default)]
pub struct BezierSegment {
    pub m_controlPoints: [Coord3D; 4],
}

/// (x, y, z, w) times s_bezBasisMatrix, added in the order that the reference has written out: D3DXVec4Transform
fn byBasis([x, y, z, w]: [f32; 4]) -> [f32; 4] {
    let sum = |[a, b, c, d]: [f32; 4]| x * a + y * b + z * c + w * d;
    [sum([-1.0, 3.0, -3.0, 1.0]), sum([3.0, -6.0, 3.0, 0.0]), sum([-3.0, 3.0, 0.0, 0.0]), sum([1.0, 0.0, 0.0, 0.0])]
}
fn middle(a: &Coord3D, b: &Coord3D, t: f32) -> Coord3D {
    let along = |a: f32, b: f32| (b - a) * t + a;
    Coord3D { x: along(a.x, b.x), y: along(a.y, b.y), z: along(a.z, b.z) }
}

impl BezierSegment {
    /// The same coordinate of all four
    fn along(&self, of: fn(&Coord3D) -> f32) -> [f32; 4] {
        self.m_controlPoints.each_ref().map(of)
    }
    pub fn evaluateBezSegmentAtT(&self, t: f32) -> Coord3D {
        let [a, b, c, d] = byBasis([t * t * t, t * t, t, 1.0]);
        let dot = |[p0, p1, p2, p3]: [f32; 4]| p0 * a + p1 * b + p2 * c + p3 * d;
        Coord3D { x: dot(self.along(|p| p.x)), y: dot(self.along(|p| p.y)), z: dot(self.along(|p| p.z)) }
    }

    /// So many points of it, one after the other, by its derivatives
    pub fn getSegmentPoints(&self, numSegments: i32, points: &mut Vec<Coord3D>) {
        points.clear();
        // BezFwdIterator::start
        let mut now = Coord3D::default();
        let mut by = [[0.0; 3]; 3];
        if numSegments > 1 {
            let d = 1.0 / (numSegments - 1) as f32;
            let (d2, d3) = (d * d, d * (d * d));
            now = self.m_controlPoints[0];
            by = [self.along(|p| p.x), self.along(|p| p.y), self.along(|p| p.z)].map(|axis| {
                let [a, b, c, _] = byBasis(axis);
                [a * d3 + b * d2 + c * d, 6.0 * a * d3 + 2.0 * b * d2, 6.0 * a * d3]
            })
        }
        for _ in 0..numSegments {
            points.push(now);
            for (at, [dq, ddq, dddq]) in [&mut now.x, &mut now.y, &mut now.z].into_iter().zip(&mut by) {
                *at += *dq;
                *dq += *ddq;
                *ddq += *dddq
            }
        }
    }

    /// This function isn't terribly fast. There is no known close-form solution to this problem.
    ///
    /// The length of the segment is approximately 1/2 L0 + 1/2 L1, with L0 from the first to the last point and L1 along all of them. If the two are too different, then we subdivide the curve and try again.
    pub fn getApproximateLength(&self) -> f32 {
        let [p0, p1, p2, p3] = &self.m_controlPoints;
        let length0 = (*p3 - *p0).length();
        let length1 = (*p1 - *p0).length() + (*p2 - *p1).length() + (*p3 - *p2).length();
        if length1 - length0 > USUAL_TOLERANCE {
            let (seg1, seg2) = self.splitSegmentAtT(0.5);
            return seg1.getApproximateLength() + seg2.getApproximateLength();
        }
        (length0 + length1) / 2.0
    }
    pub fn splitSegmentAtT(&self, t: f32) -> (BezierSegment, BezierSegment) {
        let [p0, p1, p2, p3] = &self.m_controlPoints;
        let (p0p1, p1p2, p2p3) = (middle(p0, p1, t), middle(p1, p2, t), middle(p2, p3, t));
        let (triLeft, triRight) = (middle(&p0p1, &p1p2, t), middle(&p1p2, &p2p3, t));
        let at = self.evaluateBezSegmentAtT(t);
        (BezierSegment { m_controlPoints: [*p0, p0p1, triLeft, at] }, BezierSegment { m_controlPoints: [at, triRight, p2p3, *p3] })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn goes_from_the_first_point_to_the_last_one() {
        let at = |x: f32, z: f32| Coord3D { x, y: 0.0, z };
        let curve = BezierSegment { m_controlPoints: [at(0.0, 0.0), at(30.0, 40.0), at(70.0, 40.0), at(100.0, 0.0)] };
        let mut points = Vec::new();
        curve.getSegmentPoints(21, &mut points);
        assert!(points.len() == 21 && points[0] == at(0.0, 0.0) && (points[20] - at(100.0, 0.0)).length() < 0.01);
        assert!((points[10] - curve.evaluateBezSegmentAtT(0.5)).length() < 0.01);
        // As long as the chords between many of its points
        let chords: f32 = points.windows(2).map(|two| (two[1] - two[0]).length()).sum();
        assert!((curve.getApproximateLength() - chords).abs() < 1.0, "{} {chords}", curve.getApproximateLength())
    }
}
