// The page's half of the sound in real browsers, as it comes out of each channel. Sounds of one level show every step that would be heard as a click.

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { type TestContext, test } from 'node:test'
import type { attachBink } from '../../src/browser/bink-page.ts'
import type { MilesPage } from '../../src/browser/miles-page.ts'
import type { Order } from '../../src/browser/miles-orders.ts'
import type { Layout, Place, shares } from '../../src/browser/speakers.ts'
import type { Tune } from '../../src/browser/tune.ts'
import { startOrSkip } from './start.ts'

const { build } = await import('esbuild')
const playwright = await import('playwright')
type Page = import('playwright').Page

const BROWSERS = ['chromium', 'firefox', 'webkit'] as const
type Browser = (typeof BROWSERS)[number]

/** What the page of a test has. */
declare const MilesPageClass: typeof MilesPage
declare const TuneClass: typeof Tune
declare const attachFilms: typeof attachBink
declare const sharesOf: typeof shares
/** Orders to play a level of 0.5 for so many seconds */
declare const level: (seconds: number) => Order
declare const wait: (seconds: number) => Promise<void>
/** The level on the left as soon as there is one, or 0 after two seconds */
declare const listen: (miles: MilesPage) => Promise<number>
declare const play: (handle: number, seconds: number, place?: Partial<Place>, more?: { from?: number; after?: boolean }) => Order

/** A sine of 3 seconds, 440 Hz and half of what is possible, made with ffmpeg. */
const TONE = readFileSync(new URL('tone.mp3', import.meta.url)).toString('base64')

const file = (path: string): string => JSON.stringify(fileURLToPath(new URL(`../../src/browser/${path}`, import.meta.url)))
const { outputFiles } = await build({
  stdin: {
    contents: `
      import { attachBink } from ${file('bink-page.ts')}
      import { MilesPage } from ${file('miles-page.ts')}
      import { shares } from ${file('speakers.ts')}
      import { Tune } from ${file('tune.ts')}
      const level = seconds => ({ do: 'sound', sound: seconds * 10, channels: 1, rate: 22050, samples: new Int16Array(22050 * seconds).fill(16384) })
      const play = (handle, seconds, place, more) => ({ do: 'play', handle, sound: seconds * 10, rate: 22050, from: 0, after: false, muffle: 0, place: { isFlat: true, volume: 1, x: 0, ahead: 0, up: 0, ...place }, ...more })
      const wait = seconds => new Promise(done => setTimeout(done, seconds * 1000))
      const listen = async miles => {
        const analyser = new AnalyserNode(miles.context)
        miles.output.connect(analyser)
        const wave = new Float32Array(analyser.fftSize)
        for (let i = 0; i < 20 && wave.at(-1) === 0; i++) {
          await wait(0.1)
          analyser.getFloatTimeDomainData(wave)
        }
        return 8 * wave.at(-1) // A fourth on its way, and half when both sides are one
      }
      Object.assign(window, { MilesPageClass: MilesPage, TuneClass: Tune, attachFilms: attachBink, sharesOf: shares, level, play, wait, listen })`,
    resolveDir: '/',
  },
  bundle: true, format: 'iife', target: 'es2022', write: false,
})

function inBrowsers(names: readonly Browser[], what: string, act: (tab: Page, name: Browser) => Promise<void>): void {
  for (const name of names) {
    test(`${what} in ${name}`, { timeout: 180_000 }, async (context: TestContext) => {
      const browser = await startOrSkip(context, name, () => playwright[name].launch({ args: name === 'chromium' ? ['--autoplay-policy=no-user-gesture-required'] : [], firefoxUserPrefs: { 'media.autoplay.default': 0 } }))
      if (!browser) return
      try {
        const tab = await browser.newPage()
        await tab.setContent('<!doctype html><title>Sound</title>')
        await tab.addScriptTag({ content: outputFiles[0]!.text })
        await act(tab, name)
      } finally {
        await browser.close()
      }
    })
  }
}

inBrowsers(BROWSERS, 'each loudspeaker gets its share', async tab => {
  const wrong = await tab.evaluate(async () => {
    const wrong: string[] = []
    const RATE = 44100
    const CHANNELS = { stereo: 2, surround: 2, 4: 4, 5.1: 6, 7.1: 8 }
    for (const layout of ['stereo', 'surround', '4', '5.1', '7.1'] as const) {
      for (const [degrees, isFlat] of [[0, false], [70, false], [160, false], [-100, false], [0, true]] as const) {
        const context = new OfflineAudioContext(CHANNELS[layout], RATE / 2, RATE)
        Object.defineProperty(context, 'state', { value: 'running' })
        const miles = new MilesPageClass(() => context, layout, () => context.currentTime)
        const place = { isFlat, volume: 0.8, x: isFlat ? 0.3 : Math.sin(degrees * Math.PI / 180), ahead: Math.cos(degrees * Math.PI / 180), up: 0 }
        miles.handle({ orders: [level(2), play(1, 2, place)], changes: [] })
        const heard = await context.startRendering()
        sharesOf(layout, place).forEach((share, channel) => {
          const value = heard.getChannelData(channel)[RATE / 4]!
          if (Math.abs(value - share / 2) > 1e-3) wrong.push(`${layout}, ${isFlat ? 'flat' : degrees}, channel ${channel}: ${value} and not ${share / 2}`)
        })
      }
    }
    return wrong
  })
  assert.deepEqual(wrong, [])
})

inBrowsers(BROWSERS, 'headphones tell what is ahead from what is behind', async tab => {
  const heard = await tab.evaluate(async () => {
    const RATE = 44100
    let seed = 1
    const samples = Int16Array.from({ length: RATE }, () => ((seed = (seed * 16807) % 2147483647) % 16000) - 8000)
    const at = async (degrees: number): Promise<{ left: number; right: number; high: number }> => {
      const context = new OfflineAudioContext(2, RATE, RATE)
      Object.defineProperty(context, 'state', { value: 'running' })
      const miles = new MilesPageClass(() => context, 'headphones', () => context.currentTime)
      const place = { isFlat: false, volume: 1, x: Math.sin(degrees * Math.PI / 180), ahead: Math.cos(degrees * Math.PI / 180), up: 0 }
      miles.handle({ orders: [{ do: 'sound', sound: 1, channels: 1, rate: RATE, samples: samples.slice() }, { do: 'play', handle: 1, sound: 1, rate: RATE, from: 0, after: false, muffle: 0, place }], changes: [] })
      const sides = await context.startRendering()
      const power = samples.reduce((sum, x) => sum + (x / 32768) ** 2, 0) / samples.length
      const [left, right] = [0, 1].map(side => sides.getChannelData(side).subarray(RATE / 4, RATE * 3 / 4)) as [Float32Array, Float32Array]
      const of = (data: Float32Array): number => data.reduce((sum, x) => sum + x * x, 0) / data.length / power
      /** From one sample to the next: the share of the high tones */
      const high = left.reduce((sum, x, i) => sum + (x - (left[i - 1] ?? x)) ** 2, 0) / left.reduce((sum, x) => sum + x * x, 0)
      return { left: of(left), right: of(right), high }
    }
    return { ahead: await at(0), right: await at(90), behind: await at(180) }
  })
  assert.ok(Math.abs(heard.ahead.left - heard.ahead.right) < 0.01 && heard.ahead.left + heard.ahead.right > 0.4 && heard.ahead.left + heard.ahead.right < 0.8, JSON.stringify(heard))
  assert.ok(heard.right.right > 8 * heard.right.left, JSON.stringify(heard))
  assert.ok(heard.behind.high < 0.8 * heard.ahead.high, JSON.stringify(heard))
})

inBrowsers(['chromium', 'firefox'], 'also the first sound with headphones has its direction', async tab => {
  const sides = await tab.evaluate(async () => {
    const miles = new MilesPageClass(() => new AudioContext({ sampleRate: 44100 }), 'headphones')
    for (let i = 0; i < 100 && miles.context!.currentTime < 1; i++) await wait(0.1)
    if (miles.context!.currentTime < 1) return 'it does not run'
    const split = miles.output!.connect(new ChannelSplitterNode(miles.context!, { numberOfOutputs: 2 }))
    const analysers = [0, 1].map(side => {
      const analyser = new AnalyserNode(miles.context!, { fftSize: 1024 })
      split.connect(analyser, side)
      return analyser
    })
    const samples = Int16Array.from({ length: 44100 }, (_, i) => 16000 * Math.sin(i / 7))
    miles.handle({ orders: [{ do: 'sound', sound: 1, channels: 1, rate: 44100, samples }, { do: 'play', handle: 1, sound: 1, rate: 44100, from: 0, after: false, muffle: 0, place: { isFlat: false, volume: 1, x: 1, ahead: 0, up: 0 } }], changes: [] })
    for (let i = 0; i < 1000; i++) {
      await wait(0.005)
      const [left, right] = analysers.map(analyser => {
        const wave = new Float32Array(1024)
        analyser.getFloatTimeDomainData(wave)
        return wave[0] === 0 ? 0 : Math.hypot(...wave)
      }) as [number, number]
      if (left > 0 && right > 0) {
        miles.close()
        return right / left
      }
    }
    return 'nothing is heard'
  })
  assert.ok(typeof sides === 'number' && sides > 1.5, String(sides))
})

// Firefox cannot stop an OfflineAudioContext on its way.
inBrowsers(['chromium', 'webkit'], 'nothing clicks', async tab => {
  const heard = await tab.evaluate(async () => {
    const RATE = 44100
    const context = new OfflineAudioContext(2, 3 * RATE, RATE)
    Object.defineProperty(context, 'state', { value: 'running' }) // Also while it waits for the orders of a moment
    const miles = new MilesPageClass(() => context, 'stereo', () => context.currentTime)
    const at = (time: number, act: () => void): void => {
      void context.suspend(time).then(() => {
        act()
        void context.resume()
      })
    }
    const order = (time: number, ...orders: Order[]): void => at(time, () => miles.handle({ orders, changes: [] }))
    order(0.1, level(2), level(0.2), play(1, 2))
    order(0.4, { do: 'stop', handle: 1 })
    order(0.7, play(2, 2, {}, { from: 1000 }))
    order(1, { do: 'stop', handle: 2 })
    order(1.2, play(3, 0.2))
    order(1.3, play(3, 0.2, {}, { after: true }))
    order(1.7, play(4, 2))
    at(1.9, () => miles.setSpeakers('surround'))
    order(2.1, { do: 'pause', handle: 4, pause: true })
    order(2.3, { do: 'pause', handle: 4, pause: false })
    const samples = (await context.startRendering()).getChannelData(0)
    const between = (from: number, to: number): Float32Array => samples.subarray(from * RATE, to * RATE)
    const step = (from: number, to: number): number => between(from, to).reduce((most, value, i, all) => Math.max(most, i === 0 ? 0 : Math.abs(value - all[i - 1]!)), 0)
    const loudest = (from: number, to: number): number => between(from, to).reduce((most, value) => Math.max(most, Math.abs(value)), 0)
    return {
      cut: step(0.35, 0.6), silence: loudest(0.5, 0.65), middle: step(0.65, 0.95), whole: loudest(0.85, 0.95), cutAgain: step(0.95, 1.15), seam: step(1.25, 1.55), loop: Math.min(...between(1.25, 1.55)),
      moved: step(1.85, 2.05), afterMove: loudest(2, 2.05), paused: step(2.05, 2.25), inPause: loudest(2.2, 2.25), resumed: step(2.25, 2.5), afterPause: loudest(2.4, 2.5),
    }
  })
  for (const part of ['cut', 'middle', 'cutAgain', 'seam', 'moved', 'paused', 'resumed'] as const) assert.ok(heard[part] < 0.01, `a step of ${heard[part]} (${part})`)
  assert.ok(heard.silence < 0.005 && heard.whole > 0.49 && heard.loop > 0.49 && heard.afterMove > 0.49 && heard.inPause < 0.005 && heard.afterPause > 0.49, JSON.stringify(heard))
})

inBrowsers(BROWSERS, 'music that is decoded in pieces has no seams', async tab => {
  const heard = await tab.evaluate(async tone => {
    const RATE = 44100
    const bytes = Uint8Array.from(atob(tone), char => char.charCodeAt(0))
    const whole = (await new OfflineAudioContext(1, 1, RATE).decodeAudioData(bytes.slice().buffer)).getChannelData(0)
    const tune = new TuneClass(new Blob([bytes]), true, 2048)
    let worst = 0
    let count = 0
    let place = 0
    while (place < 2 * whole.length) {
      const { buffer, lead, from } = (await tune.next(0))!
      if (Math.abs(from * RATE - place) > 1e-3) throw new Error(`a piece begins at ${from * RATE} and not at ${place}`)
      const data = buffer.getChannelData(0)
      for (let i = Math.round(lead * RATE); i < data.length; i++, place++) worst = Math.max(worst, Math.abs(data[i]! - whole[place % whole.length]!))
      count++
    }
    const late = (await new TuneClass(new Blob([bytes]), true, 2048).next(10))!

    // And as it is played: the same sine from the beginning of its second second to the end of the third.
    const context = new OfflineAudioContext(2, 3 * RATE, RATE)
    Object.defineProperty(context, 'state', { value: 'running' })
    const miles = new MilesPageClass(() => context, 'stereo', () => context.currentTime)
    miles.handle({ orders: [{ do: 'stream', handle: 1, file: new Blob([bytes], { type: 'audio/mpeg' }), loop: false, place: { isFlat: true, volume: 1, x: 0, ahead: 0, up: 0 } }], changes: [] })
    await new Promise(done => setTimeout(done, 1000))
    const played = (await context.startRendering()).getChannelData(0)
    let bend = 0
    for (let i = RATE / 2; i < 2.9 * RATE; i++) bend = Math.max(bend, Math.abs(played[i - 1]! - 2 * played[i]! + played[i + 1]!))
    return { worst, count, late: [late.from, late.from + late.seconds], loudest: played.reduce((most, value) => Math.max(most, value), 0), bend }
  }, TONE)
  assert.ok(heard.count > 10 && heard.worst < 1e-3, JSON.stringify(heard))
  assert.ok(heard.late[0]! <= 10 && heard.late[1]! > 10, JSON.stringify(heard))
  // A sine of 440 Hz bends by 0.004 of its height from one sample to the next.
  assert.ok(heard.loudest > 0.4 && heard.bend < 0.0045 * heard.loudest, JSON.stringify(heard))
})

inBrowsers(['chromium'], 'music goes on each time it comes round, also in a game of minutes', async tab => {
  const { begun, errors } = await tab.evaluate(async tone => {
    const errors: string[] = []
    addEventListener('unhandledrejection', ({ reason }) => errors.push(String(reason)))
    const begun: number[] = []
    const { start } = AudioBufferSourceNode.prototype
    AudioBufferSourceNode.prototype.start = function (when = 0, ...more) {
      start.call(this, when, ...more)
      begun.push(when)
    }
    const context = new OfflineAudioContext(2, 1, 44100)
    let clock = 900 // After so long the sum of two times is rounded down for the second and the third round.
    Object.defineProperties(context, { state: { value: 'running' }, currentTime: { get: () => clock } })
    const miles = new MilesPageClass(() => context, 'stereo', () => clock)
    const file = new Blob([Uint8Array.from(atob(tone), char => char.charCodeAt(0))], { type: 'audio/mpeg' })
    miles.handle({ orders: [{ do: 'stream', handle: 1, file, loop: true, place: { isFlat: true, volume: 1, x: 0, ahead: 0, up: 0 } }], changes: [] })
    // The time of the game stands still until the file is read: a busy machine takes more than a tenth of a second for it.
    for (let i = 0; i < 300 && begun.length === 0; i++) {
      miles.watch(false)
      await wait(0.1)
    }
    for (; clock < 920; clock++) {
      miles.watch(false)
      await wait(0.1)
    }
    return { begun, errors }
  }, TONE)
  assert.deepEqual(errors, [])
  assert.ok(begun.length > 5)
  const gaps = begun.slice(1).map((when, i) => when - begun[i]!)
  assert.ok(gaps.every(gap => Math.abs(gap - gaps[0]!) < 1e-6), JSON.stringify(begun))
})

inBrowsers(['chromium', 'firefox'], 'sound goes on where the game is when its way to the loudspeakers has died', async tab => {
  const heard = await tab.evaluate(async () => {
    const made: AudioContext[] = []
    let slept = 0
    const miles = new MilesPageClass(() => {
      const context = new AudioContext({ sampleRate: 44100 })
      made.push(context)
      return context
    }, 'stereo', () => performance.now() / 1000 + slept)
    for (let i = 0; i < 50 && made[0]!.state !== 'running'; i++) await wait(0.1)
    if (made[0]!.state !== 'running') return 'it does not run'
    // A sound that becomes a step lower with each second
    const samples = Int16Array.from({ length: 10 * 22050 }, (_, i) => 32768 * (0.6 - 0.05 * Math.floor(i / 22050)))
    miles.handle({ orders: [{ do: 'sound', sound: 1, channels: 1, rate: 22050, samples }, { do: 'play', handle: 1, sound: 1, rate: 22050, from: 0, after: false, muffle: 0, place: { isFlat: true, volume: 1, x: 0, ahead: 0, up: 0 } }], changes: [] })
    const began = performance.now()
    const first = await listen(miles)
    await made[0]!.close()
    await wait(1.9)
    for (let i = 0; i < 3; i++) miles.watch(true)
    for (let i = 0; i < 50 && made[1]?.state !== 'running'; i++) await wait(0.1)
    const dueNow = (): number => 0.6 - 0.05 * Math.floor((performance.now() - began - 100) / 1000 + slept)
    const second = await listen(miles)
    const due = dueNow()
    // The machine sleeps, and only the clock of the engine goes on.
    slept = 3
    miles.watch(true)
    await wait(0.1)
    const third = await listen(miles)
    const dueThen = dueNow()
    miles.close()
    return { first, second, due, third, dueThen, count: made.length, isOther: made[0] !== made[1] }
  })
  if (typeof heard === 'string') assert.fail(heard)
  assert.ok(Math.abs(heard.third - heard.dueThen) < 0.06 && heard.third < heard.second - 0.1, JSON.stringify(heard))
  assert.ok(Math.abs(heard.first - 0.6) < 0.01 && Math.abs(heard.second - heard.due) < 0.06 && heard.second > 0.3 && heard.second < 0.56 && heard.count === 2 && heard.isOther, JSON.stringify(heard))
})

inBrowsers(['chromium'], 'without a device the game goes on and finds the sound later', async tab => {
  const heard = await tab.evaluate(async () => {
    let hasDevice = false
    const miles = new MilesPageClass(() => {
      if (!hasDevice) throw new Error('no device')
      return new AudioContext()
    })
    miles.handle({ orders: [level(10), play(1, 10)], changes: [1, 1, 0, 0, 0, 22050] })
    miles.watch(true)
    const before = miles.context
    hasDevice = true
    await miles.hearDevices()
    for (let i = 0; i < 50 && miles.context?.state !== 'running'; i++) await wait(0.1)
    const loud = await listen(miles)
    miles.close()
    return { before, loud }
  })
  assert.equal(heard.before, null)
  assert.ok(Math.abs(heard.loud - 0.5) < 0.01, JSON.stringify(heard))
})

inBrowsers(['chromium', 'firefox'], "a film's sound leaves earlier when its way to the ear is long, and follows new loudspeakers", async (tab, name) => {
  const { begins: heard, asked } = await tab.evaluate(async () => {
    const RATE = 44100
    const begins: number[] = []
    let asked = 0
    for (const outputLatency of [0.04, 0.24]) {
      const context = new OfflineAudioContext(2, RATE, RATE)
      Object.defineProperties(context, { state: { value: 'running' }, outputLatency: { get: () => (asked++, outputLatency) } })
      const miles = new MilesPageClass(() => context, 'stereo', () => 0)
      const hear = new Map<string, (value: unknown) => void>()
      attachFilms({ on: (name: string, act: (value: unknown) => void) => void hear.set(name, act) } as unknown as Parameters<typeof attachBink>[0], miles)
      hear.get('bink volume')!({ film: 1, volume: 0.5 })
      const at = performance.timeOrigin + performance.now() + 500
      const piece = (): Float32Array[] => [new Float32Array(RATE / 4).fill(0.5)]
      hear.get('bink sound')!({ film: 1, at, rate: RATE, channels: piece() })
      miles.setSpeakers('surround')
      hear.get('bink sound')!({ film: 1, at: at + 250, rate: RATE, channels: piece() })
      const samples = (await context.startRendering()).getChannelData(1)
      begins.push(samples.findIndex(value => value > 0.01) / RATE, samples[Math.round((0.95 - outputLatency) * RATE)]!)
    }
    return { begins, asked }
  })
  // Firefox on Linux must not be asked: the next test.
  const isAsked = name !== 'firefox' || process.platform !== 'linux'
  assert.equal(asked > 0, isAsked)
  assert.ok(Math.abs(heard[0]! - 0.5) < 0.02 && Math.abs(heard[2]! - (isAsked ? 0.3 : 0.5)) < 0.02, JSON.stringify(heard))
  assert.ok(Math.abs(heard[1]! - 0.25) < 0.01 && Math.abs(heard[3]! - 0.25) < 0.01, JSON.stringify(heard))
})

// In Firefox on Linux the page waits for the sound server when it is asked for the latency, the server for the next piece of sound, and that one for the page. It happens when sound is just being worked out, so here there is much of it. Without a
// sound server this proves nothing.
inBrowsers(['firefox'], "the page does not stand still for ever while films give their sound to it", async tab => {
  let film = 0
  for (const end = Date.now() + 40_000; Date.now() < end; film++) {
    const played = tab.evaluate(async film => {
      // Each rate has a graph of its own, and each graph is asked anew.
      const miles = new MilesPageClass(() => new AudioContext({ sampleRate: 44100 - film }), 'stereo')
      const context = miles.context as AudioContext, tone = new OscillatorNode(context)
      for (let i = 0; i < 40; i++) tone.connect(new PannerNode(context, { panningModel: 'HRTF', positionX: i % 7 - 3 })).connect(context.destination)
      tone.start()
      for (let i = 0; i < 100 && context.state !== 'running'; i++) await wait(0.02)
      const hear = new Map<string, (value: unknown) => void>()
      attachFilms({ on: (name: string, act: (value: unknown) => void) => void hear.set(name, act) } as unknown as Parameters<typeof attachBink>[0], miles)
      for (let i = 0; i < 15; i++) {
        hear.get('bink sound')!({ film, at: performance.timeOrigin + performance.now() + 100, rate: 44100, channels: [new Float32Array(441)] })
        await wait(0.005)
      }
      miles.close()
      return context.state
    }, film)
    assert.notEqual(await Promise.race([played, new Promise(done => setTimeout(done, 20_000, 'stands'))]), 'stands', `after ${film} films`)
  }
})
