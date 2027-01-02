// Makes "Two Wolves" (packs/wolves) anew, from an empty map to the pack, with the mouse and the keys of the editor and nothing else, in a browser without a window. Some six minutes, and the longest test that the editor has.
//
//   node tools/wolves/make.ts FOLDER [--out .audit/wolves-made]
//
// FOLDER holds Zero Hour and Generals. The pack comes to OUT/wolves.zip. How long the mouse is held down decides how high a hill is, so no two are the same: judge/storyplay.ts says whether the mission is still a good one.

import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import type { Editor } from '../../src/browser/page/edit/edit.ts'
import { GroundWork } from '../../src/editor/ground.ts'
import type { Spot } from '../../src/editor/map.ts'
import { readMap } from '../../src/editor/mapfile.ts'
import { waterAt } from '../../src/editor/strokes.ts'
import { openPack, unpackFile } from '../../src/packs/pack.ts'
import { openEditor, type Say } from './hands.ts'

declare const editor: Editor

const { positionals: [folder = ''], values: { out } } = parseArgs({ allowPositionals: true, options: { out: { type: 'string', default: '.audit/wolves-made' } } })
if (!folder) throw new Error('usage: node tools/wolves/make.ts FOLDER')
mkdirSync(out, { recursive: true })
const e = await openEditor(folder, out), { page } = e, began = performance.now()
const now = (what: string): void => console.log(`${((performance.now() - began) / 1000).toFixed(0)} s: ${what}`)
const around = ([x, y]: Spot, many: number, far: number, turn = 0): Spot[] => Array.from({ length: many }, (_, i) => [Math.round(x + Math.cos(turn + i / many * 6.283) * far), Math.round(y + Math.sin(turn + i / many * 6.283) * far)])
const group = async (name: string, from: Spot, to: Spot, many: number): Promise<void> => assert.equal(await e.group(name, from, to), many, `so many are in ${name}`)
const script = async (name: string, when: readonly (readonly Say[])[], then: readonly Say[]): Promise<void> => {
  await e.script(name, when, then)
  now(`${name}: ${(await e.sentences()).join(' ')}`)
}

/** The valley: a river with a bridge and a ford, two camps, a village, and the hill where it is safe */
async function land(): Promise<void> {
  await e.button('New map').click()
  const ask = page.locator('dialog.newmap')
  await ask.getByLabel('Name').fill('Two Wolves')
  for (const [label, value] of [['Size', 'Middle'], ['Country', 'Autumn'], ['Ground', 'Soft hills'], ['Time', 'Evening'], ['You', 'USA'], ['Enemy', 'GLA'], ['River', 'None'], ['Road', 'None'], ['Village', 'None'], ['Woods', 'None'], ['Ambushes', 'None']] as const) await ask.locator(`label.field:has(> span:text-is("${label}")) select`).selectOption({ label: value })
  await e.button('Make it').click()
  await page.waitForFunction(() => document.querySelector('.edit .top b')?.textContent === 'Two Wolves')
  await e.isOpen()
  await page.waitForTimeout(1500)
  await e.button('Ground').click()
  // The river, and the road with its bridge
  await e.slide('radius', 6)
  await e.line('River', [[620, -150], [590, 300], [660, 720], [600, 1100], [650, 1750]])
  // Level ground for the two camps, the market and where they begin
  for (const [spot, r] of [[[230, 760], 14], [[1400, 430], 15], [[1000, 820], 14], [[350, 1330], 9], [[1350, 1290], 9]] as const) await e.hold('Flatten', [spot, [spot[0] + 12, spot[1] + 8]], 2, r, 1)
  // The quarry is a pit with one way out
  await e.hold('Lower', [[1400, 400], [1440, 440], [1400, 470], [1370, 420]], 3, 13, 0.6)
  await e.hold('Flatten', [[1400, 430], [1420, 450]], 2, 11, 1)
  await e.hold('Ramp', [[1380, 470], [1280, 640]], 0.6, 5)
  // The hill behind which it is safe, and the pass up to it
  await e.hold('Raise', [[760, 1480], [860, 1520], [960, 1520], [1060, 1500]], 4, 13, 0.7)
  // A ford: from the dry bank to the other side, as high as where one begins
  await e.hold('Flatten', [[496, 1238], [540, 1240], [580, 1244], [620, 1248], [660, 1250], [700, 1250], [770, 1250]], 5, 5, 1)
  await e.line('Road', [[-120, 790], [300, 760], [660, 740], [1000, 800], [1300, 720], [1720, 800]])
  await e.shot('land')
  const village = await e.steps()
  await e.slide('radius', 8)
  await e.button('Village').click()
  await e.click([1030, 1000])
  await e.done(village, 'the village')
  await e.look([1000, 850], 2.2)
  await e.shot('village')
  await e.hold('Wood', [[200, 1150], [330, 1080], [430, 1180], [300, 1230]], 3, 9, 0.7)
  await e.hold('Wood', [[1480, 1100], [1540, 1250], [1500, 1400]], 3, 9, 0.7)
  await e.hold('Wood', [[130, 420], [260, 330], [420, 380]], 3, 10, 0.7)
  await e.hold('Wood', [[860, 300], [980, 220], [1110, 300], [1000, 380]], 3, 10, 0.7)
  await e.hold('Wood', [[740, 1330], [860, 1380]], 2, 7, 0.5)
}

/** Who is in it, and where they stand */
async function people(): Promise<void> {
  // Who is in it: the East band has colours of its own
  await e.mission()
  await e.button('Add an enemy').click()
  await page.locator('.edit .pick .list button', { hasText: 'GLA' }).first().click()
  await page.waitForTimeout(300)
  for (const [old, name] of [['Enemy', 'West band'], ['GLA', 'East band']] as const) {
    await page.locator('.edit .right summary').filter({ hasText: new RegExp(`^${old}`) }).first().click()
    await page.waitForTimeout(500)
    await page.locator('.edit .right details[open] label.field:has(> span:text-is("Name")) input').first().fill(name)
    await page.keyboard.press('Enter')
    await page.waitForTimeout(300)
  }
  const card = async (name: string): Promise<void> => { await page.locator('.edit .right summary').filter({ hasText: new RegExp(`^${name}`) }).first().click(); await page.waitForTimeout(500) }
  for (const [name, color] of [['West band', '#b3341f'], ['East band', '#e0a000'], ['You', '#2a72c4']] as const) {
    await card(name)
    await page.locator('.edit .right details[open] input[type=color]').first().evaluate((input, color) => { Object.assign(input, { value: color }).dispatchEvent(new Event('change')) }, color)
    await page.waitForTimeout(3500)
    if (name === 'You') { await page.locator('.edit .right details[open] label.field:has(> span:text-is("More money")) input').fill('0'); await page.keyboard.press('Enter'); await page.waitForTimeout(300) }
    if (name === 'West band') { await page.locator('.edit .right details[open] label.check', { hasText: 'Fights East band' }).locator('input').check(); await page.waitForTimeout(300) }
  }
  // The soldiers that a new map gives are not ours.
  const [x, y] = await page.evaluate(() => {
    const at = [...editor.doc.map.things.values()].filter(({ props }) => props.originalOwner === 'teamYou')
    return [at.reduce((sum, one) => sum + one.x, 0) / at.length, at.reduce((sum, one) => sum + one.y, 0) / at.length] as const
  })
  await e.box([x - 75, y - 75], [x + 75, y + 75], 1)
  const were = await e.steps()
  await page.keyboard.press('Delete')
  await e.done(were, 'the soldiers go')
  // The camps
  await e.put('Civilians', 'Tent01', [[170, 850], [290, 860]])
  await e.put('Civilians', 'Tent02', [[130, 780], [330, 820], [180, 670]])
  await e.put('Civilians', 'FirePit', [[235, 790], [1400, 430]])
  await e.put('Civilians', 'BigWoodenBarrels', [[120, 730], [330, 690], [1470, 480]])
  await e.put('Civilians', 'SandBagWall01', [[400, 815], [400, 700], [1290, 590]])
  await e.put('Civilians', 'Crane', [[1470, 380]])
  await e.put('Civilians', 'Tent04', [[1360, 350]])
  await e.put('Civilians', 'Tent03', [[1460, 330], [1330, 440]])
  // The market
  await e.put('Civilians', 'MarketVender01', [[930, 850], [1060, 850]])
  await e.put('Civilians', 'MarketVender03', [[990, 870], [1120, 840]])
  await e.put('Civilians', 'FoodCart', [[890, 840]])
  await e.put('Civilians', 'HorseDrawnCart', [[1180, 850]])
  // The bands
  await e.put('West band', 'GLAInfantryRebel', [...around([235, 760], 8, 40), ...around([235, 760], 12, 75)])
  await e.put('West band', 'GLAVehicleTechnicalChassisOne', [[330, 760], [150, 740], [300, 700]])
  await e.put('East band', 'GLAInfantryRebel', [...around([1400, 430], 8, 40), ...around([1400, 430], 10, 72)])
  await e.put('East band', 'GLATankScorpion', [[1320, 540]])
  await e.put('West band', 'GLAInfantryTunnelDefender', [[310, 820], [170, 815]])
  await group('The West', [60, 620], [420, 900], 25)
  await group('The East', [1260, 300], [1540, 620], 19)
  await e.shot('bands')
  // You: two small groups
  await e.put('You', 'AmericaInfantryRanger', around([350, 1330], 6, 32))
  await e.put('You', 'AmericaVehicleHumvee', [[420, 1330]])
  await e.put('You', 'AmericaInfantryRanger', around([1350, 1290], 6, 32))
  await e.put('You', 'AmericaVehicleHumvee', [[1280, 1290]])
  // They have been at it for years.
  const rank = async (): Promise<void> => { const at = await e.steps(); await page.locator('.edit .right label.field:has(> span:text-is("Rank")) select').selectOption('1'); await e.done(at, 'rank') }
  await group('Ines', [280, 1260], [470, 1400], 7); await rank()
  await group('Tomas', [1230, 1220], [1420, 1360], 7); await rank()
  await e.shot('you')
  // Twenty people on the market
  await e.put('Civilians', 'GenericFemale01', around([920, 893], 5, 24))
  await e.put('Civilians', 'GenericMale01', around([980, 893], 5, 24, 0.6))
  await e.put('Civilians', 'AmericanFarmer01', around([1040, 893], 5, 24))
  await e.put('Civilians', 'GenericFemale02', around([1100, 893], 5, 24, 0.6))
  await group('The people', [880, 862], [1140, 924], 20)
}

/** What happens */
async function story(): Promise<void> {
  await e.area('Market', [[820, 690], [1240, 690], [1240, 960], [820, 960]])
  await e.area('Bridge', [[560, 640], [780, 640], [780, 860], [560, 860]])
  await e.area('West edge', [[10, 600], [150, 600], [150, 920], [10, 920]])
  await e.area('West camp', [[10, 560], [480, 560], [480, 960], [10, 960]])
  await e.area('Quarry', [[1170, 190], [1590, 190], [1590, 700], [1170, 700]])
  await e.way('To the hill', [[1000, 900], [940, 1120], [900, 1300], [910, 1480]])
  await e.way('Home', [[560, 750], [350, 765], [60, 780]])
  // Who plays it with somebody else shares it out: whoever stands around here is the second one's.
  await e.point('Second', [1350, 1262])
  await e.shot('places')
  await script('Begin', [[['scripting true']]], [
    ['force enable the radar'], ['reveal the entire map permanently', 'You'], ['set player\'s money', 'You', 0],
    ['display a string', { text: 'Ines: Two bands want Ostrel tonight. We are fourteen, and help is four days away. We can beat neither of them.' }],
    ['seconds countdown timer set', 'Talk', 9],
    ['seconds countdown timer set', 'The night', 300],
    ['display an individual timer', 'The night', { text: 'They come by themselves in' }],
    ['object list add', 'People', 'GenericFemale01'], ['object list add', 'People', 'GenericMale01'], ['object list add', 'People', 'AmericanFarmer01'], ['object list add', 'People', 'GenericFemale02'],
  ])
  await script('Talk', [[['timer expired', 'Talk']]], [
    ['display a string', { text: 'Tomas: But they hate each other more than us. And whoever is shot at storms into the village.' }],
    ['seconds countdown timer set', 'Task', 9],
  ])
  await script('Task', [[['timer expired', 'Task']]], [
    ['display a string', { text: 'Your task: take your men up the hill, and keep them away from both camps. Then shoot at both bands from your cars and drive off, so that they meet at the market. At least 12 of the 20 people there have to live.' }],
  ])
  for (const [band, side, place] of [['The West', 'West band', 'West camp'], ['The East', 'East band', 'Quarry']] as const) {
    await script(`${band} sees your men`, [[['unit type in an area', 'You', 'at least', 2, 'AmericaInfantryRanger', place]]], [
      ['set flag to value', `${band} hunts`, 'yes'],
      ['team set to hunt.', band],
      ['display a string', { text: `The ${side} has seen your men, and comes for them.` }],
    ])
    await script(`${band} wakes`, [[['attacked by a player', band, 'You'], ['flag compared', `${band} hunts`, 'no']]], [
      ['set to guard -- area', band, 'Market'],
      ['display a string', { text: `The ${side} is awake, and storms to the market.` }],
    ])
  }
  await script('The night', [[['timer expired', 'The night']]], [
    ['set flag to value', 'The West hunts', 'yes'], ['set flag to value', 'The East hunts', 'yes'],
    ['hides an individual timer', 'The night'],
    ['team set to hunt.', 'The West'], ['team set to hunt.', 'The East'],
    ['display a string', { text: 'It is night, and both bands come for you.' }],
  ])
  await script('One is at the market', [[['team has units in an area', 'The West', 'Market']], [['team has units in an area', 'The East', 'Market']]], [
    ['follow a waypoint path team', 'The people', 'To the hill'],
    ['seconds countdown timer set', 'Patience', 60],
    ['display a string', { text: 'They are at the market, and the people run for the hill. Where are the others? These do not wait for more than a minute.' }],
  ])
  await script('Both are there', [[['team has units in an area', 'The West', 'Market'], ['team has units in an area', 'The East', 'Market']]], [
    ['set flag to value', 'They fight', 'yes'],
    ['display a string', { text: 'Ines: There they are, both of them. Now get out of their way.' }],
  ])
  await script('They turn on the people', [[['timer expired', 'Patience'], ['flag compared', 'They fight', 'no']]], [
    ['set flag to value', 'The West hunts', 'yes'], ['set flag to value', 'The East hunts', 'yes'],
    ['player relates player', 'West band', 'Civilians', null], ['player relates player', 'East band', 'Civilians', null],
    ['team set to hunt.', 'The West'], ['team set to hunt.', 'The East'],
    ['display a string', { text: 'Nobody is there to fight them. They turn on the people, and on you.' }],
  ])
  await script('Marek calls', [[['player has comparison unit type', 'West band', 'at most', 9, 'GLAInfantryRebel']]], [
    ['display a string', { text: 'Marek: Enough. Keep your people off the bridge for a minute, and my men are gone.' }],
    ['seconds countdown timer set', 'The offer', 50],
  ])
  await script('The offer is taken', [[['timer expired', 'The offer'], ["player doesn't have units in an area", 'You', 'Bridge']]], [
    ['follow a waypoint path team', 'The West', 'Home'],
    ['set flag to value', 'Marek is gone', 'yes'],
    ['display a string', { text: 'Marek: We will see each other again, Ines.' }],
  ])
  await script('The West is home', [[['flag compared', 'Marek is gone', 'yes'], ['team has units in an area', 'The West', 'West edge']]], [
    ['delete a team', 'The West'],
  ])
  await script('The offer is refused', [[['timer expired', 'The offer'], ['skirmish player has units in an area', 'You', 'Bridge']]], [
    ['team set to hunt.', 'The West'],
    ['display a string', { text: 'Marek: Then we end it here.' }],
  ])
  await script('Won', [[['team is destroyed', 'The West'], ['team is destroyed', 'The East']], [['flag compared', 'Marek is gone', 'yes'], ['team is destroyed', 'The East']]], [
    ['display a string', { text: 'Ines: It is over. Ostrel stands, and so do we.' }],
    ['announce victory'],
  ])
  await script('Lost: nobody is left', [[['player all destroyed', 'You']]], [['announce defeat']])
  await script('Lost: the people', [[['player has comparison unit type', 'Civilians', 'less than', 12, 'People']]], [
    ['display a string', { text: 'Too many of the people of Ostrel are dead.' }],
    ['announce defeat'],
  ])
  await e.mission()
  await e.button('At your first unit').click()
  await e.mission()
  assert.deepEqual(await e.lacks(), [], 'nothing is missing')
  await e.shot('scripts')
}

/** What stands before it, and out it goes */
async function campaign(): Promise<string> {
  const field = (side: 'left' | 'right', name: string) => page.locator(`.edit .${side} label.field:has(> span:text-is("${name}"))`)
  const write = async (name: string, words: string): Promise<void> => { await field('left', name).locator('input').fill(words); await page.keyboard.press('Enter'); await page.waitForTimeout(250) }
  await e.tab('Campaign')
  await page.locator('.edit .left .main').first().click()
  await write('Name', 'Two Wolves')
  await write('By', 'examples')
  await write('In a sentence', 'Two bands want one village, and you can beat neither. Let them meet. Alone or in two.')
  await page.locator('.edit .right textarea').fill(`An evening in autumn. Ostrel has a church, a market and twenty people who would not leave.

From the west comes Marek with his band, and in the quarry in the east sits another one that hates him. Each of them wants the village tonight, and each is stronger than you: Ines and Tomas, twelve men and two cars. Help is four days away.

Do not fight them. Whoever is shot at storms down to the market. Shoot at both, drive off, and let them meet there. Your men are safe on the hill in the north until it is time. Whoever goes near a camp on foot is seen, and then they come for him and not for the market.

Twelve of the twenty people have to live.`)
  await page.keyboard.press('Tab')
  await page.waitForTimeout(300)
  await page.locator('.edit .right input[type=file]').first().setInputFiles(join(import.meta.dirname, '../../packs/wolves/assets/plan.jpg'))
  await page.waitForTimeout(800)
  await field('right', 'People').locator('select').selectOption('1 2')
  await page.waitForTimeout(400)
  await field('right', 'Armies').locator('select').selectOption('own')
  await page.waitForTimeout(400)
  await e.shot('campaign')
  const [file] = await Promise.all([page.waitForEvent('download', { timeout: 60_000 }), e.button('Give it to a friend').click()]), path = join(out, 'wolves.zip')
  await file.saveAs(path)
  return path
}

try {
  await land()
  now('the land lies there')
  await people()
  now('everybody stands there')
  await story()
  const path = await campaign(), { pack, mistakes } = openPack(await unpackFile(new Uint8Array(readFileSync(path))))
  assert.deepEqual(mistakes, [])
  // The story needs the ford: who has to take the bridge walks past the camp.
  const map = readMap(pack!.maps.get('Two Wolves/Two Wolves.map')!), work = new GroundWork(map.ground), ford = Array.from({ length: 38 }, (_, i): Spot => [440 + i * 10, 1250]), heights = ford.map(at => work.heightAt(at))
  assert.ok(ford.every(at => waterAt(map, work, at) === null), 'the ford is dry')
  assert.ok(heights.every((height, i) => i === 0 || Math.abs(height - heights[i - 1]!) < 15), `nobody has to climb at the ford: ${heights.map(Math.round).join(' ')}`)
  now(`${path}: ${map.things.size} things, ${map.scripts.size} scripts, ${await e.steps()} steps`)
} finally {
  await e.shot('last').catch(() => {})
  await e.game.close()
}
