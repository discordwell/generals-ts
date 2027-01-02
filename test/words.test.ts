import assert from 'node:assert/strict'
import { test } from 'node:test'
import { dice } from '../judge/lines.ts'
import { cleanLine, cleanName, codeIn, cut, isOfRoom, looks, withoutCode } from '../src/net/words.ts'

test('what people write in their own letters stays as it is', () => {
  for (const text of ['Jägermeister', 'Łukasz', 'Дмитрий', 'محمد', 'שלום', '将軍', '장군', 'สวัสดี', 'नमस्ते', 'می‌خواهم', '👍🏽', '👨‍👩‍👧', '❤️', '<b>&amp;', '%s %d {0}', 'C:\\x\\y']) {
    assert.equal(cleanLine(text, 300), text)
  }
  assert.equal(cleanLine('  two\n\nlines\tof it ', 300), 'two lines of it')
})

test('nothing that turns the line around, hides, piles up or is cut in halves', () => {
  assert.equal(cleanLine('abc\u202Edef\u2066\u200F', 300), 'abcdef')
  assert.equal(cleanLine('\u200B\uFEFF\u2060\u3164\u2800', 300), '')
  assert.equal(cleanLine('\u200D\u200D', 300), '')
  assert.equal(cleanLine(`a${'\u0301'.repeat(500)}b`, 300), `a${'\u0301'.repeat(4)}b`)
  assert.equal(cleanLine('\u0301\u0302x', 300), 'x')
  assert.equal(cleanLine('a\uD83Db', 300), 'ab')
  assert.equal(cut('ab😀', 3), 'ab')
  assert.equal(cleanLine('\uFDFD'.repeat(12), 300), '')
  assert.equal(cleanName('a:b;c,d', 12), 'abcd')
  assert.equal(cleanName('ａｄｍｉｎ', 12), 'admin')
  assert.equal(cleanName(':\u202E;', 12), '')
})

test('a name cannot end sooner than it does in front of a line, where it stands in brackets', () => {
  for (const [written, name] of [['[ABC]Bob', '[ABC]Bob'], ['Bob] hi [x', 'Bob hi x'], ['Bob］ hi', 'Bob hi'], ['[[a]', '[a]'], ['a]b[c]', 'ab[c]'], ['[1234567890123]', '12345678901']]) assert.equal(cleanName(written!, 12), name)
})

test('names that one cannot tell apart on a screen count as the same, and names in any letters stay different', () => {
  for (const [a, b] of [['Bob', 'Воb'], ['Illia', 'lIIia'], ['O0O', 'ooo'], ['José', 'Jose'], ['Bob', 'B.o.b.'], ['HOST', 'ΗΟЅТ'], ['Łukas', 'Lukas']]) assert.equal(looks(a!), looks(b!), a)
  const all = ['Дмитрий', 'محمد', 'שלום', '将軍', '장군', 'สวัสดี', '👍🏽', '👍', '...', 'Bob', 'Rob', 'Bob 2', 'P1', 'P2', 'P11']
  assert.equal(new Set(all.map(looks)).size, all.length)
})

test('ten thousand names out of everything that Unicode has are short, clean, and stay the same when they are cleaned once more', () => {
  const random = dice(1)
  const ofAll = (): string => String.fromCodePoint(Math.floor(random() ** 3 * 0x10FFFF))
  const hard = ['\u202E', '\u200D', '\u0301', '\uD800', '\0', '\n', '<', '>', '&', '"', '%', '\\', '/', ':', ';', ',', '=', ' ', '\u3000', '\uFDFA', 'ﬃ', 'İ', '😀', 'א', 'ع']
  for (let i = 0; i < 10_000; ++i) {
    const text = Array.from({ length: 1 + Math.floor(random() * 20) }, () => (random() < 0.5 ? ofAll() : hard[Math.floor(random() * hard.length)]!)).join('')
    const name = cleanName(text, 12)
    assert.ok(name.length <= 12 && !/\p{Cs}/u.test(name) && name === name.trim(), JSON.stringify(text))
    assert.ok(!/[\p{Cc}\u202A-\u202E\u2066-\u2069\u200E\u200F,:;]|\p{M}{5}|^\p{M}|\p{Z}\p{Z}/u.test(name), JSON.stringify([text, name]))
    assert.equal(cleanName(name, 12), name, JSON.stringify([text, name]))
    const line = cleanLine(text, 300)
    assert.equal(cleanLine(line, 300), line, JSON.stringify([text, line]))
  }
})

test('a link that somebody has typed from a screen or by ear leads into the room', () => {
  const code = 'goab0defgh23jk'
  for (const path of [`/${code}`, '/GOAB0DEFGH23JK', '/goabOdefgh23jk', `/${code}.`, `/${code}),`, `/${code}%E2%80%9D`]) {
    assert.ok(isOfRoom(path), path)
    assert.equal(codeIn(path), code, path)
  }
  assert.equal(codeIn('/'), '')
  for (const path of ['/go/page.js', '/robots.txt', '/favicon.ico', '/.env', '/go/../x', '/%2e%2e/x']) assert.ok(!isOfRoom(path) || codeIn(path) === '', path)
})

// A streamer had "Hide link" on, and a guest wrote the link into the chat: there it stood in the film of his screen.
test('a line has no code of the room in it, however somebody writes it, and every other line stays as it is', () => {
  const code = 'goab0defgh23jk'
  for (const [written, shown] of [[`come: https://example.org/${code}`, 'come: https://example.org/***'], ['GOAB-ODEF GH23 JK!', '***!'], [`${code}${code}`, '******'], ['goab0defgh23j', 'goab0defgh23j'], ['go ab', 'go ab']] as const) assert.equal(withoutCode(written, code), shown)
  assert.equal(withoutCode('hi all', ''), 'hi all')
})
