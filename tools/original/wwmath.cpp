// What the reference's WWMath, Trig.cpp and BaseType.h give for many random inputs. judge/wwmath.ts compiles this and does the same with the port.
//   wwmath NAME BLOCKS          one checksum for each block of 4096 cases
//   wwmath NAME BLOCK detail    every number of that block: case, line in this file, bits
#include <limits.h>
#include <math.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static uint32_t holdrand;
extern "C" int rand() noexcept { return ((holdrand = holdrand * 214013u + 2531011u) >> 16) & 0x7fff; } // Microsoft's

#include "matrix3.cpp"
#include "matrix3d.cpp"
#include "matrix4.cpp"
#include "quat.cpp"
#include "wwmath.cpp"
#include "aabox.h"
#include "colmathinlines.h"
#include "obbox.h"
#include "sphere.h"
#include "tri.h"
typedef char16_t unichar;
#include <Precompiled/BaseMacros.h>
#include <Precompiled/BaseTypes.h>
#include <Precompiled/BaseAlgorithm.h>
#include <Lib/BaseType.h>
#include "Trig.cpp"

static uint32_t state;
static uint32_t next() { state ^= state << 13; state ^= state >> 17; state ^= state << 5; return state; }

// Most cases draw all their numbers in one way, so that numbers which fit together meet: any bits, up to 8, up to 4096, few values that are often the same, up to 1, or a mixture.
static int kind;
static float number(int k) {
  uint32_t bits = next();
  float x;
  switch (k) {
    case 0: memcpy(&x, &bits, 4); return x;
    case 1: case 2: return (float)(int32_t)bits / 268435456.0f;
    case 3: return (float)(int32_t)bits / 524288.0f;
    case 4: x = (float)((int)(bits % 9) - 4) * 0.5f; return x == 0.0f && bits >> 31 ? -0.0f : x;
    default: return (float)(int32_t)bits / 2147483648.0f;
  }
}
static float f() { return number(kind == 7 ? next() % 6 : kind); }
static float unit() { return number(5); }
static float real() { float x = f(); return x != x ? 0.0f : x; } // no NaN
static double wide() {
  double d = f();
  uint32_t low = next();
  return d + d * ((double)low / 4294967296.0 / 16777216.0);
}
static int integer() { uint32_t bits = next(); return kind & 1 ? (int)(bits % 9) - 4 : (int)bits; }

static Vector2 v2() { float x = f(), y = f(); return Vector2(x, y); }
static Vector3 v3() { float x = f(), y = f(), z = f(); return Vector3(x, y, z); }
static Vector4 v4() { float x = f(), y = f(), z = f(), w = f(); return Vector4(x, y, z, w); }
static Quaternion q4() { float x = f(), y = f(), z = f(), w = f(); return Quaternion(x, y, z, w); }
static Quaternion turn() { float x = unit(), y = unit(), z = unit(), w = unit(); Quaternion q(x, y, z, w); q.Normalize(); return q; }
/* sometimes nearly the same turn, or the opposite one */
static Quaternion turn_near(const Quaternion &q) {
  uint32_t how = next() % 4;
  if (how == 0) return turn();
  float d = how == 1 ? 0.000001f : how == 2 ? 0.001f : 0.1f;
  float x = unit(), y = unit(), z = unit(), w = unit();
  Quaternion r(q.X + x * d, q.Y + y * d, q.Z + z * d, q.W + w * d);
  r.Normalize();
  return next() & 1 ? r : -r;
}
static Matrix3x3 m3() {
  Matrix3x3 m;
  if (next() & 1) m.Set(turn());
  else for (int i = 0; i < 9; i++) m[i / 3][i % 3] = f();
  return m;
}
static Matrix3D m3d() {
  Matrix3D m;
  if (next() & 1) { Quaternion q = turn(); m.Set(q, v3()); }
  else for (int i = 0; i < 12; i++) m[i / 4][i % 4] = f();
  return m;
}
static Matrix4x4 m4() { Matrix4x4 m; for (int i = 0; i < 16; i++) m[i / 4][i % 4] = f(); return m; }
static Coord2D c2() { Coord2D c; c.x = f(); c.y = f(); return c; }
static Coord3D c3() { Coord3D c; c.x = f(); c.y = f(); c.z = f(); return c; }
static ICoord2D i2() { ICoord2D c; c.x = integer(); c.y = integer(); return c; }
static ICoord3D i3() { ICoord3D c; c.x = integer(); c.y = integer(); c.z = integer(); return c; }
static Region2D r2() { Region2D r; r.lo = c2(); r.hi = c2(); return r; }
static Region3D r3() { Region3D r; r.lo = c3(); r.hi = c3(); return r; }
static IRegion2D ir2() { IRegion2D r; r.lo = i2(); r.hi = i2(); return r; }
static IRegion3D ir3() { IRegion3D r; r.lo = i3(); r.hi = i3(); return r; }

static uint32_t hash;
static bool detail;
static int which;
#define LINE int line = __builtin_LINE()
static void word(uint32_t w, int line) {
  if (detail) printf("%d %d %08x\n", which, line, w);
  hash = (hash ^ w) * 16777619u;
  hash ^= hash >> 15;
}
static void put(float x, LINE) { uint32_t w; if (x != x) w = 0x7fc00000; else memcpy(&w, &x, 4); word(w, line); }
static void put(double d, LINE) { uint64_t w; if (d != d) w = 0x7ff8000000000000ull; else memcpy(&w, &d, 8); word((uint32_t)w, line); word((uint32_t)(w >> 32), line); }
static void put(int i, LINE) { word((uint32_t)i, line); }
static void put(uint32_t i, LINE) { word(i, line); }
static void put(bool b, LINE) { word(b, line); }
static void put(const Vector2 &v, LINE) { put(v.X, line); put(v.Y, line); }
static void put(const Vector3 &v, LINE) { put(v.X, line); put(v.Y, line); put(v.Z, line); }
static void put(const Vector4 &v, LINE) { put(v.X, line); put(v.Y, line); put(v.Z, line); put(v.W, line); }
static void put(const Quaternion &v, LINE) { put(v.X, line); put(v.Y, line); put(v.Z, line); put(v.W, line); }
static void put(const Matrix3x3 &m, LINE) { for (int i = 0; i < 9; i++) put(m[i / 3][i % 3], line); }
static void put(const Matrix3D &m, LINE) { for (int i = 0; i < 12; i++) put(m[i / 4][i % 4], line); }
static void put(const Matrix4x4 &m, LINE) { for (int i = 0; i < 16; i++) put(m[i / 4][i % 4], line); }
static void put(const _D3DMATRIX &m, LINE) { for (int i = 0; i < 16; i++) put(m.m[i / 4][i % 4], line); }
static void put(const Coord2D &c, LINE) { put(c.x, line); put(c.y, line); }
static void put(const Coord3D &c, LINE) { put(c.x, line); put(c.y, line); put(c.z, line); }
static void put(const ICoord2D &c, LINE) { put(c.x, line); put(c.y, line); }
static void put(const ICoord3D &c, LINE) { put(c.x, line); put(c.y, line); put(c.z, line); }
static void put(const Region2D &r, LINE) { put(r.lo, line); put(r.hi, line); }
static void put(const Region3D &r, LINE) { put(r.lo, line); put(r.hi, line); }
static void put(const IRegion2D &r, LINE) { put(r.lo, line); put(r.hi, line); }
static void put(const IRegion3D &r, LINE) { put(r.lo, line); put(r.hi, line); }

static struct Test *tests;
struct Test {
  const char *name; void (*run)(); Test *after;
  Test(const char *n, void (*r)()) : name(n), run(r), after(tests) { tests = this; }
};
#define TEST(x) static void test_##x(); static Test the_##x(#x, test_##x); static void test_##x()

// ---- wwmath.h

/* only in Electronic Arts' release */
static float WWMath_Sign(float val) {
  if (val > 0.0f) return +1.0f;
  if (val < 0.0f) return -1.0f;
  return 0.0f;
}

TEST(functions) {
  float x = f(), y = f();
  put(WWMath::Powf(x, y)); put(WWMath::Sqrt(x)); put(WWMath::Sqrtf(x)); put(WWMath::Inv_Sqrt_Legacy(x)); put(WWMath::Inv_Sqrtf(x));
  put(WWMath::Acos(x)); put(WWMath::Acosf(x)); put(WWMath::Asin(x)); put(WWMath::Asinf(x)); put(WWMath::Atan(x)); put(WWMath::Atanf(x));
  put(WWMath::Atan2(x, y)); put(WWMath::Atan2f(x, y)); put(WWMath::Cos(x)); put(WWMath::Cosf(x)); put(WWMath::Cosf_Legacy(x));
  put(WWMath::Sin(x)); put(WWMath::Sinf(x)); put(WWMath::Sinf_Legacy(x)); put(WWMath::Tan(x)); put(WWMath::Tanf(x));
  put(WWMath::Coshf(x)); put(WWMath::Sinhf(x)); put(WWMath::Tanhf(x)); put(WWMath::Fabs(x)); put(WWMath::Fabsf(x)); put(WWMath::Fabsf_Legacy(x));
  put(WWMath::Ceilf(x)); put(WWMath::Floorf(x)); put(WWMath::Roundf(x)); put(WWMath::Expf(x)); put(WWMath::Log10f(x)); put(WWMath::Logf(x));
}

TEST(functions_of_doubles) {
  double x = wide(), y = wide();
  put(WWMath::Pow(x, y)); put(WWMath::Sqrt(x)); put(WWMath::Inv_Sqrt(x)); put(WWMath::Acos(x)); put(WWMath::Asin(x)); put(WWMath::Atan(x)); put(WWMath::Atan2(x, y));
  put(WWMath::Cos(x)); put(WWMath::Sin(x)); put(WWMath::Tan(x)); put(WWMath::Cosh(x)); put(WWMath::Sinh(x)); put(WWMath::Tanh(x)); put(WWMath::Fabs(x));
  put(WWMath::Ceil(x)); put(WWMath::Floor(x)); put(WWMath::Round(x)); put(WWMath::Exp(x)); put(WWMath::Log10(x)); put(WWMath::Log(x));
  double a = wide();
  float t = f();
  put(WWMath::Clamp(x, y, a)); put(WWMath::Clamp(x)); put(WWMath::Wrap(x, y, a)); put(WWMath::Wrap(x)); put(WWMath::Lerp(x, y, t));
  put(WWMath::Inverse_Lerp(x, y, t)); put(WWMath::Inverse_Lerp(x, y, a)); put(WWMath::Is_Valid_Double(x)); put((int)WWMath::Float_To_Long(x));
  put(WWMath::Div_Safe(x, y)); put(WWMath::Div_Safe(x, y, a));
}

TEST(small_functions) {
  float x = f(), y = f(), z = f();
  put(WWMath::Clamp(x, y, z)); put(WWMath::Clamp(x)); put(WWMath::Wrap(x, y, z)); put(WWMath::Wrap(x)); put(WWMath::Min(x, y)); put(WWMath::Max(x, y));
  put(WWMath::Lerp(x, y, z)); put(WWMath::Inverse_Lerp(x, y, z)); put(WWMath::Is_Valid_Float(x)); put((int)WWMath::Float_To_Long(x));
  put((int)WWMath::Float_To_Long(floorf(x) + 0.5f)); put(WWMath_Sign(x));
  put((int)WWMath::Unit_Float_To_Byte(x)); put(WWMath::Normalize_Angle(x)); put(WWMath::Div_Safe(x, y)); put(WWMath::Div_Safe(x, y, z));
  put(RAD_TO_DEG(x)); put(DEG_TO_RAD(x)); put(RAD_TO_DEGF(x)); put(DEG_TO_RADF(x));
  float r = real();
  put(WWMath::Fast_Is_Float_Positive(r)); put(WWMath::Float_As_Int(r)); put(WWMath::Float_To_Int_Chop(r)); put(WWMath::Float_To_Int_Floor(r));
  float whole = floorf(r);
  put(WWMath::Float_To_Int_Chop(whole)); put(WWMath::Float_To_Int_Floor(whole));
  int i = integer(), j = integer(), k = integer();
  put(WWMath::Clamp_Int(i, j, k)); put(WWMath::Is_Power_Of_2(i)); put(WWMath::Is_Power_Of_2(1u << (j & 31))); put(WWMath::Byte_To_Unit_Float(k & 255));
}

TEST(tables) {
  int i = next() % 1024;
  put(_FastAcosTable[i]); put(_FastAsinTable[i]); put(_FastSinTable[i]); put(_FastInvSinTable[i]);
  float x = real(), y = unit();
  put(WWMath::Fast_Acos(x)); put(WWMath::Fast_Asin(x)); put(WWMath::Fast_Acos(y)); put(WWMath::Fast_Asin(y));
  put(WWMath::Fast_Cos(x)); put(WWMath::Fast_Inv_Cos(x)); put(WWMath::Fast_Sin(x)); put(WWMath::Fast_Inv_Sin(x));
}

TEST(random_numbers) {
  holdrand = next();
  float x = f(), y = f();
  put(WWMath::Random_Float()); put(WWMath::Random_Float(x, y));
  Quaternion q; q.Randomize(); put(q);
  put((int)holdrand);
}

TEST(constants) {
  put(WWMATH_EPSILON); put(WWMATH_EPSILON2); put(WWMATH_HALF_PI); put(WWMATH_PI); put(WWMATH_TWO_PI); put(WWMATH_FLOAT_MAX); put(WWMATH_FLOAT_MIN);
  put(WWMATH_SQRT2); put(WWMATH_SQRT3); put(WWMATH_OOSQRT2); put(WWMATH_OOSQRT3); put(PI); put(TWO_PI);
  put(Matrix3x3::Identity); put(Matrix3x3::RotateX90); put(Matrix3x3::RotateX180); put(Matrix3x3::RotateX270); put(Matrix3x3::RotateY90);
  put(Matrix3x3::RotateY180); put(Matrix3x3::RotateY270); put(Matrix3x3::RotateZ90); put(Matrix3x3::RotateZ180); put(Matrix3x3::RotateZ270);
  put(Matrix3D::Identity); put(Matrix3D::RotateX90); put(Matrix3D::RotateX180); put(Matrix3D::RotateX270); put(Matrix3D::RotateY90);
  put(Matrix3D::RotateY180); put(Matrix3D::RotateY270); put(Matrix3D::RotateZ90); put(Matrix3D::RotateZ180); put(Matrix3D::RotateZ270);
  put(Matrix3x3(true)); put(Matrix3D(true)); put(Matrix4x4(true)); put(Quaternion(true)); put(DynamicMatrix3D().Mat = Matrix3D(true));
}

// ---- vector2.h, vector3.h, vector4.h

TEST(vector2) {
  Vector2 a = v2(), b = v2(), c;
  float k = f(), s = f(), t = f();
  float raw[2] = { k, s };
  put(Vector2(raw)); put(Vector2(a)); c = a; put(c); c.Set(k, s); put(c); c.Set(b); put(c); put(a[0]); put(a[1]); put(a.U); put(a.V);
  c = a; c[1] = k; put(c); c[0] = t; put(c); c.U = s; c.V = t; put(c);
  c = a; c.Normalize(); put(c); put(a.Length()); put(a.Length2()); put(-a); put(+a);
  c = a; c += b; put(c); c = a; c -= b; put(c); c = a; c *= k; put(c); c = a; c /= k; put(c);
  put(a * k); put(k * a); put(a / k); put(a + b); put(a - b); put(a * b); put(Vector2::Dot_Product(a, b)); put(Vector2::Perp_Dot_Product(a, b));
  put(a == b); put(a != b); put(a == a); put(Equal_Within_Epsilon(a, b, k)); put(a.Is_Valid());
  for (int i = 0; i < 2; i++) { c = a; c[i] = b[i]; put(Equal_Within_Epsilon(a, c, fabsf(a[i] - b[i]))); }
  c = a; c.Update_Min(b); put(c); c = a; c.Update_Max(b); put(c); c = a; c.Scale(k, s); put(c); c = a; c.Scale(b); put(c);
  put(Vector2::Distance(a, b)); put(Vector2::Quick_Distance(a, b)); put(Quick_Distance(k, s, t, a.X)); put(Distance(k, s, t, a.X));
  Vector2::Lerp(a, b, k, &c); put(c); put(Normalize(a)); c = a; Swap(c, b); put(c); put(b);
}

TEST(vector2_turns) {
  Vector2 a = v2(), b = v2(), c;
  float s = f(), k = f(), theta = f();
  bool positive;
  c = a; c.Rotate(theta); put(c); c = a; c.Rotate(s, k); put(c);
  a.Normalize(); b.Normalize();
  c = a; put(c.Rotate_Towards_Vector(b, theta, positive)); put(positive); put(c);
  c = a; put(c.Rotate_Towards_Vector(b, s, k, positive)); put(positive); put(c);
}

TEST(vector3) {
  Vector3 a = v3(), b = v3(), c;
  float k = f(), s = f(), t = f();
  float raw[3] = { k, s, t };
  put(Vector3(raw)); put(Vector3(a)); c = a; put(c); c.Set(k, s, t); put(c); c.Set(b); put(c); put(a[0]); put(a[1]); put(a[2]);
  c = a; c[0] = k; put(c); c[1] = s; put(c); c[2] = t; put(c);
  c = a; c.Normalize(); put(c); put(a.Length()); put(a.Length2()); put(a.Quick_Length()); c = a; c.Scale(b); put(c); put(-a); put(+a);
  c = a; c += b; put(c); c = a; c -= b; put(c); c = a; c *= k; put(c); c = a; c /= k; put(c);
  put(a * k); put(k * a); put(a / k); put(a + b); put(a - b); put(a * b); put(Vector3::Dot_Product(a, b)); put(a == b); put(a != b); put(a == a);
  for (int i = 0; i < 3; i++) { c = a; c[i] = b[i]; put(Equal_Within_Epsilon(a, c, fabsf(a[i] - b[i]))); }
  put(Equal_Within_Epsilon(a, b, k)); put(a.Is_Valid()); put(Vector3::Distance(a, b)); put(Vector3::Quick_Distance(a, b));
  c = a; c.Update_Min(b); put(c); c = a; c.Update_Max(b); put(c); c = a; c.Cap_Absolute_To(b); put(c);
  Vector3::Lerp(a, b, k, &c); put(c); Vector3::Add(a, b, &c); put(c); Vector3::Subtract(a, b, &c); put(c); c = a; Swap(c, b); put(c); put(b);
  put((uint32_t)a.Convert_To_ABGR()); put((uint32_t)a.Convert_To_ARGB()); put((uint32_t)a.Convert_To_ARGB(k));
}

TEST(vector3_products) {
  Vector3 a = v3(), b = v3(), c;
  float s = f(), k = f(), at = f();
  Vector3::Cross_Product(a, b, &c); put(c); c = b; Vector3::Cross_Product(a, c, &c); put(c); Vector3::Normalized_Cross_Product(a, b, &c); put(c);
  put(Vector3::Cross_Product_X(a, b)); put(Vector3::Cross_Product_Y(a, b)); put(Vector3::Cross_Product_Z(a, b));
  c = a; c.Rotate_X(k); put(c); c = a; c.Rotate_Y(k); put(c); c = a; c.Rotate_Z(k); put(c);
  c = a; c.Rotate_X(s, k); put(c); c = a; c.Rotate_Y(s, k); put(c); c = a; c.Rotate_Z(s, k); put(c);
  put(Vector3::Find_X_At_Y(at, a, b)); put(Vector3::Find_X_At_Z(at, a, b)); put(Vector3::Find_Y_At_X(at, a, b));
  put(Vector3::Find_Y_At_Z(at, a, b)); put(Vector3::Find_Z_At_X(at, a, b)); put(Vector3::Find_Z_At_Y(at, a, b));
}

TEST(vector4) {
  Vector4 a = v4(), b = v4(), c;
  float k = f(), s = f(), t = f(), u = f();
  float raw[4] = { k, s, t, u };
  put(Vector4(raw)); put(Vector4(a)); c = a; put(c); c.Set(k, s, t, u); put(c); put(a[0]); put(a[1]); put(a[2]); put(a[3]);
  c = a; c[0] = k; put(c); c[1] = s; put(c); c[2] = t; put(c); c[3] = u; put(c);
  c = a; c.Normalize(); put(c); put(a.Length()); put(a.Length2()); put(-a); put(+a);
  c = a; c += b; put(c); c = a; c -= b; put(c); c = a; c *= k; put(c); c = a; c /= k; put(c);
  put(a * k); put(k * a); put(a / k); put(a + b); put(a - b); put(a * b); put(Vector4::Dot_Product(a, b)); put(a == b); put(a != b); put(a == a);
  put(Lerp(a, b, k)); put(Vector4::Lerp(a, b, k)); c = a; Vector4::Lerp(a, b, k, &c); put(c); put(a.Is_Valid()); put(Normalize(a)); c = a; Swap(c, b); put(c); put(b);
}

// ---- matrix3.h, matrix3.cpp

TEST(matrix3) {
  Matrix3x3 a = m3(), b = m3(), c;
  Matrix3D d = m3d();
  Matrix4x4 e = m4();
  Vector3 x = v3(), y = v3(), z = v3(), axis = v3();
  Quaternion q = q4();
  float s = f(), k = f();
  if (next() & 1) axis.Normalize();
  put(Matrix3x3(a)); put(Matrix3x3(x, y, z)); put(Matrix3x3(d)); put(Matrix3x3(e)); put(Matrix3x3(s, k, x.X, x.Y, x.Z, y.X, y.Y, y.Z, z.X));
  put(Matrix3x3(axis, k)); put(Matrix3x3(axis, s, k)); put(Matrix3x3(q));
  c.Set(d); put(c); c.Set(e); put(c); c.Set(x, y, z); put(c); c.Set(s, k, x.X, x.Y, x.Z, y.X, y.Y, y.Z, z.X); put(c); c.Set(axis, k); put(c); c.Set(axis, s, k); put(c);
  c.Set(q); put(c); c = a; put(c); c = d; put(c); c = e; put(c); c = a; c[1][2] = k; put(c); put(a[2][1]);
  put(a.Transpose()); put(a.Inverse()); put(a.Determinant()); c.Make_Identity(); put(c);
  c = a; c += b; put(c); c = a; c -= b; put(c); c = a; c *= k; put(c); c = a; c /= k; put(c); put(-a); put(a * k); put(k * a); put(a / k); put(a + b); put(a - b);
  Matrix3x3::Add(a, b, &c); put(c); Matrix3x3::Subtract(a, b, &c); put(c);
}

TEST(matrix3_products) {
  Matrix3x3 a = m3(), b = m3(), c;
  Matrix3D d = m3d();
  Vector3 v = v3(), w;
  put(a * b); put(d * b); put(a * d); put(a * v);
  Matrix3x3::Multiply(a, b, &c); put(c); c = a; Matrix3x3::Multiply(c, b, &c); put(c); c = b; Matrix3x3::Multiply(a, c, &c); put(c);
  Matrix3x3::Multiply(d, b, &c); put(c); Matrix3x3::Multiply(a, d, &c); put(c); c = a; Matrix3x3::Multiply(c, d, &c); put(c); c = b; Matrix3x3::Multiply(d, c, &c); put(c);
  Matrix3x3::Rotate_Vector(a, v, &w); put(w); w = v; Matrix3x3::Rotate_Vector(a, w, &w); put(w);
  Matrix3x3::Transpose_Rotate_Vector(a, v, &w); put(w); w = v; Matrix3x3::Transpose_Rotate_Vector(a, w, &w); put(w);
  a.Rotate_AABox_Extent(v, &w); put(w); put((int)(a == b)); put((int)(a != b)); put((int)(a == a));
  put(a.Is_Orthogonal()); c = a; c.Re_Orthogonalize(); put(c); put(c.Is_Orthogonal());
}

TEST(matrix3_turns) {
  Matrix3x3 a = m3(), c;
  float s = f(), k = f();
  c = a; c.Rotate_X(k); put(c); c = a; c.Rotate_X(s, k); put(c); c = a; c.Rotate_Y(k); put(c); c = a; c.Rotate_Y(s, k); put(c); c = a; c.Rotate_Z(k); put(c); c = a; c.Rotate_Z(s, k); put(c);
  put(a.Get_X_Rotation()); put(a.Get_Y_Rotation()); put(a.Get_Z_Rotation());
  Vector3 v;
  put(a.Get_X_Vector()); put(a.Get_Y_Vector()); put(a.Get_Z_Vector()); a.Get_X_Vector(&v); put(v); a.Get_Y_Vector(&v); put(v); a.Get_Z_Vector(&v); put(v);
  put(Create_X_Rotation_Matrix3(k)); put(Create_X_Rotation_Matrix3(s, k)); put(Create_Y_Rotation_Matrix3(k)); put(Create_Y_Rotation_Matrix3(s, k));
  put(Create_Z_Rotation_Matrix3(k)); put(Create_Z_Rotation_Matrix3(s, k));
}

// ---- matrix3d.h, matrix3d.cpp

TEST(matrix3d) {
  Matrix3D a = m3d(), b = m3d(), c;
  Matrix3x3 r = m3();
  Vector3 x = v3(), y = v3(), z = v3(), p = v3(), axis = v3();
  Quaternion q = q4();
  float s = f(), k = f();
  if (next() & 1) axis.Normalize();
  float raw[12] = { x.X, x.Y, x.Z, y.X, y.Y, y.Z, z.X, z.Y, z.Z, p.X, p.Y, p.Z };
  put(Matrix3D(raw)); put(Matrix3D(raw[0], raw[1], raw[2], raw[3], raw[4], raw[5], raw[6], raw[7], raw[8], raw[9], raw[10], raw[11])); put(Matrix3D(x, y, z, p));
  put(Matrix3D(axis, k)); put(Matrix3D(axis, s, k)); put(Matrix3D(r, p)); put(Matrix3D(q, p)); put(Matrix3D(p)); put(Matrix3D(a)); c = a; put(c);
  c.Set(raw); put(c); c.Set(raw[0], raw[1], raw[2], raw[3], raw[4], raw[5], raw[6], raw[7], raw[8], raw[9], raw[10], raw[11]); put(c); c.Set(x, y, z, p); put(c);
  c.Set(axis, k); put(c); c.Set(axis, s, k); put(c); c.Set(r, p); put(c); c.Set(q, p); put(c); c.Set(p); put(c); c = a; c[2][1] = k; put(c); put(a[1][3]); put(a[2][0]);
  put(a.Get_Translation()); a.Get_Translation(&p); put(p); c = a; c.Set_Translation(x); put(c); c = a; c.Set_Rotation(r); put(c); c = a; c.Set_Rotation(q); put(c);
  put(a.Get_X_Translation()); put(a.Get_Y_Translation()); put(a.Get_Z_Translation());
  c = a; c.Set_X_Translation(k); put(c); c.Set_Y_Translation(k); put(c); c.Set_Z_Translation(k); put(c);
  c = a; c.Adjust_Translation(x); put(c); c.Adjust_X_Translation(k); put(c); c.Adjust_Y_Translation(k); put(c); c.Adjust_Z_Translation(k); put(c);
  put(a.Get_X_Rotation()); put(a.Get_Y_Rotation()); put(a.Get_Z_Rotation()); c.Make_Identity(); put(c);
  put(a.Get_X_Vector()); put(a.Get_Y_Vector()); put(a.Get_Z_Vector()); a.Get_X_Vector(&x); put(x); a.Get_Y_Vector(&x); put(x); a.Get_Z_Vector(&x); put(x);
  float three[3][3] = { { raw[0], raw[1], raw[2] }, { raw[3], raw[4], raw[5] }, { raw[6], raw[7], raw[8] } };
  c = a; c.Copy_3x3_Matrix(three); put(c); put(a == b); put(a != b); put(a == a);
  D3DMATRIX dxm; To_D3DMATRIX(dxm, a); put(dxm); put(To_D3DMATRIX(a)); put(To_D3DXMATRIX(a));
}

TEST(matrix3d_turns) {
  Matrix3D a = m3d(), c;
  Vector3 t = v3();
  float s = f(), k = f(), l = f();
  c = a; c.Translate(s, k, l); put(c); c = a; c.Translate(t); put(c); c = a; c.Translate_X(k); put(c); c = a; c.Translate_Y(k); put(c); c = a; c.Translate_Z(k); put(c);
  c = a; c.Rotate_X(k); put(c); c = a; c.Rotate_Y(k); put(c); c = a; c.Rotate_Z(k); put(c); c = a; c.Rotate_X(s, k); put(c); c = a; c.Rotate_Y(s, k); put(c); c = a; c.Rotate_Z(s, k); put(c);
  c = a; c.Scale(k); put(c); c = a; c.Scale(s, k, l); put(c); c = a; c.Scale(t); put(c);
  c = a; c.Pre_Rotate_X(k); put(c); c = a; c.Pre_Rotate_Y(k); put(c); c = a; c.Pre_Rotate_Z(k); put(c);
  c = a; c.Pre_Rotate_X(s, k); put(c); c = a; c.Pre_Rotate_Y(s, k); put(c); c = a; c.Pre_Rotate_Z(s, k); put(c);
  c = a; c.In_Place_Pre_Rotate_X(k); put(c); c = a; c.In_Place_Pre_Rotate_Y(k); put(c); c = a; c.In_Place_Pre_Rotate_Z(k); put(c);
  c = a; c.In_Place_Pre_Rotate_X(s, k); put(c); c = a; c.In_Place_Pre_Rotate_Y(s, k); put(c); c = a; c.In_Place_Pre_Rotate_Z(s, k); put(c);
}

TEST(matrix3d_looks) {
  Matrix3D c;
  Vector3 p = v3(), t = v3(), dir = v3();
  float roll = f();
  c.Look_At(p, t, roll); put(c); c.Obj_Look_At(p, t, roll); put(c); c.Look_At(p, p, roll); put(c); c.Obj_Look_At(p, p, roll); put(c);
  c.Look_At_Dir(p, dir, roll); put(c); c.buildTransformMatrix(p, dir); put(c);
  dir.Normalize(); c.Look_At_Dir(p, dir, roll); put(c); c.buildTransformMatrix(p, dir); put(c);
}

TEST(matrix3d_products) {
  Matrix3D a = m3d(), b = m3d(), c;
  Vector3 v = v3(), w, x[3], y[3];
  Matrix3D::Multiply(a, b, &c); put(c); c = a; Matrix3D::Multiply(c, b, &c); put(c); c = b; Matrix3D::Multiply(a, c, &c); put(c); c = a; Matrix3D::Multiply(c, c, &c); put(c);
  c = a; c.preMul(b); put(c); c = a; c.postMul(b); put(c); c.mul(a, b); put(c); c = b; c.mul(a, c); put(c);
  a.mulVector3(v, w); put(w); w = v; a.mulVector3(w); put(w);
  for (int i = 0; i < 3; i++) x[i] = v3();
  a.mulVector3Array(x, y, 3); for (int i = 0; i < 3; i++) put(y[i]);
  a.mulVector3Array(x, 2); for (int i = 0; i < 3; i++) put(x[i]);
  Matrix3D::Transform_Vector(a, v, &w); put(w); w = v; Matrix3D::Transform_Vector(a, w, &w); put(w);
  Matrix3D::Rotate_Vector(a, v, &w); put(w); w = v; Matrix3D::Rotate_Vector(a, w, &w); put(w); put(a.Rotate_Vector(v)); put(a.Inverse_Rotate_Vector(v));
  Matrix3D::Inverse_Transform_Vector(a, v, &w); put(w); w = v; Matrix3D::Inverse_Transform_Vector(a, w, &w); put(w);
  Matrix3D::Inverse_Rotate_Vector(a, v, &w); put(w); w = v; Matrix3D::Inverse_Rotate_Vector(a, w, &w); put(w);
}

TEST(matrix3d_inverses) {
  Matrix3D a = m3d(), b = m3d(), c = b;
  Vector3 v = v3(), w = v3(), x, y;
  float det = 0;
  put(Matrix3D::Get_Inverse(&c, &det, &a) != nullptr); put(det); put(c); a.Get_Inverse(c); put(c); c = a; c.Get_Inverse(c); put(c); c = b; a.Get_Orthogonal_Inverse(c); put(c);
  a.Transform_Min_Max_AABox(v, w, &x, &y); put(x); put(y); a.Transform_Center_Extent_AABox(v, w, &x, &y); put(x); put(y);
  c = a; put(Matrix3D::Solve_Linear_System(c)); put(c); put(a.Is_Orthogonal()); c = a; c.Re_Orthogonalize(); put(c); put(c.Is_Orthogonal());
  float factor = fabsf(unit());
  Matrix3D::Lerp(a, b, factor, c); put(c);
}

// ---- matrix4.h, matrix4.cpp

TEST(matrix4) {
  Matrix4x4 a = m4(), b = m4(), c;
  Matrix3D d = m3d();
  Vector4 x = v4(), y = v4(), z = v4(), w = v4();
  float k = f(), l = f(), m = f();
  put(Matrix4x4(a)); put(Matrix4x4(d)); put(Matrix4x4(x, y, z, w)); put(Matrix4x4(x.X, x.Y, x.Z, x.W, y.X, y.Y, y.Z, y.W, z.X, z.Y, z.Z, z.W, w.X, w.Y, w.Z, w.W));
  c.Make_Identity(); put(c); c.Make_Translation(k, l, m); put(c); c.Make_Scale(k, l, m); put(c); c.Init(d); put(c); c.Init(x, y, z, w); put(c);
  c.Init(x.X, x.Y, x.Z, x.W, y.X, y.Y, y.Z, y.W, z.X, z.Y, z.Z, z.W, w.X, w.Y, w.Z, w.W); put(c); c = a; put(c); c[3][2] = k; put(c); put(a[2][3]); put(a.Transpose());
  c = a; c += b; put(c); c = a; c -= b; put(c); c = a; c *= k; put(c); c = a; c /= k; put(c);
  put(-a); put(a * k); put(k * a); put(a / k); put(a + b); put(Add(a, b)); put(a - b); put(Subtract(a, b)); put((int)(a == b)); put((int)(a != b)); put((int)(a == a));
  D3DMATRIX dxm; To_D3DMATRIX(dxm, a); put(dxm); put(To_D3DMATRIX(a)); put(To_D3DXMATRIX(a)); To_Matrix4x4(c, dxm); put(c); put(To_Matrix4x4(dxm));
}

TEST(matrix4_products) {
  Matrix4x4 a = m4(), b = m4(), c;
  Matrix3D d = m3d();
  Vector3 v = v3(), w;
  Vector4 u = v4(), t;
  put(a * b); put(Multiply(a, b)); put(a * d); put(d * b); put(a * v); put(a * u);
  Matrix4x4::Multiply(a, b, &c); put(c); Matrix4x4::Multiply(d, b, &c); put(c); Matrix4x4::Multiply(a, d, &c); put(c);
  Matrix4x4::Transform_Vector(a, v, &w); put(w); w = v; Matrix4x4::Transform_Vector(a, w, &w); put(w); Matrix4x4::Transform_Vector(a, v, &t); put(t);
  Matrix4x4::Transform_Vector(a, u, &t); put(t); t = u; Matrix4x4::Transform_Vector(a, t, &t); put(t);
  float det = 0;
  c = b; bool good = Matrix4x4::Inverse(&c, &det, &a) != nullptr; put(good); put(det); put(c); if (good) put(a.Inverse());
}

TEST(matrix4_projections) {
  Matrix4x4 c;
  float l = f(), r = f(), b = f(), t = f(), n = f(), z = f();
  c.Init_Ortho(l, r, b, t, n, z); put(c); c.Init_Perspective(l, r, n, z); put(c); c.Init_Perspective(l, r, b, t, n, z); put(c);
}

// ---- quat.h, quat.cpp

TEST(quat) {
  Quaternion a = q4(), b = q4(), c;
  Vector3 v = v3(), w;
  float k = f(), s = f(), t = f(), u = f();
  put(Quaternion(v, k)); c = a; put(c); c.Set(k, s, t, u); put(c); c.Set(); put(c); c.Make_Identity(); put(c); c = a; c.Scale(k); put(c); put(a[0]); put(a[1]); put(a[2]); put(a[3]);
  c = a; c[0] = k; put(c); c[1] = s; put(c); c[2] = t; put(c); c[3] = u; put(c); put(-a); put(+a); c = a; put(c.Make_Closest(b)); put(a.Length2()); put(a.Length());
  c = a; c.Normalize(); put(c); c = a; c.Rotate_X(k); put(c); c = a; c.Rotate_Y(k); put(c); c = a; c.Rotate_Z(k); put(c); put(a.Rotate_Vector(v)); a.Rotate_Vector(v, &w); put(w); put(a.Is_Valid());
  put(Inverse(a)); put(Conjugate(a)); put(a + b); put(a - b); put(k * a); put(a * k); put(a * b); put(a / b); put(Normalize(a)); put(Equal_Within_Epsilon(a, b, k));
  put(Axis_To_Quat(v, k)); put(Trackball(k, s, t, u, v.X)); put(Trackball(k, s, k, s, v.X));
  c = a; c.Rotate_Vector(v, &v); put(v);
  for (int i = 0; i < 4; i++) { c = a; c[i] = b[i]; put(Equal_Within_Epsilon(a, c, fabsf(a[i] - b[i]))); }
}

TEST(quat_slerps) {
  Quaternion a, b, c;
  if (next() & 1) { a = turn(); b = turn_near(a); } else { a = q4(); b = q4(); }
  float t = fabsf(unit());
  Slerp(c, a, b, t); put(c); c = a; Slerp(c, c, b, t); put(c);
  float cos_t = a.X * b.X + a.Y * b.Y + a.Z * b.Z + a.W * b.W;
  if (cos_t == cos_t) { Fast_Slerp(c, a, b, t); put(c); c = b; Fast_Slerp(c, a, c, t); put(c); }
  SlerpInfoStruct info;
  Slerp_Setup(a, b, &info); put(info.SinT); put(info.Theta); put(info.Flip); put(info.Linear);
  put(Cached_Slerp(a, b, t, &info)); Cached_Slerp(a, b, t, &info, &c); put(c);
}

TEST(quat_matrices) {
  Quaternion q = next() & 1 ? turn() : q4();
  Matrix3D c;
  put(Build_Matrix3(q)); put(Build_Matrix3D(q, c)); put(c); put(Build_Matrix4(q));
  put(Build_Quaternion(m3())); put(Build_Quaternion(m3d())); put(Build_Quaternion(m4()));
}

// ---- BaseType.h, Trig.cpp

/** What does not fit is the smallest int in the original, whose processor rounds to 32 bits. The reference rounds to 64 and drops the upper ones. */
static int rounded(long n) { return n == (int)n ? (int)n : INT_MIN; }

TEST(basetype_functions) {
  float x = f(), y = f(), z = f(), whole = floorf(x);
  put(Sin(x)); put(Cos(x)); put(Tan(x)); put(ACos(x)); put(ASin(x)); put(Sqrt(x)); put(Sqrt((double)x));
  put(sqr(x)); put(clampLowFirst(x, y, z)); put(sign(x)); put(rad2deg(x)); put(deg2rad(x)); put(rounded(fast_float2long_round(x))); put(rounded(fast_float2long_round(whole + 0.5f)));
#if RTS_ZEROHOUR
  put(fast_float_trunc(x)); put(fast_float_floor(x)); put(fast_float_ceil(x)); put(fast_float_floor(whole)); put(fast_float_ceil(whole));
#endif
  put(rounded(REAL_TO_INT_CEIL(x))); put(rounded(REAL_TO_INT_FLOOR(x))); put(rounded(REAL_TO_INT_CEIL(whole))); put(rounded(REAL_TO_INT_FLOOR(whole)));
  put(REAL_TO_INT(x)); put(REAL_TO_UNSIGNEDINT(x)); put((int)REAL_TO_SHORT(x)); put((int)REAL_TO_UNSIGNEDSHORT(x)); put((int)REAL_TO_BYTE(x)); put((int)REAL_TO_UNSIGNEDBYTE(x));
  double d = wide();
  put(DOUBLE_TO_INT(d)); put(DOUBLE_TO_REAL(d)); put(INT_TO_REAL(integer()));
  RealRange a = { x, y }, b = { z, f() };
  put(a.is(x)); a.combine(b); put(a.lo); put(a.hi); a.zero(); put(a.lo); put(a.hi);
  RGBColor c = { x, y, z };
  put(c.getAsInt()); c.setFromInt(integer()); put(c.red); put(c.green); put(c.blue);
}

TEST(coord2d) {
  Coord2D a = c2(), b = c2(), c;
  float k = f(), l = f();
  put(a.is(a.x)); put(a.length()); put(a.lengthSqr()); c = a; c.normalize(); put(c); put(c.toAngle()); put(a.toAngle());
  c = a; c.add(b); put(c); c = a; c.sub(b); put(c); c = a; c += b; put(c); c = a; c -= b; put(c); put(+a); put(-a); put(a + b); put(a - b);
  c.set(a); put(c); c.set(k, l); put(c); c = a; c.updateMin(b); put(c); c = a; c.updateMax(b); put(c); c.zero(); put(c); put(c.toAngle());
  ICoord2D d = i2(), e = i2(), g;
  int i = integer(), j = integer();
  put(d.is(d.x)); put(d.length()); put(d.lengthSqr()); g = d; g.add(e); put(g); g = d; g.sub(e); put(g); g = d; g += e; put(g); g = d; g -= e; put(g); put(+d); put(-d); put(d + e); put(d - e);
  g.set(d); put(g); g.set(i, j); put(g); g = d; g.updateMin(e); put(g); g = d; g.updateMax(e); put(g); g.zero(); put(g);
}

TEST(coord3d) {
  Coord3D a = c3(), b = c3(), c;
  float k = f(), l = f(), m = f();
  put(a.asCoord2D()); put(a.is(a.x)); put(a.length()); put(a.lengthSqr()); c = a; c.normalize(); put(c); Coord3D::crossProduct(a, b, c); put(c); c = a; Coord3D::crossProduct(c, b, c); put(c);
  c = a; c.add(b); put(c); c = a; c.sub(b); put(c); c = a; c += b; put(c); c = a; c -= b; put(c); put(+a); put(-a); put(a + b); put(a - b);
  c.set(a); put(c); c.set(k, l, m); put(c); c = a; c.scale(k); put(c); put(a.equals(b)); put(a == b); put(a == a);
  c = a; c.updateMin(b); put(c); c = a; c.updateMax(b); put(c); c.zero(); put(c);
  ICoord3D d = i3(), e = i3(), g;
  int i = integer(), j = integer(), n = integer();
  put(d.asICoord2D()); put(d.is(d.x)); put(d.length()); put(d.lengthSqr()); g = d; g.add(e); put(g); g = d; g.sub(e); put(g); g = d; g += e; put(g); g = d; g -= e; put(g);
  put(+d); put(-d); put(d + e); put(d - e); g.set(d); put(g); g.set(i, j, n); put(g); g = d; g.updateMin(e); put(g); g = d; g.updateMax(e); put(g); g.zero(); put(g);
}

TEST(regions2) {
  Region2D a = r2(), b = r2(), c;
  Coord2D p = c2();
  c = a; c.intersectWith(b); put(c); c = a; c.uniteWith(b); put(c); c = a; c.uniteWith(p); put(c); put(a.is(a.lo.x)); put(a.width()); put(a.height());
  put(a.contains(p.x, p.y)); put(a.containsWithin(p.x, p.y)); put(a.contains(p)); put(a.containsWithin(p)); put(a.contains(b)); put(a.containsWithin(b)); put(a.contains(a));
  c = a; c.uniteWith(p); put(c.contains(p)); put(c.containsWithin(p)); c.zero(); put(c);
  IRegion2D d = ir2(), e = ir2(), g;
  ICoord2D q = i2();
  g = d; g.intersectWith(e); put(g); g = d; g.uniteWith(e); put(g); g = d; g.uniteWith(q); put(g); put(d.is(d.lo.x)); put(d.width()); put(d.height());
  put(d.contains(q.x, q.y)); put(d.containsWithin(q.x, q.y)); put(d.contains(q)); put(d.containsWithin(q)); put(d.contains(e)); put(d.containsWithin(e)); put(d.contains(d));
  g = d; g.uniteWith(q); put(g.contains(q)); put(g.containsWithin(q)); g.zero(); put(g);
}

TEST(regions3) {
  Region3D a = r3(), b = r3(), c;
  Coord3D p = c3(), points[4];
  for (int i = 0; i < 4; i++) points[i] = c3();
  int count = 1 + next() % 4;
  c = a; c.intersectWith(b); put(c); c = a; c.uniteWith(b); put(c); c = a; c.uniteWith(p); put(c); put(a.is(a.lo.x)); put(a.width()); put(a.height()); put(a.depth());
  c = a; c.setXY(r2()); put(c); c = a; c.setXYFromPoints(points, count); put(c); c.setFromPoints(points, count); put(c);
  put(a.contains(p.x, p.y, p.z)); put(a.containsWithin(p.x, p.y, p.z)); put(a.contains(p)); put(a.containsWithin(p)); put(a.contains(b)); put(a.containsWithin(b));
  put(a.contains(p.asCoord2D())); put(a.containsWithin(p.asCoord2D())); put(a.contains(a));
  c = a; c.uniteWith(p); put(c.contains(p)); put(c.containsWithin(p)); put(c.contains(p.asCoord2D())); put(c.containsWithin(p.asCoord2D())); put(c.containsWithin(p.asCoord2D())); c.zero(); put(c);
  IRegion3D d = ir3(), e = ir3(), g;
  ICoord3D q = i3();
  g = d; g.intersectWith(e); put(g); g = d; g.uniteWith(e); put(g); g = d; g.uniteWith(q); put(g); put(d.is(d.lo.x)); put(d.width()); put(d.height()); put(d.depth());
  put(d.contains(q.x, q.y, q.z)); put(d.containsWithin(q.x, q.y, q.z)); put(d.contains(q)); put(d.containsWithin(q)); put(d.contains(e)); put(d.containsWithin(e));
  put(d.contains(q.asICoord2D())); put(d.containsWithin(q.asICoord2D())); put(d.contains(d));
  g = d; g.uniteWith(q); put(g.contains(q)); put(g.containsWithin(q)); put(g.contains(q.asICoord2D())); put(g.containsWithin(q.asICoord2D())); g.zero(); put(g);
}

/* Shapes that lie close together, some of them on a grid, so that edges and corners touch. */
static float near() { return number(kind % 3 == 0 ? 4 : kind % 3 == 1 ? 5 : 1); }
static Vector3 near3() { float x = near(), y = near(), z = near(); return Vector3(x, y, z); }
static Vector3 extent3() { Vector3 v = near3(); return Vector3(WWMath::Fabsf(v.X), WWMath::Fabsf(v.Y), WWMath::Fabsf(v.Z)); }
static void put(const CastResultStruct &r, LINE) { put(r.StartBad, line); put(r.Fraction, line); put(r.Normal, line); put(r.ContactPoint, line); }

TEST(collisions) {
  Vector3 center = near3(), extent = extent3();
  AABoxClass a(center, extent);
  center = near3(); extent = extent3();
  Matrix3x3 basis;
  if (kind & 4) basis.Set(turn()); else basis.Make_Identity();
  OBBoxClass o(center, extent, basis);
  Vector3 p0 = near3(), p1 = near3(), v[3], n;
  LineSegClass line(p0, p1);
  for (int i = 0; i < 3; i++) v[i] = near3();
  TriClass tri; tri.N = &n;
  for (int i = 0; i < 3; i++) tri.V[i] = &v[i];
  tri.Compute_Normal(); put(n);

  put((int)CollisionMath::Overlap_Test(a, p0)); put((int)CollisionMath::Overlap_Test(a, line)); put((int)CollisionMath::Overlap_Test(p0, p1, line));
  SphereClass s(p0, WWMath::Fabsf(near()));

  Matrix3D tm; { Quaternion q = turn(); tm.Set(q, near3()); }
  float left = near(), bottom = near(), width = WWMath::Fabsf(near()), height = WWMath::Fabsf(near()), znear = WWMath::Fabsf(near()) + 0.125f, depth = WWMath::Fabsf(near()) + 0.125f;
  FrustumClass frustum; frustum.Init(tm, Vector2(left, bottom), Vector2(left + width, bottom + height), znear, znear + depth);
  for (int i = 0; i < 6; i++) { put(frustum.Planes[i].N); put(frustum.Planes[i].D); }
  for (int i = 0; i < 8; i++) put(frustum.Corners[i]);
  put(frustum.Get_Bound_Min()); put(frustum.Get_Bound_Max());
  put((int)CollisionMath::Overlap_Test(frustum, p0)); put((int)CollisionMath::Overlap_Test(frustum, s)); put((int)CollisionMath::Overlap_Test(frustum, a));

  LineSegClass moved(line, tm); put(moved.Get_P0()); put(moved.Get_P1()); put(moved.Get_DP()); put(moved.Get_Dir()); put(moved.Get_Length());
  CastResultStruct r; r.ComputeContactPoint = true; r.ContactPoint.Set(0, 0, 0); r.Normal.Set(0, 0, 0);
  CastResultStruct fresh = r;
  put(CollisionMath::Collide(line, tri, &r)); put(r); r = fresh;
  put(CollisionMath::Collide(line, a, &r)); put(r); r = fresh;
  put(CollisionMath::Collide(line, o, &r)); put(r); r = fresh;
  r.Fraction = 0.5f; put(CollisionMath::Collide(line, o, &r)); put(CollisionMath::Collide(line, tri, &r)); put(CollisionMath::Collide(line, a, &r)); put(r);
}

/* Planes, triangles, spheres, boxes and the closest points of lines. Now and then two points are the same one, so that nothing is left of the plane or the triangle. */
TEST(shapes) {
  Vector3 v[4];
  for (int i = 0; i < 4; i++) v[i] = near3();
  uint32_t how = next() % 8;
  if (how == 0) v[1] = v[0];
  if (how == 1) v[2] = v[0] = v[1];
  if (how == 2) v[2] = (v[0] + v[1]) * 0.5f;
  Vector3 p = near3();
  if (how == 3) p = v[2];
  if (how == 4) p = (v[0] + v[1]) * 0.5f;

  PlaneClass plane(v[0], v[1], v[2]); put(plane.N); put(plane.D);
  float t = -7.0f; put(plane.Compute_Intersection(v[3], p, &t) == PlaneClass::INSIDE_SEGMENT); put(t);
  for (int axis = 0; axis < 3; axis++) { unsigned char flags = 0; put(Point_In_Triangle_2D(v[0], v[1], v[2], p, axis, (axis + 1) % 3, flags)); put((int)flags); }

  LineSegClass line(v[0], v[1]), other(v[2], v[3]);
  Vector3 p1(7, 7, 7), p2(7, 7, 7), at; float f1 = 7, f2 = 7;
  put(line.Find_Point_Closest_To(p)); put(line.Find_Intersection(other, &p1, &f1, &p2, &f2)); put(p1); put(f1); put(p2); put(f2);
  line.Compute_Point(t, &at); put(at);

  Matrix3D tm; { Quaternion q = turn(); tm.Set(q, near3()); }
  AABoxClass box; box.Init(v, 4); put(box.Center); put(box.Extent);
  AABoxClass turned = box; turned.Transform(tm); put(turned.Center); put(turned.Extent);
  turned.Translate(p); put(turned.Center); AABoxClass::Transform(tm, box, &turned); put(turned.Center); put(turned.Extent);
  MinMaxAABoxClass corners(box); put(corners.MinCorner); put(corners.MaxCorner);
  corners.Add_Point(p); put(corners.MinCorner); put(corners.MaxCorner); corners.Add_Box(turned); put(corners.MinCorner); put(corners.MaxCorner);
  corners.Transform(tm); put(corners.MinCorner); put(corners.MaxCorner); box.Init(corners); put(box.Center); put(box.Extent);
  box.Init_Min_Max(v[0], v[3]); put(box.Center); put(box.Extent); corners.Init_Empty(); corners.Add_Box(box); put(corners.MinCorner); put(corners.MaxCorner);

  SphereClass s(v, 1 + next() % 4); put(s.Center); put(s.Radius);
  SphereClass o(how == 5 ? s.Center : p, how == 6 ? 0.0f : WWMath::Fabsf(near()));
  put(Spheres_Intersect(s, o)); s.Add_Sphere(o); put(s.Center); put(s.Radius); s.Transform(tm); put(s.Center); put(s.Radius);
}

int main(int argc, char **argv) {
  WWMath::Init();
  const char *name = argv[1];
  int block = atoi(argv[2]);
  detail = argc > 3;
  for (Test *test = tests; test; test = test->after) {
    if (strcmp(test->name, name)) continue;
    for (int b = detail ? block : 0; b < (detail ? block + 1 : block); b++) {
      state = 0x9e3779b9u ^ ((uint32_t)b * 2654435761u); if (!state) state = 1;
      hash = 2166136261u;
      for (which = 0; which < 4096; which++) { kind = next() % 8; test->run(); }
      if (!detail) printf("%08x\n", hash);
    }
  }
  return 0;
}
