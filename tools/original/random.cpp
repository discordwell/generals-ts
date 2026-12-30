/* What RandomValue.cpp and crc.cpp of the original give for many calls, as words on the standard output. judge/random.ts builds this and makes the same calls with the port. */
#include <limits.h>
#include <math.h>
#include <stdio.h>
#include <string.h>
#include <time.h>

typedef float Real;
typedef int Int;
typedef unsigned int UnsignedInt;
typedef unsigned char UnsignedByte;
#define __forceinline inline
#define FALLTHROUGH [[fallthrough]]
#define ARRAY_SIZE(a) (sizeof(a) / sizeof(a[0]))
#define DEBUG_ASSERTCRASH(c, m) ((void)0)
#define DEBUG_ASSERTLOG(c, m) ((void)0)
#define DEBUG_CRASH(m) ((void)0)

/* Copies of the original's files, without their own includes. */
#include "crc.h"
#include "crc.cpp"
#include "RandomValue.h"
#include "LogicRandomValue.h"
#include "ClientRandomValue.h"
#include "AudioRandomValue.h"
#include "RandomValue.cpp"

#ifdef REFERENCE
#define InitGameLogicRandom InitRandom /* it has no function of its own for this */
const bool reference = true;
#else
const bool reference = false;
#endif

static UnsignedInt chance = 1;
static UnsignedInt next() { chance ^= chance << 13; chance ^= chance >> 17; chance ^= chance << 5; return chance; }

static void put(UnsignedInt w) { fwrite(&w, 4, 1, stdout); }
static void put(Real f) { UnsignedInt w; memcpy(&w, &f, 4); put(f != f ? 0x7fc00000u : w); }

static UnsignedInt draws = 0;
static void state() {
  for (int i = 0; i < 6; i++) { put(theGameLogicSeed[i]); put(theGameClientSeed[i]); put(theGameAudioSeed[i]); }
  put(GetGameLogicRandomSeed()); put(GetGameLogicRandomSeedCRC()); put(draws);
}

/* Bounds of every kind: any bits, close together, swapped, equal, negative. */
static void bounds(Int &lo, Int &hi) {
  UnsignedInt kind = next() & 3, a = next(), b = next();
  if (kind == 0) { lo = a; hi = b; }
  else if (kind == 1) { lo = a; hi = a + b % 5 - 3; }
  else if (kind == 2) { lo = (Int)(a % 201) - 100; hi = (Int)(b % 201) - 100; }
  else { lo = 0; hi = b % 1000; }
}
static void bounds(Real &lo, Real &hi) {
  UnsignedInt kind = next() & 3, a = next(), b = next();
  if (kind == 0) { memcpy(&lo, &a, 4); memcpy(&hi, &b, 4); return; }
  lo = (Real)(Int)a / 65536.0f; hi = (Real)(Int)b / 65536.0f;
  if (kind == 1) { hi = lo; if (b % 8 == 0) { lo = -0.0f; hi = 0.0f; } if (b % 8 == 1) lo = hi = INFINITY; }
  if (kind == 2) lo = -hi;
}

/* The reference draws no number for these two when lo >= hi, so there such calls are left out. */
#define SKIP (reference && which && lo >= hi)
#define CALL(real) (which == 0 ? GameLogicRandomValue##real(lo, hi) : which == 1 ? GameClientRandomValue##real(lo, hi) : GameAudioRandomValue##real(lo, hi))

static void call() {
  UnsignedInt which = next() % 3, real = next() & 1, before = theGameLogicSeed[5];
  if (real) { Real lo, hi; bounds(lo, hi); if (!SKIP) put(CALL(Real)); }
  else { Int lo, hi; bounds(lo, hi); if (!SKIP) put((UnsignedInt)CALL()); }
  draws += theGameLogicSeed[5] != before; /* each number that is drawn adds 1 to it */
}

template <class Variable> static void variable(bool logic) {
  Variable v;
  Real lo, hi;
  bounds(lo, hi);
  UnsignedInt type = next() % 6, before = theGameLogicSeed[5];
  if (reference && !logic && lo >= hi) return;
  v.setRange(lo, hi);
  put((UnsignedInt)v.getDistributionType()); put(v.getValue());
  v.setRange(lo, hi, (typename Variable::DistributionType)type);
  draws += theGameLogicSeed[5] - before;
  before = theGameLogicSeed[5];
  put((UnsignedInt)v.getDistributionType()); put(v.getMinimumValue()); put(v.getMaximumValue()); put(v.getValue());
  draws += theGameLogicSeed[5] - before;
  for (const char *c = Variable::DistributionTypeNames[type]; *c; c++) put((UnsignedInt)*c);
}

int main() {
  const UnsignedInt words[] = { 0, 1, 0x80000000u, 0xfffffffeu, 0xffffffffu };
  state();

  /* With the last but one of these the state's lowest word runs over at the 20th draw. */
  const UnsignedInt seeds[] = { 0, 1, 0x7fffffffu, 0x80000000u, 0xffffffffu, 5, 0u - 0x6fdf3b64u - 20, 0u - 7 };
  for (int s = 0; s < 4096; s++) {
    UnsignedInt seed = s < 8 ? seeds[s] : next();
    if ((s & 3) == 3) InitGameLogicRandom(seed); else InitRandom(seed);
    state();
    for (int i = 0; i < 64; i++) call();
    state();
  }

  /* Every state made of the five words, which no seed reaches. The bounds 0 and -2 give the number itself. */
  for (int s = 0; s < 15625; s++) {
    for (int i = 0, rest = s; i < 6; i++, rest /= 5) theGameLogicSeed[i] = words[rest % 5];
    put((UnsignedInt)GameLogicRandomValue(0, -2)); draws++;
    state();
  }

  InitRandom(5);
  for (int i = 0; i < 20000; i++) { variable<GameLogicRandomVariable>(true); variable<GameClientRandomVariable>(false); }
  state();

  for (int i = 0; i < 2000; i++) for (int length = 0; length < 10; length++) {
    UnsignedByte buffer[10];
    UnsignedInt kind = next() & 3;
    for (int j = 0; j < 10; j++) { UnsignedInt any = next(); buffer[j] = kind == 0 ? 0xff : kind == 1 ? 0 : any; }
    CRC crc;
    crc.computeCRC(buffer, length); put(crc.get());
    for (int j = 0; j < 8; j++) crc.computeCRC(buffer, length); /* added into what is there, until bits come round */
    put(crc.get());
    crc.computeCRC(0, length); put(crc.get());
    crc.computeCRC(buffer, -length); put(crc.get());
    crc.clear(); put(crc.get());
    crc.computeCRC(buffer + 1, length - 1); put(crc.get());
  }
  return 0;
}
