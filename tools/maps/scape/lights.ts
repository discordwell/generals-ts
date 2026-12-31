// Light for the ground and for what stands on it: the sun, light from the sky, light from behind.

import type { Light, Lights } from '../mapfile.ts'

type Three = readonly [number, number, number]
const light = (ambient: Three, diffuse: Three, towards: Three): Light => ({ ambient, diffuse, towards })

export function day(sun: Three, shade: Three, towards: Three, sky: Three = [0.22, 0.23, 0.3], back: Three = [0.11, 0.11, 0.12]): Lights {
  const lights = [light(shade, sun, towards), light([0, 0, 0], sky, [0.78, 0.6, -0.15]), light([0, 0, 0], back, [0.8, -0.5, -0.33])] as const
  return { ground: lights, things: lights }
}
