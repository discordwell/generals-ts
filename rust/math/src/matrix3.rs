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

// Translated to Rust and changed: WWMath/matrix3.h and matrix3.cpp.

use crate::matrix3d::Matrix3D;
use crate::matrix4::Matrix4x4;
use crate::quat::{Build_Matrix3, Quaternion};
use crate::vector3::Vector3;
use crate::wwmath::{WWMATH_EPSILON, WWMath};
use std::ops::{Add, AddAssign, Div, DivAssign, Index, IndexMut, Mul, MulAssign, Neg, Sub, SubAssign};

/** Row `i` of a and column `j` of b. */
#[inline(always)]
pub(crate) fn ROWCOL<const M: usize, const N: usize>(a: &[f32; M], b: &[[f32; N]], j: usize) -> f32 {
    a[0] * b[0][j] + a[1] * b[1][j] + a[2] * b[2][j]
}

/** m[i][j], and what is done to each number of a matrix alike. */
macro_rules! matrices {
    ($name:ident of $rows:literal by $columns:literal) => {
        impl Index<usize> for $name {
            type Output = [f32; $columns];
            #[inline(always)]
            fn index(&self, i: usize) -> &[f32; $columns] {
                &self.Row[i]
            }
        }
        impl IndexMut<usize> for $name {
            #[inline(always)]
            fn index_mut(&mut self, i: usize) -> &mut [f32; $columns] {
                &mut self.Row[i]
            }
        }
        impl $name {
            #[inline(always)]
            pub(crate) fn each(f: impl Fn(usize, usize) -> f32) -> $name {
                let mut result = $name { Row: [[0.0; $columns]; $rows] };
                for i in 0..$rows {
                    for j in 0..$columns {
                        result.Row[i][j] = f(i, j);
                    }
                }
                result
            }
        }
        impl Default for $name {
            /** Zeros. The C++ leaves the matrix as the memory was. */
            fn default() -> $name {
                $name { Row: [[0.0; $columns]; $rows] }
            }
        }
    };
}
pub(crate) use matrices;

macro_rules! matrix_operators {
    ($name:ident) => {
        impl Neg for $name {
            type Output = $name;
            fn neg(self) -> $name {
                $name::each(|i, j| -self[i][j])
            }
        }
        impl Add for $name {
            type Output = $name;
            fn add(self, b: $name) -> $name {
                $name::each(|i, j| self[i][j] + b[i][j])
            }
        }
        impl Sub for $name {
            type Output = $name;
            fn sub(self, b: $name) -> $name {
                $name::each(|i, j| self[i][j] - b[i][j])
            }
        }
        impl Mul<f32> for $name {
            type Output = $name;
            fn mul(self, d: f32) -> $name {
                $name::each(|i, j| self[i][j] * d)
            }
        }
        impl Div<f32> for $name {
            type Output = $name;
            fn div(self, d: f32) -> $name {
                self * (1.0 / d)
            }
        }
        impl AddAssign for $name {
            fn add_assign(&mut self, b: $name) {
                *self = *self + b;
            }
        }
        impl MulAssign<f32> for $name {
            fn mul_assign(&mut self, d: f32) {
                *self = *self * d;
            }
        }
    };
}
pub(crate) use matrix_operators;

/** Row[i][j] as in the C++, or m[i][j]. The product with a Matrix3x3, a Matrix3D, a number or a Vector3 is `*`. */
#[repr(C)]
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Matrix3x3 {
    pub Row: [[f32; 3]; 3],
}

matrices!(Matrix3x3 of 3 by 3);
matrix_operators!(Matrix3x3);

impl SubAssign for Matrix3x3 {
    fn sub_assign(&mut self, b: Matrix3x3) {
        *self = *self - b;
    }
}
impl DivAssign<f32> for Matrix3x3 {
    fn div_assign(&mut self, d: f32) {
        *self = *self / d;
    }
}
impl Mul for Matrix3x3 {
    type Output = Matrix3x3;
    fn mul(self, b: Matrix3x3) -> Matrix3x3 {
        Matrix3x3::Multiply(&self, &b)
    }
}
impl Mul<Matrix3D> for Matrix3x3 {
    type Output = Matrix3x3;
    fn mul(self, b: Matrix3D) -> Matrix3x3 {
        Matrix3x3::Multiply_Matrix3x3_Matrix3D_Matrix3x3(&self, &b)
    }
}
impl Mul<Vector3> for Matrix3x3 {
    type Output = Vector3;
    fn mul(self, v: Vector3) -> Vector3 {
        Matrix3x3::Rotate_Vector(&self, &v)
    }
}

impl From<&Matrix3D> for Matrix3x3 {
    fn from(m: &Matrix3D) -> Matrix3x3 {
        Matrix3x3::each(|i, j| m[i][j])
    }
}
impl From<&Matrix4x4> for Matrix3x3 {
    fn from(m: &Matrix4x4) -> Matrix3x3 {
        Matrix3x3::each(|i, j| m[i][j])
    }
}
impl From<&Quaternion> for Matrix3x3 {
    fn from(q: &Quaternion) -> Matrix3x3 {
        Build_Matrix3(q)
    }
}

impl Matrix3x3 {
    pub const Identity: Matrix3x3 = Matrix3x3::new(1., 0., 0., 0., 1., 0., 0., 0., 1.);
    pub const RotateX90: Matrix3x3 = Matrix3x3::new(1., 0., 0., 0., 0., -1., 0., 1., 0.);
    pub const RotateX180: Matrix3x3 = Matrix3x3::new(1., 0., 0., 0., -1., 0., 0., 0., -1.);
    pub const RotateX270: Matrix3x3 = Matrix3x3::new(1., 0., 0., 0., 0., 1., 0., -1., 0.);
    pub const RotateY90: Matrix3x3 = Matrix3x3::new(0., 0., 1., 0., 1., 0., -1., 0., 0.);
    pub const RotateY180: Matrix3x3 = Matrix3x3::new(-1., 0., 0., 0., 1., 0., 0., 0., -1.);
    pub const RotateY270: Matrix3x3 = Matrix3x3::new(0., 0., -1., 0., 1., 0., 1., 0., 0.);
    pub const RotateZ90: Matrix3x3 = Matrix3x3::new(0., -1., 0., 1., 0., 0., 0., 0., 1.);
    pub const RotateZ180: Matrix3x3 = Matrix3x3::new(-1., 0., 0., 0., -1., 0., 0., 0., 1.);
    pub const RotateZ270: Matrix3x3 = Matrix3x3::new(0., 1., 0., -1., 0., 0., 0., 0., 1.);

    pub const fn new(m11: f32, m12: f32, m13: f32, m21: f32, m22: f32, m23: f32, m31: f32, m32: f32, m33: f32) -> Matrix3x3 {
        Matrix3x3 { Row: [[m11, m12, m13], [m21, m22, m23], [m31, m32, m33]] }
    }
    pub fn of_Vector3_Vector3_Vector3(r0: &Vector3, r1: &Vector3, r2: &Vector3) -> Matrix3x3 {
        Matrix3x3::new(r0.X, r0.Y, r0.Z, r1.X, r1.Y, r1.Z, r2.X, r2.Y, r2.Z)
    }
    pub fn of_Vector3_float(axis: &Vector3, angle: f32) -> Matrix3x3 {
        Matrix3x3::of_Vector3_float_float(axis, WWMath::Sinf(angle), WWMath::Cosf(angle))
    }
    pub fn of_Vector3_float_float(axis: &Vector3, s: f32, c: f32) -> Matrix3x3 {
        let Vector3 { X, Y, Z } = *axis;
        let t = 1.0 - c;
        Matrix3x3::new(
            X * X + c * (1.0 - X * X),
            X * Y * t - Z * s,
            Z * X * t + Y * s,
            X * Y * t + Z * s,
            Y * Y + c * (1.0 - Y * Y),
            Y * Z * t - X * s,
            Z * X * t - Y * s,
            Y * Z * t + X * s,
            Z * Z + c * (1.0 - Z * Z),
        )
    }

    pub fn Make_Identity(&mut self) {
        *self = Matrix3x3::Identity;
    }

    pub fn Transpose(&self) -> Matrix3x3 {
        Matrix3x3::each(|i, j| self[j][i])
    }

    /** Gauss-Jordan elimination with partial pivoting */
    pub fn Inverse(&self) -> Matrix3x3 {
        let mut a = *self; // As a evolves from original mat into identity
        let mut b = Matrix3x3::Identity; // b evolves from identity into inverse(a)

        // Loop over cols of a from left to right, eliminating above and below diagonal
        for j in 0..3 {
            // Find largest pivot in column j among rows j..3
            let mut i1 = j;
            for i in j + 1..3 {
                if a[i][j].abs() > a[i1][j].abs() {
                    i1 = i;
                }
            }

            // Swap rows i1 and j in a and b to put pivot on diagonal
            a.Row.swap(i1, j);
            b.Row.swap(i1, j);

            // Scale row j to have a unit diagonal. A singular matrix can't be inverted: the C++ goes on all the same.
            let ook = 1.0 / a[j][j];
            for k in 0..3 {
                b[j][k] *= ook;
                a[j][k] *= ook;
            }

            // Eliminate off-diagonal elems in col j of a, doing identical ops to b
            for i in 0..3 {
                if i != j {
                    let aij = a[i][j];
                    for k in 0..3 {
                        b[i][k] -= b[j][k] * aij;
                        a[i][k] -= a[j][k] * aij;
                    }
                }
            }
        }
        b
    }

    pub fn Determinant(&self) -> f32 {
        let [r0, r1, r2] = &self.Row;
        r0[0] * (r1[1] * r2[2] - r1[2] * r2[1]) - r0[1] * (r1[0] * r2[2] - r1[2] * r2[0]) - r0[2] * (r1[0] * r2[1] - r1[1] * r2[0]) // a fault of the C++: the third should be added
    }

    /** Post-multiplies an x rotation onto the current matrix. Rotate_X(s, c) is Rotate_X_float_float, and so for Y and Z. */
    pub fn Rotate_X(&mut self, theta: f32) {
        self.Rotate_X_float_float(WWMath::Sinf(theta), WWMath::Cosf(theta));
    }
    pub fn Rotate_X_float_float(&mut self, s: f32, c: f32) {
        Rotate_Columns(&mut self.Row, 1, 2, s, c);
    }
    /** Post-multiplies the matrix with a rotation about Y. */
    pub fn Rotate_Y(&mut self, theta: f32) {
        self.Rotate_Y_float_float(WWMath::Sinf(theta), WWMath::Cosf(theta));
    }
    pub fn Rotate_Y_float_float(&mut self, s: f32, c: f32) {
        Rotate_Columns(&mut self.Row, 0, 2, -s, c);
    }
    /** Post-multiplies the matrix with a rotation about Z. */
    pub fn Rotate_Z(&mut self, theta: f32) {
        self.Rotate_Z_float_float(WWMath::Sinf(theta), WWMath::Cosf(theta));
    }
    pub fn Rotate_Z_float_float(&mut self, s: f32, c: f32) {
        Rotate_Columns(&mut self.Row, 0, 1, s, c);
    }

    /** Approximates the rotation about the X axis. */
    pub fn Get_X_Rotation(&self) -> f32 {
        let v = *self * Vector3::new(0.0, 1.0, 0.0);
        WWMath::Atan2(v.Z, v.Y)
    }
    /** Approximates the rotation about the Y axis. */
    pub fn Get_Y_Rotation(&self) -> f32 {
        let v = *self * Vector3::new(0.0, 0.0, 1.0);
        WWMath::Atan2(v.X, v.Z)
    }
    /** Approximates the rotation about the Z axis. */
    pub fn Get_Z_Rotation(&self) -> f32 {
        let v = *self * Vector3::new(1.0, 0.0, 0.0);
        WWMath::Atan2(v.Y, v.X)
    }

    pub fn Get_X_Vector(&self) -> Vector3 {
        Vector3::new(self[0][0], self[1][0], self[2][0])
    }
    pub fn Get_Y_Vector(&self) -> Vector3 {
        Vector3::new(self[0][1], self[1][1], self[2][1])
    }
    pub fn Get_Z_Vector(&self) -> Vector3 {
        Vector3::new(self[0][2], self[1][2], self[2][2])
    }

    pub fn Multiply(A: &Matrix3x3, B: &Matrix3x3) -> Matrix3x3 {
        Matrix3x3::each(|i, j| ROWCOL(&A[i], &B.Row, j))
    }
    pub fn Multiply_Matrix3D_Matrix3x3_Matrix3x3(A: &Matrix3D, B: &Matrix3x3) -> Matrix3x3 {
        Matrix3x3::each(|i, j| ROWCOL(&A[i], &B.Row, j))
    }
    pub fn Multiply_Matrix3x3_Matrix3D_Matrix3x3(A: &Matrix3x3, B: &Matrix3D) -> Matrix3x3 {
        Matrix3x3::each(|i, j| ROWCOL(&A[i], &B.Row, j))
    }

    #[inline]
    pub fn Rotate_Vector(A: &Matrix3x3, v: &Vector3) -> Vector3 {
        let row = |a: &[f32; 3]| a[0] * v.X + a[1] * v.Y + a[2] * v.Z;
        Vector3::new(row(&A[0]), row(&A[1]), row(&A[2]))
    }
    #[inline]
    pub fn Transpose_Rotate_Vector(A: &Matrix3x3, v: &Vector3) -> Vector3 {
        let column = |j: usize| A[0][j] * v.X + A[1][j] * v.Y + A[2][j] * v.Z;
        Vector3::new(column(0), column(1), column(2))
    }

    pub fn Is_Orthogonal(&self) -> bool {
        let [x, y, z] = rows(&self.Row);
        let unit = |v: &Vector3| !((v.Length() - 1.0).abs() > WWMATH_EPSILON);
        perpendicular(&x, &y, &z) && unit(&x) && unit(&y) && unit(&z)
    }

    pub fn Re_Orthogonalize(&mut self) {
        if !Re_Orthogonalize_Rows(&mut self.Row) {
            self.Make_Identity();
        }
    }

    pub fn Rotate_AABox_Extent(&self, extent: &Vector3) -> Vector3 {
        // push each extent out to the projections of the original extents
        let row = |a: &[f32; 3]| (a[0] * extent.X).abs() + (a[1] * extent.Y).abs() + (a[2] * extent.Z).abs();
        Vector3::new(row(&self[0]), row(&self[1]), row(&self[2]))
    }
}

/** In each of the three rows: column j becomes c*j + s*k, and column k becomes -s*j + c*k. */
#[inline]
pub(crate) fn Rotate_Columns<const N: usize>(Row: &mut [[f32; N]; 3], j: usize, k: usize, s: f32, c: f32) {
    for row in Row {
        let tmp1 = row[j];
        let tmp2 = row[k];
        row[j] = c * tmp1 + s * tmp2;
        row[k] = -s * tmp1 + c * tmp2;
    }
}

pub(crate) fn rows<const N: usize>(Row: &[[f32; N]; 3]) -> [Vector3; 3] {
    Row.map(|r| Vector3::new(r[0], r[1], r[2]))
}

/** The first half of Is_Orthogonal. NaN passes, as in the C++. */
pub(crate) fn perpendicular(x: &Vector3, y: &Vector3, z: &Vector3) -> bool {
    !(Vector3::Dot_Product(x, y) > WWMATH_EPSILON || Vector3::Dot_Product(y, z) > WWMATH_EPSILON || Vector3::Dot_Product(z, x) > WWMATH_EPSILON)
}

/** Re_Orthogonalize of Matrix3x3 and of Matrix3D. False where one of the vectors is too short: then the matrix has to become the identity. */
pub(crate) fn Re_Orthogonalize_Rows<const N: usize>(Row: &mut [[f32; N]; 3]) -> bool {
    let [x, y, _] = rows(Row);
    let z = Vector3::Cross_Product(&x, &y);
    let y = Vector3::Cross_Product(&z, &x);
    let mut result = [x, y, z];
    for v in &mut result {
        let len = v.Length();
        if len < WWMATH_EPSILON {
            return false;
        }
        *v /= len;
    }
    for (row, v) in Row.iter_mut().zip(result) {
        row[0] = v.X;
        row[1] = v.Y;
        row[2] = v.Z;
    }
    true
}

/** The angle is in radians. From its sine and cosine: Create_X_Rotation_Matrix3_float_float, and so for Y and Z. */
pub fn Create_X_Rotation_Matrix3(rad: f32) -> Matrix3x3 {
    Create_X_Rotation_Matrix3_float_float(WWMath::Sinf(rad), WWMath::Cosf(rad))
}
pub fn Create_X_Rotation_Matrix3_float_float(s: f32, c: f32) -> Matrix3x3 {
    Matrix3x3::new(1.0, 0.0, 0.0, 0.0, c, -s, 0.0, s, c)
}
pub fn Create_Y_Rotation_Matrix3(rad: f32) -> Matrix3x3 {
    Create_Y_Rotation_Matrix3_float_float(WWMath::Sinf(rad), WWMath::Cosf(rad))
}
pub fn Create_Y_Rotation_Matrix3_float_float(s: f32, c: f32) -> Matrix3x3 {
    Matrix3x3::new(c, 0.0, s, 0.0, 1.0, 0.0, -s, 0.0, c)
}
pub fn Create_Z_Rotation_Matrix3(rad: f32) -> Matrix3x3 {
    Create_Z_Rotation_Matrix3_float_float(WWMath::Sinf(rad), WWMath::Cosf(rad))
}
pub fn Create_Z_Rotation_Matrix3_float_float(s: f32, c: f32) -> Matrix3x3 {
    Matrix3x3::new(c, -s, 0.0, s, c, 0.0, 0.0, 0.0, 1.0)
}
