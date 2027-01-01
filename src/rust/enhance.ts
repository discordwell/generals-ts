// What of the choice "Graphics: Upscaled" is on, as a number with a hexadecimal digit for each part: pictures, shapes, light. 0x000 is the original, to the point; 0x213 has pictures at step 2, shapes at 1 and light at 3.
// rust/draw/src/enhance.rs says what a step is.

/** The highest step of each part that there is. */
export const MOST = 0x324
/** What a player gets at most with "Graphics: Upscaled". The light is out of it until it no longer reads an unevenness out of the pictures of units, by which steel looks like hammered tin. */
export const USUAL = 0x320

/** As one writes it: 213 */
export const enhanceFrom = (text: string): number => (/^[0-9a-f]{3}$/i.test(text) ? parseInt(text, 16) : 0)

/** What can be left out of the light one by one, for whoever looks where its time goes (tools/draw/light.ts): bits above the three digits. No player has any of them. `Without` of rust/draw/src/enhance.rs, and `sharp`: textures that stay sharp where they lie flat to the eye. */
export const WITHOUT = { ground: 1 << 12, units: 1 << 13, sharp: 1 << 14, samples: 1 << 15, soft: 1 << 16, glare: 1 << 17, around: 1 << 18, glow: 1 << 19, lamps: 1 << 20 } as const
