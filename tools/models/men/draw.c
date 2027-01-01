// Which triangle each point of a picture sees, for the quick looks of stage.py. It compiles this by itself: cc -O2 -shared -fPIC.
// corners: of each triangle three times x, y and 1/depth, in points of the picture. Out: number of the triangle or -1, and how much of its first and second corner, as in space.
#include <math.h>
void draw(int count, const float *corners, int width, int height, int *which, float *share, float *near) {
  for (int i = 0; i < width * height; i++) which[i] = -1, near[i] = 0;
  for (int t = 0; t < count; t++) {
    const float *a = corners + 9 * t, *b = a + 3, *c = a + 6;
    float area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (area == 0 || a[2] <= 0 || b[2] <= 0 || c[2] <= 0) continue;
    int x0 = fmaxf(0, floorf(fminf(a[0], fminf(b[0], c[0])))), x1 = fminf(width - 1, ceilf(fmaxf(a[0], fmaxf(b[0], c[0]))));
    int y0 = fmaxf(0, floorf(fminf(a[1], fminf(b[1], c[1])))), y1 = fminf(height - 1, ceilf(fmaxf(a[1], fmaxf(b[1], c[1]))));
    for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) {
      float px = x + .5f, py = y + .5f;
      float u = ((b[0] - px) * (c[1] - py) - (b[1] - py) * (c[0] - px)) / area, v = ((c[0] - px) * (a[1] - py) - (c[1] - py) * (a[0] - px)) / area, w = 1 - u - v;
      if (u < 0 || v < 0 || w < 0) continue;
      float z = u * a[2] + v * b[2] + w * c[2]; int i = y * width + x;
      if (z > near[i]) near[i] = z, which[i] = t, share[2 * i] = u * a[2] / z, share[2 * i + 1] = v * b[2] / z;
    }
  }
}
