// The pictures of a film of a war (tools/warmap.ts), in a page: the map from above (src/warmap/picture.ts), and beside it how many live and who is the strongest.

import { type Land, WarPicture } from '../../src/warmap/picture.ts'

export interface War extends Omit<Land, 'armies' | 'heights'> { armies: { player: number; number: number; x: number; y: number; colour: string }[]; title: string; line: string }
/** Whose squad it is, where it is, and the piece of the map to which it goes to look */
export type Squad = [player: number, x: number, y: number, toX: number, toY: number]
export interface Moment {
  squads: Squad[]
  clock: string; things: Uint8Array; gone: Uint8Array; strikes: Uint8Array; wars: [number, number, number][]
  alive: number[]; sizes: number[]; said: string[]; past: number[]; share: number; winner: string | null
}

const MAP = 1080
let screen: CanvasRenderingContext2D, picture: WarPicture, armies: Map<number, War['armies'][number]>
let title = '', line = '', shown = 0, scale = 1

export function begin(war: War, heights: Uint8Array): void {
  screen = document.querySelector('canvas')!.getContext('2d')!
  ;({ title, line } = war)
  scale = MAP / Math.max(war.width, war.height)
  armies = new Map(war.armies.map(army => [army.player, army]))
  picture = new WarPicture({ ...war, armies, heights }, MAP)
}
export function draw(now: Moment): void {
  picture.fade(1)
  picture.burn(1)
  picture.hear(now.things, now.gone, now.strikes)
  screen.globalCompositeOperation = 'source-over'
  screen.globalAlpha = 1
  screen.fillStyle = '#0a0d11'
  screen.fillRect(0, 0, screen.canvas.width, screen.canvas.height)
  picture.draw(screen, { wars: now.wars, alive: new Set(now.alive) })
  now.squads.forEach(search)
  side(now)
  if (now.winner) crown(now, now.winner)
}
/** A few who look for somebody: a ring around them, and a broken line to where they look next */
function search([player, x, y, toX, toY]: Squad): void {
  const [fromX, fromY, endX, endY] = [x * scale, MAP - y * scale, toX * scale, MAP - toY * scale]
  screen.strokeStyle = armies.get(player)?.colour ?? '#ffffff'
  screen.lineWidth = 2
  screen.globalAlpha = 0.55
  screen.setLineDash([3, 6])
  screen.beginPath()
  screen.moveTo(fromX, fromY)
  screen.lineTo(endX, endY)
  screen.stroke()
  screen.setLineDash([])
  screen.globalAlpha = 0.95
  for (const [atX, atY, size] of [[fromX, fromY, 10], [endX, endY, 4]] as const) {
    screen.beginPath()
    screen.arc(atX, atY, size, 0, 2 * Math.PI)
    screen.stroke()
  }
  screen.globalAlpha = 1
}
/** One is left: who, over the whole map */
function crown(now: Moment, name: string): void {
  const army = armies.get(now.alive[0]!)
  if (!army) return
  shown = Math.min(1, shown + 0.05)
  screen.globalAlpha = shown
  screen.fillStyle = 'rgba(5,7,10,0.72)'
  screen.fillRect(0, MAP / 2 - 150, MAP, 300)
  screen.fillStyle = army.colour
  screen.fillRect(0, MAP / 2 - 150, MAP, 5)
  screen.fillRect(0, MAP / 2 + 145, MAP, 5)
  screen.textAlign = 'center'
  screen.textBaseline = 'alphabetic'
  for (const [what, size, y, colour] of [[`Number ${army.number} has won`, 78, 10, army.colour], [name, 40, 68, '#ffffff'], [`${armies.size - 1} armies beaten in ${now.clock}`, 26, 112, '#a9b6c1']] as const) {
    screen.font = `700 ${size}px system-ui, sans-serif`
    screen.fillStyle = colour
    screen.fillText(what, MAP / 2, MAP / 2 + y - 20)
  }
  screen.globalAlpha = 1
}
function side(now: Moment): void {
  const left = MAP + 48, wide = screen.canvas.width - left - 48
  const text = (what: string, x: number, y: number, font: string, colour = '#e8edf2', align: CanvasTextAlign = 'left'): void => {
    screen.font = `${font} system-ui, sans-serif`
    screen.textAlign = align
    screen.textBaseline = 'alphabetic'
    screen.fillStyle = colour
    screen.fillText(what, x, y)
  }
  text(title, left, 82, '700 42px')
  text(line, left, 116, '400 21px', '#93a1ad')
  text(now.clock, left, 212, '300 62px')
  text('of the game', left, 242, '400 18px', '#93a1ad')
  text(`${now.alive.length}`, left + wide, 212, '700 84px', '#ffffff', 'right')
  text('still alive', left + wide, 242, '400 18px', '#93a1ad', 'right')
  // How many lived when
  screen.strokeStyle = '#2b343d'
  screen.lineWidth = 1
  screen.strokeRect(left, 268, wide, 70)
  screen.beginPath()
  now.past.forEach((many, i) => screen.lineTo(left + wide * now.share * i / Math.max(1, now.past.length - 1), 338 - 66 * many / armies.size))
  screen.strokeStyle = '#ffffff'
  screen.lineWidth = 2
  screen.stroke()
  const order = now.alive.map((player, i) => ({ army: armies.get(player), size: now.sizes[i] ?? 0 })).sort((a, b) => b.size - a.size).slice(0, 18), most = Math.max(1, order[0]?.size ?? 1)
  text('The strongest: units and buildings', left, 384, '400 18px', '#93a1ad')
  order.forEach(({ army, size }, i) => {
    if (!army) return
    const y = 412 + i * 27
    screen.fillStyle = army.colour
    screen.fillRect(left + 44, y, (wide - 110) * size / most, 17)
    text(`${army.number}`, left + 34, y + 15, '700 18px', '#ffffff', 'right')
    text(`${size}`, left + 52 + (wide - 110) * size / most, y + 15, '400 16px', '#c3cdd6')
  })
  if (now.squads.length) text(`${now.squads.length} ${now.squads.length === 1 ? 'squad searches' : 'squads search'} the map for who hides`, left, 908, '400 18px', '#93a1ad')
  now.said.slice(-4).forEach((what, i, all) => text(what, left, 944 + i * 30, '400 21px', i === all.length - 1 ? '#ffffff' : '#7f8c97'))
}
