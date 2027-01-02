// Makes a small mission with the editor, as somebody does who sees it for the first time, in a browser without a window: who is in it, an ambush, won and lost, a text of his own. Then it plays it, and makes a campaign of it.
//
//   node tools/missionpages.ts FOLDER [--out .audit/mission] [--map NAME] [--rust 0]
//
// FOLDER holds Zero Hour and Generals. Pictures of what was seen go to --out.

import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import type { Editor } from '../src/browser/page/edit/edit.ts'
import type * as EngineModule from '../src/engine/all.ts'
import { openPack, unpackFile } from '../src/packs/pack.ts'
import { openGame } from './play.ts'

declare const editor: Editor
declare const Engine: typeof EngineModule

const { positionals: [folder = ''], values } = parseArgs({ allowPositionals: true, options: { out: { type: 'string', default: '.audit/mission' }, map: { type: 'string', default: '' }, rust: { type: 'string' }, size: { type: 'string', default: '1280x800' } } })
mkdirSync(values.out, { recursive: true })
const [width = 1280, height = 800] = values.size.split('x').map(Number)
const began = performance.now(), since = (): string => `${((performance.now() - began) / 1000).toFixed(1)} s`
const game = await openGame(folder, { edit: true, width, height, rust: values.rust, onMessage: text => console.log(`  page: ${text}`) })
const { page } = game
let shots = 0
const shot = async (name: string): Promise<void> => {
  await page.waitForTimeout(300)
  await page.screenshot({ path: join(values.out, `${++shots}-${name}.png`) })
}
const lacks = (): Promise<string[]> => page.locator('.edit .lack').evaluateAll(all => all.map(one => one.firstChild!.textContent!))
/** What the scripts say, in the words that stand on the screen */
const sentences = (): Promise<string[]> => page.locator('.edit .right .sentence').evaluateAll(all => all.map(one => [...one.childNodes].filter(node => node.nodeType === 3 || (node as Element).classList.contains('blank')).map(node => node.textContent).join('')))
const button = (name: string | RegExp) => page.locator('.edit').getByRole('button', { name, exact: typeof name === 'string' })
const middle = { x: width * 0.48, y: height * 0.5 }

const until = async (what: string, is: () => Promise<boolean>, seconds: number): Promise<void> => {
  for (const end = performance.now() + seconds * 1000; !await is();) {
    if (performance.now() > end) throw new Error(`After ${seconds} s still not: ${what}`)
    await page.waitForTimeout(250)
  }
}

try {
  await page.locator('.edit .open').waitFor({ timeout: 120_000 })
  const maps = page.locator('.edit .open section').nth(1).locator('li button')
  const wanted = values.map ? maps.filter({ hasText: values.map }).first() : maps.filter({ hasText: '2 players' }).first()
  await wanted.click()
  await page.waitForFunction(() => document.querySelector<HTMLElement>('.edit')?.dataset.state === 'open', null, { timeout: 120_000 })
  console.log(`${since()}: the map stands there`)

  await button('What happens').click()
  await shot('nothing-yet')
  console.log('still missing:', await lacks())
  await button('Add you').click()
  await page.locator('.edit .pick .list button', { hasText: 'USA' }).first().click()
  await button('Add an enemy').click()
  await page.locator('.edit .pick .list button', { hasText: 'GLA' }).first().click()
  await shot('who')

  // Where somebody begins in a skirmish the ground is flat.
  const [start, away] = await page.evaluate(() => {
    const { map } = editor.doc, { x, y } = [...map.things.values()].find(({ props }) => props.waypointName === 'Player_1_Start')!, { width, height, border } = map.ground
    const [dx, dy] = [(width / 2 - border) * 10 - x, (height / 2 - border) * 10 - y], far = Math.hypot(dx, dy)
    return [{ x, y }, { x: x + dx / far * 260, y: y + dy / far * 260 }]
  })
  const looksAt = async (at: { x: number; y: number }): Promise<void> => {
    await page.evaluate(({ x, y }) => editor.lookAt(x, y), at)
    await page.waitForTimeout(600)
  }
  await looksAt(start)
  // With a new side the stage loads the map once more, and the camera still has to come to where it was sent.
  await until('the camera is there', () => game.ask(({ x, y }) => {
    const at = new Engine.Coord3D()
    Engine.G.TheTacticalView!.getPosition(at)
    return !Engine.G.TheGameLogic!.isLoadingMap() && Math.hypot(at.x - x, at.y - y) < 60
  }, start), 30)
  await button('Ambush').click()
  await page.mouse.click(middle.x + 200, middle.y - 120)
  await page.waitForTimeout(200)
  await page.mouse.click(middle.x, middle.y)
  await page.locator('.edit .right .sentence').first().waitFor()
  await shot('ambush')
  console.log('the ambush says:', await sentences())

  // Ten of them, and other words
  await page.locator('.edit .group .who input').first().fill('10')
  await page.keyboard.press('Enter')
  await page.locator('.edit .sentence button.blank', { hasText: 'They were waiting' }).click()
  await page.locator('.edit .filling textarea').fill('It is a trap!')
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => [...editor.doc.map.texts.values()].some(({ text }) => text === 'It is a trap!'))
  await shot('ten')
  assert.equal(await page.evaluate(() => [...editor.doc.map.things.values()].filter(({ props }) => props.originalOwner === 'Ambush 1').length), 10, 'ten in the group')

  await button('Lost: nobody of yours is left').first().click()
  await button('Won: nobody of theirs is left').first().click()
  await shot('won')
  await button('All of the mission').click()
  await shot('mission')
  console.log('still missing:', await lacks())

  // Somebody who is his: three cars where the camera is
  await button('Map').click()
  await page.locator('.edit .left select').selectOption({ label: 'You' })
  await page.locator('.edit .left input[type=search]').fill('humvee')
  await page.locator('.edit .kinds h3', { hasText: 'Vehicles' }).locator('+ button').click()
  await looksAt(away)
  for (const [dx, dy] of [[-60, 0], [0, 0], [60, 0]] as const) await page.mouse.click(middle.x + dx, middle.y + dy)
  await page.keyboard.press('1')
  await button('What happens').click()
  await button('At your first unit').click()
  await shot('whole')
  assert.deepEqual(await lacks(), [], 'nothing is missing')
  console.log(`${since()}: made with ${await page.evaluate(() => editor.doc.at)} steps`)
  const made = await page.evaluate(() => editor.doc.at)

  // He plays it: all that is his goes where the ambush waits, and then against whoever is there.
  await page.keyboard.press('F5')
  const isPlaying = (): Promise<boolean> => game.ask(() => Engine.G.TheGameLogic!.isInGame() && !Engine.G.TheGameLogic!.isInShellGame() && !Engine.G.TheGameLogic!.isLoadingMap() && Engine.G.TheGameLogic!.getFrame() > 30)
  await until('the mission runs', isPlaying, 120)
  console.log(`${since()}: it runs`)
  await shot('played')
  const trap = await page.evaluate(() => {
    const { points } = [...editor.doc.map.areas.values()].find(({ name }) => name === 'Ambush 1')!
    return { x: points.reduce((sum, { x }) => sum + x, 0) / points.length, y: points.reduce((sum, { y }) => sum + y, 0) / points.length }
  })
  const goes = (to: { x: number; y: number }): Promise<number> => game.ask(({ x, y }) => {
    const { Coord3D, G, GameMessage_Type, KindOfType } = Engine, me = G.ThePlayerList!.getLocalPlayer()!, own: number[] = []
    for (let it = G.TheGameLogic!.getFirstObject(); it; it = it.getNextObject()) if (it.getControllingPlayer() === me && it.isKindOf(KindOfType.KINDOF_VEHICLE) && !it.isEffectivelyDead()) own.push(it.getID())
    const group = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_CREATE_SELECTED_GROUP)
    group.appendBooleanArgument(true)
    for (const id of own) group.appendObjectIDArgument(id as never)
    G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_DO_ATTACKMOVETO).appendLocationArgument(new Coord3D(x, y, 0))
    return own.length
  }, to)
  console.log(`${await goes(trap)} of his go there`)
  await page.waitForTimeout(6000)
  await shot('trap')
  await until('the mission is over', async () => !await page.evaluate(() => document.querySelector('.edit')!.classList.contains('playing')), 180)
  await page.waitForTimeout(1500)
  await shot('over')
  const played = await page.evaluate(() => ({ seconds: editor.played!.seconds, scripts: editor.played!.scripts.map(({ id, at }) => `${editor.doc.map.scripts.get(id)!.name} at ${at[0]!.toFixed(1)}`) }))
  console.log('what happened:', played, await page.locator('.edit .over h3').textContent())
  const [map, right, over] = await Promise.all(['.edit .map', '.edit .right', '.edit .over'].map(async part => (await page.locator(part).boundingBox())!))
  assert.ok(right!.x >= map!.x + map!.width - 1 && Math.abs(right!.y - map!.y) < 1 && over!.y > map!.y && over!.x === map!.x, 'each part is in its place')
  assert.ok(played.scripts.some(line => line.startsWith('Ambush 1')), 'the ambush went off')
  assert.ok(played.scripts.some(line => /^(Won|Lost) 1/.test(line)), 'it has an end')
  assert.equal(await page.evaluate(() => editor.doc.at), made, 'the map is as he left it')

  // It becomes a campaign of two missions, with words and a picture before the first one, which goes out as one file
  await button('Campaign').click()
  await button('Begin a campaign').click()
  const line = (name: string) => page.locator('.edit .saga .field', { hasText: new RegExp(`^${name}`) }).first()
  const write = async (name: string, words: string): Promise<void> => {
    await line(name).locator('input').fill(words)
    await page.keyboard.press('Tab')
  }
  await write('Name', 'Two Wolves')
  await button('Give it to a friend').click()
  await page.locator('.edit .saga .wrong', { hasText: 'Write your name' }).waitFor()
  await write('By', 'somebody')
  await page.locator('.edit .saga textarea').fill('They know that you are coming.\n\nGo on all the same.')
  await page.keyboard.press('Tab')
  await page.locator('.edit .saga input[accept*=png]').setInputFiles('packs/hill/assets/title.jpg')
  await page.locator('.edit .saga img').waitFor()
  await button('Add this map').click()
  await page.locator('.edit .saga li button').first().click()
  await page.locator('.edit .saga li:first-child [aria-pressed=true]').waitFor()
  await line('Lost').locator('select').selectOption({ index: 1 })
  await page.locator('.edit .saga .check', { hasText: 'Money' }).locator('input').check()
  await shot('campaign')
  const [download] = await Promise.all([page.waitForEvent('download'), button('Give it to a friend').click()])
  await shot('give')
  await button('Good').click()
  const file = new Uint8Array(readFileSync(await download.path())), { pack, mistakes } = openPack(await unpackFile(file))
  assert.deepEqual(mistakes, [])
  const [first, second] = [...pack!.campaign!.missions.values()]
  console.log(`${since()}: ${download.suggestedFilename()}, ${file.length >> 10} KB: ${pack!.name} by ${pack!.author}, ${pack!.campaign!.missions.size} missions`)
  assert.deepEqual([first!.won, first!.lost, first!.briefing.text, first!.briefing.picture, first!.carries.money, second!.won], [second!.key, second!.key, 'They know that you are coming.\n\nGo on all the same.', 'title.jpg', true, ''])
  // The map is one of the game's: nothing but what was done to it goes out.
  const [[path, changes] = ['', new Uint8Array()], ...more] = pack!.maps
  assert.ok(/^[^/]+\/changes\.json$/.test(path) && more.length === 0, [...pack!.maps.keys()].join())
  console.log(`the changes of the map: ${changes.length} bytes`)
  const [beside] = await Promise.all([page.waitForEvent('popup'), button('Play the campaign').click()])
  await beside.locator('h1', { hasText: 'Two Wolves' }).waitFor({ timeout: 60_000 })
  console.log(`${since()}: the page beside is that campaign`)
  await beside.close()
  await button('Maps').click()
  await page.locator('.edit .open input[type=file]').setInputFiles({ name: 'two-wolves.zip', mimeType: 'application/zip', buffer: Buffer.from(file) })
  await page.locator('.edit .saga li').nth(1).waitFor({ timeout: 60_000 })
  assert.equal(await page.locator('.edit .saga textarea').inputValue(), first!.briefing.text)
  await page.waitForFunction(() => document.querySelector<HTMLElement>('.edit')?.dataset.state === 'open', null, { timeout: 120_000 })
  await shot('campaign-from-disk')
  assert.equal(await page.evaluate(() => editor.doc.map.scripts.size), 3, 'what was done to the map of the game is done to it here')
  console.log(`${since()}: opened again from the disk`)

  // Also when he saves the map to his disk, as for another computer, and opens it from there: it is still one of the game's, and only his changes go out.
  const [onDisk] = await Promise.all([page.waitForEvent('download'), button('Save to disk').click()])
  await button('Maps').click()
  await page.locator('.edit .open input[type=file]').setInputFiles({ name: onDisk.suggestedFilename(), mimeType: 'application/zip', buffer: readFileSync(await onDisk.path()) })
  await page.waitForFunction(() => document.querySelector<HTMLElement>('.edit')?.dataset.state === 'open' && !editor.kept.isOfGame, null, { timeout: 120_000 })
  await button('Campaign').click()
  await button('Another campaign').click()
  await write('By', 'somebody')
  const asked = performance.now(), [again] = await Promise.all([page.waitForEvent('download'), button('Give it to a friend').click()]), files = await unpackFile(new Uint8Array(readFileSync(await again.path())))
  const ofMap = [...files].filter(([path]) => path.startsWith('maps/'))
  assert.ok(ofMap.length === 1 && ofMap[0]![0].endsWith('/changes.json'), [...files.keys()].join())
  console.log(`${since()}: out of a file from his disk too only ${ofMap[0]![1].length} bytes of changes go out, after ${Math.round(performance.now() - asked)} ms`)

  // And somebody else plays it
  const packs = join(values.out, 'packs')
  for (const [name, content] of await unpackFile(file)) {
    const to = join(packs, 'wolves', name)
    mkdirSync(dirname(to), { recursive: true })
    writeFileSync(to, content)
  }
  const other = await openGame(folder, { width, height, rust: values.rust, asked: { pack: 'examples/wolves' }, packs: resolve(packs), onMessage: text => console.log(`  his page: ${text}`) })
  try {
    const begin = other.page.locator('.campaign').getByRole('button', { name: 'Begin', exact: true })
    await begin.click({ timeout: 120_000 })
    await other.page.locator('.campaign p', { hasText: 'They know' }).waitFor()
    await begin.click()
    for (const end = performance.now() + 90_000; !await other.ask(() => Engine.G.TheGameLogic!.isInGame() && !Engine.G.TheGameLogic!.isInShellGame() && !Engine.G.TheGameLogic!.isLoadingMap() && Engine.G.TheGameLogic!.getFrame() > 30);) {
      if (performance.now() > end) throw new Error('the mission of the pack does not begin')
      await other.page.waitForTimeout(250)
    }
    const there = await other.ask(() => {
      const count: Record<string, number> = {}
      for (let it = Engine.G.TheGameLogic!.getFirstObject(); it; it = it.getNextObject()) { const team = it.getTeam()?.getName() ?? ''; count[team] = (count[team] ?? 0) + 1 }
      return { ambush: count['Ambush 1'], yours: count.teamYou }
    })
    assert.deepEqual(there, { ambush: 10, yours: 3 })
    console.log(`${since()}: somebody else plays it out of his own copy of the map:`, there)
  } finally {
    await other.close()
  }
} finally {
  await shot('last').catch(() => {})
  await game.close()
}
