// Draws the frames of the control bar (src/browser/page/bars) without a game, each side in a picture of its own.
//
//   node tools/draw/bars.ts [usa,china,gla] [--fine 4] [--out .audit/bars] [--on '#8a7a5a']

import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { build } from 'esbuild'
import { chromium } from 'playwright'

const { values, positionals: [sides = 'usa,china,gla'] } = parseArgs({ allowPositionals: true, options: { fine: { type: 'string', default: '4' }, out: { type: 'string', default: '.audit/bars' }, on: { type: 'string', default: '#8a7a5a' } } })
const { outputFiles } = await build({ stdin: { contents: `import { drawBar } from './bars.ts'; window.drawBar = drawBar`, resolveDir: resolve(import.meta.dirname, '../../src/browser/page/bars') }, bundle: true, write: false, format: 'iife' })
const browser = await chromium.launch(), page = await browser.newPage()
mkdirSync(values.out, { recursive: true })
await page.setContent('<canvas></canvas>')
await page.addScriptTag({ content: outputFiles[0]!.text })
for (const side of sides.split(',')) {
  const fine = Number(values.fine)
  const { png, took } = await page.evaluate(({ side, fine, on }) => {
    const begun = performance.now(), own = (window as unknown as { drawBar(side: string, fine: number): OffscreenCanvas }).drawBar(side, fine), took = performance.now() - begun
    const canvas = document.querySelector('canvas')!, paper = canvas.getContext('2d')!
    Object.assign(canvas, { width: own.width, height: own.height })
    paper.fillStyle = on
    paper.fillRect(0, 0, canvas.width, canvas.height)
    paper.drawImage(own, 0, 0)
    return { png: canvas.toDataURL().split(',')[1]!, took }
  }, { side, fine, on: values.on })
  writeFileSync(join(values.out, `${side}.png`), Buffer.from(png, 'base64'))
  console.log(`${side}: ${took.toFixed(0)} ms`)
}
await browser.close()
