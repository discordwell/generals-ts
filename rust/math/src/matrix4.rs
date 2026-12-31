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

// Translated to Rust and changed: WWMath/matrix4.h and matrix4.cpp.

use crate::four::F32x4;
use crate::gamemath::gm_tan;
use crate::matrix3::{ROWCOL, matrices, matrix_operators};
use crate::matrix3d::Matrix3D;
use crate::vector3::Vector3;
use crate::vector4::Vector4;
use std::ops::{Add, AddAssign, Div, DivAssign, Index, IndexMut, Mul, MulAssign, Neg, Sub, SubAssign};

/** Row[i][j] as in the C++, or m[i][j]. The product with a Matrix4x4, a Matrix3D, a number, a Vector3 (whose w is 1) or a Vector4 is `*`. */
#[repr(C)]
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Matrix4x4 {
    pub Row: [[f32; 4]; 4],
}

matrices!(Matrix4x4 of 4 by 4);
matrix_operators!(Matrix4x4);

impl SubAssign for Matrix4x4 {
    /** Vector4's fault: it adds W. */
    fn sub_assign(&mut self, b: Matrix4x4) {
        *self = Matrix4x4::each(|i, j| if j == 3 { self[i][j] + b[i][j] } else { self[i][j] - b[i][j] });
    }
}
impl DivAssign<f32> for Matrix4x4 {
    #[expect(clippy::suspicious_op_assign_impl, reason = "a fault of the C++: it multiplies")]
    fn div_assign(&mut self, d: f32) {
        *self *= d;
    }
}
impl Mul for Matrix4x4 {
    type Output = Matrix4x4;
    fn mul(self, b: Matrix4x4) -> Matrix4x4 {
        Matrix4x4::Multiply(&self, &b)
    }
}
impl Mul<Matrix3D> for Matrix4x4 {
    type Output = Matrix4x4;
    fn mul(self, b: Matrix3D) -> Matrix4x4 {
        Matrix4x4::Multiply_Matrix4x4_Matrix3D_Matrix4x4(&self, &b)
    }
}
impl Mul<Matrix4x4> for Matrix3D {
    type Output = Matrix4x4;
    fn mul(self, b: Matrix4x4) -> Matrix4x4 {
        Matrix4x4::Multiply_Matrix3D_Matrix4x4_Matrix4x4(&self, &b)
    }
}
impl Mul<Vector3> for Matrix4x4 {
    type Output = Vector4;
    fn mul(self, v: Vector3) -> Vector4 {
        self * Vector4::new(v.X, v.Y, v.Z, 1.0)
    }
}
impl Mul<Vector4> for Matrix4x4 {
    type Output = Vector4;
    fn mul(self, v: Vector4) -> Vector4 {
        Matrix4x4::Transform_Vector_Matrix4x4_Vector4_Vector4(&self, &v)
    }
}

impl From<&Matrix3D> for Matrix4x4 {
    fn from(m: &Matrix3D) -> Matrix4x4 {
        Matrix4x4 { Row: [m[0], m[1], m[2], [0.0, 0.0, 0.0, 1.0]] }
    }
}

impl Matrix4x4 {
    #[rustfmt::skip]
    pub const Identity: Matrix4x4 = Matrix4x4::new(1., 0., 0., 0., 0., 1., 0., 0., 0., 0., 1., 0., 0., 0., 0., 1.);

    #[rustfmt::skip]
    pub const fn new(
        m11: f32, m12: f32, m13: f32, m14: f32, m21: f32, m22: f32, m23: f32, m24: f32,
        m31: f32, m32: f32, m33: f32, m34: f32, m41: f32, m42: f32, m43: f32, m44: f32,
    ) -> Matrix4x4 {
        Matrix4x4 { Row: [[m11, m12, m13, m14], [m21, m22, m23, m24], [m31, m32, m33, m34], [m41, m42, m43, m44]] }
    }
    /** From the four rows. */
    pub fn of_Vector4_Vector4_Vector4_Vector4(r0: &Vector4, r1: &Vector4, r2: &Vector4, r3: &Vector4) -> Matrix4x4 {
        Matrix4x4::each(|i, j| [r0, r1, r2, r3][i][j])
    }

    pub fn Make_Identity(&mut self) {
        *self = Matrix4x4::Identity;
    }
    pub fn Make_Translation(&mut self, x: f32, y: f32, z: f32) {
        *self = Matrix4x4::new(1., 0., 0., x, 0., 1., 0., y, 0., 0., 1., z, 0., 0., 0., 1.);
    }
    pub fn Make_Scale(&mut self, x: f32, y: f32, z: f32) {
        *self = Matrix4x4::new(x, 0., 0., 0., 0., y, 0., 0., 0., 0., z, 0., 0., 0., 0., 1.);
    }

    /**
     * The result of this projection will be that points inside the volume will have all coords between -1 and +1. A point at znear will project to
     * z=-1. A point at zfar will project to z=+1, as in OpenGL.
     * WARNING: Note that the znear and zfar parameters are positive distances to the clipping planes even though in the camera coordinate system,
     * the clipping planes are at negative z coordinates. This holds for all of the projection initializations.
     */
    pub fn Init_Ortho(&mut self, left: f32, right: f32, bottom: f32, top: f32, znear: f32, zfar: f32) {
        self.Make_Identity();
        self[0][0] = 2.0 / (right - left);
        self[0][3] = -(right + left) / (right - left);
        self[1][1] = 2.0 / (top - bottom);
        self[1][3] = -(top + bottom) / (top - bottom);
        self[2][2] = -2.0 / (zfar - znear);
        self[2][3] = -(zfar + znear) / (zfar - znear);
    }

    /**
     * The field of view angles are in radians. With left, right, bottom, top it is Init_Perspective_float_float_float_float_float_float.
     * The C++ takes tan of the C library here, and so its last bit can be another one. Only the projectors of textures (shadows) use it.
     */
    pub fn Init_Perspective(&mut self, hfov: f32, vfov: f32, znear: f32, zfar: f32) {
        self.Make_Identity();
        self[0][0] = (1.0 / gm_tan(hfov as f64 * 0.5)) as f32;
        self[1][1] = (1.0 / gm_tan(vfov as f64 * 0.5)) as f32;
        self.Init_Perspective_Depth(znear, zfar);
    }
    pub fn Init_Perspective_float_float_float_float_float_float(&mut self, left: f32, right: f32, bottom: f32, top: f32, znear: f32, zfar: f32) {
        // `2.0*znear` is a double
        self.Make_Identity();
        self[0][0] = (2.0 * znear as f64 / (right - left) as f64) as f32;
        self[0][2] = (right + left) / (right - left);
        self[1][1] = (2.0 * znear as f64 / (top - bottom) as f64) as f32;
        self[1][2] = (top + bottom) / (top - bottom);
        self.Init_Perspective_Depth(znear, zfar);
    }
    fn Init_Perspective_Depth(&mut self, znear: f32, zfar: f32) {
        self[2][2] = -(zfar + znear) / (zfar - znear);
        self[2][3] = (-(2.0 * zfar as f64 * znear as f64) / (zfar - znear) as f64) as f32;
        self[3][2] = -1.0;
        self[3][3] = 0.0;
    }

    pub fn Transpose(&self) -> Matrix4x4 {
        Matrix4x4::each(|i, j| self[j][i])
    }

    /** The inverse, and none with a determinant below 1e-8. As in the reference: Electronic Arts' release has a function that it says does not work. */
    pub fn Inverse(&self) -> Option<Matrix4x4> {
        self.Inverse_And_Determinant().0
    }
    pub fn Inverse_And_Determinant(&self) -> (Option<Matrix4x4>, f32) {
        let [[m00, m10, m20, m30], [m01, m11, m21, m31], [m02, m12, m22, m32], [m03, m13, m23, m33]] = self.Row;

        // Compute 2x2 determinants (minors) used for cofactors
        // s0..s5: sub-determinants of the upper-left 2x2 blocks, used in cofactor expansion
        let s0 = m00 * m11 - m10 * m01;
        let s1 = m00 * m12 - m10 * m02;
        let s2 = m00 * m13 - m10 * m03;
        let s3 = m01 * m12 - m11 * m02;
        let s4 = m01 * m13 - m11 * m03;
        let s5 = m02 * m13 - m12 * m03;

        // c0..c5: sub-determinants of the lower-right 2x2 blocks, used in cofactor expansion
        let c5 = m22 * m33 - m32 * m23;
        let c4 = m21 * m33 - m31 * m23;
        let c3 = m21 * m32 - m31 * m22;
        let c2 = m20 * m33 - m30 * m23;
        let c1 = m20 * m32 - m30 * m22;
        let c0 = m20 * m31 - m30 * m21;

        // Compute determinant of 4x4 matrix
        // Using cofactor expansion along the first row
        // If det is near zero, the matrix is singular and cannot be inverted
        let det = s0 * c5 - s1 * c4 + s2 * c3 + s3 * c2 - s4 * c1 + s5 * c0;
        if det.abs() < 1e-8 {
            return (None, det);
        }
        let invDet = 1.0 / det;

        // Compute inverse matrix using adjugate / determinant
        let inverse = Matrix4x4::new(
            (m11 * c5 - m12 * c4 + m13 * c3) * invDet,
            (-m10 * c5 + m12 * c2 - m13 * c1) * invDet,
            (m10 * c4 - m11 * c2 + m13 * c0) * invDet,
            (-m10 * c3 + m11 * c1 - m12 * c0) * invDet,
            (-m01 * c5 + m02 * c4 - m03 * c3) * invDet,
            (m00 * c5 - m02 * c2 + m03 * c1) * invDet,
            (-m00 * c4 + m01 * c2 - m03 * c0) * invDet,
            (m00 * c3 - m01 * c1 + m02 * c0) * invDet,
            (m31 * s5 - m32 * s4 + m33 * s3) * invDet,
            (-m30 * s5 + m32 * s2 - m33 * s1) * invDet,
            (m30 * s4 - m31 * s2 + m33 * s0) * invDet,
            (-m30 * s3 + m31 * s1 - m32 * s0) * invDet,
            (-m21 * s5 + m22 * s4 - m23 * s3) * invDet,
            (m20 * s5 - m22 * s2 + m23 * s1) * invDet,
            (-m20 * s4 + m21 * s2 - m23 * s0) * invDet,
            (m20 * s3 - m21 * s1 + m22 * s0) * invDet,
        );
        (Some(inverse), det)
    }

    pub fn Multiply(a: &Matrix4x4, b: &Matrix4x4) -> Matrix4x4 {
        let [b0, b1, b2, b3] = b.Row.map(F32x4::from_array);
        let row = |[x, y, z, w]: [f32; 4]| b0 * F32x4::splat(x) + b1 * F32x4::splat(y) + b2 * F32x4::splat(z) + b3 * F32x4::splat(w);
        Matrix4x4 { Row: a.Row.map(|a| row(a).to_array()) }
    }
    pub fn Multiply_Matrix3D_Matrix4x4_Matrix4x4(a: &Matrix3D, b: &Matrix4x4) -> Matrix4x4 {
        // last row of a is 0,0,0,1
        // this leaves the last row of b unchanged
        Matrix4x4::each(|i, j| if i < 3 { ROWCOL(&a[i], &b.Row, j) + a[i][3] * b[3][j] } else { b[3][j] })
    }
    pub fn Multiply_Matrix4x4_Matrix3D_Matrix4x4(a: &Matrix4x4, b: &Matrix3D) -> Matrix4x4 {
        // the last row of b is 0,0,0,1
        Matrix4x4::each(|i, j| if j < 3 { ROWCOL(&a[i], &b.Row, j) } else { ROWCOL(&a[i], &b.Row, 3) + a[i][3] })
    }

    /** The others: Transform_Vector_Matrix4x4_Vector3_Vector4 and Transform_Vector_Matrix4x4_Vector4_Vector4. */
    pub fn Transform_Vector(A: &Matrix4x4, v: &Vector3) -> Vector3 {
        let row = |a: &[f32; 4]| a[0] * v.X + a[1] * v.Y + a[2] * v.Z + a[3];
        Vector3::new(row(&A[0]), row(&A[1]), row(&A[2]))
    }
    pub fn Transform_Vector_Matrix4x4_Vector3_Vector4(A: &Matrix4x4, v: &Vector3) -> Vector4 {
        let Vector3 { X, Y, Z } = Matrix4x4::Transform_Vector(A, v);
        Vector4::new(X, Y, Z, 1.0)
    }
    pub fn Transform_Vector_Matrix4x4_Vector4_Vector4(A: &Matrix4x4, v: &Vector4) -> Vector4 {
        let row = |a: &[f32; 4]| a[0] * v.X + a[1] * v.Y + a[2] * v.Z + a[3] * v.W;
        Vector4::new(row(&A[0]), row(&A[1]), row(&A[2]), row(&A[3]))
    }
}

/** See To_D3DMATRIX in matrix3d.rs. */
pub fn To_D3DMATRIX_Matrix4x4(m: &Matrix4x4) -> [f32; 16] {
    std::array::from_fn(|k| m[k % 4][k / 4])
}
pub fn To_Matrix4x4(dxm: &[f32; 16]) -> Matrix4x4 {
    Matrix4x4::each(|i, j| dxm[4 * j + i])
}
