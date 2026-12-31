/** A number, flag, string or pointer that a function of the C++ writes to through a reference or a pointer. */
export interface Ref<T> {
  value: T
}
export const ref = <T>(value: T): Ref<T> => ({ value })

/** Gives a class the functions of a further base class of the C++, where that base has code and not only an interface. */
export function mixin(target: { prototype: object }, base: { prototype: object }): void {
  for (const name of Object.getOwnPropertyNames(base.prototype)) {
    if (name !== 'constructor' && !(name in target.prototype)) Object.defineProperty(target.prototype, name, Object.getOwnPropertyDescriptor(base.prototype, name)!)
  }
}
