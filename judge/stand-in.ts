/** A part of T whose functions may also return parts: what a comparison puts in the place of a class that it does not need whole. */
type Part<T> = T extends (...args: infer A) => infer R ? (...args: A) => Part<R> : T extends Uint8Array ? T : T extends object ? { [K in keyof T]?: Part<T[K]> } : T

export const standIn = <T>(part: Part<NonNullable<T>>): T => part as T
