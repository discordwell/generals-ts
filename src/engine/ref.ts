/** A number, flag, string or pointer that a function of the C++ writes to through a reference or a pointer. */
export interface Ref<T> {
  value: T
}
export const ref = <T>(value: T): Ref<T> => (typeof value === 'number' ? new NumberRef(value) as Ref<unknown> as Ref<T> : { value })
/** A class of its own: an object that once held something else than a number gets new memory from V8 for each fraction that is put into it. */
class NumberRef implements Ref<number> {
  value: number = 0
  constructor(value: number) { this.value = value }
}

class RealRef implements Ref<number> {
  value: number = 0
}
/** For a Real that is written often. The objects of ref() hold anything, so that each fraction written to one becomes an object of its own; these hold numbers only. */
export const realRef = (): Ref<number> => new RealRef()

class IntRef implements Ref<number> {
  value: number = 0
}
/** For an Int that much is computed with: since these never hold a fraction, V8 goes on computing with whole numbers. What comes out of a ref() is a floating-point number to it, and so is all that it gets into. */
export const intRef = (): Ref<number> => new IntRef()

/** Gives a class the functions of a further base class of the C++, where that base has code and not only an interface. */
export function mixin(target: { prototype: object }, base: { prototype: object }): void {
  for (const name of Object.getOwnPropertyNames(base.prototype)) {
    if (name !== 'constructor' && !(name in target.prototype)) Object.defineProperty(target.prototype, name, Object.getOwnPropertyDescriptor(base.prototype, name)!)
  }
}
