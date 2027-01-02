// The names in src/supporters.ts, in the credits and at the foot of the README.

import { deepEqual, equal, notEqual, ok } from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { CreditsManager, FontCharsClass, G, type RECT, type Ref, type SIZE, type TEXTMETRIC, WinGdi } from '../src/engine/all.ts'
import { SUPPORTERS, type Supporters } from '../src/supporters.ts'
import { mistakes, withSupporters } from '../tools/supporters.ts'

const NAMES = ['Zoë Brontë-Œuvre', "Jane O'Example", 'J.R. Sample', 'Дмитрий', 'Ελένη', '山田太郎', '김민수', 'محمد علي', 'דוד כהן', 'अमित', 'สมชาย', 'Nguyễn Văn Ánh', '𠮷田']
const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8')
const groups = (major: string[], others: string[]): Supporters[] => [{ title: 'Major General', names: major }, { title: 'Supporters', names: others }]

/** A column of a text in a browser that draws each of them in another grey, 9 to a letter. */
const greyOf = (x: number, text: string): number => x >= 0 && x < 9 * text.length ? 16 * (1 + x % 15) : 0
/** What the browser was asked to draw, piece by piece, and in which font */
const asked: string[] = [], faces = new Set<string>()
{
  let bits = new Uint8Array(0), wide = 0
  const wrong = (): never => { throw new Error('not asked for here') }
  WinGdi.gdi32 = {
    CreateFont: (...args: unknown[]) => ({ face: args.at(-1) }), CreateCompatibleDC: () => ({}), SelectObject: (context: object, chosen: object) => void Object.assign(context, chosen),
    SetBkColor() {}, SetTextColor() {}, AddFontResource: wrong, RemoveFontResource: wrong,
    CreateDIBSection: (_: unknown, width: number, height: number, out: Ref<Uint8Array>) => (wide = width, out.value = bits = new Uint8Array(4 * width * height), {}),
    GetTextMetrics: (_: unknown, metric: TEXTMETRIC) => void Object.assign(metric, { tmHeight: 1, tmOverhang: 0 }),
    GetTextExtentPoint32W: (_: unknown, text: string, size: SIZE) => void Object.assign(size, { cx: 9 * text.length, cy: 1 }),
    ExtTextOutW({ face }: { face: string }, x: number, _y: number, _options: number, _rect: RECT, text: string) {
      asked.push(text)
      faces.add(face)
      for (let column = 0; column < wide; column++) bits[4 * column] = greyOf(column - x, text)
    },
  } as unknown as typeof WinGdi.gdi32
}

/** The texts that somebody sees who watches the credits to their end, from the top down, and what the browser was asked for meanwhile. */
function watch(list: readonly Supporters[]): { seen: string[]; drawn: string[] } {
  const fontData = new FontCharsClass(), seen: string[] = []
  fontData.Initialize_GDI_Font('Arial', 12, false)
  fontData.AlternateUnicodeFont = new FontCharsClass()
  fontData.AlternateUnicodeFont.Initialize_GDI_Font('Another with higher lines', 12, false)
  const font = { fontData, height: 10 }
  Object.assign(G, {
    TheDisplay: { getWidth: () => 800, getHeight: () => 600 }, TheFontLibrary: { getFont: () => font }, TheGlobalLanguageData: { adjustFontSize: (size: number) => size, m_creditsTitleFont: {}, m_creditsNormalFont: {} },
    TheDisplayStringManager: {
      freeDisplayString() {},
      newDisplayString: () => ({
        setFont() {}, setText(text: string) { this.text = text }, text: '', getSize: (width: Ref<number>, height: Ref<number>) => void (width.value = 100, height.value = 10),
        draw_Int_Int_Color_Color_Int_Int() { if (!seen.includes(this.text)) seen.push(this.text) },
      }),
    },
  })
  const credits = new CreditsManager()
  credits.m_scrollDown = false
  credits.addText('The last of the game')
  credits.addBlank()
  credits.addSupporters(list)
  credits.init()
  asked.length = 0
  faces.clear()
  for (let i = 0; i < 20_000 && !credits.isFinished(); i++) (credits.update(), credits.draw())
  ok(credits.isFinished())
  const drawn = [...asked], ours = list.flatMap(({ title, names }) => [title, ...names])
  return { seen: seen.map(text => ours.find(name => fontData.Store_Whole(name) === text) ?? text), drawn }
}

test('where no name stands nobody sees anything: no heading, no empty place', () => {
  deepEqual(watch(groups([], [])).seen, ['The last of the game'])
  const empty = withSupporters(readme, groups([], []))
  ok(!/Major General|\*\*Supporters/.test(empty))
  const lines = new CreditsManager()
  lines.addSupporters(groups([], []))
  equal(lines.m_creditLineList.length, 0)
  deepEqual(watch(groups([], ['Jane'])).seen, ['The last of the game', 'Supporters', 'Jane'])
  const one = withSupporters(readme, groups([], ['Jane']))
  ok(one.includes('\n**Supporters**<br>Jane\n') && !one.includes('Major General'))
  equal(withSupporters(one, groups([], [])), empty)
})

test('a name in any letters is seen in the credits behind the major generals, and the browser draws it in one piece', () => {
  const { seen, drawn } = watch(groups(['Ann'], NAMES))
  deepEqual(seen, ['The last of the game', 'Major General', 'Ann', 'Supporters', ...NAMES])
  for (const name of NAMES) ok(drawn.includes(name), name)
  deepEqual([...faces], ['Arial'], 'in the font of the credits: in one with higher lines a g loses its foot')
})

test('the strips of a name lie side by side without a gap', () => {
  const font = new FontCharsClass(), name = 'محمد علي', wide = 9 * name.length
  font.Initialize_GDI_Font('Arial', 12, false)
  const strips = font.Store_Whole(name), row = new Uint16Array(wide + 40)
  let x = 0
  for (const strip of strips) {
    font.Blit_Char(strip.charCodeAt(0), { u16: row, offset: 0, Pitch: 2 * row.length } as never, x, 0)
    x += font.Get_Char_Spacing(strip.charCodeAt(0))
  }
  equal(x, wide)
  ok(strips.length > 1)
  deepEqual([...row.subarray(0, wide)].map(pixel => pixel >> 12), Array.from({ length: wide }, (_, column) => greyOf(column, name) >> 4))
  equal(font.Store_Whole(name), strips)
  notEqual(font.Store_Whole('another'), strips)
})

test('names of persons pass, and what is none is refused', () => {
  deepEqual(mistakes(groups(['W'.repeat(40), 'José'], ['Jose', 'J.R.R. Sample', 'J.SAMPLE', 'Maria Sa', 'Ana Co', 'Jane Sample Jr.', ...NAMES])), [])
  for (const wrong of ['', '...', 'x'.repeat(41), ' Jane', 'Jane  Doe', 'Ja\u202Ene', 'Jane\n', 'Jane 🚀', 'jane@example', 'example.com', 'EXAMPLE.ORG', 'https://x', 'me/you', 'Example GmbH', 'Example, Inc.', 'Example Limited', 'Example L.L.C.', 'Example AG', 'Example & Co. KG', 'X.COM', 'jane＠example', '+49 170 1234567', '🇪🇺 Jane', 'Jane ★']) {
    equal(mistakes(groups([], [wrong])).length, 1, JSON.stringify(wrong))
  }
  equal(mistakes(groups(['Jane'], ['Jane'])).length, 1)
})

test('no sign of a name makes anything else out of the README', () => {
  ok(withSupporters(readme, groups([], ['*a* <b> [c] _d_ `e` $& | #1'])).includes('<br>&#42;a&#42; &#60;b&#62; &#91;c&#93; &#95;d&#95; &#96;e&#96; &#36;&#38; &#124; &#35;1\n'))
})

test('the names of this repository are in order, and the README has them: node tools/supporters.ts', () => {
  deepEqual(mistakes(SUPPORTERS), [])
  equal(withSupporters(readme, SUPPORTERS), readme)
})
