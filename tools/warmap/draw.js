// @ts-check
/** Draws a war from above, in a page. All of it is made here: the ground out of its heights, the armies as light in their colours. */

/** @typedef {{ player: number, number: number, x: number, y: number, colour: string }} Army */
/** @typedef {{ clock: string, things: Uint8Array, gone: Uint8Array, strikes: Uint8Array, wars: [number, number, number][], alive: number[], sizes: number[], said: string[], past: number[], share: number, winner: string | null }} Moment */

const MAP = 1080
/** @type {CanvasRenderingContext2D} */ let screen
/** @type {OffscreenCanvas} */ let ground
/** @type {OffscreenCanvasRenderingContext2D} */ let trails, lands
/** @type {Map<number, Army>} */ let armies
/** Whoever moves is lighter than the land of his army. @type {Map<number, string>} */ let bright
/** @type {{ x: number, y: number, age: number, size: number, colour: string }[]} */ let flashes = []
let scale = 1, size = [MAP, MAP], title = '', line = '', shown = 0

/** @param {{ width: number, height: number, ground: number, armies: Army[], title: string, line: string }} war @param {Uint8Array} heights */
export function begin(war, heights) {
  const canvas = /** @type {HTMLCanvasElement} */ (document.querySelector('canvas'))
  screen = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d'))
  ;({ title, line } = war)
  armies = new Map(war.armies.map(army => [army.player, army]))
  const lighter = (/** @type {string} */ colour) => '#' + [1, 3, 5].map(i => Math.round(parseInt(colour.slice(i, i + 2), 16) * 0.6 + 255 * 0.4).toString(16).padStart(2, '0')).join('')
  bright = new Map(war.armies.map(army => [army.player, lighter(army.colour)]))
  // A map that is not square stands at the lower left.
  scale = MAP / Math.max(war.width, war.height)
  size = [war.width * scale, war.height * scale]
  const plane = () => /** @type {OffscreenCanvasRenderingContext2D} */ (new OffscreenCanvas(MAP, MAP).getContext('2d'))
  ;[trails, lands] = [plane(), plane()]
  ground = paintGround(war.ground, heights)
}
/** Hills lit from the upper left, in night colours @param {number} size @param {Uint8Array} heights */
function paintGround(size, heights) {
  const canvas = new OffscreenCanvas(size, size), to = /** @type {OffscreenCanvasRenderingContext2D} */ (canvas.getContext('2d')), image = to.createImageData(size, size)
  const high = (/** @type {number} */ x, /** @type {number} */ y) => heights[(Math.min(size - 1, Math.max(0, y)) * size + Math.min(size - 1, Math.max(0, x))) * 2] ?? 0
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const deep = heights[(y * size + x) * 2 + 1] ?? 0, at = ((size - 1 - y) * size + x) * 4
    const light = Math.max(-1, Math.min(1, (high(x - 1, y + 1) - high(x + 1, y - 1)) / -14)), up = high(x, y) / 255
    const [r, g, b] = deep ? [8, 24 - deep / 20, 46 - deep / 12] : [26 + up * 46 + light * 20, 32 + up * 40 + light * 21, 38 + up * 30 + light * 20]
    image.data.set([r, g, b, 255], at)
  }
  to.putImageData(image, 0, 0)
  return canvas
}
/** @param {Uint8Array} dots @param {(player: number, kind: number, x: number, y: number) => void} each */
function over(dots, each) {
  for (let i = 0; i < dots.length; i += 6) each(dots[i] ?? 0, dots[i + 1] ?? 0, ((dots[i + 2] ?? 0) | (dots[i + 3] ?? 0) << 8) * scale, MAP - ((dots[i + 4] ?? 0) | (dots[i + 5] ?? 0) << 8) * scale)
}
/** @param {Moment} now */
export function draw(now) {
  const alive = new Set(now.alive), colourOf = (/** @type {number} */ player) => armies.get(player)?.colour ?? '#888'
  // What somebody holds shines on the ground around his buildings, and fades slowly when they are gone.
  lands.globalCompositeOperation = 'destination-out'
  lands.fillStyle = 'rgba(0,0,0,0.12)'
  lands.fillRect(0, 0, MAP, MAP)
  lands.globalCompositeOperation = 'source-over'
  trails.globalCompositeOperation = 'destination-out'
  trails.fillStyle = 'rgba(0,0,0,0.22)'
  trails.fillRect(0, 0, MAP, MAP)
  trails.globalCompositeOperation = 'source-over'
  /** @type {[number, number, number, number][]} */ const buildings = []
  over(now.things, (player, kind, x, y) => {
    if (kind === 0) return void buildings.push([player, kind, x, y])
    const size = kind === 1 ? 1.7 : 2.6
    trails.fillStyle = bright.get(player) ?? '#fff'
    trails.fillRect(x - size / 2, y - size / 2, size, size)
  })
  for (const [player, , x, y] of buildings) {
    const shine = lands.createRadialGradient(x, y, 0, x, y, 20)
    shine.addColorStop(0, `${colourOf(player)}30`)
    shine.addColorStop(1, `${colourOf(player)}00`)
    lands.fillStyle = shine
    lands.fillRect(x - 20, y - 20, 40, 40)
  }
  screen.globalCompositeOperation = 'source-over'
  screen.globalAlpha = 1
  screen.fillStyle = '#0a0d11'
  screen.fillRect(0, 0, screen.canvas.width, screen.canvas.height)
  screen.drawImage(ground, 0, MAP - (size[1] ?? MAP), size[0] ?? MAP, size[1] ?? MAP)
  screen.globalAlpha = 0.55
  screen.drawImage(lands.canvas, 0, 0)
  screen.globalAlpha = 1
  for (const [player, , x, y] of buildings) {
    screen.fillStyle = '#05070a'
    screen.fillRect(x - 2.5, y - 2.5, 5, 5)
    screen.fillStyle = colourOf(player)
    screen.fillRect(x - 1.7, y - 1.7, 3.4, 3.4)
  }
  screen.globalCompositeOperation = 'lighter'
  for (const [who, whom, strength] of now.wars) {
    const from = armies.get(who), to = armies.get(whom)
    if (!from || !to) continue
    const [x, y, u, v] = [from.x * scale, MAP - from.y * scale, to.x * scale, MAP - to.y * scale], far = Math.hypot(u - x, v - y), bend = Math.min(60, far / 6)
    screen.strokeStyle = from.colour
    screen.globalAlpha = Math.min(0.9, strength)
    screen.lineWidth = 0.8 + 2 * strength
    screen.beginPath()
    screen.moveTo(x, y)
    screen.quadraticCurveTo((x + u) / 2 - (v - y) / far * bend, (y + v) / 2 + (u - x) / far * bend, u, v)
    screen.stroke()
  }
  screen.globalAlpha = 1
  screen.globalCompositeOperation = 'source-over'
  screen.drawImage(trails.canvas, 0, 0)
  screen.globalCompositeOperation = 'lighter'
  over(now.gone, (player, kind, x, y) => flashes.push({ x, y, age: 0, size: kind === 0 ? 9 : 3.5, colour: kind === 0 ? '#ffb347' : '#fff2d0' }))
  over(now.strikes, (player, _, x, y) => flashes.push({ x, y, age: 0, size: 60, colour: colourOf(player) }))
  for (const flash of flashes) {
    const last = flash.size > 50 ? 26 : 7, left = 1 - flash.age / last, wide = flash.size * (0.5 + flash.age / last)
    const light = screen.createRadialGradient(flash.x, flash.y, 0, flash.x, flash.y, wide)
    screen.globalAlpha = Math.max(0, left)
    light.addColorStop(0, '#ffffff')
    light.addColorStop(0.35, flash.colour)
    light.addColorStop(1, '#00000000')
    screen.fillStyle = light
    screen.fillRect(flash.x - wide, flash.y - wide, wide * 2, wide * 2)
    if (flash.size > 50) {
      screen.strokeStyle = flash.colour
      screen.lineWidth = 2
      screen.beginPath()
      screen.arc(flash.x, flash.y, wide * 1.15, 0, 7)
      screen.stroke()
    }
    flash.age++
  }
  flashes = flashes.filter(flash => flash.age < (flash.size > 50 ? 26 : 7))
  screen.globalCompositeOperation = 'source-over'
  screen.globalAlpha = 1
  screen.textAlign = 'center'
  screen.textBaseline = 'middle'
  for (const army of armies.values()) {
    const [x, y] = [army.x * scale, MAP - army.y * scale], lives = alive.has(army.player)
    screen.font = `${lives ? 700 : 400} ${lives ? 15 : 12}px system-ui, sans-serif`
    screen.lineWidth = 3.5
    screen.strokeStyle = 'rgba(0,0,0,0.75)'
    screen.globalAlpha = lives ? 1 : 0.3
    screen.strokeText(`${army.number}`, x, y)
    screen.fillStyle = lives ? '#ffffff' : '#9aa4ad'
    screen.fillText(`${army.number}`, x, y)
  }
  screen.globalAlpha = 1
  side(now)
  if (now.winner) crown(now, now.winner)
}
/** One is left: who, over the whole map @param {Moment} now @param {string} name */
function crown(now, name) {
  const army = armies.get(now.alive[0] ?? 0)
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
  for (const [what, size, y, colour] of /** @type {const} */ ([[`Number ${army.number} has won`, 78, 10, army.colour], [name, 40, 68, '#ffffff'], [`${armies.size - 1} armies beaten in ${now.clock}`, 26, 112, '#a9b6c1']])) {
    screen.font = `700 ${size}px system-ui, sans-serif`
    screen.fillStyle = colour
    screen.fillText(what, MAP / 2, MAP / 2 + y - 20)
  }
  screen.globalAlpha = 1
}
/** @param {Moment} now */
function side(now) {
  const left = MAP + 48, wide = screen.canvas.width - left - 48
  const text = (/** @type {string} */ what, /** @type {number} */ x, /** @type {number} */ y, /** @type {string} */ font, colour = '#e8edf2', /** @type {CanvasTextAlign} */ align = 'left') => {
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
  now.said.slice(-4).forEach((what, i, all) => text(what, left, 944 + i * 30, '400 21px', i === all.length - 1 ? '#ffffff' : '#7f8c97'))
}
