/** Whether this worker has WebGL 2. Asked of a canvas of its own, since one keeps the kind of its first context. Safari has none in a worker before macOS 14 and iOS 17. */
function ask(): boolean {
  const gl = new OffscreenCanvas(1, 1).getContext('webgl2')
  gl?.getExtension('WEBGL_lose_context')?.loseContext()
  return gl !== null
}
let canDraw = ask()
/**
 * A browser whose program for the graphics card is just starting says no for a moment, as Chrome did on a Windows without a card, and the player would be told to take another browser.
 * So a no counts only when it is still one some seconds later.
 */
export async function drawsHere(): Promise<boolean> {
  for (let i = 0; i < 6 && !canDraw; i++) {
    await new Promise(resolve => setTimeout(resolve, 500))
    canDraw = ask()
  }
  return canDraw
}

/**
 * Whether a page gets back what it has drawn: so the engine gets its texts from the browser. A Firefox that shall not be known by it (privacy.resistFingerprinting, as LibreWolf has it from the start) gives noise instead. Others change
 * a point by one or two.
 */
export function readsBack(): boolean {
  const context = new OffscreenCanvas(8, 8).getContext('2d', { willReadFrequently: true }), [red, green, blue] = [32, 64, 96]
  if (!context) return true // Who cannot draw at all hears it from drawsHere, as the worker in Node does, where the download is tried.
  context.fillStyle = `rgb(${red}, ${green}, ${blue})`
  context.fillRect(0, 0, 8, 8)
  return context.getImageData(0, 0, 8, 8).data.every((part, i) => Math.abs(part - [red, green, blue, 255][i % 4]!) < 16)
}
