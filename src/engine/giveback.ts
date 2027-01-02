// What `delete[]` is in the C++. A browser lets a buffer lie that nobody has any more until it looks for garbage, and that it does when some hundred megabytes of them have come together: on a computer with 8 GB that is what a game has
// too much while it is loaded (docs/loading.md).

/** Of ES2024, and the compiler goes by the language of the year before */
interface Moves { transfer?(size: number): ArrayBuffer }

/** Smaller ones are not worth the call. */
const LEAST = 1 << 12

/** Nobody looks into this memory any more: whoever still has a view of it finds it empty. The browser has it back at once. Older ones do not know how, and find it by themselves. */
export function giveBack(memory: ArrayBufferLike | undefined): void {
  if (memory instanceof ArrayBuffer && memory.byteLength >= LEAST) (memory as Moves).transfer?.(0)
}
