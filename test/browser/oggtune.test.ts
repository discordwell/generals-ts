// The music of a pack (docs/pack-brand.md) in real browsers: an OGG that is decoded in pieces is the same as one that is decoded as a whole, and how long a sound is stands in its file.

import { ok } from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import type { OggTune } from '../../src/browser/oggtune.ts'
import { soundSeconds } from '../../src/formats/soundlength.ts'
import { startOrSkip } from './start.ts'

declare const OggTuneClass: typeof OggTune

const playwright = await import('playwright')
const MUSIC = readFileSync(new URL('../../packs/wizards/assets/battle.ogg', import.meta.url))

for (const name of ['chromium', 'firefox', 'webkit'] as const) test(`${name}: an OGG in pieces has no seams, and goes on when it comes round`, async context => {
  const browser = await startOrSkip(context, name, () => playwright[name].launch())
  if (!browser) return
  context.after(() => browser.close())
  const { outputFiles } = await build({ stdin: { contents: `import { OggTune } from ${JSON.stringify(fileURLToPath(new URL('../../src/browser/oggtune.ts', import.meta.url)))}\nwindow.OggTuneClass = OggTune`, resolveDir: '/' }, bundle: true, write: false, format: 'iife', target: 'es2022' })
  const page = await browser.newPage()
  await page.route('**/*', route => route.fulfill({ contentType: 'text/html', body: '<canvas></canvas>' }))
  await page.goto('http://music.test/')
  await page.addScriptTag({ content: outputFiles[0]!.text })
  const heard = await page.evaluate(async text => {
    const bytes = Uint8Array.from(atob(text), char => char.charCodeAt(0))
    const all = await new OfflineAudioContext(1, 1, 32000).decodeAudioData(bytes.slice().buffer).catch(() => null)
    if (!all) return null // As Safari before 2025
    const whole = all.getChannelData(0), tune = new OggTuneClass(new Blob([bytes], { type: 'audio/ogg' }), true)
    let worst = 0, count = 0, place = 0, gap = 0
    while (place < 1.5 * all.duration) {
      const { buffer, lead, from, seconds } = (await tune.next(0))!, data = buffer.getChannelData(0), first = Math.round(lead * 32000), at = Math.round((from % all.duration) * 32000)
      gap = Math.max(gap, Math.abs(from - place))
      // The first thousandth of a piece and the last one are where a seam would be heard, and so is all between them.
      for (let i = 0; i < Math.round(seconds * 32000) && at + i < whole.length; i++) worst = Math.max(worst, Math.abs(data[first + i]! - whole[at + i]!))
      place = from + seconds
      count++
    }
    return { worst, count, gap, seconds: all.duration, loudest: whole.reduce((most, value) => Math.max(most, Math.abs(value)), 0) }
  }, MUSIC.toString('base64'))
  if (!heard) return context.skip(`${name} plays no OGG`)
  context.diagnostic(JSON.stringify(heard))
  ok(Math.abs(heard.seconds - soundSeconds(MUSIC)) < 0.05 && heard.gap < 0.01 && heard.worst < 0.02 * heard.loudest, JSON.stringify(heard))
})
