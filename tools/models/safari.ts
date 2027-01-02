// What Safari does to a picture with an alpha, for browsers that do not: it multiplies each colour by the alpha and divides it again, also when createImageBitmap is asked not to. Playwright's WebKit does it on
// Linux and not on a Mac, and Chromium and Firefox never, so this is for them: to try src/browser/truecolours.ts there.

export function likeSafari(): void {
  const real = globalThis.createImageBitmap
  globalThis.createImageBitmap = (async (source: ImageBitmapSource, options: ImageBitmapOptions = {}) => {
    const { width, height } = await real(source, options), pen = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true })!
    pen.drawImage(await real(source, { ...options, premultiplyAlpha: 'premultiply' }), 0, 0)
    return real(pen.getImageData(0, 0, width, height), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })
  }) as typeof createImageBitmap
}
