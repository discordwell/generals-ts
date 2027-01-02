// Draws trees for the quick looks and counts of trees_kit.py, with their holes and the smaller forms of their picture as a card does it. trees_kit.py compiles it by itself: cc -O2 -shared -fPIC.
#include <math.h>
#include <stdlib.h>
typedef struct { const float *points; int side; } Level; // red, green, blue, alpha from 0 to 1, side by side
static void lookup(const Level *level, float u, float v, float *out) {
  int n = level->side; float x = (u - floorf(u)) * n - .5f, y = (v - floorf(v)) * n - .5f; int i = floorf(x), j = floorf(y); x -= i; y -= j;
  const float *p = level->points, *a = p + 4 * (((j + n) % n) * n + (i + n) % n), *b = p + 4 * (((j + n) % n) * n + (i + 1) % n), *c = p + 4 * (((j + 1) % n) * n + (i + n) % n), *d = p + 4 * (((j + 1) % n) * n + (i + 1) % n);
  for (int k = 0; k < 4; k++) out[k] = (a[k] * (1 - x) + b[k] * x) * (1 - y) + (c[k] * (1 - x) + d[k] * x) * y;
}
// corners: of each triangle three times x, y and 1/depth in samples, its place in the picture, its light. pixels: a point of the picture has `fine` by `fine` samples. `cuts`: what has less alpha is a hole, for each of the forms. `culls`: what shows its back is left out. Out: red, green, blue, 1 where something is, and how many samples the card works out.
void draw_trees(int count, const float *corners, int sides, const float *const *points, const int *side, const float *cuts, int fine, int width, int height, int culls, float *near, float *out, double *drawn) {
  for (int t = 0; t < count; t++) {
    const float *a = corners + 24 * t, *b = a + 8, *c = b + 8;
    float area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (fabsf(area) < 1e-6f || (culls && area > 0)) continue;
    float across = fabsf((b[3] - a[3]) * (c[4] - a[4]) - (b[4] - a[4]) * (c[3] - a[3])) * side[0] * side[0] / fabsf(area) * fine * fine;
    float lod = fmaxf(0, fminf(.5f * log2f(across + 1e-9f), sides - 1)); int low = lod, high = low + 1 < sides ? low + 1 : low; lod -= low;
    float cut = cuts[low] + (cuts[high] - cuts[low]) * lod; Level lower = {points[low], side[low]}, higher = {points[high], side[high]};
    int x0 = fmaxf(0, floorf(fminf(a[0], fminf(b[0], c[0])))), x1 = fminf(width - 1, ceilf(fmaxf(a[0], fmaxf(b[0], c[0]))));
    int y0 = fmaxf(0, floorf(fminf(a[1], fminf(b[1], c[1])))), y1 = fminf(height - 1, ceilf(fmaxf(a[1], fmaxf(b[1], c[1]))));
    for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) {
      float px = x + .5f, py = y + .5f, u = ((b[0] - px) * (c[1] - py) - (b[1] - py) * (c[0] - px)) / area, v = ((c[0] - px) * (a[1] - py) - (c[1] - py) * (a[0] - px)) / area, w = 1 - u - v;
      if (u < 0 || v < 0 || w < 0) continue;
      *drawn += 1;
      float z = u * a[2] + v * b[2] + w * c[2]; int i = y * width + x;
      if (z <= near[i]) continue;
      u *= a[2] / z; v *= b[2] / z; w *= c[2] / z;
      float s = u * a[3] + v * b[3] + w * c[3], r = u * a[4] + v * b[4] + w * c[4], one[4], two[4];
      lookup(&lower, s, r, one); lookup(&higher, s, r, two);
      for (int k = 0; k < 4; k++) one[k] += (two[k] - one[k]) * lod;
      if (one[3] < cut) continue;
      near[i] = z;
      for (int k = 0; k < 3; k++) out[4 * i + k] = one[k] * (u * a[5 + k] + v * b[5 + k] + w * c[5 + k]);
      out[4 * i + 3] = 1;
    }
  }
}
