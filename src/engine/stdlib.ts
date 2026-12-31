/** Numbers from strings, as the C library that the original was built with reads them: blanks in front, then as far as the number goes, and 0 where there is none. */

export function atoi(str: string): number {
  const digits = /^[\t-\r ]*([+-]?[0-9]+)/.exec(str)
  return digits ? Number(BigInt.asIntN(32, BigInt(digits[1]!))) : 0
}

/** A double. */
export function atof(str: string): number {
  const number = /^[\t-\r ]*([+-]?(?:[0-9]+\.?[0-9]*|\.[0-9]+)(?:e[+-]?[0-9]+)?)/i.exec(str)
  return number ? Number(number[1]) : 0
}

/** strtoul(str, NULL, 10) with an unsigned long of 32 bits. */
export function strtoul(str: string): number {
  const digits = /^[\t-\r ]*([+-]?)([0-9]+)/.exec(str)
  if (!digits) return 0
  const value = Math.min(Number(digits[2]), 0xffffffff)
  return (digits[1] === '-' ? -value : value) >>> 0
}
