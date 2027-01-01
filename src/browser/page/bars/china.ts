// The frame of the Chinese control bar: grey green steel, horns and twisted bars of bronze, red pipes upon rust. Our own drawing, in the form of the original's, so that all buttons lie where they did.

import { over, type Pen, round, under } from './pen.ts'

const STEEL = { grain: 0.4, worn: 0.4 } as const
const RUST = { grain: 0.35, worn: 0.5, patches: { color: [92, 56, 22], much: 0.3 } } as const
const BRONZE = ['#2c2010', '#8d7850', '#e6d9b8'] as const
const GLASS = { lines: [[40, '#1f1616'], [120, '#2e1c18'], [199, '#47291d']], glow: '#9a9490' } as const

function screen(pen: Pen, left: number, top: number, right: number, inner: readonly [left: number, top: number, right: number], radius: number): void {
  const outer = round(left, top, right, 212, radius), [x0, y0, x1] = inner
  pen.metal(outer, pen.down([top, '#79857a'], [top + 8, '#5d685e'], [130, '#6a7466'], [190, '#67644f'], [201, '#4a3c28']), STEEL)
  pen.inner(outer, 1, 1.2, 1.5, '#c5d0c390')
  pen.inner(outer, -1.2, 0, 2, '#1a201ac0')
  pen.line(over(left + 0.5, top + 0.5, right - 0.5, radius), 1.1, pen.across([left, '#a8b5a600'], [left + radius * 1.1, '#f4f8f2'], [right - radius * 1.2, '#f4f8f2'], [right, '#7c887a00']))
  pen.fill(round(x0 - 0.8, y0 - 0.8, x1 + 0.8, 196.4, 10), '#0b0d0a')
  pen.glass(x0, y0, x1, 195.4, 9.5, GLASS)
  pen.line(over(x0 - 0.4, y0 - 0.6, x1 + 0.4, 10), 1.1, pen.across([x0, '#5f8a4000'], [x0 + 9, '#b6f08a'], [(x0 + x1) / 2, '#e2ffc4'], [x1 - 9, '#a8e07c'], [x1, '#5f8a4000']))
  pen.line(under(x0 - 0.3, x1 + 0.3, 195.8, 10), 1.1, pen.across([x0, '#8a7c6200'], [x0 + 9, '#fffaf0'], [x1 - 9, '#fffaf0'], [x1, '#8a7c6200']))
}

/** A red pipe with the line of light that lies below it. */
function red(pen: Pen, path: string, wide: number, below: readonly [x: number, y: number]): void {
  const { paper } = pen
  pen.paper.save()
  paper.translate(...below)
  pen.line(path, 1.3, '#d9cfa8')
  paper.restore()
  pen.line(path, wide + 1.4, '#1c0302')
  pen.line(path, wide, '#8c0505')
  paper.save()
  paper.translate(-0.3, -0.4)
  pen.line(path, wide * 0.72, '#c90c0a')
  paper.translate(-0.2, -0.5)
  pen.line(path, wide * 0.42, '#ee2b24')
  paper.translate(0, -0.25)
  pen.line(path, wide * 0.16, '#ff9a8c')
  paper.restore()
}

/** The horn at the upper left, and the groove with the dark bar. */
function horn(pen: Pen): void {
  // The horn, and the twisted bronze below it
  pen.fill('M128 21H150L176 28L190 34V41H128z', pen.down([20, '#39402f'], [30, '#1e2018'], [41, '#14120c']))
  pen.twist(131, 178, 27, 35.6, 9.6, BRONZE, 0.55)
  const tip = 'M170 30C178 33 190 34 197.4 27.6C197.6 34 192 39.6 181 42L176 40C178 37 176 33 170 30z'
  pen.metal(tip, pen.down([28, '#e2d6b4'], [33, '#a08a5c'], [37, '#5e4a28'], [42, '#2c200e']), { grain: 0.3, worn: 0.3 })
  pen.line('M172 31.4C181 34 190 34 197 28.4', 1.4, pen.across([172, '#a8956a'], [184, '#fffdf4'], [197, '#e8dcc0']))
  const upper = 'M128 19.4H146C164 20 176 26 190 30.6C181 31.4 176 31 166 27.4C158 24.6 148 24 128 24z'
  pen.metal(upper, pen.down([19, '#ffffff'], [22, '#dfe3e0'], [26, '#8a928c'], [31, '#5a625a']), { grain: 0.15, worn: 0.25 })
  pen.line('M129 20.2H146C163 20.6 174 26 187 30.2', 1.3, '#ffffff')

  // The groove with the dark bar
  pen.fill('M20 27H98L104 37H20z', '#090807')
  pen.twist(21, 99, 30.4, 35.4, 9.4, ['#0b0b0c', '#3a393b', '#6f6e72'], 0.6)
  pen.fill('M20 27H98V31H20z', pen.down([27, '#000000'], [31, '#00000000']))
}

/** The plate with the lamp that says that one is attacked. */
function lamp(pen: Pen): void {
  const plate = 'M-2 18.6H127.6Q129.4 18.6 130 20.6L136.8 37.4Q137 40 134.6 40H104.6Q102.4 40 101 38.6L92 28.8Q91 27.8 89 27.8H-2z'
  pen.shade(plate, 0.4, 1, 2.4, '#000000c0')
  pen.metal(plate, pen.down([18, '#8b807a'], [22, '#625957'], [30, '#554d4c'], [40, '#6e6562']), { grain: 0.35, worn: 0.35 })
  pen.inner(plate, 0.6, 1, 1.4, '#cdbfb690')
  pen.inner(plate, -1, -1, 1.6, '#1a1412b0')
  pen.line('M-1 20.4H127', 1.8, pen.across([0, '#cdb9ac'], [20, '#fff8f2'], [110, '#fff8f2'], [128, '#b5a298']))
  const glass = 'M101.4 23.4H121.4Q123 23.4 123.8 24.8L128.8 32.6Q129.4 34.4 127.4 34.4H109.6Q108 34.4 107 33L101 25Q100.2 23.4 101.4 23.4z'
  pen.line(glass, 1.6, '#0d0808')
  pen.fill(glass, pen.along(101, 24, 128, 34, [0, '#8d4a35'], [0.5, '#6e3525'], [1, '#92503a']))
  pen.fill('M103 24.6H120.6L122 27H104.6z', pen.across([102, '#ffe9df'], [112, '#fffaf6'], [122, '#e0a890']))
  pen.line('M110 33.2H127', 1.1, '#e6b49c')
  pen.inner(glass, 0, 0, 1.6, '#3a120a')
}

/** A plate of steel with a cut corner, and a screw in it. */
function corner(pen: Pen, shape: string, edge: string, screws: readonly (readonly [x: number, y: number])[]): void {
  pen.shade(shape, 0, 0.8, 2.4, '#000000d0')
  pen.metal(shape, pen.down([25, '#6b7468'], [50, '#4d5549'], [90, '#636a5c'], [150, '#55584a'], [201, '#5a5c4c']), { grain: 0.45, worn: 0.45 })
  pen.inner(shape, 0, -1, 1.6, '#00000090')
  pen.line(edge, 1.5, '#fdfefa')
  for (const [x, y] of screws) pen.bolt(x, y, 2.6, '#ffffff', '#8c867a', '#1d1a14')
}

/** What lies between the glasses, above the middle one. */
function works(pen: Pen): void {
  // Rust behind everything
  pen.metal('M183 47L226 84H183z', pen.down([46, '#4a2c12'], [64, '#6a4a26'], [84, '#4e3418']), RUST)
  pen.fill('M182 66H616V84H182z', pen.across([182, '#00000000'], [214, '#0b0805'], [590, '#0b0805'], [616, '#00000000']))
  pen.metal('M592 84L640 42H800V84z', pen.down([42, '#3c2410'], [60, '#64451f'], [70, '#3a2510']), RUST)

  // The rail that runs from one blade to the other
  const rail = 'M226 60C234 60 238 62.6 248 62.6H552C562 62.6 572 60 582 56L578 64C566 68 560 69.6 548 69.6H246C238 69.6 232 67 226 66z'
  pen.metal(rail, pen.down([59, '#c8b596'], [64, '#8a6a42'], [67, '#5a3d1c'], [70, '#2a1a0a']), { grain: 0.35, worn: 0.35 })
  pen.line('M234 61.4C240 62.8 242 64.4 250 64.4H550C560 64.2 570 61.4 578 58', 2, pen.across([234, '#cdb89c'], [256, '#ffffff'], [540, '#ffffff'], [578, '#d6c4aa']))

  // Blades, with the twisted bars that they hold
  for (const [x0, x1, shape, lean] of [[210, 256, 'M210 65L240 66L256 69V78L240 81.4L210 84z', 0.55], [544, 598, 'M598 65L562 66L544 69V78L562 81.4L598 84z', -0.55]] as const) {
    pen.fill(shape, '#070503')
    pen.within(shape, () => {
      pen.twist(x0, x1, 65, 82.4, 8.4, BRONZE, lean)
      pen.fill(`M${x0} 64H${x1}V84H${x0}z`, pen.down([64, '#00000050'], [68, '#00000000'], [75, '#00000000'], [79, '#00000090'], [84, '#000000e0']))
    })
    pen.inner(shape, 0, 0, 2, '#000000c0')
  }
  for (const [x0, x1] of [[254.4, 262], [538, 545.6]] as const) {
    pen.fill(`M${x0} 69H${x1}V79.4H${x0}z`, '#050403')
    for (let i = 0; i < 3; i++) pen.fill(`M${x0 + 0.5 + i * 2.5} 69.6h1.7v9.2h-1.7z`, pen.down([69.6, '#5c5a50'], [71.6, '#ffffff'], [73.4, '#8c8a7c'], [76, '#26251e'], [78.8, '#5a5c3e']))
  }
  const left = 'M183 46C190 46 195 42 198 37Q200 33 204 33.4Q208 34 211 37L244 68.6L240 71C230 66 220 68 214 65.6L190 46.6z'
  const right = 'M612 50C606 46 609 41 609 38.6Q605 37.4 601 40L569 66.6L574 69C582 65 590 68 597 66L626 50z'
  for (const [shape, edge, x0, x1] of [[left, 'M202.6 35L242 68.6', 190, 244], [right, 'M606 39.6L572 67.6', 626, 569]] as const) {
    pen.shade(shape, 0.5, 1.4, 3, '#000000d0')
    pen.metal(shape, pen.along(x0, 60, x1, 42, [0, '#4a3e26'], [0.4, '#4e5849'], [1, '#717c70']), { grain: 0.45, worn: 0.5, patches: { color: [74, 58, 30], much: 0.16 } })
    pen.inner(shape, 0, -1.4, 2.4, '#00000080')
    pen.line(edge, 3.6, '#555d55')
    pen.line(edge, 2.8, '#c9cec9')
    pen.line(edge, 1.3, '#ffffff')
  }
  red(pen, 'M181 46.6L223.6 82.4', 5.4, [-2.6, 4.2])
}

/** The bar on which the box for the money stands. */
function rod(pen: Pen): void {
  pen.fill('M262 70H538V83H262z', '#020302')
  pen.fill('M262 70.4H538V73.4H262z', pen.down([70.4, '#7e8682'], [71.6, '#ffffff'], [72.6, '#cfd6d2'], [73.4, '#4a504c']))
  pen.fill('M262 75.2H538V77.6H262z', pen.down([75.2, '#40512e'], [76.2, '#7c9a5c'], [77.6, '#2c3a1e']))
}

/** The box for the money, what holds it, and the red pipe behind. */
function money(pen: Pen): void {
  pen.fill('M330 48H470L492 70H308z', pen.down([48, '#120404'], [60, '#2a0607'], [70, '#1c0405']))
  for (const [turn, x] of [[1, 0], [-1, 799]] as const) {
    pen.paper.save()
    pen.paper.transform(turn, 0, 0, 1, x, 0)
    pen.line('M330 51C334 45 338 44.6 346 44.6', 1.6, '#c6b9a8')
    pen.line('M331 53C335 48 338 47.4 346 47.4', 1.6, '#2a2622')
    red(pen, 'M295 73L329.6 42.4Q332.6 39.8 337 39.8H346', 5.8, [1.2, 3])
    const bracket = 'M305 70.6L322.6 51.6Q324 50 326.4 50H333.6Q336 50 337.4 51.4L352.6 70.6z'
    pen.shade(bracket, 0, 0.6, 2, '#000000c0')
    pen.metal(bracket, pen.down([50, '#6a6052'], [60, '#4c4438'], [70, '#3a342a']), { grain: 0.45, worn: 0.45 })
    pen.line('M307 69.4L324 51.4', 1.5, '#a89878')
    pen.line('M336.2 51.4L351 69.4', 1.5, '#857658')
    pen.line('M324.4 50.9H334.6', 1.9, '#ffffff')
    pen.bolt(329.4, 60.6, 4.6, '#ffffff', '#6e6250', '#1a150d')
    pen.line('M327 64.6H332', 1.1, '#e9e0c8', 'round')
    pen.paper.restore()
  }
  const box = round(341.6, 33.6, 457.6, 60.8, 7)
  pen.shade(box, 0, 1, 3, '#000000d0')
  pen.metal(box, pen.down([33, '#a89c86'], [40, '#6c6350'], [52, '#5a5140'], [61, '#3a3324']), { grain: 0.4, worn: 0.4 })
  pen.inner(box, 1.2, 1, 1.5, '#d8ccb090')
  pen.inner(box, -1.4, -0.4, 1.8, '#1a140890')
  pen.line(over(342.6, 35, 456.6, 6.4), 2, pen.across([342, '#a0937a00'], [350, '#ffffff'], [430, '#fffaf0'], [448, '#d6c8a8'], [457, '#a0937a00']))
  pen.glass(347.4, 38, 451.6, 57, 3, { lines: [[38, '#241a18'], [57, '#2e201c']], glow: '#3a302c' })
  pen.line('M349 38.2H450', 1, '#f0f0b8')
  pen.line('M347.6 56.4Q348.4 57.8 350 57.8H449Q450.6 57.8 451.4 56.4', 1.9, '#fffdf6')
  pen.line('M349 60.2H450', 1, '#d8d49a')
}

const star = (x: number, y: number, radius: number): string => `M${Array.from({ length: 10 }, (_, i) => {
  const turn = (i * Math.PI) / 5, far = i % 2 ? radius * 0.42 : radius
  return `${x + far * Math.sin(turn)} ${y - far * Math.cos(turn)}`
}).join('L')}z`

/** At the right: the other horn, with a place for each of two buttons under it, and the red pipe around them. */
function places(pen: Pen): void {
  pen.fill('M622 36L640 29H800V40H622z', pen.down([27, '#4c5442'], [32, '#2b3022'], [40, '#15130c']))
  const tip = 'M611 33.4C614 38 622 40.4 634 37L640 44C632 50 618 48 612.6 40C611.4 38 611 36 611 33.4z'
  pen.metal(tip, pen.down([33, '#e8dcbc'], [38, '#a8925f'], [43, '#5f4b28'], [49, '#2c200e']), { grain: 0.3, worn: 0.3 })
  pen.line('M611.6 34.4C614.6 38.6 624 40 634 37', 1.3, '#fffdf4')
  for (const [from, to] of [[624, 640], [686, 713], [769, 801]] as const) pen.twist(from, to, 32, 38.6, 9.4, BRONZE, 0.55)
  const horn = 'M614 41C624 31 640 25 664 25H801V29.6H668C648 29.6 634 32 622 39z'
  pen.metal(horn, pen.down([25, '#ffffff'], [27.6, '#d6dbd7'], [30, '#7e8680'], [40, '#5b635b']), { grain: 0.15, worn: 0.25 })
  pen.line('M619 37C630 30 644 26.6 664 26.4H800', 1.4, '#ffffff')

  red(pen, 'M592 84L626 52.6C633 46.6 638.4 45.6 638.4 54V58Q638.4 63.4 643.4 63.4H683Q688.4 63.4 688.8 58V48Q689 42.6 694 42.6H703.4Q708.4 42.6 708.6 48V58Q708.8 63.4 714 63.4H764Q770 63.4 770.2 57V46Q770.4 39.8 776 39.8H802', 4.6, [0.8, 3.4])
  for (const [x0, x1] of [[640.4, 686.4], [712, 769.4]] as const) {
    const plate = round(x0, 32.6, x1, 60, 2.4)
    pen.line(plate, 2, '#0d0a08')
    pen.metal(plate, pen.down([32, '#7c726c'], [40, '#625956'], [60, '#4c4543']), { grain: 0.4, worn: 0.35 })
    pen.inner(plate, 0.8, 0.8, 1.2, '#b8aca490')
    pen.inner(plate, -1, -1.2, 1.4, '#00000090')
    pen.line(`M${x0 + 2.6} 34.6H${x1 - 2.4}`, 1.8, '#f6efe8')
    pen.line(`M${x0 + 2} 57.6H${x1 - 2}`, 0.8, '#00000080')
  }
  const signs = ['M654.4 42H671.6L663 51.6z', star(727.4, 46.2, 4.6), star(741, 45.4, 9), star(754.6, 46.2, 4.6)]
  for (const sign of signs) {
    pen.fill(sign, '#1b1512')
    pen.inner(sign, 0.8, 1, 1, '#000')
  }
}

export function drawChina(pen: Pen): void {
  horn(pen)
  works(pen)
  money(pen)
  rod(pen)
  places(pen)
  screen(pen, 176, 83, 618, [185.6, 89.2, 606.6], 10)
  // The glass is parted where the small buttons end.
  for (const wide of [5, 3.6, 2.2, 1]) pen.line('M229 94V192', wide, pen.down([92, '#6a605a00'], [106, '#6a605a2c'], [180, '#6a605a24'], [192, '#6a605a00']))
  screen(pen, -0.5, 36, 182.6, [6, 42, 174.8], 13)
  screen(pen, 609, 70, 800.5, [619.6, 76, 793.4], 14)
  lamp(pen)
  for (const [x, top] of [[173, 82], [606.6, 82]] as const) {
    const wide = 12.6, pole = x < 400 ? `M${x + 13} ${top}C${x + 7} ${top + 1} ${x + 1} ${top + 8} ${x} ${top + 22}V202H${x + wide}V${top + 18}C${x + wide} ${top + 10} ${x + wide - 2} ${top + 4} ${x + 13} ${top}z` : `M${x + 1} ${top}C${x + 7} ${top + 1} ${x + 13} ${top + 8} ${x + wide} ${top + 22}V202H${x}V${top + 18}C${x} ${top + 10} ${x + 2} ${top + 4} ${x + 1} ${top}z`
    pen.shade(pole, 0, 0, 4, '#000')
    pen.within(pole, () => {
      pen.turned(x + wide, top, 90, () => pen.twist(0, 122, 0, wide, 7.55, BRONZE, x < 400 ? -0.5 : -0.5))
      pen.fill(`M${x} ${top}v17l${wide} -4V${top}z`, pen.across([x, '#3a2c16'], [x + wide * 0.32, '#9c8658'], [x + wide * 0.5, '#fffaf0'], [x + wide * 0.64, '#b8a272'], [x + wide, '#3a2c16']))
      pen.fill(`M${x} ${top + 17}L${x + wide} ${top + 13}V${top + 17}L${x} ${top + 21.4}z`, '#150e06d0')
      pen.inner(pole, 1, 0, 2, '#1a1206c0')
      pen.inner(pole, -1, 0, 2, '#1a1206c0')
    })
  }
  corner(pen, 'M-2 27.6H20.4Q22 27.6 22.4 29L23 32.4Q23 34 22 35.4L9 49.4Q8 50.6 6 50.6H-2z', 'M-2 28.6H20.6', [[1, 36.6], [1, 43.4]])
  corner(pen, 'M802 68H780Q778 68 778.4 70V73.6Q778.4 75 779.4 76L794 91.4Q795 92.4 796.6 92.4H802z', 'M802 69H779.4', [[798.4, 76]])
  corner(pen, 'M-2 186H4Q6 186 7.4 187.4L20 201V204H-2z', 'M-2 186.9H5L18.6 201', [[1, 194]])
  corner(pen, 'M802 186H795.4Q793.4 186 792 187.4L779 201V204H802z', 'M802 186.9H794.6L781 201', [[798.6, 194]])
}
