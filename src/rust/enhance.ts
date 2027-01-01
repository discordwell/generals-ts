// What of the choice "Graphics: Upscaled" is on, as a number with a hexadecimal digit for each part: pictures, shapes, light. 0x000 is the original, to the point; 0x213 has pictures at step 2, shapes at 1 and light at 3.
// rust/draw/src/enhance.rs says what a step is.

/** The highest step of each part that there is. */
export const MOST = 0x324
/** What "Upscaled" has at most for now. From step 2 of the light on the picture stood still on a Mac when a map came behind the menu with its battle (2027-01-01): MOST again when that is repaired. */
export const CHOSEN = 0x321

/** As one writes it: 213 */
export const enhanceFrom = (text: string): number => (/^[0-9a-f]{3}$/i.test(text) ? parseInt(text, 16) : 0)
