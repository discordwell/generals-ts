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

test('NOTICES.md has the notice and the licence of each font that the page brings along', () => {
  const words = (path: string): string => readFileSync(path, 'utf8').replace(/\s+/g, ' ')
  const notices = words('NOTICES.md')
  for (const name of readdirSync('node_modules/@fontsource')) {
    const licence = words(`node_modules/@fontsource/${name}/LICENSE`)
    const [notice] = /^Copyright \d+ The \w+ Project Authors \(\S+\)/.exec(licence) ?? [licence]
    assert.ok(notices.includes(notice), `${name}: ${notice}`)
    assert.ok(notices.includes(licence.slice(licence.indexOf('This Font Software')).trim()), `the licence of ${name} is another one now`)
  }
})
