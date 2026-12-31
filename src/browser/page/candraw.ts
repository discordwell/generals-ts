/** Whether this worker has WebGL 2. Asked of a canvas of its own, since one keeps the kind of its first context. Safari has none in a worker before macOS 14 and iOS 17. */
export const canDraw = ((): boolean => {
  const gl = new OffscreenCanvas(1, 1).getContext('webgl2')
  gl?.getExtension('WEBGL_lose_context')?.loseContext()
  return gl !== null
})()
