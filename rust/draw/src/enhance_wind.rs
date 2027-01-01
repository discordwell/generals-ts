//! "Upscaled": the wind, which carries snow and sand low over the ground and bows the grass. It is slow and soft, so that nothing flickers and nobody looks at it instead of the battle.

/// Where it blows to, over snow and sand, and over a meadow, whose tufts lie that way (rust/paint)
pub const OVER_SAND: [f32; 2] = [0.64, -0.77];
const OVER_GRASS: [f32; 2] = [0.894, 0.447];

pub fn pixel() -> String {
    let way = |[x, y]: [f32; 2]| format!("vec2({x:.3}, {y:.3})");
    PIXEL.replace("OVER_SAND", &way(OVER_SAND)).replace("OVER_GRASS", &way(OVER_GRASS))
}

const PIXEL: &str = "
/// What it carries over this point, in long thin veils that come and go, from 0 to 1. `soft`: how many levels of the hills' picture are left out
float veilAt(float soft) {
  float seconds = winter[0].z;
  vec2 along = vec2(dot(world.xy, OVER_SAND), dot(world.xy, vec2(-OVER_SAND.y, OVER_SAND.x)));
  float gust = smoothstep(.42, .7, texture(wide, along * .0016 - vec2(seconds * .02, 0.)).z);
  float veil = texture(wide, vec2(along.x * .0035 - seconds * .07, along.y * .019), soft).x * texture(wide, vec2(along.x * .012 - seconds * .17, along.y * .052) + .4, soft).y;
  return gust * smoothstep(.22, .55, veil);
}
/// How far it bows the grass here, from -1 to 1: waves that run over a meadow
float bowAt() {
  vec2 along = vec2(dot(world.xy, OVER_GRASS), dot(world.xy, vec2(-OVER_GRASS.y, OVER_GRASS.x)));
  return clamp(3. * (texture(wide, vec2(along.x * .0068 - winter[0].z * .11, along.y * .0031)).y - .5), -1., 1.) * (.3 + 1.4 * wideFar.x);
}
";
