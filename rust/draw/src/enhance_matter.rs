//! Light, from step `MATTER` on: metal, paint, glass and rubber throw the light back each in its own way, and metal and glass show the sky.
//!
//! No file says what a surface is made of, but its makers painted it so. Bare metal is bright and grey or a little blue over some points; what is bright and yellowish is concrete, sand or cloth; what has a colour is paint;
//! what is dark and blue is glass, and what is just dark is rubber or a gap. So it is told by the picture on it, much softer than one sees it, and by the player's colour, without any list of names.
//!
//! All of it is soft. The shape of a surface makes its light, and the picture on it adds no unevenness: what was painted as shade or rust would become bumps.

/// The step of the light that has it
pub const MATTER: u32 = 5;

/// Behind `LIT` of enhance_light.rs
pub const MADE_OF: &str = "
struct Matter { float metal; float glass; float paint; };
Matter matterOf(vec3 c) {
  float bright = dot(c, vec3(.3, .59, .11)), most = max(c.r, max(c.g, c.b)), least = min(c.r, min(c.g, c.b));
  float warm = (c.r - c.b) / max(bright, .04), strong = (most - least) / max(most, .04);
  float metal = smoothstep(.36, .6, bright) * (1. - smoothstep(.03, .15, warm)) * (1. - smoothstep(.1, .24, strong));
  float glass = (1. - smoothstep(.1, .22, bright)) * smoothstep(.12, .4, -warm);
  return Matter(metal, glass, (1. - metal) * smoothstep(.12, .3, strong) * smoothstep(.1, .25, bright));
}
/// The sky as one sees it in something: bright at its rim, blue above, with some clouds, and the ground below it. `here` lets a wide roof show more than one place of it.
vec3 skyAt(vec3 way, vec2 here) {
  vec3 sky = mix(vec3(1.04, 1., .93), vec3(.38, .52, .76), smoothstep(0., .8, way.z));
  vec2 at = way.xy / (abs(way.z) + .4) * 1.7 + here * .021;
  float cloud = .5 + .5 * sin(at.x * 1.9 + 1.3 * sin(at.y * 1.3 + .6)) * sin(at.y * 2.3 + sin(at.x * .9));
  sky = mix(sky, vec3(1.1, 1.09, 1.06), .75 * smoothstep(.45, .85, cloud));
  return mix(vec3(.2, .18, .14), sky, smoothstep(-.16, .1, way.z));
}
/// The picture `c` on a surface of this matter that looks to `n`, in this light. `mirrored` is what it throws back of the suns, which a shadow takes away again.
vec3 shownAs(Matter matter, vec3 c, vec3 light, vec3 n, out vec3 mirrored) {
  vec3 sight = normalize(world - eye.xyz), own = c * min(colour.rgb, 1.);
  int set = int(lamps.x & 65535u);
  vec3 day = clamp(suns[set + 6].rgb * .9 + suns[set + 3].rgb * .55, 0., 1.);
  float edge = pow(1. - max(dot(n, -sight), 0.), 5.);
  vec3 sky = skyAt(reflect(sight, n), world.xy) * day;
  // A side that looks to the sun stands out from one that does not, and what looks up from what looks down: here the light does what was painted before.
  float turnedTo = max(dot(n, suns[set].xyz), 0.);
  vec3 back = c * light * (.77 + .4 * turnedTo) * (.95 + .1 * n.z) * mix(vec3(.95, .99, 1.05), vec3(1.04, 1., .94), turnedTo);
  back = mix(back, back * .45 + own * sky * 1.1, .85 * matter.metal);
  back += sky * (matter.glass * (.22 + .7 * edge) + matter.paint * (.035 + .5 * edge));
  mirrored = vec3(0.);
  for (int i = 0; i < 3; i++) {
    float near = max(dot(n, normalize(suns[set + i].xyz - sight)), 0.);
    mirrored += suns[set + 3 + i].rgb * (.3 * pow(near, 10.) + .6 * pow(near, 40.));
  }
  mirrored *= .7 * matter.metal + .6 * matter.glass + .45 * matter.paint + .05;
  return back;
}
";
