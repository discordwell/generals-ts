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

/** What a function does that is not translated yet: it stops the engine. Whoever joins the parts puts something else in here, to see how far the engine goes without it. */
export const Missing = {
  reached: (name: string): undefined => {
    throw new Untranslated(name)
  },
}

/** The body of a function that is not translated yet. */
export const untranslated = (name: string): never => Missing.reached(name) as never

/** A member that the C++ makes with its object. In a skeleton its class may still lack its constructor; then it is null until somebody translates it. */
export function blank<T>(make: () => T): T {
  try {
    return make()
  } catch (e) {
    if (e instanceof Untranslated) return null as T
    throw e
  }
}

/** Gives a class the functions of a further base class of the C++, where that base has code and not only an interface. */
export function mixin(target: { prototype: object }, base: { prototype: object }): void {
  for (const name of Object.getOwnPropertyNames(base.prototype)) {
    if (name !== 'constructor' && !(name in target.prototype)) Object.defineProperty(target.prototype, name, Object.getOwnPropertyDescriptor(base.prototype, name)!)
  }
}
