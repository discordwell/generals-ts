//! "Upscaled", pictures from step 2 on: grounds of the game that have none of ours. A tile is 20 to 60 units wide and lies beside itself a hundred times, which the eye sees at once in a meadow or a slope. So it is laid in patches, each
//! of which begins somewhere else in the tile, and what stands out of one goes on over its edge into the next. What men have laid, paving and lines, goes on as it was.
//!
//! So does a cliff: its slabs, ledges and clefts are as large as its tile. Patches cut them up, and where three lie over each other the cracks of all three were seen, as on leather.

use crate::enhance_light;

/// How wide a patch is, as a part of a tile
const PATCH: &str = ".8";
/// And of a cliff's, whose slabs are large
const SLABS: &str = "1.6";
/// From here on, 1 being level, a cliff lies in patches, and up to there it is as the map's maker has laid it.
const STEEP: &str = ".93, .97";
/// How much what stands out of a cliff goes before at the edge of a patch
const PICK: &str = "2.";

/// Of a cliff near by: so much is left of its small grain, which turns into cracks when it is made larger and lit; and how far a point has to be from what lies around it, as a part of that, to be left as it is, a cleft or an edge.
const CALM: &str = "vec3(.25, .12, .45)";

/// What a pixel needs of it: `theirsAt`
pub fn pixel() -> String {
    PIXEL
        .replace("PATCH", PATCH)
        .replace("SLABS", SLABS)
        .replace("STEEP", STEEP)
        .replace("PICK", PICK)
        .replace("CALM", CALM)
        .replace("DEEP", enhance_light::DEEP_GROUND)
}

const PIXEL: &str = "
vec3 leanOf(sampler2D tiles, vec2 at, vec2 dx, vec2 dy) {
#ifdef FINE
  // It is as uneven as its picture is bright: enhance_light.rs
  vec2 size = vec2(textureSize(tiles, 0));
  float level = softLevel(dx * size, dy * size);
  vec2 half2 = exp2(level - 1.) / size, x = vec2(half2.x, 0.), y = vec2(0., half2.y);
  vec2 slope = vec2(brightOf(textureLod(tiles, at + x, level).rgb) - brightOf(textureLod(tiles, at - x, level).rgb), brightOf(textureLod(tiles, at + y, level).rgb) - brightOf(textureLod(tiles, at - y, level).rgb)) / (2. * half2);
  return bent(up, right, down, dot(slope, dx), dot(slope, dy), DEEP) - up;
#else
  return vec3(0.);
#endif
}

/// One point of a cliff. Near by only what is a cleft or an edge stays as it is.
Soil cliffAt(sampler2D tiles, vec2 at, vec2 dx, vec2 dy, out vec3 around) {
  // No coarser near by than a tile's own border is wide
  vec2 size = vec2(textureSize(tiles, 0)), x = dx * size, y = dy * size;
  around = textureLod(tiles, at, max(.5 * log2(max(max(dot(x, x), dot(y, y)), 1.)) + 2.3, log2(size.x) - 9.)).rgb;
  vec3 c = textureGrad(tiles, at, dx, dy).rgb, calm = CALM;
  // A cleft is dark. What is light is a sharp edge, or only a speck.
  float apart = dot(c - around, vec3(1.)) / max(dot(around, vec3(1.)), .1), stays = mix(1., mix(calm.x, 1., smoothstep(calm.y, calm.z, max(-apart, .5 * apart))), close);
  return Soil(mix(around, c, stays), .5 * stays * leanOf(tiles, at, dx, dy), .5, 0.);
}

/// `place` is that of the tile among all of them, in points of the game's texture, and its size, 0 for what men have laid, and how many rows of plants are on it, which go on, or -1 for a cliff. `around` is the colour of what lies around the point, and `leans`: nothing of ours says how uneven it is.
Soil theirsAt(sampler2D tiles, vec2 tile, vec2 dx, vec2 dy, vec4 place, bool leans, out vec3 around) {
  if (place.z == 0.) {
    around = textureGrad(tiles, tile, 5. * dx, 5. * dy).rgb;
    return Soil(textureGrad(tiles, tile, dx, dy).rgb, leanOf(tiles, tile, dx, dy), .5, 0.);
  }
  around = vec3(0.);
  float level = 1.;
  Soil whole;
  if (place.w < 0.) {
    level = smoothstep(.35, .65, smoothstep(STEEP, up.z) + .4 * ragged);
    if (level < 1.) whole = cliffAt(tiles, tile, dx, dy, around);
    if (level == 0.) return whole;
  }
  vec3 aroundWhole = around;
  vec2 size = vec2(textureSize(tiles, 0)), from = place.xy / 2048. * vec2(1., size.x / size.y), span = place.z / 2048. * vec2(1., size.x / size.y), at = (tile - from) / span;
  // Three patches meet at each corner of a net of triangles.
  vec2 k = world.xy * 3.2 / (place.z * (place.w < 0. ? SLABS : PATCH)) + .55 * (texture(wide, world.xy * .043).xy - .5);
  k = vec2(k.x - .57735 * k.y, 1.1547 * k.y);
  vec2 corner = floor(k);
  k -= corner;
  float over = k.x + k.y > 1. ? 1. : 0.;
  vec3 share = over > 0. ? vec3(k.x + k.y - 1., 1. - k.x, 1. - k.y) : vec3(1. - k.x - k.y, k.x, k.y);
  vec2 corners[3] = vec2[3](corner + over, corner + vec2(1. - over, over), corner + vec2(over, 1. - over));
  share *= share * share * share;
  share /= share.x + share.y + share.z;
  Soil all = Soil(vec3(0.), vec3(0.), .5, 0.);
  around = vec3(0.);
  float sum = 0.;
  for (int i = 0; i < 3; i++) {
    if (share[i] < .03) continue;
    vec2 by = anywhere(corners[i]);
    if (place.w > 0.) by.y = floor(by.y * place.w) / place.w;
    vec2 here = from + fract(at + by) * span;
    float much = share[i] - .03;
    Soil one = Soil(vec3(0.), vec3(0.), .5, 0.);
    vec3 soft;
    if (place.w < 0.) {
      one = cliffAt(tiles, here, dx, dy, soft);
      much *= exp2(PICK * abs(dot(one.colour - soft, vec3(1.))));
    } else {
      one.colour = soft = textureGrad(tiles, here, dx, dy).rgb;
      if (share[i] < .94 || leans) {
        // What is lighter or darker than what lies around it is a stone, a tuft or a crack, and goes before.
        soft = textureGrad(tiles, here, 5. * dx, 5. * dy).rgb;
        much *= exp2(6. * abs(dot(one.colour - soft, vec3(1.))));
      }
      if (leans) one.lean = .5 * leanOf(tiles, here, dx, dy); // Softer than what men have laid, which has edges
    }
    all.colour += much * one.colour;
    all.lean += much * one.lean;
    around += much * soft;
    sum += much;
  }
  all.colour /= sum;
  all.lean /= sum;
  around /= sum;
  all.colour *= 1. + .06 * (wideFar.y + wideNear.y - 1.);
  // What has been sown does not stand equally well everywhere.
  if (place.w > 0.) all.colour *= mix(vec3(1.06, 1.03, .95), vec3(.91, .98, .93), smoothstep(-.35, .35, wideFar.x + wideNear.w - 1.));
  if (level < 1.) {
    around = mix(aroundWhole, around, level);
    all = Soil(mix(whole.colour, all.colour, level), mix(whole.lean, all.lean, level), .5, 0.);
  }
  return all;
}
";
