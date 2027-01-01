// The frame of the control bar of the GLA: rusty plates, bolts, cables, brass pipes, and two cases of raw steel for the buttons. Our own drawing, in the form of the original's, so that all buttons lie where they did.

import { over, type Pen, round, under } from './pen.ts'

const RUST = { grain: 0.4, worn: 0.6, patches: { color: [84, 56, 30], much: 0.34 } } as const
const OLIVE = { grain: 0.4, worn: 0.55, patches: { color: [72, 52, 26], much: 0.28 } } as const
const RAW = { grain: 0.6, worn: 0.9 } as const
const GLASS = { lines: [[40, '#0a140a'], [120, '#0f1d0e'], [199, '#1c3010']], glow: '#8a928a' } as const

function screen(pen: Pen, left: number, top: number, right: number, inner: readonly [left: number, top: number, right: number], radius: number, from?: number): void {
  const outer = round(left, top, right, 212, radius), [x0, y0, x1] = inner
  pen.metal(outer, pen.down([top, '#a58d66'], [top + 7, '#846c48'], [130, '#7c6644'], [201, '#4c361e']), RUST)
  pen.inner(outer, 0.8, 1, 1.4, '#e8d0a890')
  pen.inner(outer, -1.2, 0, 2, '#1a0e04c0')
  pen.line(over(left + 0.5, top + 0.5, right - 0.5, radius), 1, pen.across([left, '#b0967000'], [left + radius * 1.1, '#fff6e2'], [right - radius * 1.2, '#f0dcb8'], [right, '#a0845c00']))
  pen.fill(round(x0 - 1, y0 - 1, x1 + 1, 196.6, 12), '#090604')
  pen.glass(x0, y0, x1, 195.4, 11, { ...GLASS, ...(from && { from }) })
  pen.line(over(x0 - 0.6, y0 - 0.9, x1 + 0.6, 12), 0.9, pen.across([x0, '#c48a4c00'], [x0 + 12, '#d8a468'], [x1 - 12, '#d8a468'], [x1, '#c48a4c00']))
  pen.line(under(x0 - 0.3, x1 + 0.3, 196, 12), 1.1, pen.across([x0, '#8a745600'], [x0 + 10, '#e9dcc0'], [(x0 + x1) / 2, '#cdb68c'], [x1 - 10, '#e9dcc0'], [x1, '#8a745600']))
}

const CABLE = ['#0c0a08', '#3c3a38', '#a8a49c'] as const
const cable = (pen: Pen, path: string, wide: number, colors: readonly [string, string, string] = CABLE): void => pen.pipe(path, wide, ...colors)

/** At the upper left: cables, a plate, a bar of steel that ends in the lamp that says that one is attacked. */
function lamp(pen: Pen): void {
  cable(pen, 'M7 20C8 9 18 4.6 27 6.4S46 15 53 20', 3, ['#0d0a06', '#6a5a34', '#b8a468'])
  cable(pen, 'M11 20C13 11 20 8 27 9.4S40 12 46 20', 2.6, ['#0d0a06', '#57482a', '#9c8a54'])
  cable(pen, 'M22 20C23 12 32 10 40 7.6S48 14 54 19.6', 2.2, ['#0d0a06', '#4c4128', '#a89660'])
  pen.line('M31.4 11.4L39.6 9.6', 2.2, '#e8b800')
  pen.line('M31.6 10.8L39.4 9.1', 0.8, '#fff07a')
  cable(pen, 'M91 20C93 14 102 13.4 111 15.4', 3, ['#0d0a06', '#3c3226', '#7a6a4c'])
  pen.line('M102 14.8L110.6 15.6', 1.8, '#d9a800')

  const plate = 'M-2 17.6H119.6Q121 17.6 122 18.6L133.4 27.4H-2z'
  pen.metal(plate, pen.down([17, '#8a6a52'], [21, '#4e3424'], [28, '#36221a']), RUST)
  pen.line('M-1 19H120L131 27.4', 2.3, pen.across([0, '#8c6a58'], [30, '#f0d8cc'], [110, '#f4e2d8'], [132, '#c2a898']))
  pen.line('M-1 20.8H118', 0.8, '#1c100a90')

  pen.fill('M-2 27H186V38H-2z', pen.down([27, '#2c2c2e'], [31, '#161618'], [38, '#101012']))
  pen.metal('M-2 27.4H186V31.4H-2z', pen.down([27.4, '#56565a'], [28.6, '#ffffff'], [29.8, '#dadade'], [31.4, '#4a4a4e']), { grain: 0.15, worn: 0.3 })
  pen.line('M44 33.6H176', 0.9, pen.across([44, '#6a6a6c00'], [60, '#a0a0a2'], [150, '#8a8a8c'], [176, '#6a6a6c00']))
}

/** The round lamp, its cables, and what it is fixed to. */
function knob(pen: Pen): void {
  const block = round(200, 27, 215, 47.6, 1.6)
  pen.metal(block, pen.down([27, '#3c3c40'], [47, '#17171a']), { grain: 0.3, worn: 0.4 })
  pen.inner(block, -1, 0, 1.2, '#00000090')
  pen.fill('M207.6 28.4H212.4V30.2H207.6z', '#f2f2f4')
  pen.fill('M207.6 45H212.4V46.4H207.6z', '#a8a8ac')
  pen.line('M209.8 32V43.6', 1.2, '#00000090')

  for (const [i, x] of [186, 190, 194, 198.4].entries()) cable(pen, `M${x + 2} 44C${x + 1} 58 ${x - 2} 70 ${x - 7 + i} 84`, 3.4, ['#050505', '#2c2c2e', '#8a8a8e'])
  const circle = (radius: number): string => `M${194.4 - radius} 36a${radius} ${radius} 0 1 0 ${2 * radius} 0a${radius} ${radius} 0 1 0 ${-2 * radius} 0z`
  pen.shade(circle(14), 0, 1, 3, '#000')
  pen.fill(circle(14.2), pen.down([22, '#7a7a80'], [30, '#2c2c30'], [50, '#0c0c0e']))
  pen.line('M184 27.6A13 13 0 0 1 204.8 27.6', 1.6, pen.across([184, '#ffffff00'], [191, '#ffffff'], [198, '#ffffff'], [205, '#ffffff00']))
  pen.line('M184.6 44.8A13 13 0 0 0 204.2 44.8', 1, pen.across([184, '#a0a0a400'], [194, '#b8b8bc'], [204, '#a0a0a400']))
  pen.fill(circle(11.4), '#0a0809')
  pen.metal(circle(10.8), pen.ball(194.4, 36, 10.8, 191, 31, [0, '#8a7c7e'], [0.6, '#6c6062'], [1, '#4c4244']), { grain: 0.25, worn: 0.25 })
  pen.inner(circle(10.8), 0, 1, 1.6, '#00000090')
  pen.line('M191.4 27.2H197.6', 1, '#ffffffb0', 'round')
}

/** What lies between the glasses, above the middle one. */
function works(pen: Pen): void {
  const hump = 'M216 84V58C222 55.6 232 56.6 240 56.4S262 58.4 276 59.4S300 61 310 62H494C510 60 530 59.6 545 59.2S566 59 574 61V84z'
  pen.metal(hump, pen.down([56, '#5e4430'], [62, '#3c2a1c'], [70, '#1d130c'], [84, '#0c0806']), RUST)
  pen.line('M220 60.4C236 58.8 262 61 304 62.8', 1.1, '#b89c8880')
  pen.line('M493 62.4C520 60.8 548 60.8 572 62.6', 1.3, pen.across([493, '#f4e0d0'], [520, '#fff6ee'], [572, '#a08a78']))
  pen.fill('M183 66H626V86H183z', pen.down([66, '#14100c'], [84, '#050403']))

  const fin = 'M202 50L206 50.6Q207 50.8 208 51.6L231.6 68V72H200z'
  pen.metal(fin, pen.down([50, '#a08a60'], [60, '#8a7044'], [72, '#4e3a1e']), OLIVE)
  pen.line('M203 50.8L206.6 51.6L231 68.4', 2, pen.down([50, '#f2e4c4'], [68, '#c4ae84']))
  const slope = 'M566 69L596 50Q598 49 600 49H632V64L641 67V69z'
  pen.metal(slope, pen.down([49, '#9a8a58'], [58, '#7c6638'], [68, '#5c3a18']), OLIVE)
  pen.line('M569 68L597 50.6H631', 2, pen.across([569, '#9c8a6a'], [590, '#f0e6c8'], [631, '#a8966c']))
  cable(pen, 'M619.4 49.6C619 42 624 40 632 39', 3.2, ['#0d0804', '#7a5c40', '#d8b898'])

  // Pipes that come out of the cables, their collars, and the long one of brass
  const steel = pen.down([66, '#3c3c3c'], [67.6, '#e8e8dc'], [69, '#fffff4'], [71, '#8c8c80'], [74, '#26262a'], [78, '#5c4a30'], [80.6, '#0c0a08'])
  for (const [turn, x] of [[1, 0], [-1, 801]] as const) {
    pen.paper.save()
    pen.paper.transform(turn, 0, 0, 1, x, 0)
    for (const [y0, y1, wide, colors] of [[70.4, 68.4, 3.4, ['#0e0c08', '#6c6850', '#f0ecc8']], [75, 73, 3.2, ['#0a0806', '#4c4632', '#c8c094']], [79, 78, 3.4, ['#080605', '#3a2818', '#8a6038']]] as const) cable(pen, `M${turn === 1 ? 198 : 200} ${y0 + 1.4}C208 ${y0} 214 ${y1} 234 ${y1}`, wide, colors)
    pen.fill('M215.6 66.8H220.8V80.8H215.6z', steel)
    pen.line('M215.2 66.6V81', 0.9, '#050403')
    pen.line('M221.2 66.6V81', 0.9, '#050403')
    pen.fill('M232 65.6H246.4V81H232z', steel)
    pen.fill('M247.4 64.8H253V82H247.4z', steel)
    pen.fill('M254 66.4H258.6V81H254z', steel)
    for (const at of [231.6, 246.9, 253.5, 259]) pen.line(`M${at} 64.6V82`, 1, '#050403')
    pen.paper.restore()
  }
  pen.fill('M259 64.6H543V81H259z', pen.down([64.6, '#1c1610'], [65.6, '#8c8070'], [67.4, '#a89c88'], [68.4, '#4a3a22'], [69.4, '#7c6430'], [70.5, '#fff6d6'], [71.4, '#d6bd7c'], [72.2, '#2c220c'], [75.2, '#080603'], [76.4, '#6e5420'], [77.2, '#ae8a3e'], [78, '#1c1406'], [81, '#050302']))
  pen.metal('M259 64.6H543V81H259z', '#00000000', { grain: 0.2, worn: 0.35 })
}

/** The box for the money, and what holds it. */
function money(pen: Pen): void {
  const left = 'M300.6 65V62L306 56L319 49.4L326.6 40Q327.6 38.6 329.4 38.6H346V65z', right = 'M454 38.6H473Q475 38.6 476.4 40L491.4 60V65H454z'
  for (const ear of [left, right]) {
    pen.metal(ear, pen.down([38, '#8a8060'], [46, '#5c523a'], [56, '#3c3222'], [65, '#241a10']), OLIVE)
    pen.inner(ear, 0, 1.2, 1.4, '#fff2d880')
    pen.inner(ear, 0, 0, 2.4, '#000000a0')
  }
  pen.line('M328.6 42.4H343.4', 3, '#fbf2ea')
  pen.line('M457 42.4H474', 3, '#fbf2ea')
  pen.line('M327.4 41L321 49', 1.6, '#b0a488')
  pen.line('M475.4 41.4L490 61', 2, pen.down([41, '#c8bc9c'], [61, '#7a6c50']))
  const post = 'M458.4 49.6H468.4V65H458.4z'
  pen.metal(post, pen.across([458, '#565236'], [463, '#8a8660'], [468, '#4a452c']), OLIVE)
  pen.line('M458.4 50.4H468.4', 1.4, '#fdf6e0')
  for (const [path, wide] of [['M303 66C306 58 318 53 340 51', 3], ['M308 66C312 60 322 56.4 340 54.6', 2.8], ['M314 66.4C318 62.4 326 60 340 58.4', 2.8]] as const) cable(pen, path, wide, ['#0c0b0a', '#4a4844', '#d0ccc4'])
  pen.metal('M338.6 46.6H343.6V59.4H338.6z', pen.down([46, '#8a7a5a'], [48, '#ffffff'], [51, '#e8dcc8'], [55, '#8a6a40'], [59, '#4a3418']), OLIVE)
  pen.line('M338 46.4V60', 0.9, '#0a0805')

  const box = round(343, 38, 457.4, 65, 7)
  pen.shade(box, 0, 1, 3, '#000000d0')
  pen.metal(box, pen.down([38, '#9a9070'], [46, '#625a40'], [56, '#4c452e'], [65, '#2c2414']), OLIVE)
  pen.inner(box, 1.2, 1, 1.5, '#dcd0a890')
  pen.inner(box, -1.4, -0.4, 1.8, '#14100690')
  pen.line(over(344.4, 40.2, 456, 6), 2.4, pen.across([344, '#a0987800'], [351, '#fffaf0'], [400, '#ffffff'], [449, '#fffaf0'], [456, '#a0987800']))
  pen.fill(round(347.6, 42.4, 452.8, 62, 3.6), '#060504')
  pen.glass(349, 43.4, 451.4, 61, 3, { lines: [[43, '#1a1a10'], [61, '#222214']], glow: '#3a3a2c' })
  pen.line('M350 43H450', 1, '#f8dca4')
  pen.line('M347.6 60.6Q348.4 62.6 350.4 62.6H450Q452 62.6 452.8 60.6', 2.2, pen.across([347, '#a89c7a'], [354, '#ffffff'], [446, '#fff4dc'], [453, '#a89c7a']))
}

/** At the right: two cases of raw steel, each with the place of a button. */
function cases(pen: Pen): void {
  pen.metal('M672 32L679 25.4Q680.4 24 682.6 24H802V72H672z', pen.down([24, '#5a4a3a'], [30, '#2a1f16'], [72, '#0d0906']), RUST)
  pen.line('M676 29.6L681.6 25.6H801', 1.9, pen.across([676, '#a89684'], [700, '#fff6ea'], [790, '#d8c8b4'], [801, '#a89684']))
  pen.fill('M632 60H802V71H632z', pen.down([60, '#0c0907'], [71, '#050403']))
  for (const [x0, y0, x1, y1, hole] of [[631.4, 29.8, 705.4, 64, [639, 40.6, 698.4, 60]], [713.2, 27.4, 795.4, 63, [722, 36.8, 787.4, 59]]] as const) {
    const out = round(x0, y0, x1, y1, 7), inside = round(hole[0], hole[1], hole[2], hole[3], 4)
    pen.shade(out, 0, 1, 3, '#000')
    pen.line(out, 1.6, '#060504')
    pen.metal(out, pen.down([y0, '#b4b4b4'], [y0 + 8, '#8a8a8a'], [y1 - 6, '#707070'], [y1, '#989898']), RAW)
    pen.inner(out, 1.2, 1.4, 1.6, '#ffffffc0')
    pen.inner(out, -1.2, -0.8, 1.8, '#1a1a1ab0')
    pen.line(over(x0 + 1, y0 + 1, x1 - 1, 6.2), 2, pen.across([x0, '#ffffff60'], [x0 + 7, '#ffffff'], [x1 - 7, '#ffffff'], [x1, '#ffffff60']))
    pen.line(`M${x0 + 6} ${y1 - 1}H${x1 - 6}`, 1.1, '#d8d8d8a0')
    pen.line(inside, 1.8, '#3c3c3c')
    pen.metal(inside, '#0a0a0a', { grain: 0.35, worn: 0.16 })
    pen.inner(inside, 0, 1.4, 4, '#000')
    pen.line(under(hole[0], hole[2], hole[3] + 0.5, 4.4), 0.9, '#b8b8b8b0')
  }
}

export function drawGla(pen: Pen): void {
  lamp(pen)
  works(pen)
  money(pen)
  cases(pen)
  // The places of the small buttons are black but for three thin lines, and the glass begins behind them.
  pen.metal('M176 82H612V212H176z', pen.down([82, '#a8987a'], [84, '#87785a'], [88, '#705c3c'], [201, '#54402a']), RUST)
  pen.line('M183 83.4H606', 1.2, pen.across([183, '#fff4dc'], [260, '#e8d4b0'], [420, '#c0a880'], [470, '#fff8ec'], [606, '#e8c8a0']))
  pen.line('M183 88.4H606', 0.9, pen.across([183, '#d0a468'], [300, '#a89878'], [470, '#b8a078'], [606, '#d8a868']))
  pen.fill('M181 89.4H604.4V195H181z', '#000')
  pen.glass(181, 89.4, 604.4, 195, 2, { ...GLASS, from: 219 })
  for (const y of [116, 142, 168]) pen.fill(`M181 ${y}H219v1H181zM181 ${y + 2}H219v.8H181z`, '#142a10')
  pen.line('M186 195.6H603', 1.2, pen.across([186, '#e9dcc0'], [400, '#b8a078'], [603, '#e9dcc0']))

  screen(pen, -0.5, 36, 182.6, [6, 42.8, 174.6], 14)
  screen(pen, 610.4, 70, 801, [617, 76.8, 795], 15)
  knob(pen)
  for (const [x0, x1, bolts] of [[167.2, 181.4, [[176.6, 109.6], [175.8, 141], [176.8, 178.6]]], [604.2, 616.4, [[611, 109.6], [609.8, 141], [611, 178.6]]]] as const) {
    const plate = `M${x0} 85.6H${x1}V202H${x0}z`
    pen.shade(plate, 0, 0, 3, '#000')
    pen.metal(plate, pen.down([85, '#a08660'], [120, '#8a7250'], [170, '#745a38'], [201, '#3c2412']), RUST)
    pen.inner(plate, 0.8, 0, 1, '#e8d0a880')
    pen.inner(plate, -1, 0, 1.4, '#00000090')
    pen.line(`M${x0} 86.4H${x1}`, 1.5, '#fffdf4')
    for (const [x, y] of bolts) pen.bolt(x, y, 4, '#fff6e0', '#8a6c44', '#1c0e04')
  }
}
