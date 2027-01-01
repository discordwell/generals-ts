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
