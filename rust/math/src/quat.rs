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

// Translated to Rust and changed: WWMath/quat.h and quat.cpp.

use crate::matrix3::Matrix3x3;
use crate::matrix3d::Matrix3D;
use crate::matrix4::Matrix4x4;
use crate::vector3::Vector3;
use crate::wwmath::{WWMATH_EPSILON, WWMath, rand};
use std::ops::{Add, Div, Index, IndexMut, Mul, Neg, Sub};

/** X, Y, Z are the imaginary parts of the quaternion, W is the real part. */
#[repr(C)]
#[derive(Clone, Copy, Default, Debug, PartialEq)]
pub struct Quaternion {
    pub X: f32,
    pub Y: f32,
    pub Z: f32,
    pub W: f32,
}

impl Index<usize> for Quaternion {
    type Output = f32;
    fn index(&self, i: usize) -> &f32 {
        [&self.X, &self.Y, &self.Z, &self.W][i]
    }
}
impl IndexMut<usize> for Quaternion {
    fn index_mut(&mut self, i: usize) -> &mut f32 {
        match i {
            0 => &mut self.X,
            1 => &mut self.Y,
            2 => &mut self.Z,
            3 => &mut self.W,
            _ => panic!("no such component: {i}"),
        }
    }
}
/** q and -q represent the same 3D rotation. */
impl Neg for Quaternion {
    type Output = Quaternion;
    fn neg(self) -> Quaternion {
        Quaternion::new(-self.X, -self.Y, -self.Z, -self.W)
    }
}
impl Add for Quaternion {
    type Output = Quaternion;
    fn add(self, b: Quaternion) -> Quaternion {
        Quaternion::new(self.X + b.X, self.Y + b.Y, self.Z + b.Z, self.W + b.W)
    }
}
impl Sub for Quaternion {
    type Output = Quaternion;
    fn sub(self, b: Quaternion) -> Quaternion {
        Quaternion::new(self.X - b.X, self.Y - b.Y, self.Z - b.Z, self.W - b.W)
    }
}
impl Mul<f32> for Quaternion {
    type Output = Quaternion;
    fn mul(self, scl: f32) -> Quaternion {
        Quaternion::new(scl * self.X, scl * self.Y, scl * self.Z, scl * self.W)
    }
}
impl Mul for Quaternion {
    type Output = Quaternion;
    fn mul(self, b: Quaternion) -> Quaternion {
        Quaternion::new(
            self.W * b.X + b.W * self.X + (self.Y * b.Z - b.Y * self.Z),
            self.W * b.Y + b.W * self.Y - (self.X * b.Z - b.X * self.Z),
            self.W * b.Z + b.W * self.Z + (self.X * b.Y - b.X * self.Y),
            self.W * b.W - (self.X * b.X + self.Y * b.Y + self.Z * b.Z),
        )
    }
}
impl Div for Quaternion {
    type Output = Quaternion;
    #[expect(clippy::suspicious_arithmetic_impl, reason = "that is what it is")]
    fn div(self, b: Quaternion) -> Quaternion {
        self * Inverse(&b)
    }
}

impl Quaternion {
    /** The C++'s Quaternion(true) */
    pub const Identity: Quaternion = Quaternion::new(0.0, 0.0, 0.0, 1.0);

    #[inline(always)]
    pub const fn new(a: f32, b: f32, c: f32, d: f32) -> Quaternion {
        Quaternion { X: a, Y: b, Z: c, W: d }
    }
    /** An axis and an angle in radians. Unlike Axis_To_Quat it takes the axis as it is. */
    pub fn of_Vector3_float(axis: &Vector3, angle: f32) -> Quaternion {
        let s = WWMath::Sin(angle / 2.0);
        let c = WWMath::Cos(angle / 2.0);
        Quaternion::new(s * axis.X, s * axis.Y, s * axis.Z, c)
    }
    pub fn Make_Identity(&mut self) {
        *self = Quaternion::Identity;
    }
    pub fn Scale(&mut self, s: f32) {
        *self = *self * s;
    }

    fn dot(a: &Quaternion, b: &Quaternion) -> f32 {
        a.X * b.X + a.Y * b.Y + a.Z * b.Z + a.W * b.W
    }

    /** Every 3D rotation can be expressed by two different quaternions. This turns the quaternion into the one which is closer to the given quaternion. */
    pub fn Make_Closest(&mut self, qto: &Quaternion) {
        // if we are on opposite hemisphere from qto, negate ourselves
        if Quaternion::dot(qto, self) < 0.0 {
            *self = -*self;
        }
    }

    /** Square of the magnitude of the quaternion */
    pub fn Length2(&self) -> f32 {
        Quaternion::dot(self, self)
    }
    /** Magnitude of the quaternion */
    pub fn Length(&self) -> f32 {
        WWMath::Sqrt(self.Length2())
    }
    /** Make the quaternion unit length */
    pub fn Normalize(&mut self) {
        let len2 = self.Length2();
        if len2 != 0.0 {
            self.Scale(WWMath::Inv_Sqrt(len2));
        }
    }

    /** post-concatenate rotations about the coordinate axes */
    pub fn Rotate_X(&mut self, theta: f32) {
        *self = *self * Quaternion::of_Vector3_float(&Vector3::new(1.0, 0.0, 0.0), theta);
    }
    pub fn Rotate_Y(&mut self, theta: f32) {
        *self = *self * Quaternion::of_Vector3_float(&Vector3::new(0.0, 1.0, 0.0), theta);
    }
    pub fn Rotate_Z(&mut self, theta: f32) {
        *self = *self * Quaternion::of_Vector3_float(&Vector3::new(0.0, 0.0, 1.0), theta);
    }

    /** initialize this quaternion randomly (creates a random *unit* quaternion) */
    pub fn Randomize(&mut self) {
        for i in 0..4 {
            self[i] = (rand() & 0xffff) as f32 / 65536.0;
        }
        self.Normalize();
    }

    /** transform (rotate) a vector with this quaternion */
    pub fn Rotate_Vector(&self, v: &Vector3) -> Vector3 {
        let Quaternion { X, Y, Z, W } = *self;
        let x = W * v.X + (Y * v.Z - v.Y * Z);
        let y = W * v.Y - (X * v.Z - v.X * Z);
        let z = W * v.Z + (X * v.Y - v.X * Y);
        let w = -(X * v.X + Y * v.Y + Z * v.Z);
        Vector3::new(w * -X + W * x + (y * -Z - z * -Y), w * -Y + W * y - (x * -Z - z * -X), w * -Z + W * z + (x * -Y - y * -X))
    }

    /** verify that none of the members of this quaternion are invalid floats */
    pub fn Is_Valid(&self) -> bool {
        WWMath::Is_Valid_Float(self.X) && WWMath::Is_Valid_Float(self.Y) && WWMath::Is_Valid_Float(self.Z) && WWMath::Is_Valid_Float(self.W)
    }
}

/** Inverse of the quaternion (1/q) */
pub fn Inverse(a: &Quaternion) -> Quaternion {
    Quaternion::new(-a.X, -a.Y, -a.Z, a.W)
}
/** Conjugate of the quaternion */
pub fn Conjugate(a: &Quaternion) -> Quaternion {
    Inverse(a)
}

/** Normalized version of the quaternion. For the vectors it is Normalize_Vector2 and Normalize_Vector4. */
pub fn Normalize(a: &Quaternion) -> Quaternion {
    let mag = a.Length();
    if mag == 0.0 { *a } else { *a * (1.0 / mag) }
}

pub fn Equal_Within_Epsilon_Quaternion(a: &Quaternion, b: &Quaternion, epsilon: f32) -> bool {
    (a.X - b.X).abs() < epsilon && (a.Y - b.Y).abs() < epsilon && (a.Z - b.Z).abs() < epsilon && (a.W - b.W).abs() < epsilon
}

/**
 * Computes a "trackball" quaternion given 2D mouse coordinates.
 * Pass the x and y coordinates of the last and current position of the mouse, scaled so they are from -1.0 to 1.0.
 */
pub fn Trackball(x0: f32, y0: f32, x1: f32, y1: f32, sphsize: f32) -> Quaternion {
    if x0 == x1 && y0 == y1 {
        return Quaternion::Identity; // Zero rotation
    }

    // Compute z coordinates for projection of p1 and p2 to deformed sphere
    let p1 = Vector3::new(x0, y0, project_to_sphere(sphsize, x0, y0));
    let p2 = Vector3::new(x1, y1, project_to_sphere(sphsize, x1, y1));

    // Find their cross product
    let a = Vector3::Cross_Product(&p2, &p1);

    // Compute how much to rotate
    let t = (p1 - p2).Length() / (2.0 * sphsize);

    // Avoid problems with out of control values
    let phi = 2.0 * WWMath::Asin(WWMath::Clamp(t, -1.0, 1.0));
    Axis_To_Quat(&a, phi)
}

/** Computes a quaternion based on an axis (defined by the given Vector a) and an angle about which to rotate. The angle is expressed in radians. */
pub fn Axis_To_Quat(a: &Vector3, phi: f32) -> Quaternion {
    let mut axis = *a;
    axis.Normalize();
    Quaternion::of_Vector3_float(&axis, phi)
}

fn blend(p: &Quaternion, q: &Quaternion, beta: f32, alpha: f32) -> Quaternion {
    Quaternion::new(beta * p.X + alpha * q.X, beta * p.Y + alpha * q.Y, beta * p.Z + alpha * q.Z, beta * p.W + alpha * q.W)
}

/** The part that Slerp and Fast_Slerp have alike, with their arc cosine and sine. */
#[inline]
fn slerp(p: &Quaternion, q: &Quaternion, alpha: f32, acos: fn(f32) -> f32, sin: fn(f32) -> f32) -> Quaternion {
    // cos theta = dot product of p and q
    let dot = Quaternion::dot(p, q);
    // if q is on opposite hemisphere from A, use -B instead
    let qflip = dot < 0.0;
    let cos_t = if qflip { -dot } else { dot };

    let (beta, alpha) = if 1.0 - cos_t < WWMATH_EPSILON * WWMATH_EPSILON {
        // if q is very close to p, just linearly interpolate between the two.
        (1.0 - alpha, alpha)
    } else {
        let theta = acos(cos_t); // angle between p and q
        let oo_sin_t = 1.0 / sin(theta);
        (sin(theta - alpha * theta) * oo_sin_t, sin(alpha * theta) * oo_sin_t)
    };
    blend(p, q, beta, if qflip { -alpha } else { alpha })
}

/** Fast slerp is inaccurate but multiple times faster. */
pub fn Fast_Slerp(p: &Quaternion, q: &Quaternion, alpha: f32) -> Quaternion {
    slerp(p, q, alpha, WWMath::Fast_Acos, WWMath::Fast_Sin)
}
/** Spherical Linear interpolation of quaternions */
pub fn Slerp(p: &Quaternion, q: &Quaternion, alpha: f32) -> Quaternion {
    slerp(p, q, alpha, WWMath::Acos, WWMath::Sin)
}

/** Some values can be cached if you are performing multiple slerps between the same two quaternions... */
#[derive(Clone, Copy, Default, Debug, PartialEq)]
pub struct SlerpInfoStruct {
    pub SinT: f32,
    pub Theta: f32,
    pub Flip: bool,
    pub Linear: bool,
}

/** Get ready to call "Cached_Slerp". */
pub fn Slerp_Setup(p: &Quaternion, q: &Quaternion) -> SlerpInfoStruct {
    const SLERP_EPSILON: f64 = 0.001;
    // cos theta = dot product of p and q
    let dot = Quaternion::dot(p, q);
    // if q is on opposite hemisphere from A, use -B instead
    let Flip = dot < 0.0;
    let cos_t = if Flip { -dot } else { dot };

    if ((1.0 - cos_t) as f64) < SLERP_EPSILON {
        SlerpInfoStruct { SinT: 0.0, Theta: 0.0, Flip, Linear: true }
    } else {
        let Theta = WWMath::Acos(cos_t);
        SlerpInfoStruct { SinT: WWMath::Sin(Theta), Theta, Flip, Linear: false }
    }
}

pub fn Cached_Slerp(p: &Quaternion, q: &Quaternion, alpha: f32, slerpinfo: &SlerpInfoStruct) -> Quaternion {
    let theta = slerpinfo.Theta;
    let (beta, alpha) = if slerpinfo.Linear {
        // if q is very close to p, just linearly interpolate between the two.
        (1.0 - alpha, alpha)
    } else {
        let oo_sin_t = 1.0 / theta; // a fault of the C++: it should be SinT
        (WWMath::Sin(theta - alpha * theta) * oo_sin_t, WWMath::Sin(alpha * theta) * oo_sin_t)
    };
    blend(p, q, beta, if slerpinfo.Flip { -alpha } else { alpha })
}

/** Convert a rotation matrix (Matrix3x3, Matrix3D or Matrix4x4) into a quaternion. WARNING: Matrix MUST NOT have scaling! */
pub fn Build_Quaternion<const N: usize>(mat: &impl Index<usize, Output = [f32; N]>) -> Quaternion {
    // sum the diagonal of the rotation matrix
    let tr = mat[0][0] + mat[1][1] + mat[2][2];

    if tr > 0.0 {
        let s = (tr as f64 + 1.0).sqrt() as f32;
        let half = 0.5 / s;
        return Quaternion::new((mat[2][1] - mat[1][2]) * half, (mat[0][2] - mat[2][0]) * half, (mat[1][0] - mat[0][1]) * half, s * 0.5);
    }
    let mut i = 0;
    if mat[1][1] > mat[0][0] {
        i = 1;
    }
    if mat[2][2] > mat[i][i] {
        i = 2;
    }
    let j = (i + 1) % 3;
    let k = (j + 1) % 3;

    let mut s = ((mat[i][i] - (mat[j][j] + mat[k][k])) as f64 + 1.0).sqrt() as f32;
    let mut q = Quaternion::default();
    q[i] = s * 0.5;
    if s != 0.0 {
        s = 0.5 / s;
    }
    q.W = (mat[k][j] - mat[j][k]) * s;
    q[j] = (mat[j][i] + mat[i][j]) * s;
    q[k] = (mat[k][i] + mat[i][k]) * s;
    q
}

/** Convert a quaternion into a rotation matrix */
pub fn Build_Matrix3(q: &Quaternion) -> Matrix3x3 {
    let Quaternion { X, Y, Z, W } = *q;
    Matrix3x3::new(
        1.0 - 2.0 * (Y * Y + Z * Z),
        2.0 * (X * Y - Z * W),
        2.0 * (Z * X + Y * W),
        2.0 * (X * Y + Z * W),
        1.0 - 2.0 * (Z * Z + X * X),
        2.0 * (Y * Z - X * W),
        2.0 * (Z * X - Y * W),
        2.0 * (Y * Z + X * W),
        1.0 - 2.0 * (Y * Y + X * X),
    )
}
/** Without a translation. */
pub fn Build_Matrix3D(q: &Quaternion) -> Matrix3D {
    Matrix3D::of_Quaternion_Vector3(q, &Vector3::default())
}
/** Without a translation, and the last row is 0,0,0,1. */
pub fn Build_Matrix4(q: &Quaternion) -> Matrix4x4 {
    Matrix4x4::from(&Build_Matrix3D(q))
}

fn project_to_sphere(r: f32, x: f32, y: f32) -> f32 {
    const SQRT2: f32 = 1.41421356;
    let d = WWMath::Sqrt(x * x + y * y);
    if d < r * (SQRT2 / 2.0) {
        // inside sphere
        WWMath::Sqrt(r * r - d * d)
    } else {
        // on hyperbola
        let t = r / SQRT2;
        t * t / d
    }
}
