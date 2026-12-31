import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'

test('whoever translates a file keeps the notice of its authors and says that it was changed', () => {
  for (const name of readdirSync('src', { recursive: true, encoding: 'utf8' })) {
    if (!name.endsWith('.ts')) continue
    const head = readFileSync(`src/${name}`, 'utf8').split(/^(?:import|export|const|class|function) /m)[0]!
    const notice = /^(?:\*\*| \*)\s+Copyright /m.test(head)
    const isTranslated = /^\/\/ (?:Translated|.*\bWritten anew after) /m.test(head)
    assert.equal(notice, isTranslated, `src/${name}: a notice belongs to a translated file, and only there`)
    if (isTranslated) assert.match(head, /^\/\/ (?:Translated (?:in part )?to TypeScript.* changed|.*\bWritten anew after)/m, `src/${name} does not say that it was changed`)
  }
})
