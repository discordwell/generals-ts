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

//! Translated to Rust and changed: line2d.cpp's ClipLine2D and TerrainLogic.cpp's LineInRegion, which do the same with ints and with reals.

use math::basetype::{Coord2D, ICoord2D, IRegion2D, Region2D};
use std::ops::{Add, Sub};

const CLIP_LEFT: u8 = 0x01;
const CLIP_RIGHT: u8 = 0x02;
const CLIP_BOTTOM: u8 = 0x04;
const CLIP_TOP: u8 = 0x08;

/// The part of the line that lies inside, or None.
fn clip<T: PartialOrd + Copy + Add<Output = T> + Sub<Output = T>>(
    mut line: [[T; 2]; 2],
    lo: [T; 2],
    hi: [T; 2],
    mulDiv: fn(T, T, T) -> T,
) -> Option<[[T; 2]; 2]> {
    let code = |[x, y]: [T; 2]| {
        let mut code = 0;
        if x < lo[0] {
            code = CLIP_LEFT
        } else if x > hi[0] {
            code = CLIP_RIGHT
        }
        if y < lo[1] {
            code |= CLIP_TOP
        } else if y > hi[1] {
            code |= CLIP_BOTTOM
        }
        code
    };
    let codes = line.map(code);
    if codes[0] | codes[1] == 0 {
        return Some(line); // Both points inside window
    }
    if codes[0] & codes[1] != 0 {
        return None; // Both points outside window
    }
    for i in 0..2 {
        if codes[i] == 0 {
            continue;
        }
        if codes[i] & (CLIP_TOP | CLIP_BOTTOM) != 0 {
            let to = if codes[i] & CLIP_TOP != 0 { lo[1] } else { hi[1] };
            let (dx, dy) = (line[1][0] - line[0][0], line[1][1] - line[0][1]);
            if line[1][1] == line[0][1] {
                return None;
            }
            line[i] = [line[i][0] + mulDiv(dx, to - line[i][1], dy), to]
        }
        let x = line[i][0];
        if x > hi[0] || x < lo[0] {
            let to = if x > hi[0] { hi[0] } else { lo[0] };
            let (dx, dy) = (line[1][0] - line[0][0], line[1][1] - line[0][1]);
            if line[1][0] == line[0][0] {
                return None;
            }
            line[i] = [to, line[i][1] + mulDiv(dy, to - x, dx)]
        }
    }
    (code(line[0]) | code(line[1]) == 0).then_some(line)
}

pub fn ClipLine2D(p1: ICoord2D, p2: ICoord2D, region: &IRegion2D) -> Option<(ICoord2D, ICoord2D)> {
    let mulDiv = |a: i32, b: i32, c: i32| a.wrapping_mul(b).wrapping_div(c);
    let line = clip([[p1.x, p1.y], [p2.x, p2.y]], [region.lo.x, region.lo.y], [region.hi.x, region.hi.y], mulDiv)?;
    let point = |[x, y]: [i32; 2]| ICoord2D { x, y };
    Some((point(line[0]), point(line[1])))
}

/// Does any of the line lie in the region?
pub fn LineInRegion(p1: &Coord2D, p2: &Coord2D, region: &Region2D) -> bool {
    clip([[p1.x, p1.y], [p2.x, p2.y]], [region.lo.x, region.lo.y], [region.hi.x, region.hi.y], |a, b, c| a * b / c).is_some()
}
