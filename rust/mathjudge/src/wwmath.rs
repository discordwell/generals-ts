//! Vectors, matrices, quaternions, coordinates and collisions over random inputs. The tests are the same as in tools/original/wwmath.cpp and judge/wwmath.ts, number by number.
use crate::judge::Judge;
use math::aabox::{AABoxClass, MinMaxAABoxClass};
use math::basetype as bt;
use math::basetype::{Coord2D, Coord3D, ICoord2D, ICoord3D, IRegion2D, IRegion3D, RTS, Region2D, Region3D};
use math::castres::CastResultStruct;
use math::colmath::CollisionMath;
use math::frustum::FrustumClass;
use math::lineseg::LineSegClass;
use math::matrix3::{self as m3x3, Matrix3x3};
use math::matrix3d::{Matrix3D, To_D3DMATRIX};
use math::matrix4::{Matrix4x4, To_D3DMATRIX_Matrix4x4, To_Matrix4x4};
use math::obbox::OBBoxClass;
use math::plane::PlaneClass;
use math::quat::{self as qt, Quaternion};
use math::sphere::{SphereClass, Spheres_Intersect};
use math::tri::{Point_In_Triangle_2D, TriClass};
use math::trig;
use math::vector2::{self as vec2, Vector2};
use math::vector3::{Equal_Within_Epsilon, Vector3};
use math::vector4::{Normalize_Vector4, Vector4};
use math::wwmath as ww;
use math::wwmath::WWMath;
use std::mem::swap;

impl Judge {
    fn number(&mut self, kind: u32) -> f32 {
        let bits = self.next();
        let i = bits as i32 as f32;
        match kind {
            0 => f32::from_bits(bits),
            1 | 2 => i / 268435456.0,
            3 => i / 524288.0,
            4 => {
                let x = ((bits % 9) as i32 - 4) as f32 * 0.5;
                if x == 0.0 && bits >> 31 != 0 { -0.0 } else { x }
            }
            _ => i / 2147483648.0,
        }
    }
    fn f(&mut self) -> f32 {
        let kind = if self.kind == 7 { self.next() % 6 } else { self.kind };
        self.number(kind)
    }
    fn unit(&mut self) -> f32 {
        self.number(5)
    }
    /** no NaN */
    fn real(&mut self) -> f32 {
        let x = self.f();
        if x != x { 0.0 } else { x }
    }
    fn wide(&mut self) -> f64 {
        let d = self.f() as f64;
        let low = self.next();
        d + d * (low as f64 / 4294967296.0 / 16777216.0)
    }
    fn integer(&mut self) -> i32 {
        let bits = self.next();
        if self.kind & 1 != 0 { (bits % 9) as i32 - 4 } else { bits as i32 }
    }

    fn v2(&mut self) -> Vector2 {
        Vector2 { X: self.f(), Y: self.f() }
    }
    fn v3(&mut self) -> Vector3 {
        Vector3 { X: self.f(), Y: self.f(), Z: self.f() }
    }
    fn v4(&mut self) -> Vector4 {
        Vector4 { X: self.f(), Y: self.f(), Z: self.f(), W: self.f() }
    }
    fn q4(&mut self) -> Quaternion {
        Quaternion { X: self.f(), Y: self.f(), Z: self.f(), W: self.f() }
    }
    fn turn(&mut self) -> Quaternion {
        let mut q = Quaternion { X: self.unit(), Y: self.unit(), Z: self.unit(), W: self.unit() };
        q.Normalize();
        q
    }
    fn turn_near(&mut self, q: &Quaternion) -> Quaternion {
        let d = match self.next() % 4 {
            0 => return self.turn(),
            1 => 0.000001,
            2 => 0.001,
            _ => 0.1,
        };
        let mut near = |at: f32| at + self.unit() * d;
        let mut r = Quaternion { X: near(q.X), Y: near(q.Y), Z: near(q.Z), W: near(q.W) };
        r.Normalize();
        if self.next() & 1 != 0 { r } else { -r }
    }
    fn m3(&mut self) -> Matrix3x3 {
        if self.next() & 1 != 0 {
            return Matrix3x3::from(&self.turn());
        }
        Matrix3x3 { Row: std::array::from_fn(|_| std::array::from_fn(|_| self.f())) }
    }
    fn m3d(&mut self) -> Matrix3D {
        if self.next() & 1 != 0 {
            let q = self.turn();
            return Matrix3D::of_Quaternion_Vector3(&q, &self.v3());
        }
        Matrix3D { Row: std::array::from_fn(|_| std::array::from_fn(|_| self.f())) }
    }
    fn m4(&mut self) -> Matrix4x4 {
        Matrix4x4 { Row: std::array::from_fn(|_| std::array::from_fn(|_| self.f())) }
    }
    fn c2(&mut self) -> Coord2D {
        Coord2D { x: self.f(), y: self.f() }
    }
    fn c3(&mut self) -> Coord3D {
        Coord3D { x: self.f(), y: self.f(), z: self.f() }
    }
    fn i2(&mut self) -> ICoord2D {
        ICoord2D { x: self.integer(), y: self.integer() }
    }
    fn i3(&mut self) -> ICoord3D {
        ICoord3D { x: self.integer(), y: self.integer(), z: self.integer() }
    }
    fn r2(&mut self) -> Region2D {
        Region2D { lo: self.c2(), hi: self.c2() }
    }
    fn r3(&mut self) -> Region3D {
        Region3D { lo: self.c3(), hi: self.c3() }
    }
    fn ir2(&mut self) -> IRegion2D {
        IRegion2D { lo: self.i2(), hi: self.i2() }
    }
    fn ir3(&mut self) -> IRegion3D {
        IRegion3D { lo: self.i3(), hi: self.i3() }
    }
    /** Shapes that lie close together, some of them on a grid, so that edges and corners touch. */
    fn near(&mut self) -> f32 {
        let kind = [4, 5, 1][self.kind as usize % 3];
        self.number(kind)
    }
    fn near3(&mut self) -> Vector3 {
        Vector3 { X: self.near(), Y: self.near(), Z: self.near() }
    }
    fn extent3(&mut self) -> Vector3 {
        Vector3 { X: self.near().abs(), Y: self.near().abs(), Z: self.near().abs() }
    }
}

/** What has several numbers. */
trait Put {
    fn put_into(&self, j: &mut Judge);
}
macro_rules! floats {
    ($($name:ident { $($c:ident)+ })+) => { $(impl Put for $name {
        #[track_caller]
        fn put_into(&self, j: &mut Judge) { $(j.put(self.$c);)+ }
    })+ };
}
floats!(Vector2 { X Y } Vector3 { X Y Z } Vector4 { X Y Z W } Quaternion { X Y Z W } Coord2D { x y } Coord3D { x y z });
macro_rules! nested {
    ($($name:ident { $($c:ident)+ })+) => { $(impl Put for $name {
        #[track_caller]
        fn put_into(&self, j: &mut Judge) { $(self.$c.put_into(j);)+ }
    })+ };
}
nested!(Region2D { lo hi } Region3D { lo hi } IRegion2D { lo hi } IRegion3D { lo hi } Matrix3x3 { Row } Matrix3D { Row } Matrix4x4 { Row });
impl Put for ICoord2D {
    #[track_caller]
    fn put_into(&self, j: &mut Judge) {
        j.int(self.x);
        j.int(self.y);
    }
}
impl Put for ICoord3D {
    #[track_caller]
    fn put_into(&self, j: &mut Judge) {
        j.int(self.x);
        j.int(self.y);
        j.int(self.z);
    }
}
impl Put for f32 {
    #[track_caller]
    fn put_into(&self, j: &mut Judge) {
        j.put(*self);
    }
}
impl<T: Put, const N: usize> Put for [T; N] {
    #[track_caller]
    fn put_into(&self, j: &mut Judge) {
        for of in self {
            of.put_into(j);
        }
    }
}
impl Judge {
    #[track_caller]
    fn all(&mut self, of: impl Put) {
        of.put_into(self);
    }
    /** Changes a copy and puts it. */
    #[track_caller]
    fn on<T: Put + Copy>(&mut self, a: &T, change: impl FnOnce(&mut T)) {
        let mut copy = *a;
        change(&mut copy);
        copy.put_into(self);
    }
    #[track_caller]
    fn hit(&mut self, a: &CastResultStruct) {
        self.bool(a.StartBad);
        self.put(a.Fraction);
        self.all(a.Normal);
        self.all(a.ContactPoint);
    }
}

type Test = fn(&mut Judge);
pub const TESTS: &[(&str, Test)] = &[
    ("functions", functions),
    ("functions_of_doubles", functions_of_doubles),
    ("small_functions", small_functions),
    ("tables", tables),
    ("random_numbers", random_numbers),
    ("constants", constants),
    ("vector2", vector2),
    ("vector2_turns", vector2_turns),
    ("vector3", vector3),
    ("vector3_products", vector3_products),
    ("vector4", vector4),
    ("matrix3", matrix3),
    ("matrix3_products", matrix3_products),
    ("matrix3_turns", matrix3_turns),
    ("matrix3d", matrix3d),
    ("matrix3d_turns", matrix3d_turns),
    ("matrix3d_looks", matrix3d_looks),
    ("matrix3d_products", matrix3d_products),
    ("matrix3d_inverses", matrix3d_inverses),
    ("matrix4", matrix4),
    ("matrix4_products", matrix4_products),
    ("matrix4_projections", matrix4_projections),
    ("quat", quat),
    ("quat_slerps", quat_slerps),
    ("quat_matrices", quat_matrices),
    ("basetype_functions", basetype_functions),
    ("coord2d", coord2d),
    ("coord3d", coord3d),
    ("regions2", regions2),
    ("regions3", regions3),
    ("collisions", collisions),
    ("shapes", shapes),
    // The same once more by the rules of the first game.
    ("generals:basetype_functions", basetype_functions),
    ("generals:coord2d", coord2d),
];

/** One block: 4096 cases. */
pub fn block(test: Test, j: &mut Judge) {
    for _ in 0..4096 {
        j.kind = j.next() % 8;
        test(j);
    }
}

fn functions(j: &mut Judge) {
    let (x, y) = (j.f(), j.f());
    j.put(WWMath::Powf(x, y));
    j.put(WWMath::Sqrt(x));
    j.put(WWMath::Sqrtf(x));
    j.put(WWMath::Inv_Sqrt(x));
    j.put(WWMath::Inv_Sqrtf(x));
    j.put(WWMath::Acos(x));
    j.put(WWMath::Acosf(x));
    j.put(WWMath::Asin(x));
    j.put(WWMath::Asinf(x));
    j.put(WWMath::Atan(x));
    j.put(WWMath::Atanf(x));
    j.put(WWMath::Atan2(x, y));
    j.put(WWMath::Atan2f(x, y));
    j.put(WWMath::Cos(x));
    j.put(WWMath::Cosf(x));
    j.put(WWMath::Cosf(x));
    j.put(WWMath::Sin(x));
    j.put(WWMath::Sinf(x));
    j.put(WWMath::Sinf(x));
    j.put(WWMath::Tan(x));
    j.put(WWMath::Tanf(x));
    j.put(WWMath::Coshf(x));
    j.put(WWMath::Sinhf(x));
    j.put(WWMath::Tanhf(x));
    j.put(WWMath::Fabs(x as f64) as f32);
    j.put(WWMath::Fabsf(x));
    j.put(WWMath::Fabsf(x));
    j.put(WWMath::Ceilf(x));
    j.put(WWMath::Floorf(x));
    j.put(WWMath::Roundf(x));
    j.put(WWMath::Expf(x));
    j.put(WWMath::Log10f(x));
    j.put(WWMath::Logf(x));
}

fn functions_of_doubles(j: &mut Judge) {
    let (x, y) = (j.wide(), j.wide());
    j.double(WWMath::Pow(x, y));
    j.double(WWMath::Sqrt_double(x));
    j.double(WWMath::Inv_Sqrt_double(x));
    j.double(WWMath::Acos_double(x));
    j.double(WWMath::Asin_double(x));
    j.double(WWMath::Atan_double(x));
    j.double(WWMath::Atan2_double(x, y));
    j.double(WWMath::Cos_double(x));
    j.double(WWMath::Sin_double(x));
    j.double(WWMath::Tan_double(x));
    j.double(WWMath::Cosh(x));
    j.double(WWMath::Sinh(x));
    j.double(WWMath::Tanh(x));
    j.double(WWMath::Fabs(x));
    j.double(WWMath::Ceil(x));
    j.double(WWMath::Floor(x));
    j.double(WWMath::Round(x));
    j.double(WWMath::Exp(x));
    j.double(WWMath::Log10(x));
    j.double(WWMath::Log(x));
    let a = j.wide();
    let t = j.f() as f64;
    j.double(WWMath::Clamp(x, y, a));
    j.double(WWMath::Clamp(x, 0.0, 1.0));
    j.double(WWMath::Wrap_double(x, y, a));
    j.double(WWMath::Wrap_double(x, 0.0, 1.0));
    j.double(WWMath::Lerp_double(x, y, t));
    j.double(WWMath::Inverse_Lerp_double(x, y, t));
    j.double(WWMath::Inverse_Lerp_double(x, y, a));
    j.bool(WWMath::Is_Valid_Double(x));
    j.int(WWMath::Float_To_Long(x));
    j.double(x / y);
    j.double(x / y);
}

fn small_functions(j: &mut Judge) {
    let (x, y, z) = (j.f(), j.f(), j.f());
    j.put(WWMath::Clamp(x, y, z));
    j.put(WWMath::Clamp(x, 0.0, 1.0));
    j.put(WWMath::Wrap(x, y, z));
    j.put(WWMath::Wrap(x, 0.0, 1.0));
    j.put(WWMath::Min(x, y));
    j.put(WWMath::Max(x, y));
    j.put(WWMath::Lerp(x, y, z));
    j.put(WWMath::Inverse_Lerp(x, y, z));
    j.bool(WWMath::Is_Valid_Float(x));
    j.int(WWMath::Float_To_Long(x));
    j.int(WWMath::Float_To_Long(x.floor() + 0.5));
    j.put(WWMath::Sign(x));
    j.int(WWMath::Unit_Float_To_Byte(x) as i32);
    j.put(WWMath::Normalize_Angle(x));
    j.put(WWMath::Div_Safe(x, y));
    j.put(WWMath::Div_Safe(x, y));
    j.double(ww::RAD_TO_DEG(x as f64));
    j.double(ww::DEG_TO_RAD(x as f64));
    j.put(ww::RAD_TO_DEGF(x));
    j.put(ww::DEG_TO_RADF(x));
    let r = j.real();
    j.bool(WWMath::Fast_Is_Float_Positive(r));
    j.int(WWMath::Float_As_Int(r));
    j.int(WWMath::Float_To_Int_Chop(r));
    j.int(WWMath::Float_To_Int_Floor(r));
    let whole = r.floor();
    j.int(WWMath::Float_To_Int_Chop(whole));
    j.int(WWMath::Float_To_Int_Floor(whole));
    let (i, k, l) = (j.integer(), j.integer(), j.integer());
    j.int(WWMath::Clamp(i, k, l));
    j.bool(WWMath::Is_Power_Of_2(i as u32));
    j.bool(WWMath::Is_Power_Of_2(1 << (k & 31)));
    j.put(WWMath::Byte_To_Unit_Float(l as u8));
}

fn tables(j: &mut Judge) {
    let i = j.next() as usize % 1024;
    j.put(ww::TABLES._FastAcosTable[i]);
    j.put(ww::TABLES._FastAsinTable[i]);
    j.put(ww::TABLES._FastSinTable[i]);
    j.put(ww::TABLES._FastInvSinTable[i]);
    let (x, y) = (j.real(), j.unit());
    j.put(WWMath::Fast_Acos(x));
    j.put(WWMath::Fast_Asin(x));
    j.put(WWMath::Fast_Acos(y));
    j.put(WWMath::Fast_Asin(y));
    j.put(WWMath::Fast_Cos(x));
    j.put(WWMath::Fast_Inv_Cos(x));
    j.put(WWMath::Fast_Sin(x));
    j.put(WWMath::Fast_Inv_Sin(x));
}

fn random_numbers(j: &mut Judge) {
    ww::CRT::srand(j.next() as i32);
    let (x, y) = (j.f(), j.f());
    j.put(WWMath::Random_Float());
    j.put(WWMath::Random_Float_float_float(x, y));
    let mut q = Quaternion::default();
    q.Randomize();
    j.all(q);
    j.int(ww::CRT::holdrand());
}

fn constants(j: &mut Judge) {
    j.all([ww::WWMATH_EPSILON, ww::WWMATH_EPSILON2, ww::WWMATH_HALF_PI, ww::WWMATH_PI, ww::WWMATH_TWO_PI, ww::WWMATH_FLOAT_MAX, ww::WWMATH_FLOAT_MIN]);
    j.all([ww::WWMATH_SQRT2, ww::WWMATH_SQRT3, ww::WWMATH_OOSQRT2, ww::WWMATH_OOSQRT3, bt::PI, bt::TWO_PI]);
    j.all([Matrix3x3::Identity, Matrix3x3::RotateX90, Matrix3x3::RotateX180, Matrix3x3::RotateX270, Matrix3x3::RotateY90]);
    j.all([Matrix3x3::RotateY180, Matrix3x3::RotateY270, Matrix3x3::RotateZ90, Matrix3x3::RotateZ180, Matrix3x3::RotateZ270]);
    j.all([Matrix3D::Identity, Matrix3D::RotateX90, Matrix3D::RotateX180, Matrix3D::RotateX270, Matrix3D::RotateY90]);
    j.all([Matrix3D::RotateY180, Matrix3D::RotateY270, Matrix3D::RotateZ90, Matrix3D::RotateZ180, Matrix3D::RotateZ270]);
    j.all(Matrix3x3::Identity);
    j.all(Matrix3D::Identity);
    j.all(Matrix4x4::Identity);
    j.all(Quaternion::Identity);
    j.all(Matrix3D::Identity);
}

fn vector2(j: &mut Judge) {
    let (mut a, mut b) = (j.v2(), j.v2());
    let (k, s, t) = (j.f(), j.f(), j.f());
    j.all(Vector2::new(k, s));
    j.all([a, a]);
    let mut c = Vector2::default();
    c.Set(k, s);
    j.all(c);
    j.all(b);
    j.all([a[0], a[1], a.U(), a.V()]);
    c = a;
    c[1] = k;
    j.all(c);
    c[0] = t;
    j.all(c);
    c.X = s;
    c.Y = t;
    j.all(c);
    j.on(&a, |c| c.Normalize());
    j.put(a.Length());
    j.put(a.Length2());
    j.all([-a, a]);
    j.on(&a, |c| *c += b);
    j.on(&a, |c| *c -= b);
    j.on(&a, |c| *c *= k);
    j.on(&a, |c| *c /= k);
    j.all([a * k, a * k, a / k, a + b, a - b]);
    j.put(Vector2::Dot_Product(&a, &b));
    j.put(Vector2::Dot_Product(&a, &b));
    j.put(Vector2::Perp_Dot_Product(&a, &b));
    j.bool(a == b);
    j.bool(a != b);
    j.bool(same(&a, &a));
    j.bool(vec2::Equal_Within_Epsilon_Vector2(&a, &b, k));
    j.bool(a.Is_Valid());
    for i in 0..2 {
        c = a;
        c[i] = b[i];
        j.bool(vec2::Equal_Within_Epsilon_Vector2(&a, &c, (a[i] - b[i]).abs()));
    }
    j.on(&a, |c| c.Update_Min(&b));
    j.on(&a, |c| c.Update_Max(&b));
    j.on(&a, |c| c.Scale(k, s));
    j.on(&a, |c| c.Scale_Vector2(&b));
    j.put(Vector2::Distance(&a, &b));
    j.put(Vector2::Quick_Distance(&a, &b));
    j.put(vec2::Quick_Distance(k, s, t, a.X));
    j.put(vec2::Distance(k, s, t, a.X));
    j.all(Vector2::Lerp(&a, &b, k));
    j.all(vec2::Normalize_Vector2(&a));
    swap(&mut a, &mut b);
    j.all([a, b]);
}

/** `a == a`, which is not so for a NaN. */
fn same<T: PartialEq>(a: &T, b: &T) -> bool {
    a == b
}

fn vector2_turns(j: &mut Judge) {
    let (mut a, mut b) = (j.v2(), j.v2());
    let (s, k, theta) = (j.f(), j.f(), j.f());
    j.on(&a, |c| c.Rotate(theta));
    j.on(&a, |c| c.Rotate_float_float(s, k));
    a.Normalize();
    b.Normalize();
    let mut c = a;
    let (reached, positive) = c.Rotate_Towards_Vector(&b, theta);
    j.bool(reached);
    j.bool(positive);
    j.all(c);
    c = a;
    let (reached, positive) = c.Rotate_Towards_Vector_Vector2_float_float_bool(&b, s, k);
    j.bool(reached);
    j.bool(positive);
    j.all(c);
}

fn vector3(j: &mut Judge) {
    let (mut a, mut b) = (j.v3(), j.v3());
    let (k, s, t) = (j.f(), j.f(), j.f());
    j.all([Vector3::new(k, s, t), a, a]);
    let mut c = Vector3::default();
    c.Set(k, s, t);
    j.all([c, b]);
    j.all([a[0], a[1], a[2]]);
    c = a;
    c[0] = k;
    j.all(c);
    c[1] = s;
    j.all(c);
    c[2] = t;
    j.all(c);
    j.on(&a, |c| c.Normalize());
    j.all([a.Length(), a.Length2(), a.Quick_Length()]);
    j.on(&a, |c| c.Scale(&b));
    j.all([-a, a]);
    j.on(&a, |c| *c += b);
    j.on(&a, |c| *c -= b);
    j.on(&a, |c| *c *= k);
    j.on(&a, |c| *c /= k);
    j.all([a * k, a * k, a / k, a + b, a - b]);
    j.put(Vector3::Dot_Product(&a, &b));
    j.put(Vector3::Dot_Product(&a, &b));
    j.bool(a == b);
    j.bool(a != b);
    j.bool(same(&a, &a));
    for i in 0..3 {
        c = a;
        c[i] = b[i];
        j.bool(Equal_Within_Epsilon(&a, &c, (a[i] - b[i]).abs()));
    }
    j.bool(Equal_Within_Epsilon(&a, &b, k));
    j.bool(a.Is_Valid());
    j.put(Vector3::Distance(&a, &b));
    j.put(Vector3::Quick_Distance(&a, &b));
    j.on(&a, |c| c.Update_Min(&b));
    j.on(&a, |c| c.Update_Max(&b));
    j.on(&a, |c| c.Cap_Absolute_To(&b));
    j.all([Vector3::Lerp(&a, &b, k), a + b, a - b]);
    swap(&mut a, &mut b);
    j.all([a, b]);
    // Swap(c, b) of the C++ leaves `a` alone.
    let a = b;
    j.word(a.Convert_To_ABGR());
    j.word(a.Convert_To_ARGB(1.0));
    j.word(a.Convert_To_ARGB(k));
}

fn vector3_products(j: &mut Judge) {
    let (a, b) = (j.v3(), j.v3());
    let (s, k, at) = (j.f(), j.f(), j.f());
    j.all(Vector3::Cross_Product(&a, &b));
    // Into the second operand: the C++ then reads what it has just written. Nobody in the game does it.
    let mut c = b;
    c.X = Vector3::Cross_Product_X(&a, &c);
    c.Y = Vector3::Cross_Product_Y(&a, &c);
    c.Z = Vector3::Cross_Product_Z(&a, &c);
    j.all(c);
    j.all(Vector3::Normalized_Cross_Product(&a, &b));
    j.put(Vector3::Cross_Product_X(&a, &b));
    j.put(Vector3::Cross_Product_Y(&a, &b));
    j.put(Vector3::Cross_Product_Z(&a, &b));
    j.on(&a, |c| c.Rotate_X(k));
    j.on(&a, |c| c.Rotate_Y(k));
    j.on(&a, |c| c.Rotate_Z(k));
    j.on(&a, |c| c.Rotate_X_float_float(s, k));
    j.on(&a, |c| c.Rotate_Y_float_float(s, k));
    j.on(&a, |c| c.Rotate_Z_float_float(s, k));
    j.put(Vector3::Find_X_At_Y(at, &a, &b));
    j.put(Vector3::Find_X_At_Z(at, &a, &b));
    j.put(Vector3::Find_Y_At_X(at, &a, &b));
    j.put(Vector3::Find_Y_At_Z(at, &a, &b));
    j.put(Vector3::Find_Z_At_X(at, &a, &b));
    j.put(Vector3::Find_Z_At_Y(at, &a, &b));
}

fn vector4(j: &mut Judge) {
    let (a, b) = (j.v4(), j.v4());
    let (k, s, t, u) = (j.f(), j.f(), j.f(), j.f());
    j.all([Vector4::new(k, s, t, u), a, a, Vector4::new(k, s, t, u)]);
    j.all([a[0], a[1], a[2], a[3]]);
    let mut c = a;
    for (i, x) in [k, s, t, u].into_iter().enumerate() {
        c[i] = x;
        j.all(c);
    }
    j.on(&a, |c| c.Normalize());
    j.put(a.Length());
    j.put(a.Length2());
    j.all([-a, a]);
    j.on(&a, |c| *c += b);
    j.on(&a, |c| *c -= b);
    j.on(&a, |c| *c *= k);
    j.on(&a, |c| *c /= k);
    j.all([a * k, a * k, a / k, a + b, a - b]);
    j.put(Vector4::Dot_Product(&a, &b));
    j.put(Vector4::Dot_Product(&a, &b));
    j.bool(a == b);
    j.bool(a != b);
    j.bool(same(&a, &a));
    j.all([Vector4::Lerp(&a, &b, k), Vector4::Lerp(&a, &b, k)]);
    j.on(&a, |c| Vector4::Lerp_Vector4_Vector4_float_Vector4(&a, &b, k, c));
    j.bool(a.Is_Valid());
    j.all(Normalize_Vector4(&a));
    j.all([b, a]);
}

fn matrix3(j: &mut Judge) {
    let (a, b) = (j.m3(), j.m3());
    let d = j.m3d();
    let e = j.m4();
    let (x, y, z, mut axis) = (j.v3(), j.v3(), j.v3(), j.v3());
    let q = j.q4();
    let (s, k) = (j.f(), j.f());
    if j.next() & 1 != 0 {
        axis.Normalize();
    }
    let rows = Matrix3x3::of_Vector3_Vector3_Vector3(&x, &y, &z);
    let nine = Matrix3x3::new(s, k, x.X, x.Y, x.Z, y.X, y.Y, y.Z, z.X);
    let turned = Matrix3x3::of_Vector3_float(&axis, k);
    let turned2 = Matrix3x3::of_Vector3_float_float(&axis, s, k);
    // the constructors
    j.all([a, rows, Matrix3x3::from(&d), Matrix3x3::from(&e), nine, turned, turned2, Matrix3x3::from(&q)]);
    // the functions Set
    j.all([Matrix3x3::from(&d), Matrix3x3::from(&e), rows, nine, turned, turned2]);
    // the operators =
    j.all([Matrix3x3::from(&q), a, Matrix3x3::from(&d), Matrix3x3::from(&e)]);
    j.on(&a, |c| c[1][2] = k);
    j.put(a[2][1]);
    j.all([a.Transpose(), a.Inverse()]);
    j.put(a.Determinant());
    j.all(Matrix3x3::Identity);
    j.on(&a, |c| *c += b);
    j.on(&a, |c| *c -= b);
    j.on(&a, |c| *c *= k);
    j.on(&a, |c| *c /= k);
    j.all([-a, a * k, a * k, a / k, a + b, a - b, a + b, a - b]);
}

fn matrix3_products(j: &mut Judge) {
    let (a, b) = (j.m3(), j.m3());
    let d = j.m3d();
    let p = j.v3();
    j.all([a * b, Matrix3x3::Multiply_Matrix3D_Matrix3x3_Matrix3x3(&d, &b), a * d]);
    j.all(a * p);
    let product = Matrix3x3::Multiply(&a, &b);
    j.all([product, product, product]);
    j.all([Matrix3x3::Multiply_Matrix3D_Matrix3x3_Matrix3x3(&d, &b), Matrix3x3::Multiply_Matrix3x3_Matrix3D_Matrix3x3(&a, &d)]);
    // Into an operand: the C++ then reads what it has just written. Nobody in the game does it.
    let mut c = a;
    for i in 0..3 {
        for n in 0..3 {
            c[i][n] = c[i][0] * d[0][n] + c[i][1] * d[1][n] + c[i][2] * d[2][n];
        }
    }
    j.all(c);
    c = b;
    for i in 0..3 {
        for n in 0..3 {
            c[i][n] = d[i][0] * c[0][n] + d[i][1] * c[1][n] + d[i][2] * c[2][n];
        }
    }
    j.all(c);
    let turned = Matrix3x3::Rotate_Vector(&a, &p);
    let back = Matrix3x3::Transpose_Rotate_Vector(&a, &p);
    j.all([turned, turned, back, back, a.Rotate_AABox_Extent(&p)]);
    j.bool(a == b);
    j.bool(a != b);
    j.bool(same(&a, &a));
    j.bool(a.Is_Orthogonal());
    c = a;
    c.Re_Orthogonalize();
    j.all(c);
    j.bool(c.Is_Orthogonal());
}

fn matrix3_turns(j: &mut Judge) {
    let a = j.m3();
    let (s, k) = (j.f(), j.f());
    j.on(&a, |c| c.Rotate_X(k));
    j.on(&a, |c| c.Rotate_X_float_float(s, k));
    j.on(&a, |c| c.Rotate_Y(k));
    j.on(&a, |c| c.Rotate_Y_float_float(s, k));
    j.on(&a, |c| c.Rotate_Z(k));
    j.on(&a, |c| c.Rotate_Z_float_float(s, k));
    j.all([a.Get_X_Rotation(), a.Get_Y_Rotation(), a.Get_Z_Rotation()]);
    j.all([a.Get_X_Vector(), a.Get_Y_Vector(), a.Get_Z_Vector(), a.Get_X_Vector(), a.Get_Y_Vector(), a.Get_Z_Vector()]);
    j.all([m3x3::Create_X_Rotation_Matrix3(k), m3x3::Create_X_Rotation_Matrix3_float_float(s, k)]);
    j.all([m3x3::Create_Y_Rotation_Matrix3(k), m3x3::Create_Y_Rotation_Matrix3_float_float(s, k)]);
    j.all([m3x3::Create_Z_Rotation_Matrix3(k), m3x3::Create_Z_Rotation_Matrix3_float_float(s, k)]);
}

fn matrix3d(j: &mut Judge) {
    let (a, b) = (j.m3d(), j.m3d());
    let r = j.m3();
    let (x, y, z, p, mut axis) = (j.v3(), j.v3(), j.v3(), j.v3(), j.v3());
    let q = j.q4();
    let (s, k) = (j.f(), j.f());
    if j.next() & 1 != 0 {
        axis.Normalize();
    }
    let raw = [x.X, x.Y, x.Z, y.X, y.Y, y.Z, z.X, z.Y, z.Z, p.X, p.Y, p.Z];
    let twelve = Matrix3D::of_float12(&raw);
    let twelve2 = Matrix3D::new(raw[0], raw[1], raw[2], raw[3], raw[4], raw[5], raw[6], raw[7], raw[8], raw[9], raw[10], raw[11]);
    let axes = Matrix3D::of_Vector3_Vector3_Vector3_Vector3(&x, &y, &z, &p);
    let others = [
        Matrix3D::of_Vector3_float(&axis, k),
        Matrix3D::of_Vector3_float_float(&axis, s, k),
        Matrix3D::of_Matrix3x3_Vector3(&r, &p),
        Matrix3D::of_Quaternion_Vector3(&q, &p),
        Matrix3D::of_Vector3(&p),
    ];
    // the constructors
    j.all([twelve, twelve2, axes]);
    j.all(others);
    j.all([a, a]);
    // the functions Set
    j.all([twelve, twelve2, axes]);
    j.all(others);
    j.on(&a, |c| c[2][1] = k);
    j.put(a[1][3]);
    j.put(a[2][0]);
    j.all([a.Get_Translation(), a.Get_Translation()]);
    j.on(&a, |c| c.Set_Translation(&x));
    j.on(&a, |c| c.Set_Rotation_Matrix3x3(&r));
    j.on(&a, |c| c.Set_Rotation(&q));
    j.all([a.Get_X_Translation(), a.Get_Y_Translation(), a.Get_Z_Translation()]);
    let mut c = a;
    c.Set_X_Translation(k);
    j.all(c);
    c.Set_Y_Translation(k);
    j.all(c);
    c.Set_Z_Translation(k);
    j.all(c);
    c = a;
    c.Adjust_Translation(&x);
    j.all(c);
    c.Adjust_X_Translation(k);
    j.all(c);
    c.Adjust_Y_Translation(k);
    j.all(c);
    c.Adjust_Z_Translation(k);
    j.all(c);
    j.all([a.Get_X_Rotation(), a.Get_Y_Rotation(), a.Get_Z_Rotation()]);
    c.Make_Identity();
    j.all(c);
    j.all([a.Get_X_Vector(), a.Get_Y_Vector(), a.Get_Z_Vector(), a.Get_X_Vector(), a.Get_Y_Vector(), a.Get_Z_Vector()]);
    j.all(Matrix3D::of_3x3_Matrix(&[[raw[0], raw[1], raw[2]], [raw[3], raw[4], raw[5]], [raw[6], raw[7], raw[8]]]));
    j.bool(a == b);
    j.bool(a != b);
    j.bool(same(&a, &a));
    j.all([To_D3DMATRIX(&a), To_D3DMATRIX(&a), To_D3DMATRIX(&a)]);
}

fn matrix3d_turns(j: &mut Judge) {
    let a = j.m3d();
    let t = j.v3();
    let (s, k, l) = (j.f(), j.f(), j.f());
    let changes: [&dyn Fn(&mut Matrix3D); 26] = [
        &|c| c.Translate(s, k, l),
        &|c| c.Translate_Vector3(&t),
        &|c| c.Translate_X(k),
        &|c| c.Translate_Y(k),
        &|c| c.Translate_Z(k),
        &|c| c.Rotate_X(k),
        &|c| c.Rotate_Y(k),
        &|c| c.Rotate_Z(k),
        &|c| c.Rotate_X_float_float(s, k),
        &|c| c.Rotate_Y_float_float(s, k),
        &|c| c.Rotate_Z_float_float(s, k),
        &|c| c.Scale(k),
        &|c| c.Scale_float_float_float(s, k, l),
        &|c| c.Scale_Vector3(&t),
        &|c| c.Pre_Rotate_X(k),
        &|c| c.Pre_Rotate_Y(k),
        &|c| c.Pre_Rotate_Z(k),
        &|c| c.Pre_Rotate_X_float_float(s, k),
        &|c| c.Pre_Rotate_Y_float_float(s, k),
        &|c| c.Pre_Rotate_Z_float_float(s, k),
        &|c| c.In_Place_Pre_Rotate_X(k),
        &|c| c.In_Place_Pre_Rotate_Y(k),
        &|c| c.In_Place_Pre_Rotate_Z(k),
        &|c| c.In_Place_Pre_Rotate_X_float_float(s, k),
        &|c| c.In_Place_Pre_Rotate_Y_float_float(s, k),
        &|c| c.In_Place_Pre_Rotate_Z_float_float(s, k),
    ];
    for change in changes {
        j.on(&a, |c| change(c));
    }
}

fn matrix3d_looks(j: &mut Judge) {
    let mut c = Matrix3D::default();
    let (p, t, mut dir) = (j.v3(), j.v3(), j.v3());
    let roll = j.f();
    for to in [&t, &p] {
        c.Look_At(&p, to, roll);
        j.all(c);
        c.Obj_Look_At(&p, to, roll);
        j.all(c);
    }
    for _ in 0..2 {
        c.Look_At_Dir(&p, &dir, roll);
        j.all(c);
        c.buildTransformMatrix(&p, &dir);
        j.all(c);
        dir.Normalize();
    }
}

fn matrix3d_products(j: &mut Judge) {
    let (a, b) = (j.m3d(), j.m3d());
    let p = j.v3();
    let product = Matrix3D::Multiply(&a, &b);
    j.all([product, product, product, Matrix3D::Multiply(&a, &a)]);
    j.on(&a, |c| c.preMul(&b));
    j.on(&a, |c| c.postMul(&b));
    j.all([a * b, a * b]);
    j.all([a * p, a * p]);
    let x = [j.v3(), j.v3(), j.v3()];
    j.all(x.map(|v| a * v));
    j.all([a * x[0], a * x[1], x[2]]);
    let (moved, turned) = (Matrix3D::Transform_Vector(&a, &p), Matrix3D::Rotate_Vector(&a, &p));
    j.all([moved, moved, turned, turned, turned]);
    let (back, turned_back) = (Matrix3D::Inverse_Transform_Vector(&a, &p), Matrix3D::Inverse_Rotate_Vector(&a, &p));
    j.all([turned_back, back, back, turned_back, turned_back]);
}

fn matrix3d_inverses(j: &mut Judge) {
    let (a, b) = (j.m3d(), j.m3d());
    let (p, w) = (j.v3(), j.v3());
    let (inverse, det) = a.Get_Inverse_And_Determinant();
    j.bool(inverse.is_some());
    j.put(det);
    j.all([inverse.unwrap_or(b), inverse.unwrap_or(b), a.Get_Inverse().unwrap_or(a), a.Get_Orthogonal_Inverse()]);
    let (x, y) = a.Transform_Min_Max_AABox(&p, &w);
    j.all([x, y]);
    let (x, y) = a.Transform_Center_Extent_AABox(&p, &w);
    j.all([x, y]);
    let mut c = a;
    j.bool(Matrix3D::Solve_Linear_System(&mut c));
    j.all(c);
    j.bool(a.Is_Orthogonal());
    c = a;
    c.Re_Orthogonalize();
    j.all(c);
    j.bool(c.Is_Orthogonal());
    let factor = j.unit().abs();
    j.all(Matrix3D::Lerp(&a, &b, factor));
}

fn matrix4(j: &mut Judge) {
    let (a, b) = (j.m4(), j.m4());
    let d = j.m3d();
    let (x, y, z, w) = (j.v4(), j.v4(), j.v4(), j.v4());
    let (k, l, n) = (j.f(), j.f(), j.f());
    let all = Matrix4x4::new(x.X, x.Y, x.Z, x.W, y.X, y.Y, y.Z, y.W, z.X, z.Y, z.Z, z.W, w.X, w.Y, w.Z, w.W);
    let rows = Matrix4x4::of_Vector4_Vector4_Vector4_Vector4(&x, &y, &z, &w);
    // the constructors
    j.all([a, Matrix4x4::from(&d), rows, all]);
    let mut c = Matrix4x4::Identity;
    j.all(c);
    c.Make_Translation(k, l, n);
    j.all(c);
    c.Make_Scale(k, l, n);
    j.all(c);
    j.all([Matrix4x4::from(&d), rows, all, a]);
    j.on(&a, |c| c[3][2] = k);
    j.put(a[2][3]);
    j.all(a.Transpose());
    j.on(&a, |c| *c += b);
    j.on(&a, |c| *c -= b);
    j.on(&a, |c| *c *= k);
    j.on(&a, |c| *c /= k);
    j.all([-a, a * k, a * k, a / k, a + b, a + b, a - b, a - b]);
    j.bool(a == b);
    j.bool(a != b);
    j.bool(same(&a, &a));
    let dxm = To_D3DMATRIX_Matrix4x4(&a);
    j.all([dxm, dxm, dxm]);
    j.all([To_Matrix4x4(&dxm), To_Matrix4x4(&dxm)]);
}

fn matrix4_products(j: &mut Judge) {
    let (a, b) = (j.m4(), j.m4());
    let d = j.m3d();
    let p = j.v3();
    let u = j.v4();
    j.all([a * b, a * b, a * d, d * b]);
    j.all([a * p, a * u]);
    j.all([Matrix4x4::Multiply(&a, &b), d * b, a * d]);
    let moved = Matrix4x4::Transform_Vector(&a, &p);
    j.all([moved, moved]);
    let turned = Matrix4x4::Transform_Vector_Matrix4x4_Vector4_Vector4(&a, &u);
    j.all([Matrix4x4::Transform_Vector_Matrix4x4_Vector3_Vector4(&a, &p), turned, turned]);
    let (inverse, det) = a.Inverse_And_Determinant();
    j.bool(inverse.is_some());
    j.put(det);
    j.all(inverse.unwrap_or(b));
    if let Some(inverse) = a.Inverse() {
        j.all(inverse);
    }
}

fn matrix4_projections(j: &mut Judge) {
    let mut c = Matrix4x4::default();
    let (l, r, b, t, n, z) = (j.f(), j.f(), j.f(), j.f(), j.f(), j.f());
    c.Init_Ortho(l, r, b, t, n, z);
    j.all(c);
    c.Init_Perspective(l, r, n, z);
    j.all(c);
    c.Init_Perspective_float_float_float_float_float_float(l, r, b, t, n, z);
    j.all(c);
}

fn quat(j: &mut Judge) {
    let (a, b) = (j.q4(), j.q4());
    let p = j.v3();
    let (k, s, t, u) = (j.f(), j.f(), j.f(), j.f());
    j.all([Quaternion::of_Vector3_float(&p, k), a, Quaternion::new(k, s, t, u), Quaternion::Identity, Quaternion::Identity]);
    j.on(&a, |c| c.Scale(k));
    j.all([a[0], a[1], a[2], a[3]]);
    let mut c = a;
    for (i, x) in [k, s, t, u].into_iter().enumerate() {
        c[i] = x;
        j.all(c);
    }
    j.all([-a, a]);
    j.on(&a, |c| c.Make_Closest(&b));
    j.put(a.Length2());
    j.put(a.Length());
    j.on(&a, |c| c.Normalize());
    j.on(&a, |c| c.Rotate_X(k));
    j.on(&a, |c| c.Rotate_Y(k));
    j.on(&a, |c| c.Rotate_Z(k));
    j.all([a.Rotate_Vector(&p), a.Rotate_Vector(&p)]);
    j.bool(a.Is_Valid());
    j.all([qt::Inverse(&a), qt::Conjugate(&a), a + b, a - b, a * k, a * k, a * b, a / b, qt::Normalize(&a)]);
    j.bool(qt::Equal_Within_Epsilon_Quaternion(&a, &b, k));
    j.all([qt::Axis_To_Quat(&p, k), qt::Trackball(k, s, t, u, p.X), qt::Trackball(k, s, k, s, p.X)]);
    j.all(a.Rotate_Vector(&p));
    for i in 0..4 {
        c = a;
        c[i] = b[i];
        j.bool(qt::Equal_Within_Epsilon_Quaternion(&a, &c, (a[i] - b[i]).abs()));
    }
}

fn quat_slerps(j: &mut Judge) {
    let (a, b) = if j.next() & 1 != 0 {
        let a = j.turn();
        (a, j.turn_near(&a))
    } else {
        (j.q4(), j.q4())
    };
    let t = j.unit().abs();
    j.all([qt::Slerp(&a, &b, t), qt::Slerp(&a, &b, t)]);
    let cos_t = a.X * b.X + a.Y * b.Y + a.Z * b.Z + a.W * b.W;
    if cos_t == cos_t {
        j.all([qt::Fast_Slerp(&a, &b, t), qt::Fast_Slerp(&a, &b, t)]);
    }
    let info = qt::Slerp_Setup(&a, &b);
    j.put(info.SinT);
    j.put(info.Theta);
    j.bool(info.Flip);
    j.bool(info.Linear);
    j.all([qt::Cached_Slerp(&a, &b, t, &info), qt::Cached_Slerp(&a, &b, t, &info)]);
}

fn quat_matrices(j: &mut Judge) {
    let q = if j.next() & 1 != 0 { j.turn() } else { j.q4() };
    j.all(qt::Build_Matrix3(&q));
    j.all([qt::Build_Matrix3D(&q), qt::Build_Matrix3D(&q)]);
    j.all(qt::Build_Matrix4(&q));
    let m = j.m3();
    j.all(qt::Build_Quaternion(&m));
    let m = j.m3d();
    j.all(qt::Build_Quaternion(&m));
    let m = j.m4();
    j.all(qt::Build_Quaternion(&m));
}

fn basetype_functions(j: &mut Judge) {
    let (x, y, z) = (j.f(), j.f(), j.f());
    let whole = x.floor();
    j.all([trig::Sin(x), trig::Cos(x), trig::Tan(x), trig::ACos(x), trig::ASin(x), trig::Sqrt(x)]);
    j.double((x as f64).sqrt());
    j.put(bt::sqr(x));
    j.put(bt::clamp(y, x, z));
    j.int(bt::sign(x));
    j.put(bt::rad2deg(x));
    j.put(bt::deg2rad(x));
    j.int(bt::fast_float2long_round(x));
    j.int(bt::fast_float2long_round(whole + 0.5));
    if !RTS::GENERALS() {
        // The C++ makes an infinity with the sign of the NaN, which no machine but an x86 keeps. Here it is always the same one.
        let nan = |f: f32, of: f32| if of == of { f } else { f32::INFINITY.copysign(of) };
        j.put(nan(bt::fast_float_trunc(x), x));
        j.put(nan(bt::fast_float_floor(x), x));
        j.put(nan(bt::fast_float_ceil(x), x));
        j.put(nan(bt::fast_float_floor(whole), x));
        j.put(nan(bt::fast_float_ceil(whole), x));
    }
    j.int(bt::REAL_TO_INT_CEIL(x));
    j.int(bt::REAL_TO_INT_FLOOR(x));
    j.int(bt::REAL_TO_INT_CEIL(whole));
    j.int(bt::REAL_TO_INT_FLOOR(whole));
    j.int(bt::REAL_TO_INT(x));
    j.word(bt::REAL_TO_UNSIGNEDINT(x));
    j.int(bt::REAL_TO_SHORT(x) as i32);
    j.int(bt::REAL_TO_UNSIGNEDSHORT(x) as i32);
    j.int(bt::REAL_TO_BYTE(x) as i32);
    j.int(bt::REAL_TO_UNSIGNEDBYTE(x) as i32);
    let d = j.wide();
    j.int(bt::DOUBLE_TO_INT(d));
    j.put(bt::DOUBLE_TO_REAL(d));
    let i = j.integer();
    j.put(bt::INT_TO_REAL(i));
    let (mut a, b) = (bt::RealRange::new(x, y), bt::RealRange::new(z, j.f()));
    j.bool(a.is(x));
    a.combine(&b);
    j.all([a.lo, a.hi]);
    a.zero();
    j.all([a.lo, a.hi]);
    let mut c = bt::RGBColor::new(x, y, z);
    j.int(c.getAsInt());
    c.setFromInt(j.integer());
    j.all([c.red, c.green, c.blue]);
}

fn coord2d(j: &mut Judge) {
    let (a, b) = (j.c2(), j.c2());
    let (k, l) = (j.f(), j.f());
    j.bool(a.is(a.x));
    j.put(a.length());
    j.put(a.lengthSqr());
    let mut t = a;
    t.normalize();
    j.all(t);
    j.put(t.toAngle());
    j.put(a.toAngle());
    j.all([a + b, a - b]);
    j.on(&a, |t| *t += b);
    j.on(&a, |t| *t -= b);
    j.all([a, -a, a + b, a - b, a]);
    t.set(k, l);
    j.all(t);
    j.on(&a, |t| t.updateMin(&b));
    j.on(&a, |t| t.updateMax(&b));
    t.zero();
    j.all(t);
    j.put(t.toAngle());
    let (d, e) = (j.i2(), j.i2());
    let (x, y) = (j.integer(), j.integer());
    j.bool(d.is(d.x));
    j.int(d.length());
    j.int(d.lengthSqr());
    j.all([d + e, d - e]);
    j.on(&d, |g| *g += e);
    j.on(&d, |g| *g -= e);
    j.all([d, -d, d + e, d - e, d, ICoord2D::new(x, y)]);
    j.on(&d, |g| g.updateMin(&e));
    j.on(&d, |g| g.updateMax(&e));
    j.all(ICoord2D::default());
}

fn coord3d(j: &mut Judge) {
    let (a, b) = (j.c3(), j.c3());
    let (k, l, n) = (j.f(), j.f(), j.f());
    j.all(a.asCoord2D());
    j.bool(a.is(a.x));
    j.put(a.length());
    j.put(a.lengthSqr());
    j.on(&a, |t| t.normalize());
    j.all(Coord3D::crossProduct(&a, &b));
    // Into the first operand: the C++ then reads what it has just written. Nobody in the game does it.
    let mut t = a;
    t.x = t.y * b.z - t.z * b.y;
    t.y = t.z * b.x - t.x * b.z;
    t.z = t.x * b.y - t.y * b.x;
    j.all(t);
    j.all([a + b, a - b]);
    j.on(&a, |t| *t += b);
    j.on(&a, |t| *t -= b);
    j.all([a, -a, a + b, a - b, a]);
    t.set(k, l, n);
    j.all(t);
    j.on(&a, |t| t.scale(k));
    j.bool(a == b);
    j.bool(a == b);
    j.bool(same(&a, &a));
    j.on(&a, |t| t.updateMin(&b));
    j.on(&a, |t| t.updateMax(&b));
    j.all(Coord3D::default());
    let (d, e) = (j.i3(), j.i3());
    let (x, y, z) = (j.integer(), j.integer(), j.integer());
    j.all(d.asICoord2D());
    j.bool(d.is(d.x));
    j.int(d.length());
    j.int(d.lengthSqr());
    j.all([d + e, d - e]);
    j.on(&d, |g| *g += e);
    j.on(&d, |g| *g -= e);
    j.all([d, -d, d + e, d - e, d, ICoord3D::new(x, y, z)]);
    j.on(&d, |g| g.updateMin(&e));
    j.on(&d, |g| g.updateMax(&e));
    j.all(ICoord3D::default());
}

fn regions2(j: &mut Judge) {
    let (a, b) = (j.r2(), j.r2());
    let p = j.c2();
    j.on(&a, |t| t.intersectWith(&b));
    j.on(&a, |t| t.uniteWith_Region2D(&b));
    j.on(&a, |t| t.uniteWith(&p));
    j.bool(a.is(a.lo.x));
    j.put(a.width());
    j.put(a.height());
    for _ in 0..2 {
        j.bool(a.contains(&p));
        j.bool(a.containsWithin(&p));
    }
    j.bool(a.containsRegion(&b));
    j.bool(a.containsRegionWithin(&b));
    j.bool(a.containsRegion(&a));
    let mut t = a;
    t.uniteWith(&p);
    j.bool(t.contains(&p));
    j.bool(t.containsWithin(&p));
    t.zero();
    j.all(t);
    let (d, e) = (j.ir2(), j.ir2());
    let q = j.i2();
    j.on(&d, |g| g.intersectWith(&e));
    j.on(&d, |g| g.uniteWith_IRegion2D(&e));
    j.on(&d, |g| g.uniteWith(&q));
    j.bool(d.is(d.lo.x));
    j.int(d.width());
    j.int(d.height());
    for _ in 0..2 {
        j.bool(d.contains(&q));
        j.bool(d.containsWithin(&q));
    }
    j.bool(d.containsRegion(&e));
    j.bool(d.containsRegionWithin(&e));
    j.bool(d.containsRegion(&d));
    let mut g = d;
    g.uniteWith(&q);
    j.bool(g.contains(&q));
    j.bool(g.containsWithin(&q));
    g.zero();
    j.all(g);
}

fn regions3(j: &mut Judge) {
    let (a, b) = (j.r3(), j.r3());
    let p = j.c3();
    let points = [j.c3(), j.c3(), j.c3(), j.c3()];
    let points = &points[..1 + j.next() as usize % 4];
    j.on(&a, |t| t.intersectWith(&b));
    j.on(&a, |t| t.uniteWith_Region3D(&b));
    j.on(&a, |t| t.uniteWith(&p));
    j.bool(a.is(a.lo.x));
    j.all([a.width(), a.height(), a.depth()]);
    let flat = j.r2();
    j.on(&a, |t| t.setXY(&flat));
    j.on(&a, |t| t.setXYFromPoints(points));
    let mut t = Region3D::default();
    t.setFromPoints(points);
    j.all(t);
    j.bool(a.contains(&p));
    j.bool(a.containsWithin(&p));
    j.bool(a.contains(&p));
    j.bool(a.isInRegionWithZ(&p));
    j.bool(a.containsRegion(&b));
    j.bool(a.containsRegionWithin(&b));
    j.bool(a.contains_Coord2D(&p.asCoord2D()));
    j.bool(a.containsWithin_Coord2D(&p.asCoord2D()));
    j.bool(a.containsRegion(&a));
    t = a;
    t.uniteWith(&p);
    j.bool(t.contains(&p));
    j.bool(t.containsWithin(&p));
    j.bool(t.contains_Coord2D(&p.asCoord2D()));
    j.bool(t.containsWithin_Coord2D(&p.asCoord2D()));
    j.bool(t.isInRegionNoZ(&p));
    t.zero();
    j.all(t);
    let (d, e) = (j.ir3(), j.ir3());
    let q = j.i3();
    j.on(&d, |g| g.intersectWith(&e));
    j.on(&d, |g| g.uniteWith_IRegion3D(&e));
    j.on(&d, |g| g.uniteWith(&q));
    j.bool(d.is(d.lo.x));
    j.int(d.width());
    j.int(d.height());
    j.int(d.depth());
    for _ in 0..2 {
        j.bool(d.contains(&q));
        j.bool(d.containsWithin(&q));
    }
    j.bool(d.containsRegion(&e));
    j.bool(d.containsRegionWithin(&e));
    j.bool(d.contains_ICoord2D(&q.asICoord2D()));
    j.bool(d.containsWithin_ICoord2D(&q.asICoord2D()));
    j.bool(d.containsRegion(&d));
    let mut g = d;
    g.uniteWith(&q);
    j.bool(g.contains(&q));
    j.bool(g.containsWithin(&q));
    j.bool(g.contains_ICoord2D(&q.asICoord2D()));
    j.bool(g.containsWithin_ICoord2D(&q.asICoord2D()));
    g.zero();
    j.all(g);
}

fn collisions(j: &mut Judge) {
    let a = AABoxClass::new(j.near3(), j.extent3());
    let mut o = OBBoxClass::new(j.near3(), j.extent3());
    if j.kind & 4 != 0 {
        o.Basis = Matrix3x3::from(&j.turn());
    }
    let (p0, p1) = (j.near3(), j.near3());
    let line = LineSegClass::new(p0, p1);
    let mut tri = TriClass::new(j.near3(), j.near3(), j.near3());
    tri.Compute_Normal();
    j.all(tri.N);

    j.int(CollisionMath::Overlap_Test_AABoxClass_Vector3(&a, &p0));
    j.int(CollisionMath::Overlap_Test_AABoxClass_LineSegClass(&a, &line));
    j.int(CollisionMath::Overlap_Test_Vector3_Vector3_LineSegClass(&p0, &p1, &line));
    let s = SphereClass::new(p0, j.near().abs());

    let q = j.turn();
    let tm = Matrix3D::of_Quaternion_Vector3(&q, &j.near3());
    let (left, bottom, width, height) = (j.near(), j.near(), j.near().abs(), j.near().abs());
    let (znear, depth) = (j.near().abs() + 0.125, j.near().abs() + 0.125);
    let frustum = FrustumClass::new(&tm, &Vector2::new(left, bottom), &Vector2::new(left + width, bottom + height), znear, znear + depth);
    for plane in frustum.Planes {
        j.all(plane.N);
        j.put(plane.D);
    }
    j.all(frustum.Corners);
    j.all([*frustum.Get_Bound_Min(), *frustum.Get_Bound_Max()]);
    j.int(CollisionMath::Overlap_Test_FrustumClass_Vector3(&frustum, &p0));
    j.int(CollisionMath::Overlap_Test_FrustumClass_SphereClass(&frustum, &s));
    j.int(CollisionMath::Overlap_Test_FrustumClass_AABoxClass(&frustum, &a));
    let moved = LineSegClass::of_LineSegClass_Matrix3D(&line, &tm);
    j.all([*moved.Get_P0(), *moved.Get_P1(), *moved.Get_DP(), *moved.Get_Dir()]);
    j.put(moved.Get_Length());

    let fresh = CastResultStruct { ComputeContactPoint: true, ..Default::default() };
    let mut r = fresh;
    j.bool(CollisionMath::Collide_LineSegClass_TriClass(&line, &tri, &mut r));
    j.hit(&r);
    r = fresh;
    j.bool(CollisionMath::Collide_LineSegClass_AABoxClass(&line, &a, &mut r));
    j.hit(&r);
    r = fresh;
    j.bool(CollisionMath::Collide_LineSegClass_OBBoxClass(&line, &o, &mut r));
    j.hit(&r);
    r = fresh;
    r.Fraction = 0.5;
    j.bool(CollisionMath::Collide_LineSegClass_OBBoxClass(&line, &o, &mut r));
    j.bool(CollisionMath::Collide_LineSegClass_TriClass(&line, &tri, &mut r));
    j.bool(CollisionMath::Collide_LineSegClass_AABoxClass(&line, &a, &mut r));
    j.hit(&r);
}

fn shapes(j: &mut Judge) {
    let mut v = [j.near3(), j.near3(), j.near3(), j.near3()];
    let how = j.next() % 8;
    match how {
        0 => v[1] = v[0],
        1 => (v[0], v[2]) = (v[1], v[1]),
        2 => v[2] = (v[0] + v[1]) * 0.5,
        _ => {}
    }
    let mut p = j.near3();
    match how {
        3 => p = v[2],
        4 => p = (v[0] + v[1]) * 0.5,
        _ => {}
    }

    let plane = PlaneClass::of_Vector3_Vector3_Vector3(&v[0], &v[1], &v[2]);
    j.all(plane.N);
    j.put(plane.D);
    let (t, inside) = plane.Compute_Intersection(&v[3], &p).unwrap_or((-7.0, false));
    j.bool(inside);
    j.put(t);
    for axis in 0..3 {
        let mut flags = 0;
        j.bool(Point_In_Triangle_2D(&v[0], &v[1], &v[2], &p, axis, (axis + 1) % 3, &mut flags));
        j.int(flags as i32);
    }

    let (line, other) = (LineSegClass::new(v[0], v[1]), LineSegClass::new(v[2], v[3]));
    j.all(line.Find_Point_Closest_To(&p));
    let found = line.Find_Intersection(&other);
    j.bool(found.is_some());
    for (point, fraction) in found.unwrap_or([(Vector3::new(7.0, 7.0, 7.0), 7.0); 2]) {
        j.all(point);
        j.put(fraction);
    }
    j.all(line.Compute_Point(t));

    let q = j.turn();
    let tm = Matrix3D::of_Quaternion_Vector3(&q, &j.near3());
    let mut b = AABoxClass::of_Vector3_int(&v);
    j.all([b.Center, b.Extent]);
    let mut turned = b.Transform(&tm);
    j.all([turned.Center, turned.Extent]);
    turned.Translate(&p);
    j.all(turned.Center);
    turned = b.Transform(&tm);
    j.all([turned.Center, turned.Extent]);
    let mut corners = MinMaxAABoxClass::from(&b);
    j.all([corners.MinCorner, corners.MaxCorner]);
    corners.Add_Point(&p);
    j.all([corners.MinCorner, corners.MaxCorner]);
    corners.Add_Box_AABoxClass(&turned);
    j.all([corners.MinCorner, corners.MaxCorner]);
    corners = corners.Transform(&tm);
    j.all([corners.MinCorner, corners.MaxCorner]);
    b = AABoxClass::from(&corners);
    j.all([b.Center, b.Extent]);
    b = AABoxClass::of_Min_Max(&v[0], &v[3]);
    j.all([b.Center, b.Extent]);
    corners = MinMaxAABoxClass::Empty;
    corners.Add_Box_AABoxClass(&b);
    j.all([corners.MinCorner, corners.MaxCorner]);

    let mut s = SphereClass::of_Vector3_int(&v[..1 + j.next() as usize % 4]);
    j.all(s.Center);
    j.put(s.Radius);
    let radius = if how == 6 { 0.0 } else { j.near().abs() };
    let o = SphereClass::new(if how == 5 { s.Center } else { p }, radius);
    j.bool(Spheres_Intersect(&s, &o));
    s.Add_Sphere(&o);
    j.all(s.Center);
    j.put(s.Radius);
    s.Transform(&tm);
    j.all(s.Center);
    j.put(s.Radius);
}
