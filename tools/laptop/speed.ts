// How fast a processor of this machine is at the moment, beside a quiet one: a little work like the page's own, and the time of the processor that it took. Where others are at work too, each second of the processor does less.

/** Milliseconds that it took on the quietest of our machines, an EPYC of Zen 5: the least that was ever seen. */
const QUIET = 26
/** So many times as fast as an i3-8130U, a laptop's processor of 2018, is a core of that machine: by Geekbench 6, 1,141 for the one (cpu-monkey.com) and some 3,200 for the other, which nobody has measured here. */
export const LAPTOP = 0.36

function work(): number {
  const places = new Float32Array(1 << 20), rows = Array.from({ length: 50_000 }, (_, i) => ({ x: i * 0.5, next: (i * 7919) % 50_000 }))
  let sum = 0
  for (let round = 0; round < 24; round++) {
    for (let i = 0; i < places.length; i++) places[i] = places[i]! * 0.5 + Math.fround(i * 0.25 + round)
    for (let i = 0, at = 0; i < rows.length; i++) {
      const row = rows[at]!
      sum += row.x
      row.x = Math.fround(row.x + 1)
      at = row.next
    }
  }
  return sum + places[12345]!
}

/** 1 on the quiet one. The middle of some runs. */
export function speedNow(): number {
  work() // The compiler has to see it first.
  const times = Array.from({ length: 9 }, () => {
    const begun = process.threadCpuUsage()
    work()
    const { user, system } = process.threadCpuUsage(begun)
    return (user + system) / 1000
  }).sort((a, b) => a - b)
  return QUIET / times[4]!
}
/** Which part of a processor here is one of the laptop's, or one that is so much of a quiet one. */
export const partOfLaptop = (of = LAPTOP, speed = speedNow()): number => Math.min(1, of / speed)
/** What the page takes the laptop's card for */
export const UHD = 'ANGLE (Intel, Intel(R) UHD Graphics 620 (0x00005917) Direct3D11 vs_5_0 ps_5_0, D3D11)'

if (process.argv[1]?.endsWith('speed.ts')) {
  const speed = speedNow()
  console.log(`${speed.toFixed(2)} of the quiet one: ${(QUIET / speed).toFixed(1)} ms`)
}
