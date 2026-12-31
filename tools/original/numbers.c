/* What the reference's mathematics gives for many numbers, as one checksum for each block. judge/numbers.ts does the same with the port. */
#include "gmath.h"
#include <math.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static uint32_t state;
static uint32_t next(void) { state ^= state << 13; state ^= state >> 17; state ^= state << 5; return state; }

/* Half of the numbers have any bits at all, the others lie where the game works: up to 8, or up to 4096. */
static float number(void) {
  uint32_t kind = next() & 3, bits = next();
  float f;
  if (kind < 2) { memcpy(&f, &bits, 4); return f; }
  return (float)(int32_t)bits / (kind == 2 ? 268435456.0f : 524288.0f);
}
static double wide(void) {
  uint32_t kind = next() & 3, low = next(), high = next();
  double d;
  if (kind < 2) { uint64_t bits = (uint64_t)high << 32 | low; memcpy(&d, &bits, 8); return d; }
  return ((double)(int32_t)high + (double)low / 4294967296.0) / (kind == 2 ? 268435456.0 : 524288.0);
}

static uint32_t hash;
static void word(uint32_t w) { hash = (hash ^ w) * 16777619u; hash ^= hash >> 15; }
static void put(float f) { uint32_t w; if (f != f) w = 0x7fc00000; else memcpy(&w, &f, 4); word(w); }
static void put_wide(double d) { uint64_t w; if (d != d) w = 0x7ff8000000000000ull; else memcpy(&w, &d, 8); word((uint32_t)w); word((uint32_t)(w >> 32)); }

#define F1(X) X(sinf) X(cosf) X(tanf) X(asinf) X(acosf) X(atanf) X(expf) X(logf) X(log10f) X(sinhf) X(coshf) X(tanhf) X(sqrtf) X(floorf) X(ceilf)
#define F2(X) X(atan2f) X(powf)
#define D1(X) X(sin) X(cos) X(tan) X(asin) X(acos) X(exp) X(log) X(log10) X(sinh) X(cosh) X(tanh) X(sqrt) X(floor) X(ceil)

#define RUN(name, call) \
  if (!only || !strcmp(only, #name)) for (long b = 0; b < blocks; b++) { \
    state = 0x9e3779b9u ^ (uint32_t)(b * 2654435761u); if (!state) state = 1; hash = 2166136261u; \
    for (int i = 0; i < 65536; i++) { call; } \
    printf("%s %ld %08x\n", #name, b, hash); \
  }
#define ONE(n) RUN(n, put(gm_##n(number())))
#define TWO(n) RUN(n, { float a = number(); float c = number(); put(gm_##n(a, c)); })
#define WIDE(n) RUN(n, put_wide(gm_##n(wide())))

/* numbers every NAME FROM TO: all floats there are, in 4096 parts of 2^20. */
#define EVERY(n) if (!strcmp(argv[2], #n)) for (uint32_t part = from; part < to; part++) { \
    hash = 2166136261u; \
    for (uint32_t i = 0; i < 1u << 20; i++) { uint32_t bits = part << 20 | i; float f; memcpy(&f, &bits, 4); put(gm_##n(f)); } \
    printf("every:%s %u %08x\n", #n, part, hash); \
  }

int main(int argc, char **argv) {
  if (argc > 4 && !strcmp(argv[1], "every")) { uint32_t from = atoi(argv[3]), to = atoi(argv[4]); F1(EVERY) return 0; }
  long blocks = argc > 1 ? atol(argv[1]) : 16;
  const char *only = argc > 2 ? argv[2] : 0;
  F1(ONE) F2(TWO) D1(WIDE)
  return 0;
}
