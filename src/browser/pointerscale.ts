// How large the pointer of the game is in the page.

/** The game's pointers are as large as players know them on a picture that is so many pixels of the page high. On a higher one they grow with it, as all else does. */
const USUAL_HEIGHT = 1080
/** No browser shows a pointer of more than 128 pixels, and those of the game have 32. */
const MOST = 4
/** How many pixels of the page one point of a pointer takes. */
export const pointerScale = (height: number): number => Math.min(MOST, Math.max(1, height / USUAL_HEIGHT))
