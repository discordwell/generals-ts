/**
 * Where the program that was sold calculates otherwise than judge/retail/arithmetic.ts can say in general: the file of the engine, what stands there, and what has to. Found in the machine code of TheSuperHackers' build for Visual C++ 6,
 * which tools/original/visualc plays. KEEP(...) says that the order of operations inside is right already.
 */

/** Three numbers that are added in the order of `o`, as in 'zyx', each the product of a number of a row and one of a vector. */
const row = (o: string, r: (axis: number) => string, v: Record<string, string>): string => {
  const [a, b, c] = [...o].map(axis => `fround(${r('xyz'.indexOf(axis))} * ${v[axis]})`)
  return `KEEP(fround(fround(${a} + ${b}) + ${c}))`
}
const functionOf = (name: string, x: string): [string, RegExp, string] => ['gamemath.ts', new RegExp(`(export function gm_${name}f\\(x: number\\): number \\{\\n)`), `$1  return fround(${x})\n`]

export const places: readonly (readonly [file: string, was: string | RegExp, is: string])[] = [
  // The processor's functions, rounded to a float. GameMath's own are not always the nearest one.
  ...['sin', 'cos', 'tan', 'atan', 'exp', 'log', 'log10', 'sinh', 'cosh', 'tanh'].map(name => functionOf(name, `Math.${name}(x)`)),
  functionOf('acos', 'acos(x)'),
  functionOf('asin', 'asin(x)'),
  ['gamemath.ts', /(export function gm_atan2f\(.*\n)/, '$1  return fround(Math.atan2(y, x))\n'],
  ['gamemath.ts', /(export function gm_powf\(.*\n)/, '$1  return pow(x, y)\n'],
  ['gamemath.ts', 'const fround = Math.fround\n', "import { acos, asin, pow } from './x87.ts'\nconst fround = Math.fround\n"],
  // Sin and its like give back what lies on the stack.
  ['trig.ts', /import \{ gm_acosf.*\n/, "import { acos, asin } from './x87.ts'\n"],
  ['trig.ts', /gm_(sin|cos|tan)f\(x\)/g, 'Math.$1(x)'],
  ['trig.ts', /gm_(acos|asin)f\(x\)/g, '$1(x)'],
  // Of a mask of bits the checksum takes as many bytes as a pointer has. The reference has pointers of 64 bits.
  ['bitflags.ts', 'xfer.xferUser(this.m_bits, 8)', 'xfer.xferUser(this.m_bits, 4)'],
  ['wwmath.ts', /(static (Cos|Sin)f?\(val: number\): number \{ return )gm_(cos|sin)f\(val\)/g, '$1Math.$3(val)'],
  // fistp rounds halves to the even number.
  ['basetype.ts', /(export const fast_float2long_round = ).*/, '$1(f: Real): Int => { const below = Math.floor(f), rest = f - below; return toInt(rest > 0.5 || (rest === 0.5 && below % 2 !== 0) ? below + 1 : below) }'],
  // A whole number comes onto the stack as it is.
  ['randomvalue.ts', /fround\((randomValue\(RandomValue\.\w+\))\)/g, '$1'],
  // The square root's reciprocal of Intel's library, three steps of Newton's.
  ['wwmath.ts', /static Inv_Sqrt\(a: number\): number \{.*/, `static Inv_Sqrt(a: number): number {
    F32[0] = a
    const bits = I32[0]! >>> 0
    I32[0] = ((0xbe6eb508 - bits) >>> 0) >>> 1
    let x = F32[0]!
    I32[0] = bits - 0x800000
    let y = fround(fround(x * x) * F32[0]!), r = fround(1.5 - y)
    y = fround(fround(y * r) * r)
    x = fround(x * r)
    r = fround(1.5 - y)
    y = fround(y * r)
    x = fround(x * r)
    y = fround(y * r)
    r = fround(1.5 - y)
    return fround(x * r)
  }`],
  // Constants that the compiler has gathered, here as doubles.
  ['wwmath.ts', '(x * 180) / WWMATH_PI', 'fround(x * (180 / WWMATH_PI))'],
  ['wwmath.ts', '(x * WWMATH_PI) / 180', 'fround(x * (WWMATH_PI / 180))'],
  ['wwmath.ts', 'fround(fround(x * 180) / WWMATH_PI)', 'fround(x * (180 / WWMATH_PI))'],
  ['wwmath.ts', 'fround(fround(x * WWMATH_PI) / 180)', 'fround(x * (WWMATH_PI / 180))'],
  ['locomotor.ts', 'fround(fround(PROJECT_FRAMES * fround(goalSpeed + actualSpeed)) / 2)', 'fround(fround(goalSpeed + actualSpeed) * 7.5)'],
  ['locomotor.ts', 'fround(fround(fround(PROJECT_FRAMES * turnFactor) * maxTurnRate) / 4)', 'fround(fround(turnFactor * maxTurnRate) * 3.75)'],

  // The compiler knows the vectors (0, 0, 1): what is multiplied by zero is zero without a sign.
  ['thing.ts', /      z\.x = 0\n[\s\S]*?x\.z, y\.z, z\.z, pos\.z,\n      \)/, `      const c = Cos(angle), s = Sin(angle)
      this.m_transform.Set(c, -s, 0, pos.x, s + 0, c, 0, pos.y, 0, 0, 1, pos.z)`],
  ['baseheightmap.ts', 'Vector3.Normalized_Cross_Product(l2r, n2f, normalAtTexel)', `{
        const X = fround(deltaZ_X * -32), Y = fround(deltaZ_Y * -32), oolen = WWMath.Inv_Sqrt(KEEP(fround(fround(fround(Y * Y) + fround(X * X)) + 1048576)))
        normalAtTexel.Set(fround(X * oolen), fround(Y * oolen), fround(1024 * oolen))
      }`],

  // Angles that come unrounded out of fpatan, or go so into the sine.
  ['locomotor.ts', /const desiredAngle = WWMath\.Atan2\(/g, 'const desiredAngle = Math.atan2('],
  ['weapon.ts', /const angle = WWMath\.Atan2\(dir\.y, dir\.x\)/g, 'const angle = Math.atan2(dir.y, dir.x)'],
  ['locomotor.ts', 'obj.getOrientation() : WWMath.Atan2(dy, dx)', 'obj.getOrientation() : Math.atan2(dy, dx)'],
  ['physicsupdate.ts', 'const pitchAngle = WWMath.Atan2(', 'const pitchAngle = Math.atan2('],
  ['physicsupdate.ts', 'const s = Sin(remainingAngle)', 'const s = Math.sin(remainingAngle)'],
  ['aiskirmishplayer.ts', 'const s = WWMath.Sin(angle)\n      const c = WWMath.Cos(angle)', 'const s = WWMath.Sin(angle)\n      const c = Math.cos(angle)'],
  ['buildassistant.ts', /const c = WWMath\.Cos\(/g, 'const c = Math.cos('],
  ['geometry.ts', 'const c = WWMath.Cos(angle)', 'const c = Math.cos(angle)'],
  ['objectcreationlist.ts', 'let c = Cos(radians)', 'let c = Math.cos(radians)'],
  ['objectcreationlist.ts', ' c = Cos(-radians)', ' c = Math.cos(-radians)'],
  ['partitionmanager.ts', 'const s = Sin(-a.angle)', 'const s = Math.sin(-a.angle)'],
  ['partitionmanager.ts', 'const s = Sin(a.angle)', 'const s = Math.sin(a.angle)'],
  ['aipathfind.ts', 'const s = Sin(-obj.getOrientation())', 'const s = Math.sin(-obj.getOrientation())'],
  ['aipathfind.ts', /fround\(s \* STEP_SIZE\)/g, 'fround(Math.sin(angle) * STEP_SIZE)'],
  ['terrainlogic.ts', /const s = Sin\(angle\)(\n +const xc )/, 'const s = Math.sin(angle)$1'],
  ['quat.ts', 'const theta = WWMath.Fast_Acos(cos_t)', 'const theta = Math.abs(cos_t) > fround(0.975) ? Math.atan2(fround(Math.sqrt(fround(fround(1 + cos_t) * fround(1 - cos_t)))), cos_t) : WWMath.Fast_Acos(cos_t)'],

  // Turning a matrix: its sine and its cosine are unrounded, but where the machine stores them.
  ['matrix3d.ts', /^  ((?:In_Place_Pre_)?Rotate_[XYZ])\(theta: number\): void \{ this\.(\w+)\(WWMath\.Sinf\(theta\), WWMath\.Cosf\(theta\)\) \}/gm, '  $1(theta: number): void { this.$2(Math.sin(theta), Math.cos(theta)) }'],
  ['physicsupdate.ts', 'xfrm.In_Place_Pre_Rotate_Y(pitch)', 'xfrm.In_Place_Pre_Rotate_Y_float_float(fround(Math.sin(pitch)), Math.cos(pitch))'],
  ['helicopterslowdeathupdate.ts', /xfrm\.In_Place_Pre_Rotate_Z\((.*)\)/, 'xfrm.In_Place_Pre_Rotate_Z_float_float(fround(Math.sin($1)), fround(Math.cos($1)))'],
  ['floatupdate.ts', /mx\.Rotate_Z\((.*)\)/, 'mx.Rotate_Z_float_float(fround(Math.sin($1)), Math.cos($1))'],
  ['floatupdate.ts', /mx\.Rotate_([XY])\((.*)\)/g, 'mx.Rotate_$1_float_float(fround(Math.sin($2)), fround(Math.cos($2)))'],
  ['parachutecontain.ts', /mtx\.In_Place_Pre_Rotate_([XY])\((.*)\)/g, 'mtx.In_Place_Pre_Rotate_$1_float_float(Math.sin($2), fround(Math.cos($2)))'],
  ['structuretoppleupdate.ts', /xfrm\.In_Place_Pre_Rotate_([XYZ])\((.*)\)/g, 'xfrm.In_Place_Pre_Rotate_$1_float_float(Math.sin($2), fround(Math.cos($2)))'],
  ['weapon.ts', /Adjustment\.In_Place_Pre_Rotate_([YZ])\((.*)\)/g, 'Adjustment.In_Place_Pre_Rotate_$1_float_float(fround(Math.sin($2)), Math.cos($2))'],
  ['object.ts', /turnAdjustment\.In_Place_Pre_Rotate_Z\((.*)\)/, 'turnAdjustment.In_Place_Pre_Rotate_Z_float_float(fround(Math.sin($1)), Math.cos($1))'],
  // ApplyRandomForceNugget stores this sine, GenericObjectCreationNugget does not.
  ['objectcreationlist.ts', 'maxPitch: Real, force: Coord3D): void {', 'maxPitch: Real, force: Coord3D, isStored = false): void {'],
  ['objectcreationlist.ts', 'mtx.Rotate_Y(-pitch)', 'mtx.Rotate_Y_float_float(isStored ? fround(Math.sin(-pitch)) : Math.sin(-pitch), Math.cos(pitch))'],
  ['objectcreationlist.ts', /(this\.m_maxPitch, force)(\)\n +p\.applyForce)/, '$1, true$2'],
  ['buildassistant.ts', 'transform.Rotate_Z(buildOrientation)', 'transform.Rotate_Z_float_float(fround(Math.sin(buildOrientation)), Math.cos(buildOrientation))'],
  ['vector3.ts', 'this.Rotate_Z_float_float(WWMath.Sinf(angle), WWMath.Cosf(angle))', 'this.Rotate_Z_float_float(WWMath.Sinf(angle), Math.cos(angle))'],
  ['toppleupdate.ts', /xfrm\.In_Place_Pre_Rotate_Z\((.*)\)/, 'xfrm.In_Place_Pre_Rotate_Z_float_float(fround(Math.sin($1)), fround(Math.cos($1)))'],
  ['toppleupdate.ts', /xfrm\.In_Place_Pre_Rotate_([XY])\((.*)\)/g, 'xfrm.In_Place_Pre_Rotate_$1_float_float(Math.sin($2), fround(Math.cos($2)))'],
  ['matrix3d.ts', `    const c = WWMath.Cosf(angle)
    const s = WWMath.Sinf(angle)

    this.Set_Vector3_float_float(axis, s, c)`, `    const c = Math.cos(angle), s = Math.sin(angle), { X, Y, Z } = axis, t = fround(1 - c)
    const xy = KEEP(fround(fround(t * Y) * X)), xz = KEEP(fround(fround(t * Z) * X)), yz = KEEP(fround(fround(t * Z) * Y)), xs = fround(X * s), ys = fround(Y * s), zs = fround(Z * s)
    const along = (v: number): number => fround(fround(fround(1 - fround(v * v)) * c) + fround(v * v))
    this.Set(along(X), fround(xy - zs), fround(ys + xz), 0, fround(zs + xy), along(Y), fround(yz - xs), 0, fround(xz - ys), fround(xs + yz), along(Z), 0)`],
  // What is multiplied by a zero of the identity is zero without a sign.
  ['railroadguideaiupdate.ts', 'tmp.In_Place_Pre_Rotate_Z(relAngle)', 'tmp.In_Place_Pre_Rotate_Z(relAngle)\n    tmp.Row[2] = tmp.Row[6] = 0'],
  ['locomotor.ts', 'tmp.In_Place_Pre_Rotate_Z(amount)', 'tmp.In_Place_Pre_Rotate_Z(amount)\n      tmp.Row[2] = tmp.Row[6] = 0'],

  // Products of matrices: most numbers are added from the last, some of the first row are not.
  ['matrix3d.ts', /for \(let i = 0; i < 12; i \+= 4\) \{\n      const x = a\[i\]!, y = a\[i \+ 1\]!, z = a\[i \+ 2\]!\n[\s\S]*?\n    \}/, `for (let i = 0; i < 12; i += 4) {
      const X = a[i]!, Y = a[i + 1]!, Z = a[i + 2]!, inOrder = this.isInlined || i !== 0
      const sum = (p: number, q: number, r: number): number => {
        const x = fround(X * p), y = fround(Y * q), z = fround(Z * r)
        return inOrder ? KEEP(fround(fround(z + y) + x)) : KEEP(fround(fround(x + z) + y))
      }
      Row[i + 3] = sum(b3, b7, b11) + a[i + 3]!
      Row[i] = sum(b0, b4, b8)
      Row[i + 1] = sum(b1, b5, b9)
      Row[i + 2] = sum(b2, b6, b10)
    }`],
  ['matrix3d.ts', '  mul(A: Matrix3D, B: Matrix3D): void {', '  isInlined = false\n  mul(A: Matrix3D, B: Matrix3D): void {'],
  ['locomotor.ts', 'mtx.mul(tmp, obj.getTransformMatrix()!)', 'mtx.isInlined = true\n      mtx.mul(tmp, obj.getTransformMatrix()!)'],
  ['matrix3d.ts', /(  postMul\(that[\s\S]*?const tmpX = )(submul\(Row, i, B\[0\]!, B\[4\]!, B\[8\]!\))([\s\S]*?const tmpW = )(submul\(Row, i, B\[3\]!, B\[7\]!, B\[11\]!\))/,
    `$1i ? $2 : ${row('xyz', i => `Row[${i}]!`, { x: 'B[0]!', y: 'B[4]!', z: 'B[8]!' })}$3i ? $4 : ${row('xzy', i => `Row[${i}]!`, { x: 'B[3]!', y: 'B[7]!', z: 'B[11]!' })}`],
  ['matrix3d.ts', 'for (let i = 0; i < 12; i += 4) Row[i + 3] = fround(Row[i + 3]! + submul(Row, i, x, y, z))', `Row[3] = fround(Row[3]! + submul(Row, 0, x, y, z))
    for (let i = 4; i < 12; i += 4) Row[i + 3] = fround(Row[i + 3]! + KEEP(fround(fround(fround(Row[i]! * x) + fround(Row[i + 1]! * y)) + fround(Row[i + 2]! * z))))`],
  ['matrix3d.ts', 'Translate_Vector3(t: Vector3): void { this.Translate(t.X, t.Y, t.Z) }', 'Translate_Vector3(t: Vector3): void { for (let i = 0; i < 12; i += 4) this.Row[i + 3] = fround(this.Row[i + 3]! + submul(this.Row, i, t.X, t.Y, t.Z)) }'],
  ['matrix3d.ts', `    out.X = submul(A.Row, 0, X, Y, Z)
    out.Y = submul(A.Row, 4, X, Y, Z)
    out.Z = submul(A.Row, 8, X, Y, Z)`, ['zyx', 'zxy', 'zxy'].map((o, i) => `    out.${'XYZ'[i]} = ${row(o, j => `A.Row[${4 * i + j}]!`, { x: 'X', y: 'Y', z: 'Z' })}`).join('\n')],
  ['matrix3d.ts', `    out.Y = submul_W(this.Row, 4, X, Y, Z)
    out.Z = submul_W(this.Row, 8, X, Y, Z)`, ['Y', 'Z'].map((name, i) => `    out.${name} = fround(${row('xyz', j => `this.Row[${4 * (i + 1) + j}]!`, { x: 'X', y: 'Y', z: 'Z' })} + this.Row[${4 * i + 7}]!)`).join('\n')],
  ['thing.ts', '      Matrix3D.Transform_Vector(this.m_transform, vector, vector)\n      worldPos.x', "      Matrix3D.Transform_Ordered(this.m_transform, vector, vector, 'zyx', 'xzy', 'xyz')\n      worldPos.x"],
  ['matrix3d.ts', '  static Transform_Vector(', `  static Transform_Ordered(A: Matrix3D, v: Vector3, out: Vector3, ...orders: string[]): void {
    const r = A.Row, c = [v.X, v.Y, v.Z]
    const [x, y, z] = orders.map((o, i) => {
      const [p, q, s] = [...o].map(axis => fround(r[4 * i + 'xyz'.indexOf(axis)]! * c['xyz'.indexOf(axis)]!))
      return KEEP(fround(fround(fround(p! + q!) + s!) + r[4 * i + 3]!))
    })
    out.Set(x!, y!, z!)
  }
  static Transform_Vector(`],
  // Each says it of the next one that is still there.
  ['defaultproductionexitupdate.ts', 'Transform_Vector(transform, loc, loc)', "Transform_Ordered(transform, loc, loc, 'yzx', 'xyz', 'yzx')"],
  ['defaultproductionexitupdate.ts', 'Transform_Vector(transform, loc, loc)', "Transform_Ordered(transform, loc, loc, 'yzx', 'xzy', 'xyz')"],
  ['queueproductionexitupdate.ts', 'Transform_Vector(transform, loc, loc)', "Transform_Ordered(transform, loc, loc, 'yzx', 'xyz', 'xyz')"],
  ['supplycenterproductionexitupdate.ts', 'Transform_Vector(transform, loc, loc)', "Transform_Ordered(transform, loc, loc, 'yzx', 'xyz', 'yzx')"],
  ['supplycenterproductionexitupdate.ts', 'Transform_Vector(transform, p, p)', "Transform_Ordered(transform, p, p, 'xzy', 'xzy', 'xyz')"],
  ['supplycenterproductionexitupdate.ts', 'Transform_Vector(transform, p, p)', "Transform_Ordered(transform, p, p, 'yzx', 'xzy', 'xyz')"],

  // Lengths whose parts lie in registers.
  ['vector3.ts', '  Normalize(): void {', `  Length2InOrder(): number { return KEEP(fround(fround(fround(this.X * this.X) + fround(this.Y * this.Y)) + fround(this.Z * this.Z))) }
  NormalizeInOrder(): void {
    const len2 = this.Length2InOrder()
    if (len2 === 0) return
    const oolen = WWMath.Inv_Sqrt(len2)
    this.Set(fround(this.X * oolen), fround(this.Y * oolen), fround(this.Z * oolen))
  }
  Normalize(): void {`],
  ['basetype.ts', '  normalize(): void {\n    const len = this.length()\n    if (len !== 0) {\n      this.x = fround(this.x / len)\n      this.y = fround(this.y / len)\n      this.z', `  lengthInOrder(): Real { return fround(Math.sqrt(KEEP(fround(fround(fround(this.x * this.x) + fround(this.y * this.y)) + fround(this.z * this.z))))) }
  normalizeInOrder(): void {
    const len = this.lengthInOrder()
    if (len !== 0) this.set_Real_Real_Real(fround(this.x / len), fround(this.y / len), fround(this.z / len))
  }
  normalize(): void {
    const len = this.length()
    if (len !== 0) {
      this.x = fround(this.x / len)
      this.y = fround(this.y / len)
      this.z`],
  ['object.ts', 'in_.m_shockWaveVector.length()', 'in_.m_shockWaveVector.lengthInOrder()'],
  ['object.ts', 'shockWaveForce.normalize()', 'shockWaveForce.normalizeInOrder()'],
  ['toppleupdate.ts', 'this.m_toppleDirection.normalize()', 'this.m_toppleDirection.normalizeInOrder()'],
  ['scriptengine.ts', 'direction.normalize()', 'direction.normalizeInOrder()'],
  ['tensileformationupdate.ts', 'this.m_inertia.length()', 'this.m_inertia.lengthInOrder()'],
  ['locomotor.ts', /(vecToGoal|curVel)\.Length2\(\)/g, '$1.Length2InOrder()'],
  ['locomotor.ts', /goalDir\.Normalize\(\)(\n +foundSolution)/, 'goalDir.NormalizeInOrder()$1'],
  ['locomotor.ts', /(goalDir\.set\(vecToGoal\)\n +)goalDir\.Normalize\(\)/, '$1goalDir.NormalizeInOrder()'],
  ['missileaiupdate.ts', /(dir\.Z = .*\n +)dir\.Normalize\(\)/, '$1dir.NormalizeInOrder()'],
  ['locomotor.ts', 'dist = WWMath.Sqrt(sum3(dx, dx, dy, dy, dz, dz))', 'dist = WWMath.Sqrt(KEEP(sum3(dz, dz, dx, dx, dy, dy)))'],
  ['terrainlogic.ts', /(Coord3D\.crossProduct\(z, x, y\)\n)  y\.normalize\(\)/, `$1  const length = fround(Math.sqrt(KEEP(fround(fround(fround(y.x * y.x) + fround(y.y * y.y)) + fround(y.z * y.z)))))
  if (length !== 0) y.set_Real_Real_Real(fround(y.x / length), fround(y.y / length), fround(y.z / length))`],
  ['quat.ts', /(export function Fast_Slerp[\s\S]*?let cos_t = )sum4\(.*\)/, '$1KEEP(sum4(p.X, q.X, p.Z, q.Z, p.Y, q.Y, p.W, q.W))'],
  ['quat.ts', /(export function Slerp\([\s\S]*?let cos_t = )sum4\(.*\)/, '$1KEEP(sum4(p.W, q.W, p.Z, q.Z, p.Y, q.Y, p.X, q.X))'],

  // Direct3D's helpers run as SSE: (x + y) + (z + w).
  ['beziersegment.ts', /  out\.(\w) = sum4\(x, (m\.at\(0, \d\)), y, (m\.at\(1, \d\)), z, (m\.at\(2, \d\)), w, (m\.at\(3, \d\))\)/g, '  out.$1 = KEEP(fround(fround(fround(x * $2) + fround(y * $3)) + fround(fround(z * $4) + fround(w * $5))))'],
  ['beziersegment.ts', 'sum4(a.X, b.X, a.Y, b.Y, a.Z, b.Z, a.W, b.W)', 'KEEP(sum4(a.W, b.W, a.Z, b.Z, a.Y, b.Y, a.X, b.X))'],
  ['bezfwditerator.ts', 'sum2(fround(6 * a), d3, fround(2 * b), d2)', 'fround(fround(fround(a * d3) * 6) + fround(fround(b * d2) * 2))'],
]
