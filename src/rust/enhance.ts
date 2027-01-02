// What of the choice "Graphics: Upscaled" is on, as a number with a hexadecimal digit for each part: pictures, shapes, light. 0x000 is the original, to the point; 0x213 has pictures at step 2, shapes at 1 and light at 3.
// rust/draw/src/enhance.rs says what a step is.

/** The highest step of each part that there is. */
export const MOST = 0x324
/** What a player gets at most with "Graphics: Upscaled": all there is, as far as his card bears it. */
export const USUAL = MOST

/** As one writes it: 213, or with bits of WITHOUT before it: 8323 is 323 with one sample for a point. 200324, 400324 and 600324 are 324 with the first, second and third way of LIVELY in rust/draw/src/enhance_ground.rs, how lively the ground is. */
export const enhanceFrom = (text: string): number => (/^[0-9a-f]{3,8}$/i.test(text) ? parseInt(text, 16) : 0)

/** What can be left out of the light one by one, for whoever looks where its time goes (tools/draw/light.ts): bits above the three digits. A player's picture is without none of them but `samples`, the dearest, several samples for a point, and `rich`, what our own ground costs more than the game's. `Without` of rust/draw/src/enhance.rs */
export const WITHOUT = { ground: 1 << 12, units: 1 << 13, samples: 1 << 15, soft: 1 << 16, glare: 1 << 17, around: 1 << 18, glow: 1 << 19, lamps: 1 << 20, snow: 1 << 23, green: 1 << 24, rich: 1 << 25,
  /** Of models of our own, for tools/draw/light.ts --of models: these themselves, gloss and the picture of their normals, points that something else of ours covers, their light, and all but their corners */
  ours: 1 << 26, gloss: 1 << 27, hidden: 1 << 28, lit: 1 << 29, points: 1 << 30,
} as const
