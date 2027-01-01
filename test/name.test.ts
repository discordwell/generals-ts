// What this is called stands in src/name.ts alone. Where no program can take it from there it is held to it here.

import { doesNotMatch, equal, ok } from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { GIVES, MADE_FOR, NAME, OURS } from '../src/name.ts'

const text = (path: string): string => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('the README and the docs go by our name, and below it stands what it is for', () => {
  const readme = text('README.md'), name = readme.indexOf(`alt="${NAME}"`), made = readme.indexOf(`\n${MADE_FOR}<br>\n${GIVES}\n`)
  ok(name > 0 && made > name && readme.indexOf('\n## ') > made)
  for (const path of ['AGENTS.md', 'docs/playing.md', 'docs/hosting.md', 'docs/map.md']) ok(text(path).includes(NAME), path)
})

test('the sentence of Electronic Arts stands at the top, in its words, and nothing of theirs is in our name', () => {
  for (const name of Object.values(OURS)) doesNotMatch(name, /command|conquer/i)
  for (const path of ['README.md', 'tools/host/README.md', 'src/browser/page/index.html']) {
    const lines = text(path).split('\n'), at = lines.findIndex(line => line.includes('EA has not endorsed and does not support this product.'))
    ok(at > 0 && !lines.slice(0, at).some(line => /^## |<button/.test(line)), path)
  }
})

test('the start files and the page have the name from src/name.ts and not a second time', () => {
  for (const path of ['tools/host/host.cmd', 'tools/host/host.sh', 'tools/host/README.md', 'src/browser/page/index.html']) {
    const own = text(path)
    equal(own.includes(NAME), false, path)
    ok(/%OURS%|%NAME%/.test(own), path)
  }
})
