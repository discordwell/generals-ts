// Do our models' pictures come onto the card with the colours that their files have? Some twenty of them, whole and at rest, are unpacked as the game does it (src/browser/truecolours.ts) and read back, and have to be what Chromium makes of
// them: in each of Playwright's browsers, and once more with what the real Safari does to them (safari.ts).
//
//     node tools/models/colours.ts [--count 20] [--serve 8123 [--once]]      (without a screen: xvfb-run -a node ..., or Firefox has no WebGL)
//
// With --serve the page stays, for a browser that is not Playwright's: http://localhost:8123/ says in words and in its title what it finds, after some seconds, and so does this program. With --once it ends then. GitHub's Mac opens Safari
// with it (.github/workflows/colours.yml).

import { build } from 'esbuild'
import { readdirSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { fileURLToPath } from 'node:url'
import { chromium, firefox, webkit } from 'playwright'
import { readOwnModel } from '../../src/formats/ownmodel.ts'
import { hasAlpha } from '../../src/browser/truecolours.ts'
import type { Seen } from './colours-page.ts'
import { png } from './packpicture.ts'

const value = (name: string, otherwise: number): number => { const at = process.argv.indexOf(`--${name}`); return at < 0 ? otherwise : Number(process.argv[at + 1]) }
const count = value('count', 20), port = value('serve', 0), here = (name: string): string => fileURLToPath(new URL(name, import.meta.url))

const models = readdirSync(here('../../models')).filter(name => name.endsWith('.glb')), names: string[] = [], pictures: Uint8Array[] = []
for (let i = 0; pictures.length < count && i < count; i++) {
  // From here on the first that has one
  for (const name of models.slice(Math.floor(i * models.length / count), Math.floor((i + 1) * models.length / count))) {
    const picture = readOwnModel(readFileSync(here(`../../models/${name}`)), name).pictures.find(one => 'bytes' in one && hasAlpha(one.bytes))
    if (!picture || !('bytes' in picture)) continue
    names.push(name)
    pictures.push(picture.bytes)
    break
  }
}
names.push('a PNG')
pictures.push(png())

const script = (await build({ entryPoints: [here('colours-page.ts')], bundle: true, format: 'iife', target: 'es2023', write: false })).outputFiles[0]!.contents
/** What Chromium has found, for the page that stays */
let right: Seen | null = null
const compare = (seen: Seen, right: Seen): string[] => names.map((name, i) => {
  const [whole, resting, alone] = seen.rows[i]!, [as, asResting] = right.rows[i]!, off = Math.max(...resting!.parts.map((part, c) => Math.abs(part - asResting!.parts[c]!) / Math.max(asResting!.parts[c]!, 1)))
  return `${whole!.sum === as!.sum ? 'the same' : `OTHERS: ${whole!.parts} and not ${as!.parts}`}; at rest ${(100 * off).toFixed(2)} % off${off > 0.02 ? `, OTHERS: ${resting!.parts} and not ${asResting!.parts}` : ''}; the browser alone ${alone!.sum === as!.sum ? 'the same' : 'others'}   ${name}`
})
const server = createServer((request, response) => {
  const { url = '' } = request
  if (url === '/said') {
    return void request.setEncoding('utf8').toArray().then(parts => {
      const said = parts.join('')
      console.log(said)
      response.end()
      if (!process.argv.includes('--once')) return
      process.exitCode = said.startsWith('all ') ? 0 : 1
      server.close()
      server.closeAllConnections()
    })
  }
  const picture = pictures[Number(url.slice(1))]
  if (url === '/colours.js') return void response.writeHead(200, { 'content-type': 'text/javascript' }).end(script)
  if (url !== '/' && picture) return void response.writeHead(200, { 'content-type': 'application/octet-stream' }).end(picture)
  response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(`<!doctype html><title>...</title><pre>...</pre><script src="/colours.js"></script>${url === '/' ? `<script>
    const names = ${JSON.stringify(names)}
    see(names.length, false).then(async seen => {
      const lines = (${compare.toString()})(seen, ${JSON.stringify(right)}), bad = lines.filter(line => line.includes('OTHERS')).length, step = ['STEP BY STEP, IN A WORKER', ...await there(), 'IN THE PAGE', ...await steps()]
      const ms = at => (seen.rows.reduce((sum, row) => sum + row[at].ms, 0) / names.length).toFixed(1)
      document.title = bad ? bad + ' of ' + names.length + ' have other colours than in Chromium' : 'all ' + names.length + ' as in Chromium'
      document.querySelector('pre').textContent = [document.title, 'the second way whole, at rest: ' + seen.isSecondWay, 'ms for a picture: ' + ms(0) + ' whole, ' + ms(1) + ' at rest; the browser alone ' + ms(2) + ', ' + ms(3), ...lines.filter(line => line.includes('OTHERS')), ...step, ...lines.filter(line => !line.includes('OTHERS'))].join('\\n')
    }).catch(error => { document.title = document.querySelector('pre').textContent = String(error) }).then(() => fetch('/said', { method: 'POST', body: document.querySelector('pre').textContent + '\\n' + navigator.userAgent }))</script>` : ''}`)
})
await new Promise<void>(resolve => server.listen(port, '127.0.0.1', resolve))
const address = `http://localhost:${(server.address() as AddressInfo).port}/`

let bad = 0
for (const [type, isPlanted] of [[chromium, false], [chromium, true], [firefox, false], [firefox, true], [webkit, false], [webkit, true]] as const) {
  if (port > 0 && right) break
  const browser = await type.launch(type === firefox ? { firefoxUserPrefs: { 'webgl.force-enabled': true }, env: { ...process.env, LIBGL_ALWAYS_SOFTWARE: '1' } as Record<string, string> } : {})
  try {
    const page = await browser.newPage()
    page.on('pageerror', error => console.log(String(error)))
    await page.goto(`${address}bare`)
    if (!(await page.evaluate(() => 'see' in globalThis))) {
      console.log(`${type.name()} has no WebGL 2 here`)
      continue
    }
    const seen = await page.evaluate(([count, isPlanted]) => (globalThis as unknown as { see(count: number, isPlanted: boolean): Promise<Seen> }).see(count, isPlanted), [names.length, isPlanted] as const)
    right ??= seen
    const lines = compare(seen, right), ms = (at: number): string => (seen.rows.reduce((sum, row) => sum + row[at]!.ms, 0) / names.length).toFixed(1)
    bad += lines.filter(line => line.includes('OTHERS')).length + Number(isPlanted && seen.isSecondWay.includes(false))
    console.log(`${type.name()}${isPlanted ? ' with what Safari does' : ''}: the second way ${seen.isSecondWay[0] ? 'whole' : 'not whole'} and ${seen.isSecondWay[1] ? '' : 'not '}at rest; ms for a picture ${ms(0)} whole, ${ms(1)} at rest; the browser alone ${ms(2)}, ${ms(3)}\n  ${lines.join('\n  ')}`)
  } finally {
    await browser.close()
  }
}
if (port > 0) console.log(`${address} stays until this is ended.`)
else {
  server.close()
  console.log(bad ? `${bad} WRONG` : 'all as they should be')
  process.exitCode = bad ? 1 : 0
}
