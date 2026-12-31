/** The finder of wrong roundings is itself asked: a right translation of a C++ file made up for this gives nothing, and each planted fault is found where it stands. */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

const CPP = `
typedef float Real; typedef int Int; typedef unsigned int UnsignedInt; typedef unsigned char UnsignedByte;
float gm_sinf(float); double gm_sin(double); float gm_floorf(float); float gm_sqrtf(float); double gm_sqrt(double);
inline float Sqrt(float x) { return gm_sqrtf(x); }
inline double Sqrt(double x) { return gm_sqrt(x); }
#define SLACK 0.35f
#define TILT 0.4
#define SQUARE(x) ((x) * (x))
#define TO_INT(x) ((Int)(x))
#define TO_INT_FLOOR(x) ((Int)gm_floorf(x))
template <class T> inline T half(T x) { return x / 2; }
struct Kite {
  Real m_pull, m_height; Int m_knots; UnsignedInt m_since; UnsignedByte m_hue; UnsignedInt m_tail : 5;
  Kite() : m_pull(0.1f), m_height(2.0f), m_knots(3), m_since(0), m_hue(7) { }
  Real glide(Real wind, Real drag, Real gust);
  void reel(Real rope);
  Int knots(Int rows);
  UnsignedInt waited(UnsignedInt now) const { return now - m_since; }
  void paint(Int shade) { m_hue = shade * 3; }
  Real reach(Real a, Real b) const;
  Real swing(Real a, Real pace = 0.05f) { m_tail = TO_INT(a * pace); return gm_sin(a) + half(a); }
  UnsignedInt mix(UnsignedInt seed, Int salt) { m_hue = salt + 1; return (seed ^ (seed >> 7)) + (salt >> 3); }
  Real lean() const { return TILT; }
  Real drift(Real a) const { double far = a * 0.2 + m_height; return far; }
};
Real Kite::glide(Real wind, Real drag, Real gust) {
  Real lift = wind * m_pull + drag * gust;
  Real sum = lift + wind + gust;
  Real sink = sum * 0.7 - drag * 0.1;
  if (sink < SLACK) sink = -sink;
  return sink / (lift + 1.5f);
}
void Kite::reel(Real rope) {
  m_height -= rope * gm_sinf(m_pull);
  m_pull *= 0.9f;
}
Int Kite::knots(Int rows) {
  Int turn = rows / 2 + m_knots * rows;
  return turn + (Int)(m_height * 10.0f);
}
Real Kite::reach(Real a, Real b) const {
  Real flat = Sqrt(SQUARE(a) + b * b);
  return Sqrt(flat * 0.3 + a) + flat;
}
`

const RIGHT = `
import { fround, gm_sin, gm_sinf, Sqrt, Sqrt_double, SLACK, TILT, TO_INT, TO_INT_FLOOR } from '../help.ts'
export const half = (x: number): number => fround(x / 2)
export class Kite {
  m_pull = fround(0.1)
  m_height = 2
  m_knots = 3
  m_since = 0
  m_hue = 7
  m_tail = 0
  glide(wind: number, drag: number, gust: number): number {
    const lift = fround(fround(wind * this.m_pull) + fround(drag * gust))
    const sum = fround(fround(lift + wind) + gust)
    let sink = fround(sum * 0.7 - drag * 0.1)
    if (sink < SLACK) sink = -sink
    return fround(sink / fround(lift + 1.5))
  }
  reel(rope: number): void {
    this.m_height = fround(this.m_height - fround(rope * gm_sinf(this.m_pull)))
    this.m_pull = fround(this.m_pull * fround(0.9))
  }
  knots(rows: number): number {
    const turn = (((rows / 2) | 0) + Math.imul(this.m_knots, rows)) | 0
    return (turn + (fround(this.m_height * 10) | 0)) | 0
  }
  waited(now: number): number { return (now - this.m_since) >>> 0 }
  paint(shade: number): void { this.m_hue = Math.imul(shade, 3) & 0xff }
  swing(a: number, pace = fround(0.05)): number {
    this.m_tail = TO_INT(fround(a * pace)) & 31
    return fround(gm_sin(a) + half(a))
  }
  mix(seed: number, salt: number): number {
    this.m_hue = (salt + 1) & 0xff
    return ((seed ^ (seed >>> 7)) + (salt >> 3)) >>> 0
  }
  lean(): number { return fround(TILT) }
  drift(a: number): number {
    const far = a * 0.2 + this.m_height
    return fround(far)
  }
  reach(a: number, b: number): number {
    const flat = Sqrt(fround(fround(a * a) + fround(b * b)))
    return fround(Sqrt_double(flat * 0.3 + a) + flat)
  }
}
`

const HELP = `
export const fround = Math.fround
export const SLACK = fround(0.35)
export const TILT = 0.4
export declare function gm_sinf(x: number): number
export declare function gm_sin(x: number): number
export const TO_INT = (x: number): number => x | 0
export const TO_INT_FLOOR = (x: number): number => Math.floor(x) | 0
export declare function gm_sqrt(x: number): number
export function Sqrt(x: number): number { return fround(Math.sqrt(x)) }
export function Sqrt_double(x: number): number { return Math.sqrt(x) }
`

/** What is planted, the right text, the wrong one, and what has to be said about it. */
const FAULTS: [string, string, string, RegExp][] = [
  ['a product that is not rounded', 'fround(wind * this.m_pull)', 'wind * this.m_pull', /wind \* this\.m_pull  is not rounded to float/],
  ['a sum that is not rounded', 'fround(fround(lift + wind) + gust)', 'fround(lift + wind + gust)', /lift \+ wind  is not rounded to float/],
  ['a product in double that is rounded', 'fround(sum * 0.7 - drag * 0.1)', 'fround(fround(sum * 0.7) - drag * 0.1)', /sum \* 0\.7  is rounded to float, but a double/],
  ['a result in double that is stored in a float', 'fround(sum * 0.7 - drag * 0.1)', 'sum * 0.7 - drag * 0.1', /is not rounded to float/],
  ['a variable in double that is handed over as a float', 'fround(far)', 'far', /far  is not rounded to float/],
  ['the number of a float that is not rounded', 'fround(0.9)', '0.9', /0\.9  is not rounded, but the number is a float/],
  ['the number of a double that is rounded', 'drag * 0.1', 'drag * fround(0.1)', /0\.1  is rounded, but the number is a double/],
  ['the first value of a field', 'm_pull = fround(0.1)', 'm_pull = 0.1', /0\.1  is not rounded, but the number is a float/],
  ['an assignment that calculates', 'this.m_pull = fround(this.m_pull * fround(0.9))', 'this.m_pull *= fround(0.9)', /m_pull \*= fround\(0\.9\)  is not rounded to float/],
  ['a return that is not rounded', 'return fround(sink / fround(lift + 1.5))', 'return sink / fround(lift + 1.5)', /is not rounded to float/],
  ['a division of integers', '((rows / 2) | 0)', '(rows / 2)', /rows \/ 2  is a division of integers, and is not cut off/],
  ['a float that is not cut to an integer', '(fround(this.m_height * 10) | 0)', 'fround(this.m_height * 10)', /is not cut to int/],
  ['an unsigned difference', '(now - this.m_since) >>> 0', 'now - this.m_since', /is unsigned: a result below 0 is not brought to 32 bits/],
  ['the wrong sign', '(now - this.m_since) >>> 0', '(now - this.m_since) | 0', /is int, but unsigned int in the C\+\+/],
  ['the width of a byte', 'Math.imul(shade, 3) & 0xff', 'Math.imul(shade, 3)', /is int, but unsigned char in the C\+\+/],
  ['a product of integers beyond 32 bits', 'Math.imul(this.m_knots, rows)', 'this.m_knots * rows', /is not brought to 32 bits \(beyond them\)/],
  ['another grouping', 'fround(fround(lift + wind) + gust)', 'fround(lift + fround(wind + gust))', /is grouped differently/],
  ['operands that are exchanged', 'fround(this.m_height - fround(rope * gm_sinf(this.m_pull)))', 'fround(fround(rope * gm_sinf(this.m_pull)) - this.m_height)', /has its operands exchanged/],
  ['the function for float in place of the one for double', 'Sqrt_double(flat', 'Sqrt(flat', /is rounded to float, but a double/],
  ["JavaScript's own sine", 'gm_sinf(this.m_pull)', 'fround(Math.sin(this.m_pull))', /is JavaScript's own sin/],
  ['the default value of a parameter', 'pace = fround(0.05)', 'pace = 0.05', /0\.05  is not rounded, but the number is a float/],
  ["JavaScript's own number", 'a * pace', 'a * Math.PI', /Math\.PI  is a double, and the C\+\+ has no such number/],
  ['a macro in double that is stored in a float', 'fround(TILT)', 'TILT', /TILT  is not rounded to float/],
  ['the macro with a longer name', 'TO_INT(fround', 'TO_INT_FLOOR(fround', /has floor where the C\+\+ has none/],
  ['the width of a bit field', ' & 31', '', /is not cut to the 5 bits of its field/],
  ['the sine for float in place of the one for double', 'fround(gm_sin(a) +', 'fround(gm_sinf(a) +', /is the sin for float, but the C\+\+ has the one for double/],
  ['a template that is not rounded', 'fround(x / 2)', 'x / 2', /x \/ 2  is not rounded to float/],
  ['a sum that is not cut to a byte', '(salt + 1) & 0xff', 'salt + 1', /salt \+ 1  is not cut to unsigned char/],
  ['a shift that fills with zeros', 'salt >> 3', 'salt >>> 3', /shifts in zeros, but the sign in the C\+\+/],
  ['a shift that fills with the sign', 'seed >>> 7', 'seed >> 7', /shifts in the sign, but zeros in the C\+\+/],
  ['an operation that is left out', 'fround(lift + 1.5)', 'lift', /near here \+ is missing/],
]

test('finds every wrong rounding that is planted, and none in a right translation', { skip: process.platform === 'win32' ? 'it reads a build on Linux' : spawnSync('clang++', ['--version']).status !== 0 && 'needs clang++' }, () => {
  const folder = mkdtempSync(join(tmpdir(), 'kite-'))
  try {
    writeFileSync(join(folder, 'Kite.cpp'), CPP)
    writeFileSync(join(folder, 'help.ts'), HELP)
    mkdirSync(join(folder, 'build'))
    writeFileSync(join(folder, 'build/CMakeCache.txt'), 'CMAKE_CACHEFILE_DIR:INTERNAL=/elsewhere/build\nCMAKE_HOME_DIRECTORY:INTERNAL=/elsewhere\n')
    writeFileSync(join(folder, 'build/compile_commands.json'), JSON.stringify([{ command: 'c++ -std=c++20 -o Kite.o -c /elsewhere/Kite.cpp', file: '/elsewhere/Kite.cpp' }]))
    const texts = [RIGHT, ...FAULTS.map(([what, right, wrong]) => {
      assert.equal(RIGHT.split(right).length, 2, `${what}: the text to change stands there once`)
      return RIGHT.replace(right, wrong)
    })]
    const files = texts.map((text, i) => {
      mkdirSync(join(folder, `${i}`))
      writeFileSync(join(folder, `${i}/kite.ts`), text)
      return `${i}/kite.ts`
    })
    const { stdout, stderr } = spawnSync(process.execPath, [join(import.meta.dirname, '../tools/rounding.ts'), '.', ...files], { cwd: folder, encoding: 'utf8' })
    const lines = (i: number): string[] => stdout.split('\n').filter(l => l.startsWith(`${i}/kite.ts:`))
    assert.deepEqual(lines(0), [], stderr)
    for (const [i, [what, , , said]] of FAULTS.entries()) assert.match(lines(i + 1).join('\n'), said, what)
    assert.match(stdout, /^384 functions and constants/m)
  } finally {
    rmSync(folder, { recursive: true })
  }
})
