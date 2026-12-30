/** A number, flag, string or pointer that a function of the C++ writes to through a reference or a pointer. */
export interface Ref<T> {
  value: T
}
export const ref = <T>(value: T): Ref<T> => ({ value })

/** Thrown by a function that stands in the C++ and is not translated yet. */
export class Untranslated extends Error {
  constructor(name: string) {
    super(`not translated yet: ${name}`)
  }
}
