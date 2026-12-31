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

// Translated to Rust and changed: WWMath/matrix3d.h and matrix3d.cpp. What stands there under ALLOW_TEMPORARIES is not compiled and is left out.

use crate::basetype::Coord3D;
use crate::four::F32x4;
use crate::matrix3::{Matrix3x3, Re_Orthogonalize_Rows, Rotate_Columns, matrices, perpendicular, rows};
use crate::quat::{Build_Matrix3, Build_Quaternion, Quaternion, Slerp};
use crate::trig::{Cos, Sin};
use crate::vector3::Vector3;
use crate::wwmath::{WWMATH_EPSILON, WWMath};
use std::ops::{Index, IndexMut, Mul};

/**
 * 3D Transformation matrices. This class is really a 4x4 homogeneous matrix where the last row is assumed to always be 0 0 0 1.
 * The vectors are columns, so normally transformations are post-multiplied. Translate, Rotate_X and so on all perform post-multiplication with the current matrix.
 *
 * Row[i][j] as in the C++, or m[i][j]. The product is `*`: with a Matrix3D, and with a Vector3 as Transform_Vector and mulVector3.
 */
#[repr(C)]
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Matrix3D {
    pub Row: [[f32; 4]; 3],
}

matrices!(Matrix3D of 3 by 4);

/** row.X * tmp1 + row.Y * tmp2 + row.Z * tmp3 */
#[inline(always)]
fn submul(row: &[f32; 4], v: &Vector3) -> f32 {
    row[0] * v.X + row[1] * v.Y + row[2] * v.Z
}

impl Mul for Matrix3D {
    type Output = Matrix3D;
    #[inline]
    fn mul(self, b: Matrix3D) -> Matrix3D {
        Matrix3D::Multiply(&self, &b)
    }
}
impl Mul<Vector3> for Matrix3D {
    type Output = Vector3;
    #[inline]
    fn mul(self, v: Vector3) -> Vector3 {
        Matrix3D::Transform_Vector(&self, &v)
    }
}

impl Matrix3D {
    pub const Identity: Matrix3D = Matrix3D::new(1., 0., 0., 0., 0., 1., 0., 0., 0., 0., 1., 0.);
    pub const RotateX90: Matrix3D = Matrix3D::new(1., 0., 0., 0., 0., 0., -1., 0., 0., 1., 0., 0.);
    pub const RotateX180: Matrix3D = Matrix3D::new(1., 0., 0., 0., 0., -1., 0., 0., 0., 0., -1., 0.);
    pub const RotateX270: Matrix3D = Matrix3D::new(1., 0., 0., 0., 0., 0., 1., 0., 0., -1., 0., 0.);
    pub const RotateY90: Matrix3D = Matrix3D::new(0., 0., 1., 0., 0., 1., 0., 0., -1., 0., 0., 0.);
    pub const RotateY180: Matrix3D = Matrix3D::new(-1., 0., 0., 0., 0., 1., 0., 0., 0., 0., -1., 0.);
    pub const RotateY270: Matrix3D = Matrix3D::new(0., 0., -1., 0., 0., 1., 0., 0., 1., 0., 0., 0.);
    pub const RotateZ90: Matrix3D = Matrix3D::new(0., -1., 0., 0., 1., 0., 0., 0., 0., 0., 1., 0.);
    pub const RotateZ180: Matrix3D = Matrix3D::new(-1., 0., 0., 0., 0., -1., 0., 0., 0., 0., 1., 0.);
    pub const RotateZ270: Matrix3D = Matrix3D::new(0., 1., 0., 0., -1., 0., 0., 0., 0., 0., 1., 0.);

    #[rustfmt::skip]
    #[inline]
    pub const fn new(m11: f32, m12: f32, m13: f32, m14: f32, m21: f32, m22: f32, m23: f32, m24: f32, m31: f32, m32: f32, m33: f32, m34: f32) -> Matrix3D {
        Matrix3D { Row: [[m11, m12, m13, m14], [m21, m22, m23, m24], [m31, m32, m33, m34]] }
    }
    /** From twelve floats, row after row. */
    pub fn of_float12(m: &[f32; 12]) -> Matrix3D {
        Matrix3D::each(|i, j| m[4 * i + j])
    }
    /** The three axes, unit vectors, and the position. */
    #[inline]
    pub fn of_Vector3_Vector3_Vector3_Vector3(x: &Vector3, y: &Vector3, z: &Vector3, pos: &Vector3) -> Matrix3D {
        Matrix3D::new(x.X, y.X, z.X, pos.X, x.Y, y.Y, z.Y, pos.Y, x.Z, y.Z, z.Z, pos.Z)
    }
    pub fn of_Vector3_float(axis: &Vector3, angle: f32) -> Matrix3D {
        Matrix3D::of_Vector3_float_float(axis, WWMath::Sinf(angle), WWMath::Cosf(angle))
    }
    pub fn of_Vector3_float_float(axis: &Vector3, s: f32, c: f32) -> Matrix3D {
        Matrix3D::of_Matrix3x3_Vector3(&Matrix3x3::of_Vector3_float_float(axis, s, c), &Vector3::default())
    }
    pub fn of_Matrix3x3_Vector3(rot: &Matrix3x3, pos: &Vector3) -> Matrix3D {
        let [a, b, c] = &rot.Row;
        Matrix3D::new(a[0], a[1], a[2], pos.X, b[0], b[1], b[2], pos.Y, c[0], c[1], c[2], pos.Z)
    }
    pub fn of_Quaternion_Vector3(rot: &Quaternion, pos: &Vector3) -> Matrix3D {
        Matrix3D::of_Matrix3x3_Vector3(&Build_Matrix3(rot), pos)
    }
    /** A pure translation. */
    pub fn of_Vector3(position: &Vector3) -> Matrix3D {
        Matrix3D::new(1.0, 0.0, 0.0, position.X, 0.0, 1.0, 0.0, position.Y, 0.0, 0.0, 1.0, position.Z)
    }
    /** From three rows of three floats. */
    pub fn of_3x3_Matrix(matrix: &[[f32; 3]; 3]) -> Matrix3D {
        Matrix3D::of_Matrix3x3_Vector3(&Matrix3x3 { Row: *matrix }, &Vector3::default())
    }

    #[inline(always)]
    pub fn Get_Translation(&self) -> Vector3 {
        Vector3::new(self[0][3], self[1][3], self[2][3])
    }
    #[inline(always)]
    pub fn Set_Translation(&mut self, t: &Vector3) {
        self[0][3] = t.X;
        self[1][3] = t.Y;
        self[2][3] = t.Z;
    }

    /** With a Matrix3x3 it is Set_Rotation_Matrix3x3. */
    pub fn Set_Rotation(&mut self, q: &Quaternion) {
        self.Set_Rotation_Matrix3x3(&Build_Matrix3(q));
    }
    pub fn Set_Rotation_Matrix3x3(&mut self, m: &Matrix3x3) {
        *self = Matrix3D::of_Matrix3x3_Vector3(m, &self.Get_Translation());
    }

    #[inline(always)]
    pub fn Get_X_Translation(&self) -> f32 {
        self[0][3]
    }
    #[inline(always)]
    pub fn Get_Y_Translation(&self) -> f32 {
        self[1][3]
    }
    #[inline(always)]
    pub fn Get_Z_Translation(&self) -> f32 {
        self[2][3]
    }
    #[inline(always)]
    pub fn Set_X_Translation(&mut self, x: f32) {
        self[0][3] = x;
    }
    #[inline(always)]
    pub fn Set_Y_Translation(&mut self, y: f32) {
        self[1][3] = y;
    }
    #[inline(always)]
    pub fn Set_Z_Translation(&mut self, z: f32) {
        self[2][3] = z;
    }

    pub fn Adjust_Translation(&mut self, t: &Vector3) {
        self.Adjust_X_Translation(t.X);
        self.Adjust_Y_Translation(t.Y);
        self.Adjust_Z_Translation(t.Z);
    }
    pub fn Adjust_X_Translation(&mut self, x: f32) {
        self[0][3] += x;
    }
    pub fn Adjust_Y_Translation(&mut self, y: f32) {
        self[1][3] += y;
    }
    pub fn Adjust_Z_Translation(&mut self, z: f32) {
        self[2][3] += z;
    }

    /** Approximates the rotation about the X axis. These functions cannot be used to re-build a matrix. */
    pub fn Get_X_Rotation(&self) -> f32 {
        WWMath::Atan2(self[2][1], self[1][1])
    }
    pub fn Get_Y_Rotation(&self) -> f32 {
        WWMath::Atan2(self[0][2], self[2][2])
    }
    pub fn Get_Z_Rotation(&self) -> f32 {
        WWMath::Atan2(self[1][0], self[0][0])
    }

    pub fn Make_Identity(&mut self) {
        *self = Matrix3D::Identity;
    }

    /** Post-Multiplies by a Translation Matrix. */
    pub fn Translate(&mut self, x: f32, y: f32, z: f32) {
        self.Translate_Vector3(&Vector3::new(x, y, z));
    }
    pub fn Translate_Vector3(&mut self, t: &Vector3) {
        for row in &mut self.Row {
            row[3] += submul(row, t);
        }
    }
    /** Post-Multiplies the matrix by a translation matrix with X only. */
    pub fn Translate_X(&mut self, x: f32) {
        for row in &mut self.Row {
            row[3] += row[0] * x;
        }
    }
    pub fn Translate_Y(&mut self, y: f32) {
        for row in &mut self.Row {
            row[3] += row[1] * y;
        }
    }
    pub fn Translate_Z(&mut self, z: f32) {
        for row in &mut self.Row {
            row[3] += row[2] * z;
        }
    }

    /** Post-Multiplies the matrix by a rotation about the X axis. Rotate_X(s, c) is Rotate_X_float_float, and so for Y and Z and for the others below. */
    pub fn Rotate_X(&mut self, theta: f32) {
        self.Rotate_X_float_float(WWMath::Sinf(theta), WWMath::Cosf(theta));
    }
    pub fn Rotate_X_float_float(&mut self, s: f32, c: f32) {
        Rotate_Columns(&mut self.Row, 1, 2, s, c);
    }
    pub fn Rotate_Y(&mut self, theta: f32) {
        self.Rotate_Y_float_float(WWMath::Sinf(theta), WWMath::Cosf(theta));
    }
    pub fn Rotate_Y_float_float(&mut self, s: f32, c: f32) {
        Rotate_Columns(&mut self.Row, 0, 2, -s, c);
    }
    pub fn Rotate_Z(&mut self, theta: f32) {
        self.Rotate_Z_float_float(WWMath::Sinf(theta), WWMath::Cosf(theta));
    }
    pub fn Rotate_Z_float_float(&mut self, s: f32, c: f32) {
        Rotate_Columns(&mut self.Row, 0, 1, s, c);
    }

    /**
     * Uniform scale of all 3 axes. Use Scale methods with Extreme Caution: Get_Orthogonal_Inverse only works with Orthogonal Matrices.
     * For each axis: Scale_float_float_float and Scale_Vector3.
     */
    pub fn Scale(&mut self, scale: f32) {
        self.Scale_float_float_float(scale, scale, scale);
    }
    pub fn Scale_float_float_float(&mut self, x: f32, y: f32, z: f32) {
        for row in &mut self.Row {
            row[0] *= x;
            row[1] *= y;
            row[2] *= z;
        }
    }
    pub fn Scale_Vector3(&mut self, scale: &Vector3) {
        self.Scale_float_float_float(scale.X, scale.Y, scale.Z);
    }

    /** Pre-multiplies the matrix by a rotation about X. */
    pub fn Pre_Rotate_X(&mut self, theta: f32) {
        self.Pre_Rotate_X_float_float(WWMath::Sinf(theta), WWMath::Cosf(theta));
    }
    pub fn Pre_Rotate_X_float_float(&mut self, s: f32, c: f32) {
        self.Rotate_Rows::<4>(1, 2, s, c);
    }
    pub fn Pre_Rotate_Y(&mut self, theta: f32) {
        self.Pre_Rotate_Y_float_float(WWMath::Sinf(theta), WWMath::Cosf(theta));
    }
    pub fn Pre_Rotate_Y_float_float(&mut self, s: f32, c: f32) {
        self.Rotate_Rows::<4>(0, 2, -s, c);
    }
    pub fn Pre_Rotate_Z(&mut self, theta: f32) {
        self.Pre_Rotate_Z_float_float(WWMath::Sinf(theta), WWMath::Cosf(theta));
    }
    pub fn Pre_Rotate_Z_float_float(&mut self, s: f32, c: f32) {
        self.Rotate_Rows::<4>(0, 1, s, c);
    }

    /** Pre-multiplies rotation part of matrix by a rotation about X. The "In_Place" versions do not affect the translation part of the matrix. */
    pub fn In_Place_Pre_Rotate_X(&mut self, theta: f32) {
        self.In_Place_Pre_Rotate_X_float_float(WWMath::Sinf(theta), WWMath::Cosf(theta));
    }
    pub fn In_Place_Pre_Rotate_X_float_float(&mut self, s: f32, c: f32) {
        self.Rotate_Rows::<3>(1, 2, s, c);
    }
    pub fn In_Place_Pre_Rotate_Y(&mut self, theta: f32) {
        self.In_Place_Pre_Rotate_Y_float_float(WWMath::Sinf(theta), WWMath::Cosf(theta));
    }
    pub fn In_Place_Pre_Rotate_Y_float_float(&mut self, s: f32, c: f32) {
        self.Rotate_Rows::<3>(0, 2, -s, c);
    }
    pub fn In_Place_Pre_Rotate_Z(&mut self, theta: f32) {
        self.In_Place_Pre_Rotate_Z_float_float(WWMath::Sinf(theta), WWMath::Cosf(theta));
    }
    pub fn In_Place_Pre_Rotate_Z_float_float(&mut self, s: f32, c: f32) {
        self.Rotate_Rows::<3>(0, 1, s, c);
    }

    /** In the first COLUMNS columns: row j becomes c*j - s*k, and row k becomes s*j + c*k. */
    #[inline]
    fn Rotate_Rows<const COLUMNS: usize>(&mut self, j: usize, k: usize, s: f32, c: f32) {
        for i in 0..COLUMNS {
            let tmp1 = self[j][i];
            let tmp2 = self[k][i];
            self[j][i] = c * tmp1 - s * tmp2;
            self[k][i] = s * tmp1 + c * tmp2;
        }
    }

    /**
     * Builds a transformation matrix which positions the origin at p, points the negative z-axis towards a target t, and rolls about the z-axis by the
     * angle specified by roll (in radians). The "ground" is the X-Y plane and Z is altitude.
     * It is as in the reference, which normalises the direction first. Electronic Arts' release divides by the lengths, so its last bits are others. Only cameras and drawing use it.
     */
    pub fn Look_At(&mut self, p: &Vector3, t: &Vector3, roll: f32) {
        let mut dir = *t - *p;
        dir.Normalize();
        self.Look_At_Dir(p, &dir, roll);
    }

    /** Only in the reference. */
    pub fn Look_At_Dir(&mut self, pos: &Vector3, dir: &Vector3, roll: f32) {
        // length of projection onto XY plane
        let len2 = WWMath::Sqrt(dir.X * dir.X + dir.Y * dir.Y);

        // yaw
        let (siny, cosy) = yaw(dir.X, dir.Y, len2);

        // init the matrix with position p and -z pointing down +x and +y up
        *self = Matrix3D::new(0.0, 0.0, -1.0, pos.X, -1.0, 0.0, 0.0, pos.Y, 0.0, 1.0, 0.0, pos.Z);

        // Yaw rotation to make the matrix look at the projection of the target into the x-y plane
        self.Rotate_Y_float_float(siny, cosy);

        // rotate about local x axis to pitch up to the targets position
        self.Rotate_X_float_float(dir.Z, len2);

        // roll about the local z axis (negate since we look down -z)
        self.Rotate_Z(-roll);
    }

    /** Create a matrix given a position and a direction (x axis will point in direction). Make sure you pass in UNITIZED direction!!! */
    pub fn buildTransformMatrix(&mut self, pos: &Vector3, dir: &Vector3) {
        let len2 = WWMath::Sqrt(dir.X * dir.X + dir.Y * dir.Y);
        let (siny, cosy) = yaw(dir.X, dir.Y, len2);

        self.Make_Identity();
        self.Translate_Vector3(pos);

        // Yaw rotation to projection of target in x-y plane
        self.Rotate_Z_float_float(siny, cosy);

        // Pitch rotation
        self.Rotate_Y_float_float(-dir.Z, len2);
    }

    /**
     * Commando Object "look at" transformation: positions the origin at p, points the positive X axis towards a target t, and rolls about the X axis by the
     * angle specified by roll (in radians). Forward = +X, Left = +Y, Up = +Z.
     */
    pub fn Obj_Look_At(&mut self, p: &Vector3, t: &Vector3, roll: f32) {
        let d = *t - *p;
        let len1 = d.Length();
        let len2 = WWMath::Sqrt(d.X * d.X + d.Y * d.Y);

        // sine and cosine of the pitch ("up-down" tilt about y)
        let (sinp, cosp) = if len1 != 0.0 { (d.Z / len1, len2 / len1) } else { (0.0, 1.0) };
        let (siny, cosy) = yaw(d.X, d.Y, len2);

        self.Make_Identity();
        self.Translate_Vector3(p);

        // Yaw rotation to projection of target in x-y plane
        self.Rotate_Z_float_float(siny, cosy);

        // Pitch rotation
        self.Rotate_Y_float_float(-sinp, cosp);

        // Roll rotation
        self.Rotate_X(roll);
    }

    /** The direction an axis is pointing. */
    #[inline(always)]
    pub fn Get_X_Vector(&self) -> Vector3 {
        Vector3::new(self[0][0], self[1][0], self[2][0])
    }
    #[inline(always)]
    pub fn Get_Y_Vector(&self) -> Vector3 {
        Vector3::new(self[0][1], self[1][1], self[2][1])
    }
    #[inline(always)]
    pub fn Get_Z_Vector(&self) -> Vector3 {
        Vector3::new(self[0][2], self[1][2], self[2][2])
    }

    /** The general inverse, and none with a determinant below 1e-8: then the C++ leaves its target as it was. */
    pub fn Get_Inverse(&self) -> Option<Matrix3D> {
        self.Get_Inverse_And_Determinant().0
    }

    /** It is as in the reference. Electronic Arts' release calls D3DXMatrixInverse, which is not published. */
    pub fn Get_Inverse_And_Determinant(&self) -> (Option<Matrix3D>, f32) {
        // Read linear + translation elements
        let [[m00, m10, m20, tx], [m01, m11, m21, ty], [m02, m12, m22, tz]] = self.Row;

        // Compute 2x2 sub-determinants (minors) for cofactor expansion
        // These correspond to minors of the 4x4 extended matrix (with last row 0,0,0,1)
        let s0 = m00 * m11 - m10 * m01;
        let s1 = m00 * m12 - m10 * m02;
        let s3 = m01 * m12 - m11 * m02;

        let c5 = m22;
        let c4 = m21;
        let c2 = m20;

        let c3 = m21 * tz - ty * m22;
        let c1 = m20 * tz - tx * m22;
        let c0 = m20 * ty - tx * m21;

        // Compute determinant (matches 4x4 extended determinant)
        let det = s0 * c5 - s1 * c4 + s3 * c2;
        if det.abs() < 1e-8 {
            return (None, det);
        }
        let invDet = 1.0 / det;

        // Compute inverse using adjugate / determinant
        let inverse = Matrix3D::new(
            (m11 * c5 - m12 * c4) * invDet,
            (-m10 * c5 + m12 * c2) * invDet,
            (m10 * c4 - m11 * c2) * invDet,
            (-m10 * c3 + m11 * c1 - m12 * c0) * invDet,
            (-m01 * c5 + m02 * c4) * invDet,
            (m00 * c5 - m02 * c2) * invDet,
            (-m00 * c4 + m01 * c2) * invDet,
            (m00 * c3 - m01 * c1 + m02 * c0) * invDet,
            s3 * invDet,
            -s1 * invDet,
            s0 * invDet,
            (-tx * s3 + ty * s1 - tz * s0) * invDet,
        );
        (Some(inverse), det)
    }

    /** NOTE: This only works if the matrix is really ORTHOGONAL! */
    pub fn Get_Orthogonal_Inverse(&self) -> Matrix3D {
        // Transposing the rotation submatrix
        let mut inv = Matrix3D::of_Vector3_Vector3_Vector3_Vector3(
            &Vector3::new(self[0][0], self[0][1], self[0][2]),
            &Vector3::new(self[1][0], self[1][1], self[1][2]),
            &Vector3::new(self[2][0], self[2][1], self[2][2]),
            &Vector3::default(),
        );
        // Now, calculate translation portion of matrix:
        // T' = -R'T
        let t = self.Get_Translation();
        for row in &mut inv.Row {
            row[3] = -submul(row, &t);
        }
        inv
    }

    #[inline]
    pub fn Multiply(A: &Matrix3D, B: &Matrix3D) -> Matrix3D {
        let [b0, b1, b2] = B.Row.map(F32x4::from_array);
        Matrix3D {
            Row: A.Row.map(|[x, y, z, w]| {
                let row = b0 * F32x4::splat(x) + b1 * F32x4::splat(y) + b2 * F32x4::splat(z);
                // To add -0 changes nothing, and to add 0 would: it makes 0 of -0.
                (row + F32x4::from_array([-0.0, -0.0, -0.0, w])).to_array()
            }),
        }
    }

    /** The new least and greatest corner. */
    pub fn Transform_Min_Max_AABox(&self, min: &Vector3, max: &Vector3) -> (Vector3, Vector3) {
        // init the min and max to the translation of the transform
        let mut set_min = self.Get_Translation();
        let mut set_max = set_min;

        // now push them both out by the projections of the original intervals
        for i in 0..3 {
            for j in 0..3 {
                let tmp0 = self[i][j] * min[j];
                let tmp1 = self[i][j] * max[j];
                let (less, more) = if tmp0 < tmp1 { (tmp0, tmp1) } else { (tmp1, tmp0) };
                set_min[i] += less;
                set_max[i] += more;
            }
        }
        (set_min, set_max)
    }

    /** The new center and extent. */
    pub fn Transform_Center_Extent_AABox(&self, center: &Vector3, extent: &Vector3) -> (Vector3, Vector3) {
        // push each extent out to the projections of the original extents
        let at = |r: &[f32; 4]| r[3] + r[0] * center.X + r[1] * center.Y + r[2] * center.Z;
        let out = |r: &[f32; 4]| (r[0] * extent.X).abs() + (r[1] * extent.Y).abs() + (r[2] * extent.Z).abs();
        (Vector3::new(at(&self[0]), at(&self[1]), at(&self[2])), Vector3::new(out(&self[0]), out(&self[1]), out(&self[2])))
    }

    #[inline]
    pub fn Transform_Vector(A: &Matrix3D, v: &Vector3) -> Vector3 {
        Vector3::new(submul(&A[0], v) + A[0][3], submul(&A[1], v) + A[1][3], submul(&A[2], v) + A[2][3])
    }
    /** Uses the 3x3 sub-matrix, without the translation. */
    #[inline]
    pub fn Rotate_Vector(A: &Matrix3D, v: &Vector3) -> Vector3 {
        Vector3::new(submul(&A[0], v), submul(&A[1], v), submul(&A[2], v))
    }
    /** Transforms a vector by the inverse of this matrix. Assumes the matrix is orthogonal. */
    #[inline]
    pub fn Inverse_Transform_Vector(A: &Matrix3D, v: &Vector3) -> Vector3 {
        Matrix3D::Inverse_Rotate_Vector(A, &(*v - A.Get_Translation()))
    }
    #[inline]
    pub fn Inverse_Rotate_Vector(A: &Matrix3D, v: &Vector3) -> Vector3 {
        let column = |j: usize| A[0][j] * v.X + A[1][j] * v.Y + A[2][j] * v.Z;
        Vector3::new(column(0), column(1), column(2))
    }

    /**
     * 3x3 Gauss-Jordan elimination. The result of this function will be that the 3x3 sub-matrix is
     * inverted and the final column will contain the result. False is returned if the system cannot be solved.
     */
    pub fn Solve_Linear_System(system: &mut Matrix3D) -> bool {
        let scale = |m: &mut Matrix3D, i: usize| {
            let by = 1.0 / m[i][i];
            m[i].iter_mut().for_each(|x| *x *= by);
        };
        // As a -= of the C++'s Vector4 adds W, this does too: a fault that spoils the final column.
        let subtract = |m: &mut Matrix3D, i: usize, j: usize| {
            let by = m[i][j];
            for k in 0..3 {
                m[i][k] -= m[j][k] * by;
            }
            m[i][3] += m[j][3] * by;
        };

        if system[0][0] == 0.0 {
            return false;
        }
        scale(system, 0); // (0,0) now equals 1.0  (row,col)
        subtract(system, 1, 0); // (1,0) now equals 0.0
        subtract(system, 2, 0); // (2,0) now equals 0.0

        if system[1][1] == 0.0 {
            return false;
        }
        scale(system, 1); // (1,1) now equals 1.0
        subtract(system, 2, 1); // (2,1) now equals 0.0

        if system[2][2] == 0.0 {
            return false;
        }
        scale(system, 2); // (2,2) now equals 1.0, and we already have one answer

        subtract(system, 1, 2); // (1,2) now equals 0.0, and we have another answer
        subtract(system, 0, 2); // (0,2) now equals 0.0

        subtract(system, 0, 1); // (0,1) now equals 0.0, and we are done!
        true
    }

    pub fn Is_Orthogonal(&self) -> bool {
        let [x, y, z] = rows(&self.Row);
        let unit = |v: &Vector3| !((v.Length2() - 1.0).abs() > WWMATH_EPSILON);
        perpendicular(&x, &y, &z) && unit(&x) && unit(&y) && unit(&z)
    }

    /** WARNING: This function is rather expensive, should only be used if you *know* numerical error is killing you. */
    pub fn Re_Orthogonalize(&mut self) {
        if !Re_Orthogonalize_Rows(&mut self.Row) {
            self.Make_Identity();
        }
    }

    /** The orientation is slerped. */
    pub fn Lerp(A: &Matrix3D, B: &Matrix3D, factor: f32) -> Matrix3D {
        let pos = Vector3::Lerp(&A.Get_Translation(), &B.Get_Translation(), factor);
        Matrix3D::of_Quaternion_Vector3(&Slerp(&Build_Quaternion(A), &Build_Quaternion(B), factor), &pos)
    }

    /** does "this = that * this" */
    pub fn preMul(&mut self, that: &Matrix3D) {
        *self = Matrix3D::Multiply(that, self);
    }
    /** does "this = this * that" */
    pub fn postMul(&mut self, that: &Matrix3D) {
        *self = Matrix3D::Multiply(self, that);
    }
}

/** The matrix of a unit that stands upright and looks to `angle`, as Thing::setOrientation makes it: its zeros have the signs that come out of the products there. */
pub fn orientationMatrix(angle: f32, pos: &Vector3) -> Matrix3D {
    let z = Vector3::new(0.0, 0.0, 1.0);
    let y = Vector3::Cross_Product(&z, &Vector3::new(Cos(angle), Sin(angle), 0.0));
    let x = Vector3::Cross_Product(&y, &z);
    Matrix3D::of_Vector3_Vector3_Vector3_Vector3(&x, &y, &z, pos)
}

/** The matrix of a unit that looks to `angle` and stands on ground with this normal. From TerrainLogic.cpp. */
pub fn makeAlignToNormalMatrix(angle: f32, pos: &Vector3, normal: &Vector3) -> Matrix3D {
    // It is extremely important that the resulting matrix is such that the xvector points in the angle we specified; specifically,
    // that atan2(xvec.y, xvec.x) == angle. So we must construct the matrix carefully to ensure this!
    let z = Coord3D::from(*normal);
    let mut x = Coord3D::new(Cos(angle), Sin(angle), 0.0);

    // dot of two unit vectors is cos of angle between them; we want there to be a 90-deg angle between the x and z
    // vectors, so calc x.z to satisfy this (ie, cos==0)
    if z.z != 0.0 {
        x.z = -(x.x * z.x + x.y * z.y) / z.z;
        x.normalize();
    }

    // now computing the y vector is trivial.
    let mut y = Coord3D::crossProduct(&z, &x);
    y.normalize();
    Matrix3D::of_Vector3_Vector3_Vector3_Vector3(&x.into(), &y.into(), normal, pos)
}

/** sine and cosine of the yaw ("left-right"tilt about z) */
fn yaw(x: f32, y: f32, len2: f32) -> (f32, f32) {
    if len2 != 0.0 { (y / len2, x / len2) } else { (0.0, 1.0) }
}

/** Direct3D's matrices are row-major, these are column-major. So this is also the order in which WebGL takes them. For a Matrix4x4 it is To_D3DMATRIX_Matrix4x4. */
pub fn To_D3DMATRIX(m: &Matrix3D) -> [f32; 16] {
    std::array::from_fn(|k| if k % 4 < 3 { m[k % 4][k / 4] } else { (k == 15) as i32 as f32 })
}
