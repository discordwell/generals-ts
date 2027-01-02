// The form beside the text of a balance set (docs/balance.md), as somebody comes to it who has never seen it: by the mouse and by the keys, in the page, with the menu of a skirmish behind it. What he does in the form has to stand in the text, and what he writes there in the form.
//
//   node tools/formpages.ts FOLDER [--size 1024x768] [--rust 1] [--out .audit/form]        FOLDER as for tools/play.ts. The pictures have things of the game in them: they stay where they are

import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { openGame } from './play.ts'

const { values, positionals: [folder = ''] } = parseArgs({
  allowPositionals: true, options: { size: { type: 'string', default: '1024x768' }, rust: { type: 'string', default: '1' }, out: { type: 'string', default: '.audit/form' } },
})
if (!folder) throw new Error('usage: node tools/formpages.ts FOLDER')
mkdirSync(values.out, { recursive: true })
const [width, height] = values.size.split('x').map(Number) as [number, number]
let failures = 0
const check = (is: boolean, what: string): void => {
  console.log(`${is ? 'yes' : 'NO '} ${what}`)
  if (!is) failures++
}
const sleep = (ms: number): Promise<void> => new Promise(done => setTimeout(done, ms))
async function until(what: string, is: () => Promise<boolean>, seconds = 60): Promise<void> {
  for (const end = performance.now() + seconds * 1000; !(await is().catch(() => false)); await sleep(100)) if (performance.now() > end) throw new Error(`no ${what} after ${seconds} s`)
}

const game = await openGame(folder, { width, height, rust: values.rust, words: ['-nologo', '-noshellmap'], settings: {}, onMessage: text => { if (!/swiftshader|GPU stall/i.test(text)) console.log(`  ${text.slice(0, 400)}`) } }), { page } = game
const shot = (name: string): Promise<unknown> => page.screenshot({ path: join(values.out, `${name}.png`) })
async function press(name: string): Promise<void> {
  await until(name, async () => {
    await page.mouse.move(300 + Math.random() * 100, 300) // The main menu waits for it.
    return (await game.windows()).some(it => it.name === name)
  }, 120)
  await sleep(1500) // It slides in first.
  const { x, y, width, height } = (await game.windows()).find(it => it.name === name)!
  await page.mouse.click(x + width / 2, y + height / 2)
}
try {
  for (const name of ['MainMenu.wnd:ButtonSinglePlayer', 'MainMenu.wnd:ButtonSkirmish']) await press(name)
  await until('"More"', async () => (await page.locator('.fold > summary').count()) > 0)
  await page.locator('.fold > summary').click()
  await page.locator('select[aria-label="Rule set"]').selectOption('?write')
  const began = performance.now(), form = page.locator('.form'), area = page.locator('.write textarea'), text = (): Promise<string> => area.inputValue()
  await until('faces', async () => (await form.locator('.face, .changed').count()) > 3)
  console.log(`the form is there after ${Math.round(performance.now() - began)} ms`)
  await sleep(1500)
  await shot('1-open')
  const title = (): Promise<string> => form.locator('.title b').innerText(), row = (name: string) => form.locator('.number', { has: page.locator('> span:first-child', { hasText: new RegExp(`^${name}$`) }) }).first(), field = (name: string) => row(name).locator('input[type=text]')
  check((await title()) !== '' && (await row('Price').count()) === 1, 'somebody is chosen, and has his price')

  // By the mouse: another one, and his price by its slider
  const faces = form.locator('.face, .changed')
  await faces.nth(4).click()
  const second = await faces.nth(4).innerText()
  await until('the one who was clicked', async () => await title() === second)
  const own = await row('Price').locator('.own').innerText(), slider = (await row('Price').locator('input[type=range]').boundingBox())!
  await page.mouse.move(slider.x + slider.width / 2, slider.y + slider.height / 2)
  await page.mouse.down()
  for (let i = 1; i <= 12; i++) await page.mouse.move(slider.x + slider.width * (0.5 + 0.02 * i), slider.y + slider.height / 2)
  const held = await field('Price').inputValue()
  check((await text()).includes(`"${second}": { price: ${held} }`), 'while the slider is held its number stands in the text')
  await page.mouse.up()
  await sleep(1200)
  check(await field('Price').inputValue() === held && `$${held}` !== own && await row('Price').locator('.own').innerText() === own, "and stays, with the game's own beside it")
  check(new RegExp(`^${second.replace(/[^\w ]/g, '.')}.*price`).test(await page.locator('.said .what li', { hasText: second }).first().innerText()), 'below the text stands what it changes')
  await shot('2-slider')

  // By the keys
  await field('Price').focus()
  await page.keyboard.press('Control+a')
  await page.keyboard.type('777')
  await page.keyboard.press('Tab')
  check((await text()).includes(`"${second}": { price: 777 }`), 'a number that is typed stands in the text')
  await row('Building time').locator('input[type=range]').focus()
  for (let i = 0; i < 9; i++) await page.keyboard.press('ArrowLeft')
  await sleep(800)
  check(/"[^"]+": \{ price: 777, time: [\d.]+ \}/.test(await text()), 'the arrows move a slider')
  await faces.locator('input:checked').focus()
  await page.keyboard.press('ArrowRight')
  await until('the next one', async () => await title() !== second)
  check(true, 'and go from one to the next')
  await form.locator('.ticks label', { hasText: 'Banned' }).click()
  await sleep(800)
  check((await text()).includes(`ban: [${JSON.stringify(await title())}]`), 'a tick bans somebody')
  await form.locator('.ticks label', { hasText: 'Banned' }).click()
  await form.locator('.ticks label', { hasText: 'At most' }).click()
  await sleep(800)
  check((await text()).includes(`limit: { ${JSON.stringify(await title())}: 4 }`) && (await text()).includes('ban: []'), 'another one says how many at once')

  // In the text, and the form has it
  await area.fill(`{\n  name: "By hand", // mine\n  ${JSON.stringify(second)}: { health: "x2" }, // stronger\n}\n`)
  await faces.filter({ hasText: second }).first().click()
  await until('the numbers of the text', async () => await title() === second && await row('Health').evaluate(it => it.classList.contains('other')))
  check(Number(await field('Health').inputValue()) === 2 * Number(await row('Health').locator('.own').innerText()), 'what is written in the text stands in the form')
  await area.fill(`{\n  name: "By hand", // mine\n  ${JSON.stringify(second)}: { helth: "x2" }, // stronger\n}\n`)
  await until('the word that it waits', async () => (await form.locator('.waits').innerText()).includes('Line 3'))
  await shot('3-mistake')
  await area.fill(`{\n  name: "By hand", // mine\n  ${JSON.stringify(second)}: { health: "x2" }, // stronger\n}\n`)
  await until('the form', async () => (await form.locator('.waits').innerText()) === '')
  await row('Health').locator('.back').click()
  await sleep(800)
  check(await text() === '{\n  name: "By hand", // mine\n  // stronger\n}\n', "back to the game's own, and his comments are still there")

  // One of his own
  await form.locator('.another summary').click()
  await form.getByLabel('Its name').fill('Giant')
  await page.keyboard.press('Enter')
  await until('the new one', async () => await title() === 'Giant')
  await field('Health').fill('2000')
  await page.keyboard.press('Tab')
  await sleep(1000)
  check(/"Giant": \{ like: "[^"]+", at: "[^"]+", health: 2000 \}/.test(await text()), 'a new one like him has the same form')
  await shot('4-new')
  for (const sort of await form.getByLabel('What').locator('option').allInnerTexts()) {
    await form.getByLabel('What').selectOption(sort)
    await sleep(700)
    await shot(`sort-${sort.toLowerCase().replace(/\W+/g, '-')}`)
  }
} catch (error) {
  await shot('stuck')
  throw error
} finally {
  await game.close()
}
console.log(failures === 0 ? 'all as it should be' : `${failures} things are not as they should be`)
process.exit(failures === 0 ? 0 : 1)
