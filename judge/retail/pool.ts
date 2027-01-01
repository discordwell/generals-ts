/**
 * Where the objects of the program that was sold lie in memory: its pool has 1500 places, then 256 more at a time, and the one that was given back last is given away first (GameMemory.cpp).
 * judge/retail/arithmetic.ts puts this into its copy of the engine. A pointer to an object that is gone means whoever lies in that place now, and the program follows such a pointer where soldiers sit in a transport that is gone: docs/repairs.md, number 8.
 */
export interface Place { holds: unknown; readonly blob: Blob }
interface Blob { readonly free: Place[] }

const blobs: Blob[] = []
let firstBlobWithFreeBlocks: Blob | undefined

function createBlob(size: number): Blob {
  const blob: Blob = { free: [] }
  for (let i = 0; i < size; ++i) blob.free.push({ holds: null, blob })
  blobs.push(blob)
  return blob
}
export function takePlace(object: unknown): Place {
  if (!firstBlobWithFreeBlocks?.free.length) firstBlobWithFreeBlocks = blobs.find(blob => blob.free.length) ?? createBlob(blobs.length ? 256 : 1500)
  const place = firstBlobWithFreeBlocks.free.pop()!
  place.holds = object
  return place
}
/** What lay there can still be read until somebody else gets the place. */
export const givePlaceBack = (place: Place): void => void place.blob.free.push(place)
