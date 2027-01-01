// A campaign of four small missions in a browser without a window, played as somebody does who gets it from a friend: what stands before a mission, won early, lost, what goes along, back to the list, the end, and once more out of a saved game.
//
//   node tools/storypages.ts FOLDER [--out .audit/story] [--rust 0] [--generals]
//   node tools/storypages.ts --make [--out FOLDER]      only makes the pack, with more time in each mission: for two in a room, node tools/crew.ts FOLDER --pack wolves --packs FOLDER/packs
//
// FOLDER holds Zero Hour and Generals. The missions are made here (src/editor) and decide themselves by a clock. Pictures go to --out.

import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { say, THEN, WHEN } from '../src/editor/blanks.ts'
import { COUNTRIES } from '../src/editor/countries.ts'
import { inOrder, MapDoc } from '../src/editor/doc.ts'
import type { Sentence } from '../src/editor/map.ts'
import { readMap, writeMap } from '../src/editor/mapfile.ts'
import { newMap } from '../src/editor/newmap.ts'
import { NEW } from '../src/editor/patterns.ts'
import { playerOf, setCount } from '../src/editor/people.ts'
import type * as EngineModule from '../src/engine/all.ts'
import { type Campaign, EARLY, type Mission, writeCampaign } from '../src/packs/campaign.ts'
import { openGame } from './play.ts'

declare const Engine: typeof EngineModule

const { positionals: [folder = ''], values } = parseArgs({ allowPositionals: true, options: { out: { type: 'string', default: '.audit/story' }, rust: { type: 'string' }, size: { type: 'string', default: '1280x800' }, make: { type: 'boolean', default: false }, generals: { type: 'boolean', default: false } } })
const [width = 1280, height = 800] = values.size.split('x').map(Number), MAN = 'AmericaInfantryRanger', MEN = "Ines's men"

// ---- The campaign

const packs = join(values.out, 'packs'), put = (path: string, content: string | Uint8Array): void => {
  const to = join(packs, 'wolves', path)
  mkdirSync(dirname(to), { recursive: true })
  writeFileSync(to, content)
}
/** A level map with three men, on which these sentences come when a clock has run down */
function mission(name: string, wait: number, then: readonly Sentence[], men = 3): void {
  const seconds = values.make ? wait * 6 : wait
  const map = newMap({ size: 60, country: Object.keys(COUNTRIES)[0] as keyof typeof COUNTRIES, hills: 0, hour: 2, you: 'FactionAmerica', enemy: 'FactionGLA', seed: 1 }), doc = new MapDoc(map), newId = (): number => doc.newId(), side = playerOf(map)!
  doc.do('', [{ in: 'teams', was: null, is: { id: newId(), props: { teamName: MEN, teamOwner: 'You', teamIsSingleton: true } } }])
  doc.do('', setCount(map, newId, MEN, MAN, men, [300, 300]))
  doc.do('', setCount(map, newId, 'teamEnemy', MAN, 1, [560, 560]))
  // Where each has his own army, whoever stands here is the second one's.
  doc.do('', [{ in: 'things', was: null, is: { id: newId(), name: '*Waypoints/Waypoint', x: 120, y: 480, z: 0, angle: 0, flags: 0, props: { waypointID: 2, waypointName: 'Second' } } }, ...setCount(map, newId, 'teamYou', MAN, name === 'Quarry' ? 2 : 0, [120, 480])])
  const script = (name: string, when: Sentence, then: readonly Sentence[]): void => doc.do('', [{ in: 'scripts', was: null, is: { ...NEW, name, when: [[when]], then, id: newId(), side: side.id, folder: 0, at: inOrder(map.scripts).length } }])
  script('clock', say(WHEN, 'CONDITION_TRUE'), [say(THEN, 'SET_MILLISECOND_TIMER', 'end', seconds)])
  script('end', say(WHEN, 'TIMER_EXPIRED', 'end'), then)
  put(`maps/${name}/${name}.map`, values.generals ? writeMap(readMap(writeMap(map), [], true)) : writeMap(map))
}
const plain: Omit<Mission, 'key' | 'name' | 'map'> = { people: [1, 1], armies: 'one', briefing: { text: '', picture: '', voice: '' }, won: '', early: '', lost: '', carries: { units: '', money: false, counters: [] } }
const all: Mission[] = [
  { ...plain, people: [1, 2], key: 'gate', name: 'The Gate', map: 'Gate', briefing: { text: 'Two bands want the village.\n\nHold the gate until the others are here.', picture: 'gate.jpg', voice: 'ines.ogg' }, won: 'ford', early: 'quarry', carries: { units: MEN, money: true, counters: ['houses'] } },
  { ...plain, key: 'ford', name: 'The Ford', map: 'Gate' },
  { ...plain, people: [1, 2], armies: 'own', key: 'quarry', name: 'The Quarry', map: 'Quarry', briefing: { text: 'You are early, and with everybody.', picture: '', voice: '' }, won: 'ford', lost: 'hill' },
  { ...plain, key: 'hill', name: 'Over the Hill', map: 'Hill', briefing: { text: 'The village has to flee.', picture: '', voice: '' } },
]
const campaign: Campaign = { first: 'gate', missions: new Map(all.map(one => [one.key, one])) }
put('pack.json5', `name: "Two Wolves", author: "somebody", version: 1, for: "${values.generals ? 'Generals' : 'Zero Hour'}", says: "A village between two bands."\n`)
put('campaign.json5', writeCampaign(campaign))
put('assets/gate.jpg', readFileSync('packs/hill/assets/title.jpg'))
put('assets/ines.ogg', readFileSync('packs/hill/assets/snowman-hello.ogg'))
mission('Gate', 3, [say(THEN, 'SET_COUNTER', 'houses', 14), say(THEN, 'PLAYER_SET_MONEY', '<Local Player>', 1234), say(THEN, 'SET_FLAG', EARLY, 1), say(THEN, 'VICTORY')])
mission('Quarry', 8, [say(THEN, 'DEFEAT')], 1)
mission('Hill', 3, [say(THEN, 'VICTORY')])

if (values.make) process.exit()

// ---- And whoever plays it

const began = performance.now(), since = (): string => `${((performance.now() - began) / 1000).toFixed(1)} s`
const game = await openGame(folder, { width, height, rust: values.rust, ...values.generals && { isGenerals: true }, asked: { pack: 'examples/wolves' }, packs: resolve(packs), onMessage: text => console.log(`  page: ${text}`) })
let shots = 0
const shot = async (name: string): Promise<void> => {
  await game.page.waitForTimeout(300)
  await game.page.screenshot({ path: join(values.out, `${++shots}-${name}.png`) })
}
const until = async (what: string, is: () => Promise<boolean>, seconds = 90): Promise<void> => {
  for (const end = performance.now() + seconds * 1000; !await is();) {
    if (performance.now() > end) throw new Error(`After ${seconds} s still not: ${what}`)
    await game.page.waitForTimeout(200)
  }
}
const isPlaying = (): Promise<boolean> => game.ask(() => Engine.G.TheGameLogic!.isInGame() && !Engine.G.TheGameLogic!.isInShellGame() && !Engine.G.TheGameLogic!.isLoadingMap() && Engine.G.TheGameLogic!.getFrame() > 20)
const title = (): Promise<string | null> => game.page.locator('.campaign h2').textContent()
const press = (name: string): Promise<void> => game.page.locator('.campaign').getByRole('button', { name, exact: true }).click()
/** The score of a mission, and on */
async function goOn(words: string): Promise<void> {
  const button = (): Promise<string> => game.ask(() => {
    const { G, NAMEKEY } = Engine, button = G.TheWindowManager!.winGetWindowFromId(null, NAMEKEY('ScoreScreen.wnd:ButtonContinue'))
    return button && !button.winIsHidden() ? button.winGetText() : ''
  })
  await until(`the score after ${words}`, async () => await button() !== '')
  console.log(`${since()}: ${words}. Its button says "${await button()}"`)
  await game.ask(() => {
    const { G, GadgetGameMessage, NAMEKEY } = Engine, id = NAMEKEY('ScoreScreen.wnd:ButtonContinue'), button = G.TheWindowManager!.winGetWindowFromId(null, id)!
    G.TheWindowManager!.winSendSystemMsg(button.winGetOwner(), GadgetGameMessage.GBM_SELECTED, button, id)
  })
}
const mine = (): Promise<{ men: number; money: number; houses: number }> => game.ask(() => {
  const { G, KindOfType } = Engine, me = G.ThePlayerList!.getLocalPlayer()!
  let men = 0
  for (let it = G.TheGameLogic!.getFirstObject(); it; it = it.getNextObject()) if (it.getControllingPlayer() === me && it.isKindOf(KindOfType.KINDOF_INFANTRY)) men++
  return { men, money: me.getMoney()!.countMoney(), houses: G.TheScriptEngine!.getCounter('houses')?.value ?? -1 }
})

try {
  await until('the missions', () => game.page.locator('.campaign:not([hidden])').isVisible(), 120)
  assert.equal(await title(), 'Two Wolves')
  await shot('campaign')
  await press('Begin')
  assert.equal(await title(), 'The Gate')
  await shot('before')
  await press('Begin')
  await until('the first mission', isPlaying)
  console.log(`${since()}: The Gate`, await mine())
  await game.ask(() => void Engine.G.TheGameState!.saveGame('gate.sav', 'gate', Engine.SaveFileType.SAVE_FILE_TYPE_NORMAL))
  await shot('gate')
  await goOn('won early')
  await until('what stands before the next one', async () => await title() === 'The Quarry')
  await shot('before-quarry')
  await press('Begin')
  await until('the second mission', isPlaying)
  const came = await mine()
  console.log(`${since()}: The Quarry`, came)
  await shot('quarry')
  assert.deepEqual(came, { men: 6, money: came.money, houses: 14 }, 'three came along to the three who were there')
  assert.ok(came.money >= 1234, 'and the money')
  await goOn('lost')
  await until('the way after a loss', async () => await title() === 'Over the Hill')
  // He goes back to the list here. The browser has kept where he was, for another day.
  await press('Back')
  assert.deepEqual(await game.page.locator('.campaign li').allTextContents(), ['The Gate', 'The Quarry', 'Over the Hill'])
  const kept = await game.page.evaluate(() => JSON.parse(localStorage.getItem('story somebody/Two Wolves') ?? 'null') as { reached: [string, { units: unknown[]; money: number }][] } | null)
  assert.deepEqual(kept?.reached.map(([key, { units }]) => [key, units.length]), [['gate', 0], ['quarry', 3], ['hill', 0]])
  await shot('list')
  await press('Go on')
  await press('Begin')
  await until('the last mission', isPlaying)
  await goOn('won')
  await until('the list again', async () => await game.page.locator('.campaign:not([hidden])').isVisible() && await title() === 'Two Wolves')
  assert.equal(await game.page.locator('.campaign small').first().textContent(), 'You have come to its end.')
  await shot('end')
  console.log(`${since()}: to its end`)

  // Another day he opens what he has saved in the first mission, and it goes on from there as it did then.
  await press('Menu of the game')
  await game.ask(() => {
    const { AvailableGameInfo, G } = Engine, info = new AvailableGameInfo()
    info.filename = 'gate.sav'
    G.TheGameState!.getSaveGameInfoFromFile(G.TheGameState!.getFilePathInSaveDirectory(info.filename), info.saveGameInfo)
    G.TheShell!.hideShell()
    G.TheGameState!.loadGame(info)
  })
  await until('the saved game', isPlaying)
  await goOn('won early out of a saved game')
  await until('what stands before the next one again', async () => await title() === 'The Quarry')
  await shot('saved')
  console.log(`${since()}: out of a saved game to The Quarry`)
} finally {
  await shot('last').catch(() => {})
  await game.close()
}
