/**
 * Holds the port's vectors, matrices, quaternions and coordinates against the reference's, bit by bit, over many random inputs.
 *
 *   node judge/wwmath.ts <folder of GeneralsX> <folder of GameMath> [blocks of 4096 cases for each test] [--only NAME] [--fault] [--threads 3]
 *
 * The tests are the same as in tools/original/wwmath.cpp, number by number. Where the two differ it names the lines in both files.
 * A result that is not rounded to its type counts as different too.
 * --fault changes the last bit of a few results of Matrix3D.mul. The comparison has to find it.
 */
import { execFile, execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { parseArgs, promisify } from 'node:util'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import * as bt from '../src/engine/basetype.ts'
import { Coord2D, Coord3D, ICoord2D, ICoord3D, IRegion2D, IRegion3D, Region2D, Region3D } from '../src/engine/basetype.ts'
import { AABoxClass, MinMaxAABoxClass } from '../src/engine/aabox.ts'
import { CastResultStruct } from '../src/engine/castres.ts'
import { CollisionMath } from '../src/engine/colmath.ts'
import { FrustumClass } from '../src/engine/frustum.ts'
import { LineSegClass } from '../src/engine/lineseg.ts'
import * as m3x3 from '../src/engine/matrix3.ts'
import { Matrix3x3 } from '../src/engine/matrix3.ts'
import { DynamicMatrix3D, Matrix3D, To_D3DMATRIX } from '../src/engine/matrix3d.ts'
import { Matrix4x4, To_D3DMATRIX_Matrix4x4, To_Matrix4x4 } from '../src/engine/matrix4.ts'
import { OBBoxClass } from '../src/engine/obbox.ts'
import { PlaneClass } from '../src/engine/plane.ts'
import * as qt from '../src/engine/quat.ts'
import { Quaternion, SlerpInfoStruct } from '../src/engine/quat.ts'
import { ref } from '../src/engine/ref.ts'
import { SphereClass, Spheres_Intersect } from '../src/engine/sphere.ts'
import { Point_In_Triangle_2D, TriClass } from '../src/engine/tri.ts'
import * as trig from '../src/engine/trig.ts'
import * as vec2 from '../src/engine/vector2.ts'
import { Vector2 } from '../src/engine/vector2.ts'
import { Equal_Within_Epsilon, Swap, Vector3 } from '../src/engine/vector3.ts'
import { Normalize_Vector4, Swap_Vector4, Vector4 } from '../src/engine/vector4.ts'
import * as ww from '../src/engine/wwmath.ts'
import { WWMath } from '../src/engine/wwmath.ts'

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { only: { type: 'string' }, fault: { type: 'boolean', default: false }, threads: { type: 'string', default: '3' } },
})
const [reference, gamemath] = positionals
if (!reference || !gamemath) throw new Error('usage: node judge/wwmath.ts <folder of GeneralsX> <folder of GameMath> [blocks] [--only NAME] [--fault] [--threads 3]')
const blocks = Number(positionals[2] ?? 16)
const build = 'build/wwmath'

const fround = Math.fround
const F64 = new Float64Array(1)
const F32 = new Float32Array(F64.buffer)
const U32 = new Uint32Array(F64.buffer)

let state = 1
function next(): number {
  state ^= state << 13
  state ^= state >>> 17
  state ^= state << 5
  return state >>> 0
}
let kind = 0
function number(k: number): number {
  const bits = next()
  switch (k) {
    case 0: U32[0] = bits; return F32[0]!
    case 1: case 2: return fround(fround(bits | 0) / 268435456)
    case 3: return fround(fround(bits | 0) / 524288)
    case 4: { const x = ((bits % 9) - 4) * 0.5; return x === 0 && bits >>> 31 ? -0 : x }
    default: return fround(fround(bits | 0) / 2147483648)
  }
}
const f = (): number => number(kind === 7 ? next() % 6 : kind)
const unit = (): number => number(5)
const real = (): number => { const x = f(); return x !== x ? 0 : x }
const wide = (): number => { const d = f(); const low = next(); return d + d * (low / 4294967296 / 16777216) }
const integer = (): number => { const bits = next(); return kind & 1 ? (bits % 9) - 4 : bits | 0 }

const v2 = (): Vector2 => new Vector2(f(), f())
const v3 = (): Vector3 => new Vector3(f(), f(), f())
const v4 = (): Vector4 => new Vector4(f(), f(), f(), f())
const q4 = (): Quaternion => new Quaternion(f(), f(), f(), f())
const turn = (): Quaternion => { const q = new Quaternion(unit(), unit(), unit(), unit()); q.Normalize(); return q }
function turn_near(q: Quaternion): Quaternion {
  const how = next() % 4
  if (how === 0) return turn()
  const d = fround(how === 1 ? 0.000001 : how === 2 ? 0.001 : 0.1)
  const near = (at: number): number => fround(at + fround(unit() * d))
  const r = new Quaternion(near(q.X), near(q.Y), near(q.Z), near(q.W))
  r.Normalize()
  return next() & 1 ? r : r.negated()
}
function m3(): Matrix3x3 {
  const m = new Matrix3x3()
  if (next() & 1) m.Set_Quaternion(turn())
  else for (let i = 0; i < 9; i++) m.Row[i] = f()
  return m
}
function m3d(): Matrix3D {
  const m = new Matrix3D()
  if (next() & 1) m.Set_Quaternion_Vector3(turn(), v3())
  else for (let i = 0; i < 12; i++) m.Row[i] = f()
  return m
}
const m4 = (): Matrix4x4 => { const m = new Matrix4x4(); for (let i = 0; i < 16; i++) m.Row[i] = f(); return m }
const c2 = (): Coord2D => new Coord2D(f(), f())
const c3 = (): Coord3D => new Coord3D(f(), f(), f())
const i2 = (): ICoord2D => new ICoord2D(integer(), integer())
const i3 = (): ICoord3D => new ICoord3D(integer(), integer(), integer())
const r2 = (): Region2D => { const r = new Region2D(); r.lo.set(c2()); r.hi.set(c2()); return r }
const r3 = (): Region3D => { const r = new Region3D(); r.lo.set(c3()); r.hi.set(c3()); return r }
const ir2 = (): IRegion2D => { const r = new IRegion2D(); r.lo.set(i2()); r.hi.set(i2()); return r }
/** Shapes that lie close together, some of them on a grid, so that edges and corners touch. */
const near = (): number => number(kind % 3 === 0 ? 4 : kind % 3 === 1 ? 5 : 1)
const near3 = (): Vector3 => new Vector3(near(), near(), near())
const extent3 = (): Vector3 => new Vector3(Math.abs(near()), Math.abs(near()), Math.abs(near()))
const ir3 = (): IRegion3D => { const r = new IRegion3D(); r.lo.set(i3()); r.hi.set(i3()); return r }

let hash = 0
let which = 0
/** The bits of each number, when a block is looked at closely, and the line in this file that gives number `stop`. */
let log: number[] | null = null
let stop = -1
let line = ''
function word(w: number): void {
  if (log && log.push(w >>> 0) - 1 === stop) line = /at Object\.\w+ .*:(\d+):\d+\)/.exec(new Error().stack!)?.[1] ?? '?'
  hash = Math.imul(hash ^ w, 16777619)
  hash ^= hash >>> 15
}
const WRONG = 0xbad0bad0
/** A float. */
function put(x: number): void {
  F32[0] = x
  word(x !== x ? 0x7fc00000 : F32[0] === x ? U32[0]! : WRONG)
}
function double(d: number): void {
  F64[0] = d
  const [low, high] = [U32[0]!, U32[1]!]
  word(d !== d ? 0 : low)
  word(d !== d ? 0x7ff80000 : high)
}
const int = (i: number): void => word(Object.is(i, i | 0) ? i : WRONG)
const unsigned = (i: number): void => word(Object.is(i, i >>> 0) ? i : WRONG)
const bool = (b: boolean): void => word(b === true ? 1 : b === false ? 0 : WRONG)
const v = (a: Vector2 | Vector3 | Vector4 | Quaternion): void => { put(a.X); put(a.Y); if ('Z' in a) put(a.Z); if ('W' in a) put(a.W) }
const m = (a: Matrix3x3 | Matrix3D | Matrix4x4): void => rows(a.Row)
const rows = (a: Float32Array): void => { for (const x of a) put(x) }
const c = (a: Coord2D | Coord3D): void => { put(a.x); put(a.y); if ('z' in a) put(a.z) }
const hit = (a: CastResultStruct): void => { bool(a.StartBad); put(a.Fraction); v(a.Normal); v(a.ContactPoint) }
const i = (a: ICoord2D | ICoord3D): void => { int(a.x); int(a.y); if ('z' in a) int(a.z) }
const r = (a: Region2D | Region3D): void => { c(a.lo); c(a.hi) }
const ir = (a: IRegion2D | IRegion3D): void => { i(a.lo); i(a.hi) }
/** Changes a copy and puts it. */
const on = <T extends { clone(): T }>(put: (a: T) => void, a: T, change: (a: T) => unknown): void => { const copy = a.clone(); change(copy); put(copy) }

const tests: Record<string, () => void> = {
  functions() {
    const x = f(), y = f()
    put(WWMath.Powf(x, y)); put(WWMath.Sqrt(x)); put(WWMath.Sqrtf(x)); put(WWMath.Inv_Sqrt(x)); put(WWMath.Inv_Sqrtf(x))
    put(WWMath.Acos(x)); put(WWMath.Acosf(x)); put(WWMath.Asin(x)); put(WWMath.Asinf(x)); put(WWMath.Atan(x)); put(WWMath.Atanf(x))
    put(WWMath.Atan2(x, y)); put(WWMath.Atan2f(x, y)); put(WWMath.Cos(x)); put(WWMath.Cosf(x)); put(WWMath.Cosf_Legacy(x))
    put(WWMath.Sin(x)); put(WWMath.Sinf(x)); put(WWMath.Sinf_Legacy(x)); put(WWMath.Tan(x)); put(WWMath.Tanf(x))
    put(WWMath.Coshf(x)); put(WWMath.Sinhf(x)); put(WWMath.Tanhf(x)); put(WWMath.Fabs(x)); put(WWMath.Fabsf(x)); put(WWMath.Fabsf_Legacy(x))
    put(WWMath.Ceilf(x)); put(WWMath.Floorf(x)); put(WWMath.Roundf(x)); put(WWMath.Expf(x)); put(WWMath.Log10f(x)); put(WWMath.Logf(x))
  },

  functions_of_doubles() {
    const x = wide(), y = wide()
    double(WWMath.Pow(x, y)); double(WWMath.Sqrt_double(x)); double(WWMath.Inv_Sqrt_double(x)); double(WWMath.Acos_double(x)); double(WWMath.Asin_double(x)); double(WWMath.Atan_double(x)); double(WWMath.Atan2_double(x, y))
    double(WWMath.Cos_double(x)); double(WWMath.Sin_double(x)); double(WWMath.Tan_double(x)); double(WWMath.Cosh(x)); double(WWMath.Sinh(x)); double(WWMath.Tanh(x)); double(WWMath.Fabs(x))
    double(WWMath.Ceil(x)); double(WWMath.Floor(x)); double(WWMath.Round(x)); double(WWMath.Exp(x)); double(WWMath.Log10(x)); double(WWMath.Log(x))
    const a = wide()
    const t = f()
    double(WWMath.Clamp(x, y, a)); double(WWMath.Clamp(x)); double(WWMath.Wrap_double(x, y, a)); double(WWMath.Wrap_double(x)); double(WWMath.Lerp_double(x, y, t))
    double(WWMath.Inverse_Lerp_double(x, y, t)); double(WWMath.Inverse_Lerp_double(x, y, a)); bool(WWMath.Is_Valid_Double(x)); int(WWMath.Float_To_Long(x))
    double(WWMath.Div_Safe_double(x, y)); double(WWMath.Div_Safe_double(x, y, a))
  },

  small_functions() {
    const x = f(), y = f(), z = f()
    put(WWMath.Clamp(x, y, z)); put(WWMath.Clamp(x)); put(WWMath.Wrap(x, y, z)); put(WWMath.Wrap(x)); put(WWMath.Min(x, y)); put(WWMath.Max(x, y))
    put(WWMath.Lerp(x, y, z)); put(WWMath.Inverse_Lerp(x, y, z)); bool(WWMath.Is_Valid_Float(x)); int(WWMath.Float_To_Long(x))
    int(WWMath.Float_To_Long(fround(Math.floor(x) + 0.5))); put(WWMath.Sign(x))
    int(WWMath.Unit_Float_To_Byte(x)); put(WWMath.Normalize_Angle(x)); put(WWMath.Div_Safe(x, y)); put(WWMath.Div_Safe(x, y, z))
    double(ww.RAD_TO_DEG(x)); double(ww.DEG_TO_RAD(x)); put(ww.RAD_TO_DEGF(x)); put(ww.DEG_TO_RADF(x))
    const r = real()
    bool(WWMath.Fast_Is_Float_Positive(r)); int(WWMath.Float_As_Int(r)); int(WWMath.Float_To_Int_Chop(r)); int(WWMath.Float_To_Int_Floor(r))
    const whole = Math.floor(r)
    int(WWMath.Float_To_Int_Chop(whole)); int(WWMath.Float_To_Int_Floor(whole))
    const i = integer(), j = integer(), k = integer()
    int(WWMath.Clamp_Int(i, j, k)); bool(WWMath.Is_Power_Of_2(i)); bool(WWMath.Is_Power_Of_2((1 << (j & 31)) >>> 0)); put(WWMath.Byte_To_Unit_Float(k & 255))
  },

  tables() {
    const i = next() % 1024
    put(ww._FastAcosTable[i]!); put(ww._FastAsinTable[i]!); put(ww._FastSinTable[i]!); put(ww._FastInvSinTable[i]!)
    const x = real(), y = unit()
    put(WWMath.Fast_Acos(x)); put(WWMath.Fast_Asin(x)); put(WWMath.Fast_Acos(y)); put(WWMath.Fast_Asin(y))
    put(WWMath.Fast_Cos(x)); put(WWMath.Fast_Inv_Cos(x)); put(WWMath.Fast_Sin(x)); put(WWMath.Fast_Inv_Sin(x))
  },

  random_numbers() {
    ww.CRT.holdrand = next() | 0
    const x = f(), y = f()
    put(WWMath.Random_Float()); put(WWMath.Random_Float_float_float(x, y))
    const q = new Quaternion(); q.Randomize(); v(q)
    int(ww.CRT.holdrand)
  },

  constants() {
    put(ww.WWMATH_EPSILON); put(ww.WWMATH_EPSILON2); put(ww.WWMATH_HALF_PI); put(ww.WWMATH_PI); put(ww.WWMATH_TWO_PI); put(ww.WWMATH_FLOAT_MAX); put(ww.WWMATH_FLOAT_MIN)
    put(ww.WWMATH_SQRT2); put(ww.WWMATH_SQRT3); put(ww.WWMATH_OOSQRT2); put(ww.WWMATH_OOSQRT3); put(bt.PI); put(bt.TWO_PI)
    m(Matrix3x3.Identity); m(Matrix3x3.RotateX90); m(Matrix3x3.RotateX180); m(Matrix3x3.RotateX270); m(Matrix3x3.RotateY90)
    m(Matrix3x3.RotateY180); m(Matrix3x3.RotateY270); m(Matrix3x3.RotateZ90); m(Matrix3x3.RotateZ180); m(Matrix3x3.RotateZ270)
    m(Matrix3D.Identity); m(Matrix3D.RotateX90); m(Matrix3D.RotateX180); m(Matrix3D.RotateX270); m(Matrix3D.RotateY90)
    m(Matrix3D.RotateY180); m(Matrix3D.RotateY270); m(Matrix3D.RotateZ90); m(Matrix3D.RotateZ180); m(Matrix3D.RotateZ270)
    m(new Matrix3x3(true)); m(new Matrix3D(true)); m(new Matrix4x4(true)); v(new Quaternion(0, 0, 0, 1)); m(new DynamicMatrix3D().Mat.set(new Matrix3D(true)))
  },

  vector2() {
    const a = v2(), b = v2(), c = new Vector2()
    const k = f(), s = f(), t = f()
    v(new Vector2(k, s)); v(a.clone()); v(c.set(a)); c.Set(k, s); v(c); c.Set_Vector2(b); v(c); put(a.at(0)); put(a.at(1)); put(a.U); put(a.V)
    c.set(a); c.setAt(1, k); v(c); c.setAt(0, t); v(c); c.U = s; c.V = t; v(c)
    on(v, a, (c) => c.Normalize()); put(a.Length()); put(a.Length2()); v(a.negated()); v(a.clone())
    on(v, a, (c) => c.plusEquals(b)); on(v, a, (c) => c.minusEquals(b)); on(v, a, (c) => c.timesEquals(k)); on(v, a, (c) => c.dividedByEquals(k))
    v(a.times(k)); v(a.times(k)); v(a.dividedBy(k)); v(a.plus(b)); v(a.minus(b)); put(Vector2.Dot_Product(a, b)); put(Vector2.Dot_Product(a, b)); put(Vector2.Perp_Dot_Product(a, b))
    bool(a.equals(b)); bool(!a.equals(b)); bool(a.equals(a)); bool(vec2.Equal_Within_Epsilon_Vector2(a, b, k)); bool(a.Is_Valid())
    for (let i = 0; i < 2; i++) { c.set(a); c.setAt(i, b.at(i)); bool(vec2.Equal_Within_Epsilon_Vector2(a, c, Math.abs(fround(a.at(i) - b.at(i))))) }
    on(v, a, (c) => c.Update_Min(b)); on(v, a, (c) => c.Update_Max(b)); on(v, a, (c) => c.Scale(k, s)); on(v, a, (c) => c.Scale_Vector2(b))
    put(Vector2.Distance(a, b)); put(Vector2.Quick_Distance(a, b)); put(vec2.Quick_Distance(k, s, t, a.X)); put(vec2.Distance(k, s, t, a.X))
    Vector2.Lerp(a, b, k, c); v(c); v(vec2.Normalize_Vector2(a)); c.set(a); vec2.Swap_Vector2(c, b); v(c); v(b)
  },

  vector2_turns() {
    const a = v2(), b = v2()
    const s = f(), k = f(), theta = f()
    const positive = ref(false)
    on(v, a, (c) => c.Rotate(theta)); on(v, a, (c) => c.Rotate_float_float(s, k))
    a.Normalize(); b.Normalize()
    let c = a.clone(); bool(c.Rotate_Towards_Vector(b, theta, positive)); bool(positive.value); v(c)
    c = a.clone(); bool(c.Rotate_Towards_Vector_Vector2_float_float_bool(b, s, k, positive)); bool(positive.value); v(c)
  },

  vector3() {
    const a = v3(), b = v3(), c = new Vector3()
    const k = f(), s = f(), t = f()
    v(new Vector3(k, s, t)); v(a.clone()); v(c.set(a)); c.Set(k, s, t); v(c); c.Set_Vector3(b); v(c); put(a.at(0)); put(a.at(1)); put(a.at(2))
    c.set(a); c.setAt(0, k); v(c); c.setAt(1, s); v(c); c.setAt(2, t); v(c)
    on(v, a, (c) => c.Normalize()); put(a.Length()); put(a.Length2()); put(a.Quick_Length()); on(v, a, (c) => c.Scale(b)); v(a.negated()); v(a.clone())
    on(v, a, (c) => c.plusEquals(b)); on(v, a, (c) => c.minusEquals(b)); on(v, a, (c) => c.timesEquals(k)); on(v, a, (c) => c.dividedByEquals(k))
    v(a.times(k)); v(a.times(k)); v(a.dividedBy(k)); v(a.plus(b)); v(a.minus(b)); put(Vector3.Dot_Product(a, b)); put(Vector3.Dot_Product(a, b)); bool(a.equals(b)); bool(!a.equals(b)); bool(a.equals(a))
    for (let i = 0; i < 3; i++) { c.set(a); c.setAt(i, b.at(i)); bool(Equal_Within_Epsilon(a, c, Math.abs(fround(a.at(i) - b.at(i))))) }
    bool(Equal_Within_Epsilon(a, b, k)); bool(a.Is_Valid()); put(Vector3.Distance(a, b)); put(Vector3.Quick_Distance(a, b))
    on(v, a, (c) => c.Update_Min(b)); on(v, a, (c) => c.Update_Max(b)); on(v, a, (c) => c.Cap_Absolute_To(b))
    Vector3.Lerp(a, b, k, c); v(c); Vector3.Add(a, b, c); v(c); Vector3.Subtract(a, b, c); v(c); c.set(a); Swap(c, b); v(c); v(b)
    unsigned(a.Convert_To_ABGR()); unsigned(a.Convert_To_ARGB()); unsigned(a.Convert_To_ARGB(k))
  },

  vector3_products() {
    const a = v3(), b = v3(), c = new Vector3()
    const s = f(), k = f(), at = f()
    Vector3.Cross_Product(a, b, c); v(c); c.set(b); Vector3.Cross_Product(a, c, c); v(c); Vector3.Normalized_Cross_Product(a, b, c); v(c)
    put(Vector3.Cross_Product_X(a, b)); put(Vector3.Cross_Product_Y(a, b)); put(Vector3.Cross_Product_Z(a, b))
    on(v, a, (c) => c.Rotate_X(k)); on(v, a, (c) => c.Rotate_Y(k)); on(v, a, (c) => c.Rotate_Z(k))
    on(v, a, (c) => c.Rotate_X_float_float(s, k)); on(v, a, (c) => c.Rotate_Y_float_float(s, k)); on(v, a, (c) => c.Rotate_Z_float_float(s, k))
    put(Vector3.Find_X_At_Y(at, a, b)); put(Vector3.Find_X_At_Z(at, a, b)); put(Vector3.Find_Y_At_X(at, a, b))
    put(Vector3.Find_Y_At_Z(at, a, b)); put(Vector3.Find_Z_At_X(at, a, b)); put(Vector3.Find_Z_At_Y(at, a, b))
  },

  vector4() {
    const a = v4(), b = v4(), c = new Vector4()
    const k = f(), s = f(), t = f(), u = f()
    v(new Vector4(k, s, t, u)); v(a.clone()); v(c.set(a)); c.Set(k, s, t, u); v(c); put(a.at(0)); put(a.at(1)); put(a.at(2)); put(a.at(3))
    c.set(a); c.setAt(0, k); v(c); c.setAt(1, s); v(c); c.setAt(2, t); v(c); c.setAt(3, u); v(c)
    on(v, a, (c) => c.Normalize()); put(a.Length()); put(a.Length2()); v(a.negated()); v(a.clone())
    on(v, a, (c) => c.plusEquals(b)); on(v, a, (c) => c.minusEquals(b)); on(v, a, (c) => c.timesEquals(k)); on(v, a, (c) => c.dividedByEquals(k))
    v(a.times(k)); v(a.times(k)); v(a.dividedBy(k)); v(a.plus(b)); v(a.minus(b)); put(Vector4.Dot_Product(a, b)); put(Vector4.Dot_Product(a, b)); bool(a.equals(b)); bool(!a.equals(b)); bool(a.equals(a))
    v(Vector4.Lerp(a, b, k)); v(Vector4.Lerp(a, b, k)); on(v, a, (c) => Vector4.Lerp_Vector4_Vector4_float_Vector4(a, b, k, c)); bool(a.Is_Valid()); v(Normalize_Vector4(a)); c.set(a); Swap_Vector4(c, b); v(c); v(b)
  },

  matrix3() {
    const a = m3(), b = m3(), c = new Matrix3x3()
    const d = m3d()
    const e = m4()
    const x = v3(), y = v3(), z = v3(), axis = v3()
    const q = q4()
    const s = f(), k = f()
    if (next() & 1) axis.Normalize()
    const nine = [s, k, x.X, x.Y, x.Z, y.X, y.Y, y.Z, z.X] as const
    const put_all = (all: ((c: Matrix3x3) => unknown)[]): void => { for (const set of all) { set(c); m(c) } }
    // the constructors
    put_all([(c) => c.set(a.clone()), (c) => c.Set_Vector3_Vector3_Vector3(x, y, z), (c) => c.Set_Matrix3D(d), (c) => c.Set_Matrix4x4(e), (c) => c.set(Matrix3x3.of(...nine)), (c) => c.Set_Vector3_float(axis, k), (c) => c.Set_Vector3_float_float(axis, s, k), (c) => c.Set_Quaternion(q)])
    put_all([(c) => c.Set_Matrix3D(d), (c) => c.Set_Matrix4x4(e), (c) => c.Set_Vector3_Vector3_Vector3(x, y, z), (c) => c.Set(...nine), (c) => c.Set_Vector3_float(axis, k), (c) => c.Set_Vector3_float_float(axis, s, k)])
    // the operators =
    put_all([(c) => c.Set_Quaternion(q), (c) => c.set(a), (c) => c.Set_Matrix3D(d), (c) => c.Set_Matrix4x4(e)]); on(m, a, (c) => c.setAt(1, 2, k)); put(a.at(2, 1))
    m(a.Transpose()); m(a.Inverse()); put(a.Determinant()); c.Make_Identity(); m(c)
    on(m, a, (c) => c.plusEquals(b)); on(m, a, (c) => c.minusEquals(b)); on(m, a, (c) => c.timesEquals(k)); on(m, a, (c) => c.dividedByEquals(k)); m(a.negated()); m(a.times_float(k)); m(a.times_float(k)); m(a.dividedBy(k)); m(a.plus(b)); m(a.minus(b))
    Matrix3x3.Add(a, b, c); m(c); Matrix3x3.Subtract(a, b, c); m(c)
  },

  matrix3_products() {
    const a = m3(), b = m3(), c = new Matrix3x3()
    const d = m3d()
    const p = v3(), w = new Vector3()
    m(a.times(b)); Matrix3x3.Multiply_Matrix3D_Matrix3x3_Matrix3x3(d, b, c); m(c); m(a.times_Matrix3D(d)); v(a.times_Vector3(p))
    Matrix3x3.Multiply(a, b, c); m(c); on(m, a, (c) => Matrix3x3.Multiply(c, b, c)); on(m, b, (c) => Matrix3x3.Multiply(a, c, c))
    Matrix3x3.Multiply_Matrix3D_Matrix3x3_Matrix3x3(d, b, c); m(c); Matrix3x3.Multiply_Matrix3x3_Matrix3D_Matrix3x3(a, d, c); m(c); on(m, a, (c) => Matrix3x3.Multiply_Matrix3x3_Matrix3D_Matrix3x3(c, d, c)); on(m, b, (c) => Matrix3x3.Multiply_Matrix3D_Matrix3x3_Matrix3x3(d, c, c))
    Matrix3x3.Rotate_Vector(a, p, w); v(w); on(v, p, (w) => Matrix3x3.Rotate_Vector(a, w, w))
    Matrix3x3.Transpose_Rotate_Vector(a, p, w); v(w); on(v, p, (w) => Matrix3x3.Transpose_Rotate_Vector(a, w, w))
    a.Rotate_AABox_Extent(p, w); v(w); bool(a.equals(b)); bool(!a.equals(b)); bool(a.equals(a))
    int(a.Is_Orthogonal()); c.set(a); c.Re_Orthogonalize(); m(c); int(c.Is_Orthogonal())
  },

  matrix3_turns() {
    const a = m3()
    const s = f(), k = f()
    on(m, a, (c) => c.Rotate_X(k)); on(m, a, (c) => c.Rotate_X_float_float(s, k)); on(m, a, (c) => c.Rotate_Y(k)); on(m, a, (c) => c.Rotate_Y_float_float(s, k)); on(m, a, (c) => c.Rotate_Z(k)); on(m, a, (c) => c.Rotate_Z_float_float(s, k))
    put(a.Get_X_Rotation()); put(a.Get_Y_Rotation()); put(a.Get_Z_Rotation())
    const w = new Vector3()
    v(a.Get_X_Vector()); v(a.Get_Y_Vector()); v(a.Get_Z_Vector()); a.Get_X_Vector(w); v(w); a.Get_Y_Vector(w); v(w); a.Get_Z_Vector(w); v(w)
    m(m3x3.Create_X_Rotation_Matrix3(k)); m(m3x3.Create_X_Rotation_Matrix3_float_float(s, k)); m(m3x3.Create_Y_Rotation_Matrix3(k)); m(m3x3.Create_Y_Rotation_Matrix3_float_float(s, k))
    m(m3x3.Create_Z_Rotation_Matrix3(k)); m(m3x3.Create_Z_Rotation_Matrix3_float_float(s, k))
  },

  matrix3d() {
    const a = m3d(), b = m3d(), c = new Matrix3D()
    const r = m3()
    const x = v3(), y = v3(), z = v3(), p = v3(), axis = v3()
    const q = q4()
    const s = f(), k = f()
    if (next() & 1) axis.Normalize()
    const raw = [x.X, x.Y, x.Z, y.X, y.Y, y.Z, z.X, z.Y, z.Z, p.X, p.Y, p.Z] as const
    const put_all = (all: ((c: Matrix3D) => unknown)[]): void => { for (const set of all) { set(c); m(c) } }
    // the constructors
    put_all([(c) => c.Set_float12(raw), (c) => c.set(Matrix3D.of(...raw)), (c) => c.Set_Vector3_Vector3_Vector3_Vector3(x, y, z, p)])
    put_all([(c) => c.Set_Vector3_float(axis, k), (c) => c.Set_Vector3_float_float(axis, s, k), (c) => c.Set_Matrix3x3_Vector3(r, p), (c) => c.Set_Quaternion_Vector3(q, p), (c) => c.Set_Vector3(p), (c) => c.set(a.clone()), (c) => c.set(a)])
    put_all([(c) => c.Set_float12(raw), (c) => c.Set(...raw), (c) => c.Set_Vector3_Vector3_Vector3_Vector3(x, y, z, p)])
    put_all([(c) => c.Set_Vector3_float(axis, k), (c) => c.Set_Vector3_float_float(axis, s, k), (c) => c.Set_Matrix3x3_Vector3(r, p), (c) => c.Set_Quaternion_Vector3(q, p), (c) => c.Set_Vector3(p)]); on(m, a, (c) => c.setAt(2, 1, k)); put(a.at(1, 3)); put(a.at(2, 0))
    v(a.Get_Translation()); a.Get_Translation(p); v(p); on(m, a, (c) => c.Set_Translation(x)); on(m, a, (c) => c.Set_Rotation_Matrix3x3(r)); on(m, a, (c) => c.Set_Rotation(q))
    put(a.Get_X_Translation()); put(a.Get_Y_Translation()); put(a.Get_Z_Translation())
    c.set(a); put_all([(c) => c.Set_X_Translation(k), (c) => c.Set_Y_Translation(k), (c) => c.Set_Z_Translation(k)])
    c.set(a); put_all([(c) => c.Adjust_Translation(x), (c) => c.Adjust_X_Translation(k), (c) => c.Adjust_Y_Translation(k), (c) => c.Adjust_Z_Translation(k)])
    put(a.Get_X_Rotation()); put(a.Get_Y_Rotation()); put(a.Get_Z_Rotation()); c.Make_Identity(); m(c)
    v(a.Get_X_Vector()); v(a.Get_Y_Vector()); v(a.Get_Z_Vector()); a.Get_X_Vector(x); v(x); a.Get_Y_Vector(x); v(x); a.Get_Z_Vector(x); v(x)
    on(m, a, (c) => c.Copy_3x3_Matrix([raw.slice(0, 3), raw.slice(3, 6), raw.slice(6, 9)])); bool(a.equals(b)); bool(!a.equals(b)); bool(a.equals(a))
    for (let i = 0; i < 3; i++) rows(To_D3DMATRIX(new Float32Array(16), a))
  },

  matrix3d_turns() {
    const a = m3d()
    const t = v3()
    const s = f(), k = f(), l = f()
    on(m, a, (c) => c.Translate(s, k, l)); on(m, a, (c) => c.Translate_Vector3(t)); on(m, a, (c) => c.Translate_X(k)); on(m, a, (c) => c.Translate_Y(k)); on(m, a, (c) => c.Translate_Z(k))
    on(m, a, (c) => c.Rotate_X(k)); on(m, a, (c) => c.Rotate_Y(k)); on(m, a, (c) => c.Rotate_Z(k)); on(m, a, (c) => c.Rotate_X_float_float(s, k)); on(m, a, (c) => c.Rotate_Y_float_float(s, k)); on(m, a, (c) => c.Rotate_Z_float_float(s, k))
    on(m, a, (c) => c.Scale(k)); on(m, a, (c) => c.Scale_float_float_float(s, k, l)); on(m, a, (c) => c.Scale_Vector3(t))
    on(m, a, (c) => c.Pre_Rotate_X(k)); on(m, a, (c) => c.Pre_Rotate_Y(k)); on(m, a, (c) => c.Pre_Rotate_Z(k))
    on(m, a, (c) => c.Pre_Rotate_X_float_float(s, k)); on(m, a, (c) => c.Pre_Rotate_Y_float_float(s, k)); on(m, a, (c) => c.Pre_Rotate_Z_float_float(s, k))
    on(m, a, (c) => c.In_Place_Pre_Rotate_X(k)); on(m, a, (c) => c.In_Place_Pre_Rotate_Y(k)); on(m, a, (c) => c.In_Place_Pre_Rotate_Z(k))
    on(m, a, (c) => c.In_Place_Pre_Rotate_X_float_float(s, k)); on(m, a, (c) => c.In_Place_Pre_Rotate_Y_float_float(s, k)); on(m, a, (c) => c.In_Place_Pre_Rotate_Z_float_float(s, k))
  },

  matrix3d_looks() {
    const c = new Matrix3D()
    const p = v3(), t = v3(), dir = v3()
    const roll = f()
    c.Look_At(p, t, roll); m(c); c.Obj_Look_At(p, t, roll); m(c); c.Look_At(p, p, roll); m(c); c.Obj_Look_At(p, p, roll); m(c)
    c.Look_At_Dir(p, dir, roll); m(c); c.buildTransformMatrix(p, dir); m(c)
    dir.Normalize(); c.Look_At_Dir(p, dir, roll); m(c); c.buildTransformMatrix(p, dir); m(c)
  },

  matrix3d_products() {
    const a = m3d(), b = m3d(), c = new Matrix3D()
    const p = v3(), w = new Vector3()
    Matrix3D.Multiply(a, b, c); m(c); on(m, a, (c) => Matrix3D.Multiply(c, b, c)); on(m, b, (c) => Matrix3D.Multiply(a, c, c)); on(m, a, (c) => Matrix3D.Multiply(c, c, c))
    on(m, a, (c) => c.preMul(b)); on(m, a, (c) => c.postMul(b)); c.mul(a, b); m(c); on(m, b, (c) => c.mul(a, c))
    a.mulVector3(p, w); v(w); on(v, p, (w) => a.mulVector3(w))
    const x = [v3(), v3(), v3()], y = [new Vector3(), new Vector3(), new Vector3()]
    a.mulVector3Array(x, y, 3); y.forEach(v)
    a.mulVector3Array_Vector3_int(x, 2); x.forEach(v)
    Matrix3D.Transform_Vector(a, p, w); v(w); on(v, p, (w) => Matrix3D.Transform_Vector(a, w, w))
    Matrix3D.Rotate_Vector(a, p, w); v(w); on(v, p, (w) => Matrix3D.Rotate_Vector(a, w, w)); v(a.Rotate_Vector(p)); v(a.Inverse_Rotate_Vector(p))
    Matrix3D.Inverse_Transform_Vector(a, p, w); v(w); on(v, p, (w) => Matrix3D.Inverse_Transform_Vector(a, w, w))
    Matrix3D.Inverse_Rotate_Vector(a, p, w); v(w); on(v, p, (w) => Matrix3D.Inverse_Rotate_Vector(a, w, w))
  },

  matrix3d_inverses() {
    const a = m3d(), b = m3d(), c = b.clone()
    const p = v3(), w = v3(), x = new Vector3(), y = new Vector3()
    const det = ref(0)
    bool(Matrix3D.Get_Inverse(c, det, a) !== null); put(det.value); m(c); a.Get_Inverse(c); m(c); on(m, a, (c) => c.Get_Inverse(c)); on(m, b, (c) => a.Get_Orthogonal_Inverse(c))
    a.Transform_Min_Max_AABox(p, w, x, y); v(x); v(y); a.Transform_Center_Extent_AABox(p, w, x, y); v(x); v(y)
    c.set(a); bool(Matrix3D.Solve_Linear_System(c)); m(c); int(a.Is_Orthogonal()); c.set(a); c.Re_Orthogonalize(); m(c); int(c.Is_Orthogonal())
    const factor = Math.abs(unit())
    Matrix3D.Lerp(a, b, factor, c); m(c)
  },

  matrix4() {
    const a = m4(), b = m4(), c = new Matrix4x4()
    const d = m3d()
    const x = v4(), y = v4(), z = v4(), w = v4()
    const k = f(), l = f(), n = f()
    const all = [x.X, x.Y, x.Z, x.W, y.X, y.Y, y.Z, y.W, z.X, z.Y, z.Z, z.W, w.X, w.Y, w.Z, w.W] as const
    // the constructors
    m(a.clone()); c.Init_Matrix3D(d); m(c); c.Init_Vector4_Vector4_Vector4_Vector4(x, y, z, w); m(c); m(Matrix4x4.of(...all))
    c.Make_Identity(); m(c); c.Make_Translation(k, l, n); m(c); c.Make_Scale(k, l, n); m(c); c.Init_Matrix3D(d); m(c); c.Init_Vector4_Vector4_Vector4_Vector4(x, y, z, w); m(c)
    c.Init(...all); m(c); m(c.set(a)); c.setAt(3, 2, k); m(c); put(a.at(2, 3)); m(a.Transpose())
    on(m, a, (c) => c.plusEquals(b)); on(m, a, (c) => c.minusEquals(b)); on(m, a, (c) => c.timesEquals(k)); on(m, a, (c) => c.dividedByEquals(k))
    m(a.negated()); m(a.times_float(k)); m(a.times_float(k)); m(a.dividedBy(k)); m(a.plus(b)); m(a.plus(b)); m(a.minus(b)); m(a.minus(b)); bool(a.equals(b)); bool(!a.equals(b)); bool(a.equals(a))
    const dxm = new Float32Array(16)
    for (let i = 0; i < 3; i++) rows(To_D3DMATRIX_Matrix4x4(dxm, a))
    To_Matrix4x4(c, dxm); m(c); m(To_Matrix4x4(new Matrix4x4(), dxm))
  },

  matrix4_products() {
    const a = m4(), b = m4(), c = new Matrix4x4()
    const d = m3d()
    const p = v3(), w = new Vector3()
    const u = v4(), t = new Vector4()
    m(a.times(b)); m(a.times(b)); m(a.times_Matrix3D(d)); Matrix4x4.Multiply_Matrix3D_Matrix4x4_Matrix4x4(d, b, c); m(c); v(a.times_Vector3(p)); v(a.times_Vector4(u))
    Matrix4x4.Multiply(a, b, c); m(c); Matrix4x4.Multiply_Matrix3D_Matrix4x4_Matrix4x4(d, b, c); m(c); Matrix4x4.Multiply_Matrix4x4_Matrix3D_Matrix4x4(a, d, c); m(c)
    Matrix4x4.Transform_Vector(a, p, w); v(w); on(v, p, (w) => Matrix4x4.Transform_Vector(a, w, w)); Matrix4x4.Transform_Vector_Matrix4x4_Vector3_Vector4(a, p, t); v(t)
    Matrix4x4.Transform_Vector_Matrix4x4_Vector4_Vector4(a, u, t); v(t); on(v, u, (t) => Matrix4x4.Transform_Vector_Matrix4x4_Vector4_Vector4(a, t, t))
    const det = ref(0)
    c.set(b); const good = Matrix4x4.Inverse(c, det, a) !== null; bool(good); put(det.value); m(c); if (good) m(a.Inverse())
  },

  matrix4_projections() {
    const c = new Matrix4x4()
    const l = f(), r = f(), b = f(), t = f(), n = f(), z = f()
    c.Init_Ortho(l, r, b, t, n, z); m(c); c.Init_Perspective(l, r, n, z); m(c); c.Init_Perspective_float_float_float_float_float_float(l, r, b, t, n, z); m(c)
  },

  quat() {
    const a = q4(), b = q4(), c = new Quaternion()
    const p = v3(), w = new Vector3()
    const k = f(), s = f(), t = f(), u = f()
    v(Quaternion.Quaternion_Vector3_float(p, k)); v(c.set(a)); c.Set(k, s, t, u); v(c); c.Set(); v(c); c.Make_Identity(); v(c); on(v, a, (c) => c.Scale(k)); put(a.at(0)); put(a.at(1)); put(a.at(2)); put(a.at(3))
    c.set(a); c.setAt(0, k); v(c); c.setAt(1, s); v(c); c.setAt(2, t); v(c); c.setAt(3, u); v(c); v(a.negated()); v(a.clone()); v(a.clone().Make_Closest(b)); put(a.Length2()); put(a.Length())
    on(v, a, (c) => c.Normalize()); on(v, a, (c) => c.Rotate_X(k)); on(v, a, (c) => c.Rotate_Y(k)); on(v, a, (c) => c.Rotate_Z(k)); v(a.Rotate_Vector(p)); a.Rotate_Vector(p, w); v(w); bool(a.Is_Valid())
    v(qt.Inverse(a)); v(qt.Conjugate(a)); v(a.plus(b)); v(a.minus(b)); v(a.times_float(k)); v(a.times_float(k)); v(a.times(b)); v(a.dividedBy(b)); v(qt.Normalize(a)); bool(qt.Equal_Within_Epsilon_Quaternion(a, b, k))
    v(qt.Axis_To_Quat(p, k)); v(qt.Trackball(k, s, t, u, p.X)); v(qt.Trackball(k, s, k, s, p.X))
    a.Rotate_Vector(p, p); v(p)
    for (let i = 0; i < 4; i++) { c.set(a); c.setAt(i, b.at(i)); bool(qt.Equal_Within_Epsilon_Quaternion(a, c, Math.abs(fround(a.at(i) - b.at(i))))) }
  },

  quat_slerps() {
    let a: Quaternion, b: Quaternion
    const c = new Quaternion()
    if (next() & 1) { a = turn(); b = turn_near(a) } else { a = q4(); b = q4() }
    const t = Math.abs(unit())
    qt.Slerp(c, a, b, t); v(c); on(v, a, (c) => qt.Slerp(c, c, b, t))
    const cos_t = ww.sum4(a.X, b.X, a.Y, b.Y, a.Z, b.Z, a.W, b.W)
    if (cos_t === cos_t) { qt.Fast_Slerp(c, a, b, t); v(c); on(v, b, (c) => qt.Fast_Slerp(c, a, c, t)) }
    const info = new SlerpInfoStruct()
    qt.Slerp_Setup(a, b, info); put(info.SinT); put(info.Theta); bool(info.Flip); bool(info.Linear)
    v(qt.Cached_Slerp(a, b, t, info)); qt.Cached_Slerp(a, b, t, info, c); v(c)
  },

  quat_matrices() {
    const q = next() & 1 ? turn() : q4()
    const c = new Matrix3D()
    m(qt.Build_Matrix3(q)); m(qt.Build_Matrix3D(q, c)); m(c); m(qt.Build_Matrix4(q))
    v(qt.Build_Quaternion(m3())); v(qt.Build_Quaternion(m3d())); v(qt.Build_Quaternion(m4()))
  },

  basetype_functions() {
    const x = f(), y = f(), z = f(), whole = Math.floor(x)
    put(trig.Sin(x)); put(trig.Cos(x)); put(trig.Tan(x)); put(trig.ACos(x)); put(trig.ASin(x)); put(trig.Sqrt(x)); double(Math.sqrt(x))
    put(bt.sqr(x)); put(bt.clamp(y, x, z)); int(bt.sign(x)); put(bt.rad2deg(x)); put(bt.deg2rad(x)); int(bt.fast_float2long_round(x)); int(bt.fast_float2long_round(fround(whole + 0.5)))
    if (!bt.RTS.GENERALS) { put(bt.fast_float_trunc(x)); put(bt.fast_float_floor(x)); put(bt.fast_float_ceil(x)); put(bt.fast_float_floor(whole)); put(bt.fast_float_ceil(whole)) }
    int(bt.REAL_TO_INT_CEIL(x)); int(bt.REAL_TO_INT_FLOOR(x)); int(bt.REAL_TO_INT_CEIL(whole)); int(bt.REAL_TO_INT_FLOOR(whole))
    int(bt.REAL_TO_INT(x)); unsigned(bt.REAL_TO_UNSIGNEDINT(x)); int(bt.REAL_TO_SHORT(x)); int(bt.REAL_TO_UNSIGNEDSHORT(x)); int(bt.REAL_TO_BYTE(x)); int(bt.REAL_TO_UNSIGNEDBYTE(x))
    const d = wide()
    int(bt.DOUBLE_TO_INT(d)); put(bt.DOUBLE_TO_REAL(d)); put(bt.INT_TO_REAL(integer()))
    const a = new bt.RealRange(x, y), b = new bt.RealRange(z, f())
    bool(a.is(x)); a.combine(b); put(a.lo); put(a.hi); a.zero(); put(a.lo); put(a.hi)
    const c = new bt.RGBColor(x, y, z)
    int(c.getAsInt()); c.setFromInt(integer()); put(c.red); put(c.green); put(c.blue)
  },

  coord2d() {
    const a = c2(), b = c2(), t = new Coord2D()
    const k = f(), l = f()
    bool(a.is(a.x)); put(a.length()); put(a.lengthSqr()); t.set(a); t.normalize(); c(t); put(t.toAngle()); put(a.toAngle())
    on(c, a, (t) => t.add(b)); on(c, a, (t) => t.sub(b)); on(c, a, (t) => t.plusEquals(b)); on(c, a, (t) => t.minusEquals(b)); c(a.clone()); c(a.negated()); c(a.plus(b)); c(a.minus(b))
    c(t.set(a)); t.set_Real_Real(k, l); c(t); on(c, a, (t) => t.updateMin(b)); on(c, a, (t) => t.updateMax(b)); t.zero(); c(t); put(t.toAngle())
    const d = i2(), e = i2(), g = new ICoord2D()
    const x = integer(), y = integer()
    bool(d.is(d.x)); int(d.length()); int(d.lengthSqr()); on(i, d, (g) => g.add(e)); on(i, d, (g) => g.sub(e)); on(i, d, (g) => g.plusEquals(e)); on(i, d, (g) => g.minusEquals(e)); i(d.clone()); i(d.negated()); i(d.plus(e)); i(d.minus(e))
    i(g.set(d)); g.set_Int_Int(x, y); i(g); on(i, d, (g) => g.updateMin(e)); on(i, d, (g) => g.updateMax(e)); g.zero(); i(g)
  },

  coord3d() {
    const a = c3(), b = c3(), t = new Coord3D()
    const k = f(), l = f(), n = f()
    c(a.asCoord2D()); bool(a.is(a.x)); put(a.length()); put(a.lengthSqr()); on(c, a, (t) => t.normalize()); Coord3D.crossProduct(a, b, t); c(t); on(c, a, (t) => Coord3D.crossProduct(t, b, t))
    on(c, a, (t) => t.add(b)); on(c, a, (t) => t.sub(b)); on(c, a, (t) => t.plusEquals(b)); on(c, a, (t) => t.minusEquals(b)); c(a.clone()); c(a.negated()); c(a.plus(b)); c(a.minus(b))
    c(t.set(a)); t.set_Real_Real_Real(k, l, n); c(t); on(c, a, (t) => t.scale(k)); bool(a.equals(b)); bool(a.equals(b)); bool(a.equals(a))
    on(c, a, (t) => t.updateMin(b)); on(c, a, (t) => t.updateMax(b)); t.zero(); c(t)
    const d = i3(), e = i3(), g = new ICoord3D()
    const x = integer(), y = integer(), z = integer()
    i(d.asICoord2D()); bool(d.is(d.x)); int(d.length()); int(d.lengthSqr()); on(i, d, (g) => g.add(e)); on(i, d, (g) => g.sub(e)); on(i, d, (g) => g.plusEquals(e)); on(i, d, (g) => g.minusEquals(e))
    i(d.clone()); i(d.negated()); i(d.plus(e)); i(d.minus(e)); i(g.set(d)); g.set_Int_Int_Int(x, y, z); i(g); on(i, d, (g) => g.updateMin(e)); on(i, d, (g) => g.updateMax(e)); g.zero(); i(g)
  },

  regions2() {
    const a = r2(), b = r2(), t = new Region2D()
    const p = c2()
    on(r, a, (t) => t.intersectWith(b)); on(r, a, (t) => t.uniteWith_Region2D(b)); on(r, a, (t) => t.uniteWith(p)); bool(a.is(a.lo.x)); put(a.width()); put(a.height())
    bool(a.contains_Real_Real(p.x, p.y)); bool(a.containsWithin_Real_Real(p.x, p.y)); bool(a.contains(p)); bool(a.containsWithin(p)); bool(a.contains_Region2D(b)); bool(a.containsWithin_Region2D(b)); bool(a.contains_Region2D(a))
    t.set(a); t.uniteWith(p); bool(t.contains(p)); bool(t.containsWithin(p)); t.zero(); r(t)
    const d = ir2(), e = ir2(), g = new IRegion2D()
    const q = i2()
    on(ir, d, (g) => g.intersectWith(e)); on(ir, d, (g) => g.uniteWith_IRegion2D(e)); on(ir, d, (g) => g.uniteWith(q)); bool(d.is(d.lo.x)); int(d.width()); int(d.height())
    bool(d.contains_Int_Int(q.x, q.y)); bool(d.containsWithin_Int_Int(q.x, q.y)); bool(d.contains(q)); bool(d.containsWithin(q)); bool(d.contains_IRegion2D(e)); bool(d.containsWithin_IRegion2D(e)); bool(d.contains_IRegion2D(d))
    g.set(d); g.uniteWith(q); bool(g.contains(q)); bool(g.containsWithin(q)); g.zero(); ir(g)
  },

  regions3() {
    const a = r3(), b = r3(), t = new Region3D()
    const p = c3(), points = [c3(), c3(), c3(), c3()]
    const count = 1 + (next() % 4)
    on(r, a, (t) => t.intersectWith(b)); on(r, a, (t) => t.uniteWith_Region3D(b)); on(r, a, (t) => t.uniteWith(p)); bool(a.is(a.lo.x)); put(a.width()); put(a.height()); put(a.depth())
    on(r, a, (t) => t.setXY(r2())); on(r, a, (t) => t.setXYFromPoints(points, count)); t.setFromPoints(points, count); r(t)
    bool(a.contains_Real_Real_Real(p.x, p.y, p.z)); bool(a.containsWithin_Real_Real_Real(p.x, p.y, p.z)); bool(a.contains_Coord3D(p)); bool(a.isInRegionWithZ(p)); bool(a.contains_Region3D(b)); bool(a.containsWithin_Region3D(b))
    bool(a.contains(p.asCoord2D())); bool(a.containsWithin(p.asCoord2D())); bool(a.contains_Region3D(a))
    t.set(a); t.uniteWith(p); bool(t.contains_Coord3D(p)); bool(t.containsWithin_Coord3D(p)); bool(t.contains(p.asCoord2D())); bool(t.containsWithin(p.asCoord2D())); bool(t.isInRegionNoZ(p)); t.zero(); r(t)
    const d = ir3(), e = ir3(), g = new IRegion3D()
    const q = i3()
    on(ir, d, (g) => g.intersectWith(e)); on(ir, d, (g) => g.uniteWith_IRegion3D(e)); on(ir, d, (g) => g.uniteWith(q)); bool(d.is(d.lo.x)); int(d.width()); int(d.height()); int(d.depth())
    bool(d.contains_Int_Int_Int(q.x, q.y, q.z)); bool(d.containsWithin_Int_Int_Int(q.x, q.y, q.z)); bool(d.contains_ICoord3D(q)); bool(d.containsWithin_ICoord3D(q)); bool(d.contains_IRegion3D(e)); bool(d.containsWithin_IRegion3D(e))
    bool(d.contains(q.asICoord2D())); bool(d.containsWithin(q.asICoord2D())); bool(d.contains_IRegion3D(d))
    g.set(d); g.uniteWith(q); bool(g.contains_ICoord3D(q)); bool(g.containsWithin_ICoord3D(q)); bool(g.contains(q.asICoord2D())); bool(g.containsWithin(q.asICoord2D())); g.zero(); ir(g)
  },

  collisions() {
    const a = new AABoxClass(near3(), extent3()), o = new OBBoxClass(near3(), extent3())
    if (kind & 4) o.Basis.Set_Quaternion(turn())
    const p0 = near3(), p1 = near3(), line = new LineSegClass(p0, p1)
    const tri = new TriClass(near3(), near3(), near3())
    tri.Compute_Normal(); v(tri.N)

    int(CollisionMath.Overlap_Test_AABoxClass_Vector3(a, p0)); int(CollisionMath.Overlap_Test_AABoxClass_LineSegClass(a, line)); int(CollisionMath.Overlap_Test_Vector3_Vector3_LineSegClass(p0, p1, line))
    const s = new SphereClass(p0, Math.abs(near()))

    const tm = new Matrix3D(); tm.Set_Quaternion_Vector3(turn(), near3())
    const left = near(), bottom = near(), width = Math.abs(near()), height = Math.abs(near()), znear = fround(Math.abs(near()) + 0.125), depth = fround(Math.abs(near()) + 0.125)
    const frustum = new FrustumClass(); frustum.Init(tm, new Vector2(left, bottom), new Vector2(fround(left + width), fround(bottom + height)), znear, fround(znear + depth))
    for (const { N, D } of frustum.Planes) { v(N); put(D) }
    for (const corner of frustum.Corners) v(corner)
    v(frustum.Get_Bound_Min()); v(frustum.Get_Bound_Max())
    int(CollisionMath.Overlap_Test_FrustumClass_Vector3(frustum, p0)); int(CollisionMath.Overlap_Test_FrustumClass_SphereClass(frustum, s)); int(CollisionMath.Overlap_Test_FrustumClass_AABoxClass(frustum, a));
    const moved = new LineSegClass(); moved.Set_LineSegClass_Matrix3D(line, tm); v(moved.Get_P0()); v(moved.Get_P1()); v(moved.Get_DP()); v(moved.Get_Dir()); put(moved.Get_Length())
    const r = new CastResultStruct()
    const fresh = (): void => { r.Reset(); r.ComputeContactPoint = true }
    fresh(); bool(CollisionMath.Collide_LineSegClass_TriClass(line, tri, r)); hit(r)
    fresh(); bool(CollisionMath.Collide_LineSegClass_AABoxClass(line, a, r)); hit(r)
    fresh(); bool(CollisionMath.Collide_LineSegClass_OBBoxClass(line, o, r)); hit(r)
    fresh(); r.Fraction = 0.5; bool(CollisionMath.Collide_LineSegClass_OBBoxClass(line, o, r)); bool(CollisionMath.Collide_LineSegClass_TriClass(line, tri, r)); bool(CollisionMath.Collide_LineSegClass_AABoxClass(line, a, r)); hit(r)
  },

  shapes() {
    const p4 = [near3(), near3(), near3(), near3()] as const
    const how = next() % 8
    const middle = (): Vector3 => p4[0].plus(p4[1]).times(0.5)
    if (how === 0) p4[1].set(p4[0])
    if (how === 1) { p4[0].set(p4[1]); p4[2].set(p4[1]) }
    if (how === 2) p4[2].set(middle())
    const p = near3()
    if (how === 3) p.set(p4[2])
    if (how === 4) p.set(middle())

    const plane = new PlaneClass(p4[0], p4[1], p4[2]); v(plane.N); put(plane.D)
    const t = ref(-7); bool(plane.Compute_Intersection(p4[3], p, t)); put(t.value)
    for (let axis = 0; axis < 3; axis++) { const flags = ref(0); bool(Point_In_Triangle_2D(p4[0], p4[1], p4[2], p, axis, (axis + 1) % 3, flags)); int(flags.value) }

    const line = new LineSegClass(p4[0], p4[1]), other = new LineSegClass(p4[2], p4[3])
    const p1 = new Vector3(7, 7, 7), p2 = new Vector3(7, 7, 7), at = new Vector3(), f1 = ref(7), f2 = ref(7)
    v(line.Find_Point_Closest_To(p)); bool(line.Find_Intersection(other, p1, f1, p2, f2)); v(p1); put(f1.value); v(p2); put(f2.value)
    line.Compute_Point(t.value, at); v(at)

    const tm = new Matrix3D(); tm.Set_Quaternion_Vector3(turn(), near3())
    const box = new AABoxClass(); box.Init_Vector3_int(p4, 4); v(box.Center); v(box.Extent)
    const turned = box.clone(); turned.Transform(tm); v(turned.Center); v(turned.Extent)
    turned.Translate(p); v(turned.Center); AABoxClass.Transform(tm, box, turned); v(turned.Center); v(turned.Extent)
    const corners = new MinMaxAABoxClass(); corners.Init_AABoxClass(box); v(corners.MinCorner); v(corners.MaxCorner)
    corners.Add_Point(p); v(corners.MinCorner); v(corners.MaxCorner); corners.Add_Box_AABoxClass(turned); v(corners.MinCorner); v(corners.MaxCorner)
    corners.Transform(tm); v(corners.MinCorner); v(corners.MaxCorner); box.Init_MinMaxAABoxClass(corners); v(box.Center); v(box.Extent)
    box.Init_Min_Max(p4[0], p4[3]); v(box.Center); v(box.Extent); corners.Init_Empty(); corners.Add_Box_AABoxClass(box); v(corners.MinCorner); v(corners.MaxCorner)

    const s = SphereClass.of_Vector3_int(p4, 1 + (next() % 4)); v(s.Center); put(s.Radius)
    const o = new SphereClass(how === 5 ? s.Center : p, how === 6 ? 0 : Math.abs(near()))
    bool(Spheres_Intersect(s, o)); s.Add_Sphere(o); v(s.Center); put(s.Radius); s.Transform(tm); v(s.Center); put(s.Radius)
  },
}

if (values.fault) {
  const mul = Matrix3D.prototype.mul
  Matrix3D.prototype.mul = function (A, B) { mul.call(this, A, B); if (which === 1000) this.Row[6]! *= 1 + 2 ** -23 }
}

function run(name: string, block: number): string {
  state = (0x9e3779b9 ^ Math.imul(block, 2654435761)) | 0 || 1
  hash = 2166136261 | 0
  for (which = 0; which < 4096; which++) { kind = next() % 8; tests[name]!() }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

/** What the reference says to `name`, or to `generals:name` when it is compiled as Generals. */
function theirs(name: string, ...args: (string | number)[]): string[] {
  const [test, game] = name.split(':').reverse()
  return execFileSync(`${build}/${game ?? 'zerohour'}`, [test!, ...args.map(String)], { maxBuffer: 1 << 30 }).toString().trim().split('\n')
}

function compare(name: string): string {
  const [test, game] = name.split(':').reverse()
  bt.RTS.GENERALS = game === 'generals'
  const expected = theirs(name, blocks)
  if (expected.length !== blocks) return `${name} FAILED: the reference gave ${expected.length} blocks, not ${blocks}`
  const bad: number[] = []
  for (let b = 0; b < blocks; b++) if (run(test!, b) !== expected[b]) bad.push(b)
  if (!bad.length) return ''
  const all = theirs(name, bad[0]!, 'detail').map((line) => line.split(' '))
  log = []
  run(test!, bad[0]!)
  const ours = log
  stop = all.findIndex((of, k) => parseInt(of[2]!, 16) !== ours[k])
  if (stop < 0) return `${name} DIFFERS in ${bad.length} of ${blocks} blocks, but not when block ${bad[0]} is run again`
  log = []
  run(test!, bad[0]!)
  log = null
  const [which, line_, bits] = all[stop]!
  const place = `${name} DIFFERS in ${bad.length} of ${blocks} blocks. First in block ${bad[0]}, case ${which}`
  return `${place}: ${bits} at tools/original/wwmath.cpp:${line_}, ${ours[stop]?.toString(16).padStart(8, '0')} at judge/wwmath.ts:${line}`
}

async function compile(): Promise<void> {
  const stamp = [resolve(reference!), resolve(gamemath!), readFileSync('tools/original/wwmath.cpp', 'utf8'), compile.toString()].join('\n')
  if (existsSync(join(build, 'stamp')) && readFileSync(join(build, 'stamp'), 'utf8') === stamp) return
  const [WWMathFolder, Lib] = ['WWVegas/WWMath', 'Lib'].map((folder) => join(reference!, 'Core/Libraries/Source', folder)) as [string, string]
  rmSync(build, { recursive: true, force: true })
  const write = (file: string, text: string): void => { mkdirSync(dirname(join(build, file)), { recursive: true }); writeFileSync(join(build, file), text) }
  /** Copies a file of the reference with changes, each of which has to fit. */
  const change = (from: string, file: string, ...changes: [string, string][]): void => {
    let text = readFileSync(from, 'latin1').replaceAll('\r\n', '\n')
    for (const [old, now] of changes) {
      if (!text.includes(old)) throw new Error(`${from} does not hold ${old}`)
      text = text.replaceAll(old, now)
    }
    write(file, text)
  }
  // What the files need of the rest of the engine
  write('WWLib/always.h', '#pragma once\n#include <assert.h>\n#include <stdint.h>\n#include <Utility/compat.h>\n#define WWINLINE inline\n#define W3DMPO_CODE(c)\n')
  write('WWLib/win.h', '')
  write('WWDebug/wwdebug.h', '#pragma once\n#define WWASSERT(x)\n#define WWDEBUG_SAY(x)\n')
  write('WWDebug/wwprofile.h', '')
  write('d3d8types.h', '#pragma once\ntypedef struct _D3DMATRIX { float m[4][4]; } D3DMATRIX;\n')
  write('d3dx8math.h', '#pragma once\nstruct D3DXMATRIX : _D3DMATRIX {};\n')
  // The rules of Electronic Arts' release with the deterministic mathematics, as in tools/original/judge.patch. The tables come from that mathematics too.
  for (const file of ['BaseType.h', 'BaseFunctions.h', 'Debug.h', 'RealRange.h', 'trig.h', 'ICoord2D.h', 'ICoord3D.h', 'Coord2D.h', 'Coord3D.h', 'IRegion2D.h', 'IRegion3D.h', 'Region2D.h', 'Region3D.h', 'RGBColor.h']) change(join(Lib, 'Include/Lib', file), `Lib/${file}`)
  change(join(Lib, 'Include/Lib/BaseDefines.h'), 'Lib/BaseDefines.h', ['RETAIL_COMPATIBLE_CRC (0)', 'RETAIL_COMPATIBLE_CRC (1)'], [' || RETAIL_COMPATIBLE_CRC', ''])
  change(join(WWMathFolder, 'wwmath.cpp'), 'wwmath.cpp', ['#include "lookuptable.h"', 'struct LookupTableMgrClass { static void Init() {} static void Shutdown() {} };'], ['#if RETAIL_COMPATIBLE_CRC', '#if 0'])
  // Div_Safe hangs on the switch of the mathematics, but it is a rule: with RETAIL_COMPATIBLE_CRC the reference divides as it stands.
  change(join(WWMathFolder, 'wwmath.h'), 'wwmath.h', ['#if USE_DETERMINISTIC_MATH\n\treturn dividend / std::max', '#if 0\n\treturn dividend / std::max'])
  for (const file of ['vector2.h', 'vector3.h', 'vector4.h', 'matrix3.h', 'matrix3.cpp', 'matrix3d.h', 'matrix3d.cpp', 'matrix4.h', 'matrix4.cpp', 'quat.h', 'quat.cpp']) change(join(WWMathFolder, file), file)
  const shapes = ['aabox', 'colmath', 'colmathaabox', 'colmathaabtri', 'colmathfrustum', 'colmathline', 'colmathobbobb', 'colmathobbox', 'colmathobbtri', 'colmathplane', 'colmathsphere', 'frustum', 'lineseg', 'obbox', 'tri']
  for (const file of [...shapes.map((shape) => `${shape}.cpp`), 'aabox.h', 'aaplane.h', 'castres.h', 'colmath.h', 'colmathaabox.h', 'colmathfrustum.h', 'colmathinlines.h', 'colmathline.h', 'colmathplane.h', 'frustum.h', 'lineseg.h', 'obbox.h', 'plane.h', 'sphere.h', 'tri.h']) change(join(WWMathFolder, file), file)
  write('WWLib/bittype.h', '#pragma once\ntypedef uint8_t uint8;\ntypedef uint16_t uint16;\ntypedef uint32_t uint32;\n')
  copyFileSync('tools/original/wwmath.cpp', join(build, 'main.cpp'))

  const run = promisify(execFile)
  const sources = ['float', 'double', 'common'].flatMap((folder) => execFileSync('find', [join(gamemath!, folder), '-name', '*.c']).toString().trim().split('\n')).map((file) => resolve(file))
  mkdirSync(join(build, 'gamemath'))
  const thirds = [0, 1, 2].map((part) => sources.filter((_, k) => k % 3 === part))
  await Promise.all(thirds.map((some) => run('gcc', ['-c', '-O2', '-ffp-contract=off', '-w', '-I', resolve(gamemath!, 'include'), '-I', resolve(gamemath!, 'common'), ...some], { cwd: join(build, 'gamemath') })))
  const objects = sources.map((file) => join(build, 'gamemath', file.replace(/.*\//, '').replace(/\.c$/, '.o')))
  const include = [build, join(reference!, 'Dependencies/Utility'), join(Lib, 'Include'), Lib, join(gamemath!, 'include')].flatMap((folder) => ['-I', folder])
  await Promise.all([['zerohour', 'RTS_ZEROHOUR'], ['generals', 'RTS_GENERALS']].map(([program, game]) =>
    run('g++', ['-std=c++20', '-O2', '-ffp-contract=off', '-fwrapv', '-fno-strict-aliasing', '-DNDEBUG', `-D${game}=1`, '-w', ...include, join(build, 'main.cpp'), ...shapes.map((shape) => join(build, `${shape}.cpp`)), ...objects, '-o', join(build, program!)])))
  write('stamp', stamp)
}

if (isMainThread) {
  await compile()
  const waiting = [...Object.keys(tests), 'generals:basetype_functions', 'generals:coord2d'].filter((name) => !values.only || name === values.only)
  const count = waiting.length
  let same = 0
  await Promise.all(Array.from({ length: Number(values.threads) }, () => new Promise<void>((done, fail) => {
    const worker = new Worker(new URL(import.meta.url), { argv: process.argv.slice(2), workerData: 'compare' })
    const give = (): void => {
      const name = waiting.shift()
      if (name) worker.postMessage(name)
      else void worker.terminate().then(() => done())
    }
    worker.on('error', fail)
    worker.on('message', (difference: string) => {
      if (difference) console.log(difference)
      else same++
      give()
    })
    give()
  })))
  console.log(`${same} of ${count} tests are the same over ${blocks * 4096} cases each`)
  process.exitCode = same === count && count > 0 ? 0 : 1
} else if (workerData === 'compare') {
  WWMath.Init()
  parentPort!.on('message', (name: string) => parentPort!.postMessage(compare(name)))
}
