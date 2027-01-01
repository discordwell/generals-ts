// Where a campaign of a pack goes on, when the mission that ends was not begun on the page: out of a saved game, or once more in a room (src/browser/page/story.ts).

import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import type { Link } from '../src/browser/link.ts'
import type { PackHere } from '../src/browser/page/packwork.ts'
import { type FromStory, StorySeat } from '../src/browser/page/story.ts'
import type { KeptFiles } from '../src/browser/stored.ts'
import { CampaignManager, G } from '../src/engine/all.ts'
import { readCampaign } from '../src/packs/campaign.ts'
import { readJson5 } from '../src/packs/json5.ts'

const before = { ...G }
afterEach(() => void Object.assign(G, before))

/** The game as far as a campaign asks it, standing in its menu */
function page(): { seat: StorySeat; manager: CampaignManager; told: FromStory[]; flags: Set<string>; game: { isIn: boolean; isShell: boolean }; runs: (mission: number) => void; over: (isWon: boolean) => void } {
  const told: FromStory[] = [], flags = new Set<string>(), game = { isIn: false, isShell: false }, manager = new CampaignManager()
  Object.assign(G, {
    TheCampaignManager: manager, TheGameText: { m_ownStrings: new Map() }, TheMapCache: { getUserMapDir: () => 'Maps' }, TheWritableGlobalData: {}, TheShell: null, TheCrew: null, ThePlayerList: { getLocalPlayer: () => null },
    TheGameLogic: { isInGame: () => game.isIn, isInShellGame: () => game.isShell, isLoadingMap: () => false }, TheScriptEngine: { getCounter: () => null },
  })
  const campaign = readCampaign(readJson5('missions: { gate: { won: "ford", early: "quarry" }, ford: {}, quarry: { won: "ford", lost: "ford" } }'), text => assert.fail(text), () => true)
  const seat = new StorySeat({ send: (_: string, words: FromStory) => void told.push(words) } as unknown as Link, {} as KeptFiles, name => flags.has(name))
  seat.take({ pack: { name: 'Wolves', author: 'somebody', assets: new Map(), maps: new Map(), campaign }, mark: { sum: '0123456789' } } as unknown as PackHere)
  return {
    seat, manager, told, flags, game,
    // As CampaignManager::xfer and a room do it: by the names of the campaign and the mission
    runs(mission) {
      Object.assign(game, { isIn: true, isShell: false })
      manager.setCampaignAndMission('story_01234567', `m${mission}`)
      seat.look()
    },
    over(isWon) {
      manager.endMission(isWon)
      Object.assign(game, { isIn: false })
      seat.look()
    },
  }
}
const endings = (told: readonly FromStory[]): string[] => told.flatMap(words => words.is === 'ended' ? [`${words.key} ${words.ending}: ${words.next}`] : [])

test('a mission out of a saved game goes on where it leads, whichever was played before', () => {
  const { manager, told, flags, game, runs, over, seat } = page()
  runs(1)
  over(true)
  assert.equal(manager.gotoNextMission()?.m_name, 'm2')
  // Back in the menu he opens an older save of the first mission, and wins it early this time.
  Object.assign(game, { isIn: true, isShell: true })
  seat.look()
  flags.add('won early')
  runs(1)
  over(true)
  assert.equal(manager.gotoNextMission()?.m_name, 'm3')
  runs(3)
  over(false)
  assert.equal(manager.gotoNextMission()?.m_name, 'm2')
  assert.deepEqual(endings(told), ['gate won: ford', 'gate early: quarry', 'quarry lost: ford'])
})

test('a mission that several have lost and play again can be won', () => {
  const { manager, told, runs, over } = page()
  Object.assign(G, { TheCrew: {} })
  runs(2)
  over(false)
  assert.equal(manager.gotoNextMission()?.m_name, 'm2')
  runs(2)
  over(true)
  assert.equal(manager.gotoNextMission(), null)
  assert.deepEqual(endings(told), ['ford lost: ford', 'ford won: '])
})
