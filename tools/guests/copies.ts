// What the page says to somebody whose copy of the game is not as it should be: the patch is missing, an archive is half there, a mod lies beside, another language, the first game is not there.
//
//   node tools/guests/copies.ts FOLDER [NAME ...]   FOLDER holds both games, whole. Without names it tries all
//
// It makes copies by links beside FOLDER, changes them, chooses each on the page as a player does, presses Play, and writes what the page says and the checksum of the rules, which has to be the same for all in a room.
// It needs a real copy, so it runs at home and never at GitHub.

import { linkSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { chromium } from 'playwright'
import { serve } from '../page.ts'

const [from, ...wanted] = process.argv.slice(2)
if (!from) throw new Error('usage: node tools/guests/copies.ts FOLDER [NAME ...]')
const source = realpathSync(resolve(from)), place = join(process.env.COPIES ?? dirname(source), 'copies')

/** An archive with one file in it. */
function archive(name: string, text: string): Buffer {
  const content = Buffer.from(text), head = Buffer.alloc(16 + 8 + name.length + 1)
  head.write('BIGF')
  head.writeUInt32LE(head.length + content.length, 4)
  head.writeUInt32BE(1, 8)
  head.writeUInt32BE(head.length, 12)
  head.writeUInt32BE(head.length, 16)
  head.writeUInt32BE(content.length, 20)
  head.write(name, 24)
  return Buffer.concat([head, content])
}

/** The same archive with the files of another language: the names in it say which one it is. */
function translated(old: Buffer): Buffer {
  const files: { name: Buffer; content: Buffer }[] = []
  for (let i = 0, at = 16; i < old.readUInt32BE(8); i++) {
    const end = old.indexOf(0, at + 8), start = old.readUInt32BE(at)
    files.push({ name: Buffer.from(old.toString('latin1', at + 8, end).replace(/English/i, 'German') + '\0', 'latin1'), content: old.subarray(start, start + old.readUInt32BE(at + 4)) })
    at = end + 1
  }
  const head = Buffer.alloc(16 + files.reduce((sum, { name }) => sum + 8 + name.length, 0))
  let at = 16, place = head.length
  for (const { name, content } of files) {
    head.writeUInt32BE(place, at)
    head.writeUInt32BE(content.length, at + 4)
    name.copy(head, at + 8)
    at += 8 + name.length
    place += content.length
  }
  head.write('BIGF')
  head.writeUInt32LE(place, 4)
  head.writeUInt32BE(files.length, 8)
  head.writeUInt32BE(head.length, 12)
  return Buffer.concat([head, ...files.map(({ content }) => content)])
}

interface Copy {
  /** Every path from the folder on, with / between the names. */
  has(path: string): boolean
  rename?(path: string): string
  after?(folder: string): void
}
const all = readdirSync(source, { recursive: true, encoding: 'utf8' }).filter(path => statSync(join(source, path)).isFile())
const find = (name: string): string => all.find(path => path.toLowerCase().endsWith(name.toLowerCase())) ?? name
const leaf = (path: string): string => path.slice(path.lastIndexOf('/') + 1)
/** In place of the link, since that leads to the real file. */
const write = (file: string, content: string | Buffer): void => {
  rmSync(file, { force: true })
  writeFileSync(file, content)
}
const cut = (name: string, part: number) => (folder: string): void => {
  const path = find(name), content = readFileSync(join(source, path))
  write(join(folder, path), content.subarray(0, Math.floor(content.length * part)))
}
const generalsIn = dirname(find('/INI.big'))

const COPIES: Record<string, Copy> = {
  'as it is': { has: () => true },
  'only the archives': { has: path => path.endsWith('.big') && !path.includes('Data/') },
  'without the patches': { has: path => !/^patch.*\.big$/i.test(leaf(path)) },
  'without the patch of the first game': { has: path => !(path.startsWith(generalsIn) && /^patch.*\.big$/i.test(leaf(path))) },
  'without the first game': { has: path => !path.startsWith(generalsIn) },
  'half an archive of pictures': { has: () => true, after: cut('/Textures.big', 0.5) },
  'half an archive of Zero Hour': { has: () => true, after: cut('W3DZH.big', 0.5) },
  'empty rules': { has: () => true, after: cut('INIZH.big', 0) },
  'without texts': { has: path => !/^english(zh)?\.big$/i.test(leaf(path)) },
  'without sounds and speech': { has: path => !/^(audio|speech)/i.test(leaf(path)) },
  'another language': {
    has: () => true, rename: path => path.replace(/english(?=(zh)?\.big$)/i, 'German').replace(/Data\/english/i, 'Data/German'),
    after(folder) { for (const name of ['EnglishZH.big', '/English.big']) write(join(folder, find(name).replace(/English/, 'German')), translated(readFileSync(join(source, find(name))))) },
  },
  'a mod with other rules': { has: () => true, after: folder => write(join(folder, '!Mod.big'), archive('Data\\INI\\GameData.ini', `${'GameData'}\n  MaxCameraHeight = 500.0\nEnd\n`)) },
  'a mod with other texts alone': { has: () => true, after: folder => write(join(folder, '!Texts.big'), archive('Data\\INI\\Other.txt', 'nothing that a rule reads')) },
}

const names = wanted.length > 0 ? wanted : Object.keys(COPIES)
const { address, server } = await serve(0)
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] })
const words = process.env.WORDS ?? ''
for (const name of names) {
  const copy = COPIES[name]!
  rmSync(place, { recursive: true, force: true })
  for (const path of all.filter(path => copy.has(path))) {
    const to = join(place, copy.rename?.(path) ?? path)
    mkdirSync(dirname(to), { recursive: true })
    linkSync(join(source, path), to)
  }
  copy.after?.(place)
  const context = await browser.newContext({ viewport: { width: 1000, height: 640 } }), page = await context.newPage()
  const warned: string[] = []
  page.on('pageerror', error => warned.push(String(error).slice(0, 300)))
  page.on('console', message => message.type() === 'error' && warned.push(message.text().slice(0, 300)))
  await page.goto(address + words)
  await page.waitForFunction('window.isStarted')
  await page.setInputFiles('#folder', place)
  await page.waitForFunction(`document.querySelector('#area').ariaBusy === 'false'`, null, { timeout: 60_000 })
  await page.waitForTimeout(1500)
  const shown = async (): Promise<string> => `${(await page.locator('#area button:visible').allInnerTexts()).join(' | ')}: ${(await page.locator('#note').innerText()).replaceAll('\n', ' ')}`
  console.log(`\n${name}\n  found    ${await shown()}`)
  if (await page.locator('#play').isVisible()) {
    await page.locator('#play').click()
    const end = await page.waitForFunction(`!document.querySelector('#start').hidden && 'stopped' || document.querySelector('#progress').hidden && 'plays'`, null, { timeout: 240_000 }).then(handle => handle.jsonValue(), () => 'nothing for four minutes')
    if (end === 'plays') {
      const sum = await page.evaluate(`ask('(async () => { for (let i = 0; i < 400 && !(Engine.G.TheWritableGlobalData && Engine.G.TheWritableGlobalData.m_iniCRC); i++) await new Promise(done => setTimeout(done, 100)); return (Engine.G.TheWritableGlobalData.m_iniCRC >>> 0) + " " + (Engine.G.TheWritableGlobalData.m_exeCRC >>> 0) })()')`).catch(error => String(error))
      await page.waitForTimeout(8000)
      console.log(`  plays    checksum ${sum}${await page.locator('#start').isVisible() ? `, and then ${await shown()}` : ''}`)
    } else {
      console.log(`  ${end}  ${await shown()}`)
      const details = await page.evaluate(`window.failure ?? ''`) as string
      if (details) console.log(`           (${details.split('\n')[0]})`)
    }
    mkdirSync('build/copies', { recursive: true })
    await page.screenshot({ path: `build/copies/${name.replaceAll(' ', '-')}.png` })
  }
  for (const line of [...new Set(warned)].slice(0, 3)) console.log(`  console  ${line}`)
  await context.close()
}
await browser.close()
server.close()
rmSync(place, { recursive: true, force: true })
