/**
 * Where the program that was sold calculates otherwise than judge/retail/arithmetic.ts can say in general: the file of the engine, what stands there, and what has to. Found in the machine code of TheSuperHackers' build for Visual C++ 6,
 * which tools/original/visualc plays. KEEP(...) says that the order of operations inside is right already.
 */

/** Three numbers that are added in the order of `o`, as in 'zyx', each the product of a number of a row and one of a vector. */
const row = (o: string, r: (axis: number) => string, v: Record<string, string>): string => {
  const [a, b, c] = [...o].map(axis => `fround(${r('xyz'.indexOf(axis))} * ${v[axis]})`)
  return `KEEP(fround(fround(${a} + ${b}) + ${c}))`
}
/** A matrix of ones, zeros and a place, turned before it: its first row behind the cosine, and the two others. */
const turned = (b: string, c: string, second: string, third: string): string =>
  `{ const s = fround(Math.sin($2)), c = Math.cos($2); $1.Set(c, ${b}, ${c}, $1.Get_X_Translation(), ${second}, $1.Get_Y_Translation(), ${third}, $1.Get_Z_Translation()) }`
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
  // Wheels and climbers: the difference is made before the angle is rounded. Legs round it first.
  ['locomotor.ts', /let desiredAngle = WWMath\.Atan2(\(.*\))(\n +let relAngle = stdAngleDiff\(desiredAngle, angle\)\n)/g, 'let desiredAngle = Math.atan2$1$2    desiredAngle = fround(desiredAngle)\n'],
  ['weapon.ts', /const angle = WWMath\.Atan2\(dir\.y, dir\.x\)/g, 'const angle = Math.atan2(dir.y, dir.x)'],
  ['locomotor.ts', 'obj.getOrientation() : WWMath.Atan2(dy, dx)', 'obj.getOrientation() : Math.atan2(dy, dx)'],
  ['physicsupdate.ts', 'const pitchAngle = WWMath.Atan2(', 'const pitchAngle = Math.atan2('],
  ['physicsupdate.ts', 'fround(fround(PI / 2) - pitchAngle) : fround(-fround(PI / 2) + pitchAngle)', 'x87less(fround(PI / 2), pitchAngle) : x87less(pitchAngle, fround(PI / 2))'],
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
  ['terrainlogic.ts', /(obj!\.getGeometryInfo\(\)\.getMinorRadius\(\)\n\n +const c = Cos\(angle\)\n +)const s = Sin\(angle\)/, '$1const s = Math.sin(angle)'],
  ['weapon.ts', 'const angle = WWMath.Atan2(-dir.y, -dir.x)', 'const angle = Math.atan2(-dir.y, -dir.x)'],
  ['weapon.ts', 'damageVector) < Cos(allowedAngle)', 'damageVector) < Math.cos(allowedAngle)'],
  // The beam of the particle cannon: its sine and its angle stay on the stack, the cosine is stored.
  ['particleuplinkcannonupdate.ts', 'const height = WWMath.Sin(radians)', 'const height = Math.sin(radians)'],
  ['particleuplinkcannonupdate.ts', 'let angle = ACos(dotProduct)', 'let angle = (ACos)(dotProduct)'],
  ['particleuplinkcannonupdate.ts', 'mtx.Rotate_Z(-angle)', 'mtx.Rotate_Z_float_float(Math.sin(-angle), fround(Math.cos(-angle)))'],
  ['quat.ts', 'const theta = WWMath.Fast_Acos(cos_t)', 'const theta = Math.abs(cos_t) > fround(0.975) ? Math.atan2(fround(Math.sqrt(fround(fround(1 + cos_t) * fround(1 - cos_t)))), cos_t) : WWMath.Fast_Acos(cos_t)'],

  // Turning a matrix: its sine and its cosine are unrounded, but where the machine stores them.
  ['matrix3d.ts', /^  ((?:In_Place_Pre_)?Rotate_[XYZ])\(theta: number\): void \{ this\.(\w+)\(WWMath\.Sinf\(theta\), WWMath\.Cosf\(theta\)\) \}/gm, '  $1(theta: number): void { this.$2(Math.sin(theta), Math.cos(theta)) }'],
  ['matrix3.ts', 'sum2(c, tmp1, s, tmp2)', 'fround(x87turn(c, tmp1) + x87turn(s, tmp2))'],
  ['matrix3.ts', 'sum2(-s, tmp1, c, tmp2)', 'fround(x87turn(-s, tmp1) + x87turn(c, tmp2))'],
  ['matrix3d.ts', 'sum2(c, tmp1, -s, tmp2)', 'fround(x87turn(c, tmp1) + x87turn(-s, tmp2))'],
  ['matrix3d.ts', 'sum2(s, tmp1, c, tmp2)', 'fround(x87turn(s, tmp1) + x87turn(c, tmp2))'],
  ['helicopterslowdeathupdate.ts', /xfrm\.In_Place_Pre_Rotate_Z\((.*)\)/, 'xfrm.In_Place_Pre_Rotate_Z_float_float(fround(Math.sin($1)), fround(Math.cos($1)))'],
  ['floatupdate.ts', /mx\.Rotate_Z\((.*)\)/, 'mx.Rotate_Z_float_float(fround(Math.sin($1)), Math.cos($1))'],
  ['floatupdate.ts', /mx\.Rotate_([XY])\((.*)\)/g, 'mx.Rotate_$1_float_float(fround(Math.sin($2)), fround(Math.cos($2)))'],
  ['parachutecontain.ts', /mtx\.In_Place_Pre_Rotate_([XY])\((.*)\)/g, 'mtx.In_Place_Pre_Rotate_$1_float_float(Math.sin($2), fround(Math.cos($2)))'],
  ['structuretoppleupdate.ts', /xfrm\.In_Place_Pre_Rotate_([XYZ])\((.*)\)/g, 'xfrm.In_Place_Pre_Rotate_$1_float_float(Math.sin($2), fround(Math.cos($2)))'],
  // Of a matrix that has only been moved so far the compiler knows the ones and the zeros, and what it multiplies by zero is zero without a sign. So the cannon on an Overlord that drives on flat ground has a 0 where a turret that looks backwards would give it -0.
  ['weapon.ts', /(pitchAdjustment)\.In_Place_Pre_Rotate_Y\((.*)\)/, turned('0', 's + 0', '0, 1, 0', '0 - s, 0, c')],
  ['weapon.ts', /(turnAdjustment)\.In_Place_Pre_Rotate_Z\((.*)\)/, turned('0 - s', '0', 's + 0, c, 0', '0, 0, 1')],
  ['w3dmodeldraw.ts', /launchPos\.Pre_Rotate_([YZ])\((.*)\)/g, 'launchPos.Pre_Rotate_$1_float_float(Math.sin($2), fround(Math.cos($2)))'],
  ['object.ts', /(turnAdjustment)\.In_Place_Pre_Rotate_Z\((.*)\)/, turned('0 - s', '0', 's + 0, c, 0', '0, 0, 1')],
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

    this.Set_Vector3_float_float(axis, s, c)`, `    const c = Math.cos(angle), s = Math.sin(angle), { X, Y, Z } = axis, t = x87less(1, c)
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
        return inOrder ? KEEP(fround(fround(fround(Z * r) + fround(Y * q)) + fround(X * p))) : KEEP(fround(fround(fround(X * p) + fround(Z * r)) + fround(Y * q)))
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
  ['thing.ts', 'Matrix3D.Transform_Vector(this.m_transform, vector, vectorOut)', "Matrix3D.Transform_Ordered(this.m_transform, vector, vectorOut, 'zyx', 'zyx', 'zyx')"],
  // Each says it of the next one that is still there. getExitPosition and getNaturalRallyPoint are one function for the three kinds: the linker has put those that are alike together.
  ['defaultproductionexitupdate.ts', 'Transform_Vector(transform, loc, loc)', "Transform_Ordered(transform, loc, loc, 'yzx', 'xyz', 'yzx')"],
  ['defaultproductionexitupdate.ts', 'Transform_Vector(transform, loc, loc)', "Transform_Ordered(transform, loc, loc, 'yzx', 'xzy', 'xyz')"],
  ['defaultproductionexitupdate.ts', 'Transform_Vector(transform, p, p)', "Transform_Ordered(transform, p, p, 'yzx', 'xzy', 'xyz')"],
  ['queueproductionexitupdate.ts', 'Transform_Vector(transform, loc, loc)', "Transform_Ordered(transform, loc, loc, 'yzx', 'xyz', 'xyz')"],
  ['queueproductionexitupdate.ts', 'Transform_Vector(transform, loc, loc)', "Transform_Ordered(transform, loc, loc, 'yzx', 'xzy', 'xyz')"],
  ['queueproductionexitupdate.ts', 'Transform_Vector(transform, p, p)', "Transform_Ordered(transform, p, p, 'yzx', 'xzy', 'xyz')"],
  ['supplycenterproductionexitupdate.ts', 'Transform_Vector(transform, loc, loc)', "Transform_Ordered(transform, loc, loc, 'yzx', 'xyz', 'yzx')"],
  ['supplycenterproductionexitupdate.ts', 'Transform_Vector(transform, loc, loc)', "Transform_Ordered(transform, loc, loc, 'yzx', 'xzy', 'xyz')"],
  ['supplycenterproductionexitupdate.ts', 'Transform_Vector(transform, p, p)', "Transform_Ordered(transform, p, p, 'xzy', 'xzy', 'xyz')"],
  ['supplycenterproductionexitupdate.ts', 'Transform_Vector(transform, p, p)', "Transform_Ordered(transform, p, p, 'yzx', 'xzy', 'xyz')"],

  // The corners of a bridge, and with them its angle.
  ['w3dbridgebuffer.ts', 'Transform_Vector(mtx, vert, vert)', "Transform_Ordered(mtx, vert, vert, 'zyx', 'zxy', 'zyx')"],
  ['w3dbridgebuffer.ts', /fround\(fround\((vecNormal\.[XYZ]) \* y\) \* m_scale\)/g, 'KEEP(fround(fround($1 * y) * m_scale))'],

  // Sums and products that stay in the order of the source, or have another one.
  ['propagandatowerbehavior.ts', 'fround(fround(healthPercent / LOGICFRAMES_PER_SECOND) * body.getMaxHealth())', 'KEEP(fround(fround(body.getMaxHealth() * healthPercent) * fround(1 / LOGICFRAMES_PER_SECOND)))'],
  ['baseregenerateupdate.ts', /fround\(fround\(HEAL_RATE \* (fround\(body\.getMaxHealth\(\) \* .*?\))\) \/ LOGICFRAMES_PER_SECOND\)/, 'KEEP(fround($1 * fround(HEAL_RATE / LOGICFRAMES_PER_SECOND)))'],
  ['transportcontain.ts', 'fround(fround(fround(body.getMaxHealth() * moduleData.m_healthRegen) / 100) * SECONDS_PER_LOGICFRAME_REAL)', 'KEEP(fround(fround(fround(body.getMaxHealth() * moduleData.m_healthRegen) * SECONDS_PER_LOGICFRAME_REAL) * fround(0.01)))'],
  ['mobnexuscontain.ts', 'fround(fround(fround(body.getMaxHealth() * moduleData.m_healthRegen) / 100) * SECONDS_PER_LOGICFRAME_REAL)', 'KEEP(fround(fround(fround(body.getMaxHealth() * SECONDS_PER_LOGICFRAME_REAL) * moduleData.m_healthRegen) * fround(0.01)))'],
  ['beziersegment.ts', 'fround(fround(p0p1.length() + p1p2.length()) + p2p3.length())', 'KEEP(fround(fround(p0p1.length() + p1p2.length()) + p2p3.length()))'],
  ['aipathfind.ts', /toInt\(fround\(fround\((topLeft[XY]) \+ fround\(2 \* size\)\) \+ 2\)\)/g, 'toInt(KEEP(fround(fround(2 * fround(size + 1)) + $1)))'],
  ['scriptactions.ts', 'fround(origin.x + 2.25 * j * obj.getGeometryInfo().getMajorRadius())', 'KEEP(fround(fround(fround(obj.getGeometryInfo().getMajorRadius() * j) * 2.25) + origin.x))'],
  ['scriptactions.ts', 'fround(fround(percentage / 100) * objList.length)', 'KEEP(fround(fround(objList.length * percentage) * fround(0.01)))'],
  // The neutron missile turns with its own copy of the matrix around an axis, and its vectors are normalized by a call.
  ['neutronmissileupdate.ts', 'otherDir.Normalize()', 'otherDir.NormalizeInOrder()'],
  ['neutronmissileupdate.ts', 'Vector3.Dot_Product(objDir, otherDir)', 'KEEP(fround(fround(fround(objDir.X * otherDir.X) + fround(objDir.Z * otherDir.Z)) + fround(objDir.Y * otherDir.Y)))'],
  ['neutronmissileupdate.ts', 'Vector3.Normalized_Cross_Product(objDir, otherDir, objCrossOther)', 'Vector3.Cross_Product(objDir, otherDir, objCrossOther)\n    objCrossOther.NormalizeInOrder()'],
  ['neutronmissileupdate.ts', 'rotMtx.Set_Vector3_float(objCrossOther, angle)', `rotMtx.Set_Vector3_float(objCrossOther, angle)
    const xy = KEEP(fround(fround(objCrossOther.Y * objCrossOther.X) * x87less(1, Math.cos(angle)))), zs = fround(objCrossOther.Z * Math.sin(angle))
    rotMtx.Row[1] = fround(xy - zs)
    rotMtx.Row[4] = fround(zs + xy)`],
  ['aigroup.ts', /fround\(fround\(offset \* (\w+Delta)\) \* (\w+)\.([xy])\)/g, 'KEEP(fround(fround(offset * $1) * $2.$3))'],
  ['aigroup.ts', /fround\(fround\(factor \* offset\) \* endVector\.([xy])\)/g, 'KEEP(fround(fround(factor * offset) * endVector.$1))'],
  ['aigroup.ts', /fround\(fround\(delta \* PATHFIND_CELL_SIZE_F\) \* endVector\.([xy])\)/g, 'KEEP(fround(fround(delta * endVector.$1) * PATHFIND_CELL_SIZE_F))'],
  ['aipathfind.ts', 'fround(fround(cost * fround(cost * COST_TO_DISTANCE_FACTOR_SQR)) * pathCostMultiplier)', 'KEEP(fround(fround(fround(cost * COST_TO_DISTANCE_FACTOR_SQR) * cost) * pathCostMultiplier))'],
  ['geometry.ts', 'fround(fround(geomCenter.y + eyc) + exs)', 'KEEP(fround(fround(geomCenter.y + exs) + eyc))'],
  ['geometry.ts', 'fround(fround(geomCenter.x + exc) + eys)', 'KEEP(fround(fround(geomCenter.x + eys) + exc))'],
  ['physicsupdate.ts', 'fround(fround(-mag * this.getMass()) * stiffness)', 'KEEP(fround(fround(-mag * this.getMass()) * stiffness))'],
  ['flightdeckbehavior.ts', /fround\(fround\((rr\.\w+\.z) \+ d\.m_approachHeight\) \+ d\.m_landingDeckHeightOffset\)/g, 'KEEP(fround(fround($1 + d.m_approachHeight) + d.m_landingDeckHeightOffset))'],
  ['railroadguideaiupdate.ts', 'fround(fround(deviationCOG * fround(-0.06)) * this.m_pullInfo.speed)', 'KEEP(fround(fround(deviationCOG * this.m_pullInfo.speed) * fround(-0.06)))'],
  ['structuretoppleupdate.ts', /fround\(fround\((building\.getPosition\(\)!\.[xy]) \+ (\w+)\) \+ fround\((\w+) \* (\w+)\(toppleAngle\)\)\)/g, 'KEEP(fround(fround(fround(Math.$4(toppleAngle) * $3) + $1) + $2))'],
  ['structuretoppleupdate.ts', /Math\.(Sin|Cos)\(/g, '$1('],
  ['terrainlogic.ts', /(const bottomRight = .*|const topRight = .*)fround\(fround\(pos\.x \+ xc\) \+ ys\)/, '$1KEEP(fround(fround(pos.x + ys) + xc))'],
  ['thingtemplate.ts', 'fround(fround(this.getBuildCost() * factionModifier) * player.getHandicap()!.getHandicap(Handicap_HandicapType.BUILDCOST, this))', 'KEEP(fround(fround(this.getBuildCost() * player.getHandicap()!.getHandicap(Handicap_HandicapType.BUILDCOST, this)) * factionModifier))'],
  ['weapon.ts', 'Sqrt(sum3(vx, vx, vy, vy, vz, vz))', 'Sqrt(KEEP(sum3(vx, vx, vy, vy, vz, vz)))'],
  ['neutronmissileupdate.ts', 'const vel = this.m_vel.length()', 'const vel = fround(Math.sqrt(KEEP(fround(fround(sqr(this.m_vel.x) + sqr(this.m_vel.z)) + sqr(this.m_vel.y)))))'],

  // The seconds of a timer: first by the frames of a millisecond, then by 1000.
  ['scriptengine.ts', /ConvertDurationFromMsecsToFrames\(fround\(value \* 1000\)\)/g, 'KEEP(fround(ConvertDurationFromMsecsToFrames(value) * 1000))'],

  // Not arithmetic: when the game has been lost or won for the one who sits there, the program that was sold lets no script go on, also those of the computers. Ours does in a game over a network.
  ['scriptengine.ts', 'if (this.m_endGameTimer >= 0 && doScriptsWait())', 'if (this.m_endGameTimer >= 0)'],

  // The train's own angle stays on the stack, as does that of many others: the difference is rounded once.
  ['gamecommon.ts', 'normalizeAngle(Math.fround(a1 - a2))', 'normalizeAngle(x87less(a1, a2))'],
  ['railroadguideaiupdate.ts', 'stdAngleDiff(desiredAngle, obj.getTransformMatrix()!.Get_Z_Rotation())', 'stdAngleDiff(desiredAngle, Math.atan2(obj.getTransformMatrix()!.Row[4]!, obj.getTransformMatrix()!.Row[0]!))'],

  // A formation of planes: dx * c + dx is dx * (c + 1).
  ['objectcreationlist.ts', /= fround\(fround\(fround\(dx \* c\) \+ fround\(dy \* -s\)\) \+ dx\)/g, '= KEEP(fround(fround(fround(c + 1) * dx) - fround(s * dy)))'],
  ['objectcreationlist.ts', /= fround\(fround\(fround\(dx \* s\) \+ fround\(dy \* c\)\) \+ dy\)/g, '= KEEP(fround(fround(fround(c + 1) * dy) + fround(s * dx)))'],

  // The fourth corner of a box, and the height and direction of a collision.
  ['partitionmanager.ts', 'fround(fround(a.position.x + exc) + eys)', 'KEEP(fround(fround(a.position.x + eys) + exc))'],
  ['partitionmanager.ts', 'fround(fround(a.position.z + b.position.z) + b.geom.getMaxHeightAbovePosition())', 'KEEP(fround(fround(b.geom.getMaxHeightAbovePosition() + a.position.z) + b.position.z))'],
  ['partitionmanager.ts', /(calcSqrDist_3D\(diff\)[\s\S]*?cinfo\.normal\.)normalize\(\)/, '$1normalizeInOrder()'],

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
  ['geometry.ts', 'WWMath.Sqrt_double(fround(sqr(this.m_majorRadius) + sqr(this.m_minorRadius)) + sqr_double(this.m_height * 0.5))', 'Math.sqrt(KEEP(fround(fround(sqr(this.m_majorRadius) + sqr(this.m_minorRadius)) + sqr(fround(this.m_height * 0.5)))))'],
  ['plane.ts', /(Points are not colinear.*\n +)this\.N\.Normalize\(\)/, '$1this.N.NormalizeInOrder()'],
  ['turretai.ts', 'const dist = v.length()', 'const dist = v.lengthInOrder()'],
  ['particleuplinkcannonupdate.ts', 'const distance = vector.length()', 'const distance = vector.lengthInOrder()'],
  ['particleuplinkcannonupdate.ts', 'vector.normalize()\n          vector.scale(speed)', 'vector.normalizeInOrder()\n          vector.scale(speed)'],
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
  // A building that lies flat is turned into the direction of its fall: the arc cosine stays on the stack.
  ['structuretoppleupdate.ts', /const toppleAngle = this\.m_toppleDirection\.toAngle\(\)(\n\n +const xfrm)/, `const { x, y } = this.m_toppleDirection, c = Math.max(-1, Math.min(1, fround(x / this.m_toppleDirection.length()))), toppleAngle = y < 0 ? -acos(c) : acos(c)$1`],
  ['structuretoppleupdate.ts', 'const fround = Math.fround\n', "import { acos } from './x87.ts'\nconst fround = Math.fround\n"],
  // A sphere that touches a box from above or below with its last bit has the root of something below 0 for a radius, NaN. For the machine no number is greater than that, so each corner lies within.
  ['partitionmanager.ts', 'if (ptx_new <= major && pty_new <= minor) {', 'if (!(ptx_new > major || pty_new > minor)) {'],

  // Who carries somebody is a pointer: to a place in the memory for objects, whoever lies there. judge/retail/pool.ts
  ['object.ts', 'const fround = Math.fround\n', "import { givePlaceBack, type Place, takePlace } from './pool.ts'\nconst fround = Math.fround\n"],
  ['object.ts', '  m_containedBy: Object | null = null\n', `  m_place: Place = takePlace(this)
  m_containedIn: Place | null = null
  get m_containedBy(): Object | null { return (this.m_containedIn?.holds ?? null) as Object | null }
  set m_containedBy(it: Object | null) { this.m_containedIn = it ? it.m_place : null }
`],
  ['object.ts', 'friend_deleteInstance(): void { this.destroy() }', 'friend_deleteInstance(): void { this.destroy(); givePlaceBack(this.m_place) }'],
]
