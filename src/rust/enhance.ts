// What of the choice "Graphics: Upscaled" is on, as a number with a hexadecimal digit for each part: pictures, shapes, light. 0x000 is the original, to the point; 0x213 has pictures at step 2, shapes at 1 and light at 3.
// rust/draw/src/enhance.rs says what a step is.

/** The highest step of each part that there is. */
export const MOST = 0x324
/** What a player gets at most with "Graphics: Upscaled". The light is out of it for now: on an M4 Max, 2880 by 1800, its first step leaves 36 pictures a second of 60 and its last 13, and nobody knows yet where the time goes. */
export const USUAL = 0x320

/** As one writes it: 213 */
export const enhanceFrom = (text: string): number => (/^[0-9a-f]{3}$/i.test(text) ? parseInt(text, 16) : 0)
