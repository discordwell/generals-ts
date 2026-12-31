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

// Translated to TypeScript and changed: RandomValue.cpp and RandomValue.h, LogicRandomValue.h, ClientRandomValue.h, AudioRandomValue.h.

import { CRC } from './crc.ts'

const fround = Math.fround

/** powf(2, 8 * sizeof(UnsignedInt)) is 4294967296. As a float that less 1 is the same again, so this is exactly 2 to the power of -32. */
const theMultFactor = fround(1 / fround(4294967296 - 1))

export const RandomValue = {
  // Initial seed values.
  theGameClientSeed: Uint32Array.of(0xf22d0e56, 0x883126e9, 0xc624dd2f, 0x702c49c, 0x9e353f7d, 0x6fdf3b64),
  theGameAudioSeed: Uint32Array.of(0xf22d0e56, 0x883126e9, 0xc624dd2f, 0x702c49c, 0x9e353f7d, 0x6fdf3b64),
  theGameLogicBaseSeed: 0,
  theGameLogicSeed: Uint32Array.of(0xf22d0e56, 0x883126e9, 0xc624dd2f, 0x702c49c, 0x9e353f7d, 0x6fdf3b64),
  /** How many numbers the logic's generator has given since the program began. tools/original/judge.patch counts the same in the reference. */
  TheJudgeLogicDraws: 0,
  /** The same for the client's generator, which the simulation asks here and there. */
  TheJudgeClientDraws: 0,
  /** For the judge: hears of each number that the two generators give. */
  TheJudgeDrawLog: null as ((kind: 'i32' | 'f32' | 'client-i32' | 'client-f32', lo: number, hi: number, value: number) => void) | null,
}

/**
 * Add with carry, five times. The C++ has a macro for it, ADC(SUM, A, B, C): SUM = A + B + C; C = SUM < A || SUM < B.
 * From the second time on SUM and A are the same variable, so only B is compared.
 */
function randomValue(seed: Uint32Array): number {
  let ax: number
  let c = 0

  ax = (seed[5]! + seed[4]! + c) >>> 0
  c = ax < seed[5]! || ax < seed[4]! ? 1 : 0
  seed[4] = ax

  ax = (ax + seed[3]! + c) >>> 0
  c = ax < seed[3]! ? 1 : 0
  seed[3] = ax

  ax = (ax + seed[2]! + c) >>> 0
  c = ax < seed[2]! ? 1 : 0
  seed[2] = ax

  ax = (ax + seed[1]! + c) >>> 0
  c = ax < seed[1]! ? 1 : 0
  seed[1] = ax

  ax = (ax + seed[0]! + c) >>> 0
  seed[0] = ax

  // Increment seed array, bubbling up the carries. `++seed[5]` gives 4294967296 where the C++ gives 0, so the element is read again.
  seed[5]!++
  if (!seed[5]) {
    seed[4]!++
    if (!seed[4]) {
      seed[3]!++
      if (!seed[3]) {
        seed[2]!++
        if (!seed[2]) {
          seed[1]!++
          if (!seed[1]) {
            seed[0]!++
            ax = (ax + 1) >>> 0
          }
        }
      }
    }
  }
  return ax
}

/** An element of the array keeps the lower 32 bits, and the sums stay far below 2 to the power of 53. */
function seedRandom(SEED: number, seed: Uint32Array): void {
  let ax = SEED
  ax += 0xf22d0e56
  seed[0] = ax
  ax += 0x883126e9 - 0xf22d0e56
  seed[1] = ax
  ax += 0xc624dd2f - 0x883126e9
  seed[2] = ax
  ax += 0x0702c49c - 0xc624dd2f
  seed[3] = ax
  ax += 0x9e353f7d - 0x0702c49c
  seed[4] = ax
  ax += 0x6fdf3b64 - 0x9e353f7d
  seed[5] = ax
}

//
// It is necessary to separate the GameClient and GameLogic usage of random
// values to ensure that the GameLogic remains deterministic, regardless
// of the effects displayed on the GameClient.
//

/** Get the seed (used for replays) */
export function GetGameLogicRandomSeed(): number {
  return RandomValue.theGameLogicBaseSeed
}

/** Get the seed (used for CRCs) */
export function GetGameLogicRandomSeedCRC(): number {
  const c = new CRC()
  c.computeCRC(new Uint8Array(RandomValue.theGameLogicSeed.buffer), 6 * 4)
  return c.get()
}

/**
 * The C++ has a second one, InitRandom(void), called once when the program starts: this one with time(NULL) as the seed.
 * The engine reads no clock, so whoever starts it hands the seconds in.
 */
export function InitRandom(seed: number): void {
  seedRandom(seed, RandomValue.theGameAudioSeed)
  seedRandom(seed, RandomValue.theGameClientSeed)
  seedRandom(seed, RandomValue.theGameLogicSeed)
  RandomValue.theGameLogicBaseSeed = seed >>> 0
}

/** Set the GameLogic seed to a known value at game start */
export function InitGameLogicRandom(seed: number): void {
  seedRandom(seed, RandomValue.theGameLogicSeed)
  RandomValue.theGameLogicBaseSeed = seed >>> 0
}

// The C++ calls these six through macros that add the file and the line for a log: GameLogicRandomValue(lo, hi) and so on.
export {
  GetGameLogicRandomValue as GameLogicRandomValue,
  GetGameClientRandomValue as GameClientRandomValue,
  GetGameAudioRandomValue as GameAudioRandomValue,
  GetGameLogicRandomValueReal as GameLogicRandomValueReal,
  GetGameClientRandomValueReal as GameClientRandomValueReal,
  GetGameAudioRandomValueReal as GameAudioRandomValueReal,
}

// Integer random values. `lo` and `hi` are Int: with bounds the wrong way round, delta is a large number and the result can be any.

export function GetGameLogicRandomValue(lo: number, hi: number): number {
  const delta = (hi - lo + 1) >>> 0
  if (delta === 0) return hi
  RandomValue.TheJudgeLogicDraws++
  const rval = ((randomValue(RandomValue.theGameLogicSeed) % delta) + lo) | 0
  RandomValue.TheJudgeDrawLog?.('i32', lo, hi, rval)
  return rval
}

export function GetGameClientRandomValue(lo: number, hi: number): number {
  const delta = (hi - lo + 1) >>> 0
  if (delta === 0) return hi
  RandomValue.TheJudgeClientDraws++
  const rval = ((randomValue(RandomValue.theGameClientSeed) % delta) + lo) | 0
  RandomValue.TheJudgeDrawLog?.('client-i32', lo, hi, rval)
  return rval
}

export function GetGameAudioRandomValue(lo: number, hi: number): number {
  const delta = (hi - lo + 1) >>> 0
  if (delta === 0) return hi
  return ((randomValue(RandomValue.theGameAudioSeed) % delta) + lo) | 0
}

// Real valued random values. `lo` and `hi` are Real, so what is a double is rounded by the caller.

export function GetGameLogicRandomValueReal(lo: number, hi: number): number {
  const delta = fround(hi - lo)
  if (delta <= 0) return hi
  RandomValue.TheJudgeLogicDraws++
  const rval = fround(fround(fround(fround(randomValue(RandomValue.theGameLogicSeed)) * theMultFactor) * delta) + lo)
  RandomValue.TheJudgeDrawLog?.('f32', lo, hi, rval)
  return rval
}

export function GetGameClientRandomValueReal(lo: number, hi: number): number {
  const delta = fround(hi - lo)
  if (delta <= 0) return hi
  RandomValue.TheJudgeClientDraws++
  const rval = fround(fround(fround(fround(randomValue(RandomValue.theGameClientSeed)) * theMultFactor) * delta) + lo)
  RandomValue.TheJudgeDrawLog?.('client-f32', lo, hi, rval)
  return rval
}

export function GetGameAudioRandomValueReal(lo: number, hi: number): number {
  const delta = fround(hi - lo)
  if (delta <= 0) return hi
  return fround(fround(fround(fround(randomValue(RandomValue.theGameAudioSeed)) * theMultFactor) * delta) + lo)
}

/**
 * CONSTANT represents a single, constant, value.
 * UNIFORM represents a uniform distribution of random values.
 * GAUSSIAN represents a normally distributed set of random values.
 * TRIANGULAR represents a distribution of random values in the shape
 *		of a triangle, with the peak probability midway between low and high.
 * LOW_BIAS represents a distribution of random values with
 *		maximum probability at low, and zero probability at high.
 * HIGH_BIAS represents a distribution of random values with
 *		zero probability at low, and maximum probability at high.
 *
 * Each of the two classes below has this enum inside, and is asked for it as in the C++: GameClientRandomVariable.DistributionType.UNIFORM.
 */
const DistributionType = { CONSTANT: 0, UNIFORM: 1, GAUSSIAN: 2, TRIANGULAR: 3, LOW_BIAS: 4, HIGH_BIAS: 5 } as const
type DistributionType = (typeof DistributionType)[keyof typeof DistributionType]

// The C++ gives the two no constructor, because they stand in unions, and leaves their fields as the memory was. Objects from a pool begin as zeros, and so do these.
// The fields are protected there; here they are open to the particle systems, which save the three as they lie in memory.

/**
 * A GameClientRandomVariable represents a distribution of random values
 * from which discrete values can be retrieved.
 */
export class GameClientRandomVariable {
  static readonly DistributionType = DistributionType
  static readonly DistributionTypeNames = ['CONSTANT', 'UNIFORM', 'GAUSSIAN', 'TRIANGULAR', 'LOW_BIAS', 'HIGH_BIAS']

  m_type: DistributionType = DistributionType.CONSTANT
  m_low = 0
  m_high = 0

  /** The assignment of the C++. */
  set(other: GameClientRandomVariable): void {
    this.m_low = other.m_low
    this.m_high = other.m_high
    this.m_type = other.m_type
  }

  /** define the range of random values, and the distribution of values */
  setRange(low: number, high: number, type: DistributionType = DistributionType.UNIFORM): void {
    this.m_low = low
    this.m_high = high
    this.m_type = type
  }

  /** return a value from the random distribution */
  getValue(): number {
    switch (this.m_type) {
      case DistributionType.CONSTANT:
        if (this.m_low === this.m_high) {
          return this.m_low
        } // else return as though a UNIFORM.

      case DistributionType.UNIFORM:
        return GetGameClientRandomValueReal(this.m_low, this.m_high)

      default:
        // Nonuniform ones were never written. The DEBUG_CRASH here is empty in the game as it was sold.
        return 0
    }
  }

  getMinimumValue(): number {
    return this.m_low
  }
  getMaximumValue(): number {
    return this.m_high
  }
  getDistributionType(): DistributionType {
    return this.m_type
  }
}

/**
 * A GameLogicRandomVariable represents a distribution of random values
 * from which discrete values can be retrieved.
 */
export class GameLogicRandomVariable {
  static readonly DistributionType = DistributionType
  static readonly DistributionTypeNames = ['CONSTANT', 'UNIFORM', 'GAUSSIAN', 'TRIANGULAR', 'LOW_BIAS', 'HIGH_BIAS']

  m_type: DistributionType = DistributionType.CONSTANT
  m_low = 0
  m_high = 0

  /** The assignment of the C++. */
  set(other: GameLogicRandomVariable): void {
    this.m_low = other.m_low
    this.m_high = other.m_high
    this.m_type = other.m_type
  }

  /** define the range of random values, and the distribution of values */
  setRange(low: number, high: number, type: DistributionType = DistributionType.UNIFORM): void {
    this.m_low = low
    this.m_high = high
    this.m_type = type
  }

  /** return a value from the random distribution */
  getValue(): number {
    switch (this.m_type) {
      case DistributionType.CONSTANT:
        if (this.m_low === this.m_high) {
          return this.m_low
        } // else return as though a UNIFORM.

      case DistributionType.UNIFORM:
        return GetGameLogicRandomValueReal(this.m_low, this.m_high)

      default:
        // Nonuniform ones were never written. The DEBUG_CRASH here is empty in the game as it was sold.
        return 0
    }
  }

  getMinimumValue(): number {
    return this.m_low
  }
  getMaximumValue(): number {
    return this.m_high
  }
  getDistributionType(): DistributionType {
    return this.m_type
  }
}
