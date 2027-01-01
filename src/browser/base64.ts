/** Browsers of today do it themselves, and a saved game of a large war has megabytes. */
export function toBase64(bytes: Uint8Array): string {
  const { toBase64 } = bytes as Uint8Array & { toBase64?(): string }
  if (toBase64) return toBase64.call(bytes)
  let text = ''
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(text)
}
