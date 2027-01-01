// Draws a war from above: the film out of a recorded one (tools/warmap.ts) and the window of a stream have the same picture. All of it is made here: the ground out of its heights, the armies as light in their colours.

import { type Dots, over } from './track.ts'

export interface Land {
  /** By the number of the player in the engine */
  armies: ReadonlyMap<number, { number: number; x: number; y: number; /** #rrggbb */ colour: string }>
  /** Of the map, in the engine's units */
  width: number
  height: number
  /** Points on a side, and two bytes for each: height, and how deep water stands there */
  ground: number
  heights: Uint8Array
}
export interface View {
  /** Who attacks whom, by their numbers in the engine, and how much, from 0 to 1 */
  wars: readonly (readonly [number, number, number])[]
  alive: ReadonlySet<number>
}
type Plane = OffscreenCanvasRenderingContext2D

/** So much of a second passes from one look of the film to the next: what fades does it at this pace. */
const FADES = { lands: 0.12, trails: 0.22, flash: 7, strike: 26 } as const
interface Flash { x: number; y: number; age: number; size: number; colour: string; isStrike: boolean }

/** Hills lit from the upper left, in night colours */
function paintGround(size: number, heights: Uint8Array): OffscreenCanvas {
  const canvas = new OffscreenCanvas(size, size), to = canvas.getContext('2d')!, image = to.createImageData(size, size)
  const high = (x: number, y: number): number => heights[(Math.min(size - 1, Math.max(0, y)) * size + Math.min(size - 1, Math.max(0, x))) * 2]!
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const deep = heights[(y * size + x) * 2 + 1]!, light = Math.max(-1, Math.min(1, (high(x - 1, y + 1) - high(x + 1, y - 1)) / -14)), up = high(x, y) / 255
    image.data.set(deep ? [8, 24 - deep / 20, 46 - deep / 12, 255] : [26 + up * 46 + light * 20, 32 + up * 40 + light * 21, 38 + up * 30 + light * 20, 255], ((size - 1 - y) * size + x) * 4)
  }
  to.putImageData(image, 0, 0)
  return canvas
}
const lighter = (colour: string): string => '#' + [1, 3, 5].map(i => Math.round(parseInt(colour.slice(i, i + 2), 16) * 0.6 + 255 * 0.4).toString(16).padStart(2, '0')).join('')

export class WarPicture {
  private readonly side: number
  private readonly scale: number
  private readonly land: Land
  private readonly ground: OffscreenCanvas
  private readonly trails: Plane
  private readonly lands: Plane
  /** Whoever moves is lighter than the land of his army. */
  private readonly bright: ReadonlyMap<number, string>
  private flashes: Flash[] = []
  private buildings: { player: number; x: number; y: number }[] = []

  /** `side`: of the square that it draws, in pixels. A map that is not square stands at its lower left. */
  constructor(land: Land, side: number) {
    const plane = (): Plane => new OffscreenCanvas(side, side).getContext('2d')!
    this.side = side
    this.land = land
    this.scale = side / Math.max(land.width, land.height)
    this.ground = paintGround(land.ground, land.heights)
    this.trails = plane()
    this.lands = plane()
    this.bright = new Map([...land.armies].map(([player, { colour }]) => [player, lighter(colour)]))
  }
  private place({ x, y }: { x: number; y: number }): [number, number] { return [x * this.scale, this.side - y * this.scale] }
  private colourOf(player: number): string { return this.land.armies.get(player)?.colour ?? '#888888' }

  /** What somebody holds shines on the ground around his buildings, and fades slowly when they are gone, and so do trails. `looks`: as many looks of the film pass. Not in small parts of one: what is left of a light of eight bits would never go. */
  fade(looks: number): void {
    for (const [plane, by] of [[this.lands, FADES.lands], [this.trails, FADES.trails]] as const) {
      plane.globalCompositeOperation = 'destination-out'
      plane.fillStyle = `rgba(0,0,0,${1 - (1 - by) ** looks})`
      plane.fillRect(0, 0, this.side, this.side)
      plane.globalCompositeOperation = 'source-over'
    }
  }
  /** Flashes burn down, in as small parts as one likes. */
  burn(looks: number): void {
    for (const flash of this.flashes) flash.age += looks
    this.flashes = this.flashes.filter(({ age, isStrike }) => age < (isStrike ? FADES.strike : FADES.flash))
  }
  /** Everybody stands there now, and these have died or been struck. */
  hear(things: Dots, gone: Dots, strikes: Dots): void {
    const { trails, lands } = this, size = this.side / 1080, reach = 20 * size
    this.buildings = []
    for (const { player, kind, ...at } of over(things)) {
      const [x, y] = this.place(at)
      if (kind === 0) {
        this.buildings.push({ player, x, y })
        continue
      }
      const wide = (kind === 1 ? 1.7 : 2.6) * size
      trails.fillStyle = this.bright.get(player) ?? '#fff'
      trails.fillRect(x - wide / 2, y - wide / 2, wide, wide)
    }
    for (const { player, x, y } of this.buildings) {
      const shine = lands.createRadialGradient(x, y, 0, x, y, reach)
      shine.addColorStop(0, `${this.colourOf(player)}30`)
      shine.addColorStop(1, `${this.colourOf(player)}00`)
      lands.fillStyle = shine
      lands.fillRect(x - reach, y - reach, 2 * reach, 2 * reach)
    }
    for (const { kind, ...at } of over(gone)) {
      const [x, y] = this.place(at)
      this.flashes.push({ x, y, age: 0, size: (kind === 0 ? 9 : 3.5) * size, colour: kind === 0 ? '#ffb347' : '#fff2d0', isStrike: false })
    }
    for (const { player, ...at } of over(strikes)) {
      const [x, y] = this.place(at)
      this.flashes.push({ x, y, age: 0, size: 60 * size, colour: this.colourOf(player), isStrike: true })
    }
  }

  /** With its upper left corner where the origin of `to` is */
  draw(to: CanvasRenderingContext2D, { wars, alive }: View, letters = 15): void {
    const { side, scale, land, trails, lands } = this, size = side / 1080, wide = land.width * scale, high = land.height * scale
    to.globalCompositeOperation = 'source-over'
    to.globalAlpha = 1
    to.drawImage(this.ground, 0, side - high, wide, high)
    to.globalAlpha = 0.55
    to.drawImage(lands.canvas, 0, 0)
    to.globalAlpha = 1
    for (const { player, x, y } of this.buildings) {
      to.fillStyle = '#05070a'
      to.fillRect(x - 2.5 * size, y - 2.5 * size, 5 * size, 5 * size)
      to.fillStyle = this.colourOf(player)
      to.fillRect(x - 1.7 * size, y - 1.7 * size, 3.4 * size, 3.4 * size)
    }
    to.globalCompositeOperation = 'lighter'
    for (const [who, whom, strength] of wars) {
      const from = land.armies.get(who), there = land.armies.get(whom)
      if (!from || !there || from === there) continue
      const [x, y] = this.place(from), [u, v] = this.place(there), far = Math.max(1, Math.hypot(u - x, v - y)), bend = Math.min(60 * size, far / 6)
      to.strokeStyle = from.colour
      to.globalAlpha = Math.min(0.9, strength)
      to.lineWidth = (0.8 + 2 * strength) * size
      to.beginPath()
      to.moveTo(x, y)
      to.quadraticCurveTo((x + u) / 2 - (v - y) / far * bend, (y + v) / 2 + (u - x) / far * bend, u, v)
      to.stroke()
    }
    to.globalAlpha = 1
    to.globalCompositeOperation = 'source-over'
    to.drawImage(trails.canvas, 0, 0)
    to.globalCompositeOperation = 'lighter'
    for (const { x, y, age, size: large, colour, isStrike } of this.flashes) {
      const last = isStrike ? FADES.strike : FADES.flash, reach = large * (0.5 + age / last), light = to.createRadialGradient(x, y, 0, x, y, reach)
      to.globalAlpha = Math.max(0, 1 - age / last)
      light.addColorStop(0, '#ffffff')
      light.addColorStop(0.35, colour)
      light.addColorStop(1, '#00000000')
      to.fillStyle = light
      to.fillRect(x - reach, y - reach, reach * 2, reach * 2)
      if (!isStrike) continue
      to.strokeStyle = colour
      to.lineWidth = 2 * size
      to.beginPath()
      to.arc(x, y, reach * 1.15, 0, 7)
      to.stroke()
    }
    to.globalCompositeOperation = 'source-over'
    to.textAlign = 'center'
    to.textBaseline = 'middle'
    for (const [player, army] of land.armies) {
      const [x, y] = this.place(army), lives = alive.has(player)
      to.font = `${lives ? 700 : 400} ${(lives ? letters : letters * 0.8) * size}px system-ui, sans-serif`
      to.lineWidth = letters * size / 4.3
      to.strokeStyle = 'rgba(0,0,0,0.75)'
      to.globalAlpha = lives ? 1 : 0.3
      to.strokeText(`${army.number}`, x, y)
      to.fillStyle = lives ? '#ffffff' : '#9aa4ad'
      to.fillText(`${army.number}`, x, y)
    }
    to.globalAlpha = 1
  }
}

/** Who has hit whom lately: it shines up with a blow and fades. */
export class Wars {
  private readonly all = new Map<string, number>()
  /** `looks` of the film have passed. */
  fade(looks: number): void { for (const [war, strength] of this.all) if (strength < 0.06) this.all.delete(war); else this.all.set(war, strength * 0.9 ** looks) }
  /** One second of blows */
  hear(hits: Dots): void { for (const war of new Set([...over(hits)].map(({ player, kind: whose }) => `${player} ${whose}`))) this.all.set(war, Math.min(1, (this.all.get(war) ?? 0) + 0.12)) }
  get now(): [number, number, number][] { return [...this.all].map(([war, strength]) => [...war.split(' ').map(Number), strength] as [number, number, number]) }
}
