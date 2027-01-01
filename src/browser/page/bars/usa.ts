// The frame of the American control bar: blue painted steel, chrome, a dark box for the money. Our own drawing, in the form of the original's, so that all buttons lie where they did.

import { mirrored, over, type Pen, round, under } from './pen.ts'

const BLUE = { grain: 0.3, worn: 0.3 } as const
const GLASS = { lines: [[30, '#16242a'], [140, '#15333a'], [199, '#123f47']], glow: '#a09c98' } as const

/** A steel rail around a glass: `top` and `left` are its outer edges. */
function screen(pen: Pen, left: number, top: number, right: number, inner: readonly [left: number, top: number, right: number], radius: number, from?: number): void {
  const outer = round(left, top, right, 212, radius), [x0, y0, x1] = inner
  pen.metal(outer, pen.down([top, '#41597a'], [top + 12, '#2d4766'], [130, '#2b4564'], [200, '#16263f']), BLUE)
  pen.inner(outer, 1, 1.2, 1.5, '#8fb2dc90')
  pen.inner(outer, -1.2, 0, 2, '#0b1830c0')
  pen.line(over(left + 0.5, top + 0.5, right - 0.5, radius), 1.1, pen.across([left, '#8fa9cc60'], [left + radius * 1.1, '#ffffff'], [right - radius * 1.3, '#ffffff'], [right, '#6f8cb400']))
  pen.fill(round(x0 - 0.8, y0 - 0.8, x1 + 0.8, 197.4, 9), '#050b16')
  pen.glass(x0, y0, x1, 196.5, 8.5, { ...GLASS, ...(from && { from }) })
  pen.line(over(x0 - 0.4, y0 - 0.6, x1 + 0.4, 9), 1.1, pen.across([x0, '#35619a00'], [x0 + 9, '#9fe0ff'], [(x0 + x1) / 2, '#c9f4ff'], [x1 - 9, '#86c6ff'], [x1, '#35619a00']))
  pen.line(under(x0 - 0.3, x1 + 0.3, 196.8, 9), 1, pen.across([x0, '#5f7ca000'], [x0 + 8, '#ffffff'], [x1 - 8, '#ffffff'], [x1, '#5f7ca000']))
}

/** The plate with the lamp that says that one is attacked. */
function lamp(pen: Pen): void {
  const rail = 'M-2 19H136.5L131 24.6H8C4 25 4 30 4 40H-2z'
  pen.metal(rail, pen.down([19, '#8fa8c4'], [21, '#5a7696'], [25, '#33506f'], [40, '#20344f']), BLUE)
  pen.line('M-2 19.5H136.5', 1.1, pen.across([0, '#a9d3ec'], [30, '#ffffff'], [120, '#ffffff'], [137, '#9cc4de']))
  const body = 'M5 36V29Q5 25 9 25H130C138 25 139 13.2 148 13.2H172.6V31H151V36z'
  pen.shade(body, 0, 0.6, 2, '#000a')
  pen.metal(body, pen.down([13, '#4a4d50'], [20, '#2c2f31'], [31, '#1d2022'], [36, '#15181a']), { grain: 0.2, worn: 0.2 })
  // Below it the blue of the next one, in the shade.
  pen.fill('M44 36L50 30.4H151L153 36z', pen.down([30, '#04070d'], [36, '#1b2f4d']))
  pen.line('M44 35.5L49.5 30.5H172.6', 1, pen.across([44, '#6c98a8'], [60, '#b8f2f4'], [150, '#aee9ee'], [172, '#6d9ba6']))
  pen.line('M5.6 36V29Q6 26 10 26H131C139.5 26 140 14.2 148.5 14.2H172.6', 2, pen.across([5, '#56565a'], [10, '#f2f2f2'], [40, '#ffffff'], [75, '#b9b6b4'], [126, '#ffffff'], [138, '#8e9294'], [147, '#ffffff'], [172, '#f5f5f5']))
  pen.line('M10 27.6H128', 0.7, '#00000080')
  pen.line('M172.2 14V31', 0.9, '#0c0e10')

  const glass = round(144, 16.2, 170.4, 29.4, 5)
  pen.fill(round(143.2, 15.6, 171.2, 30, 5.4), '#0a0606')
  pen.fill(glass, pen.down([16, '#8d4a42'], [20.5, '#7d3c36'], [24, '#4e1f1d'], [29.4, '#7a1612']))
  pen.fill(round(146.4, 17.2, 168, 20.6, 1.7), pen.down([17, '#fff4ef'], [20.6, '#e9a594']))
  pen.fill(round(148, 25.6, 166.4, 26.9, 0.6), '#ffd0c8d0')
  pen.inner(glass, 1.6, 0, 2, '#c8746890')
  pen.inner(glass, -1.6, 0, 2, '#b8605890')
  pen.inner(glass, 0, -0.8, 1.2, '#2a0505')
}

/** What lies between the glasses, above the middle one: a rod, and a fin at each end of it. */
function rods(pen: Pen): void {
  pen.fill('M183 64H612V90H183z', pen.down([64, '#0a0d10'], [77, '#0a0f12'], [78, '#1c2b31'], [83, '#26383f']))
  pen.metal('M183 77.5H612V83H183z', pen.down([77.5, '#101a1e'], [83, '#2c4147']), { grain: 0.35, worn: 0.3 })
  // The plate behind the box for the money
  pen.fill('M226 64H572V71H226z', pen.down([64, '#4b4b4b'], [65.5, '#2b2b2b'], [71, '#3c3c3c']))
  pen.line('M226 64.9H572', 1.7, pen.across([226, '#707070'], [250, '#a8a8a8'], [330, '#ffffff'], [460, '#ffffff'], [550, '#a8a8a8'], [572, '#6a6a6a']))
  pen.fill('M183 71H612V74.6H183z', pen.down([71, '#8c8988'], [71.8, '#ffffff'], [72.8, '#f4f2f0'], [73.6, '#8a8684'], [74.6, '#1a1a1a']))
  pen.fill('M262 76H538V78H262z', pen.down([76, '#5b88c4'], [78, '#26406a']))

  const fin = 'M183 50.6C195 51.4 206 58 220 64.3S238 70.4 246 71.4L183 71.4z'
  for (const [shape, x0, x1] of [[fin, 183, 246], ['M556 71.4C566 69.5 574 65 586 59.6S602 50.6 614 50L622 50L606 71.4z', 556, 622]] as const) {
    pen.metal(shape, pen.across([x0, '#456474'], [(x0 + x1) / 2, '#3b5a68'], [x1, '#324c5a']), { grain: 0.45, worn: 0.55, patches: { color: [58, 66, 52], much: 0.35 } })
    pen.inner(shape, 0, 2, 3, '#a8ccd870')
  }
  pen.line('M184 51.4C195 52.2 206 58.8 220 65.1S236 70.6 244 71.2', 2.2, pen.across([183, '#b89e92'], [190, '#ffffff'], [232, '#ffffff'], [245, '#a5cfe0']))
  pen.line('M557 71.2C567 69.8 575 65.6 587 60.2S603 51.4 615 50.9H643', 2, pen.across([556, '#8fb8cc'], [570, '#ffffff'], [643, '#ffffff']))
  pen.fill('M183 51H186V83H183z', pen.across([183, '#000000'], [186, '#00000000']))
  for (const shape of ['M184 75.4H246', 'M554 75.4H600']) pen.line(shape, 0.9, '#bfeef4')
  for (const shape of ['M184 76.5H246', 'M554 76.5H600']) pen.line(shape, 1, '#15123a')

  // The joints at both ends of the rod
  for (const turn of [false, true]) {
    const put = (path: string): string => (turn ? mirrored(path) : path)
    const steel = pen.down([67.6, '#4c4c58'], [69.6, '#d9d9e6'], [71.4, '#ffffff'], [73, '#8c8ca0'], [75.4, '#2a2a40'], [77.6, '#7fa4d4'], [79.6, '#31466a'], [81, '#12121e'])
    pen.fill(put('M245 68.4L262 67L262 81.6L245 80.6z'), '#07070d')
    pen.fill(put('M245.8 69L248.4 69L248.4 80L245.8 80z'), steel)
    pen.fill(put('M249.2 71.4L256.4 68L256.4 80.8L249.2 77.4z'), steel)
    pen.fill(put('M257.4 67.6L261.4 67.6L261.4 81L257.4 81z'), steel)
  }
}

/** The box for the money, and what holds it. */
function money(pen: Pen): void {
  for (const turn of [false, true]) {
    const put = (path: string): string => (turn ? mirrored(path) : path)
    const ear = put('M307.5 63.4L328.6 42L346 42L346 63.4z')
    pen.metal(ear, pen.down([42, '#55769c'], [50, '#2f4a70'], [63, '#1d3050']), BLUE)
    pen.line(put('M309 63.4L329.4 42.9'), 2.2, pen.down([42, '#a9c6dc'], [63, '#6b8aa8']))
    pen.line(put('M314 63.4L331 46.4'), 0.9, '#9ec0d8a0')
    pen.line(put('M329 43.2L344 43.2'), 2.6, '#f6fbff')
    const slot = put('M325 63.4L325 52.5L331.6 46L346 46L346 63.4z')
    pen.fill(slot, pen.down([46, '#33363a'], [63, '#141414']))
    pen.line(put('M326 54L332.4 47.2L344 47.2'), 1.6, pen.across([turn ? 454 : 326, '#8f8f90'], [turn ? 468 : 332, '#ffffff'], [474, '#8f8f90']))
    pen.line(put('M330 54L334 49.6L344 49.6'), 1, '#c9d6e0')
    pen.fill(put('M331 55L334.5 51L346 51L346 56L333 56z'), '#0b0a09')
    pen.line(put('M330 63L330 60L333 57.6L344 57.6'), 1.5, '#e9e9ea')
    pen.line(put('M334 63L334 60.6L344 60.6'), 1, '#a9bccb')
  }
  const box = round(343, 34.6, 457.4, 62.4, 8)
  pen.shade(box, 0, 1, 3, '#000000c0')
  pen.metal(box, pen.down([34, '#8c8f90'], [39, '#4d5254'], [52, '#3c4143'], [62, '#1e2122']), { grain: 0.3, worn: 0.3 })
  pen.inner(box, 1.2, 1, 1.5, '#c8cccc90')
  pen.inner(box, -1.4, 0, 1.5, '#c8cccc60')
  pen.line(over(343.8, 35.8, 456.6, 7.4), 2, pen.across([343, '#8b8e8e'], [352, '#ffffff'], [450, '#ffffff'], [457, '#8b8e8e']))
  pen.fill(round(347.2, 37.8, 453, 59.4, 4), '#050505')
  pen.glass(348, 39.4, 452.4, 57, 3.4, { lines: [[38, '#1b3036'], [58, '#23363a']], glow: '#3a4a50' })
  pen.line(over(347.8, 38.6, 452.6, 4), 0.9, '#d5f2ff')
  pen.line('M349 57.9Q349.4 58.4 351 58.4H449.4Q451 58.4 451.4 57.9', 1.7, '#fbfbfb')
  pen.line('M349 61H451', 0.9, pen.across([349, '#6b8290'], [400, '#9fc0d4'], [451, '#6b8290']))
}

/** The armoured plate at the right, with a place for each of two buttons. */
function armour(pen: Pen): void {
  const strut = 'M594 71.4L602 61L612 61L606 71.4z'
  pen.fill(strut, pen.down([61, '#2c3436'], [71, '#15191a']))
  pen.line('M593.5 71L601.6 61.6L610 61.6', 1.3, '#dfe2e0')
  const plate = 'M602.4 86V73Q602.4 71 604 69L620 51.6Q621.4 50 624 50H641.5Q645 50 645 54V61Q645 66.6 650.6 66.6H693Q698.6 66.6 699 61V55Q699.4 50.4 703 50.4H713.6Q717.6 50.4 718 55V61Q718.4 66.6 724 66.6H766Q772.4 66.6 772.6 60V55Q773 50.6 777 50.6H798.6V100H602.4z'
  pen.fill('M644 55H774V67H644z', '#000')
  pen.metal(plate, pen.down([50, '#7c8480'], [58, '#626a64'], [72, '#4a514a'], [90, '#363c38']), { grain: 0.5, worn: 0.5, patches: { color: [74, 72, 50], much: 0.3 } })
  pen.within(plate, () => pen.fill('M700 50H800V100H700z', pen.across([700, '#00000000'], [800, '#00000080'])))
  pen.inner(plate, 1, 1.1, 1.3, '#d2d8d290')
  pen.inner(plate, -1, -0.6, 1.6, '#00000070')
  pen.line('M603.4 82V73.4Q603.6 71.6 605 70L620.6 52.8Q622 51.2 624.4 51H641', 1.9, pen.down([50, '#ffffff'], [62, '#cdd3d0'], [74, '#aab2ae'], [82, '#7f8783']))
  pen.line('M646 61Q646.4 65.9 651 65.9H693Q698 65.9 698.4 61', 1.4, pen.across([645, '#6d6a66'], [652, '#b9aaa2'], [690, '#cabcb2'], [698, '#f2e9e2']))
  pen.line('M719 61Q719.4 65.9 724.4 65.9H766Q771.4 65.9 772 60', 1.4, pen.across([718, '#6d6a66'], [726, '#b9aaa2'], [764, '#cabcb2'], [772, '#f2e9e2']))
  pen.line('M703 51H713.4', 1, '#8d7c74')
  pen.line('M777 51.2H797', 1, '#97857b')
}

export function drawUsa(pen: Pen): void {
  lamp(pen)
  rods(pen)
  money(pen)
  armour(pen)
  // The places of the small buttons are black, and the glass begins behind them.
  screen(pen, 176, 83, 616, [183, 89.5, 608.6], 9, 219)
  screen(pen, -0.5, 36, 182.5, [5.4, 42.4, 174.8], 13)
  screen(pen, 608.8, 70, 798.6, [616.6, 76.4, 793], 13)
}
