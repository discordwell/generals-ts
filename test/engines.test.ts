// Two engines on one page: which one plays (src/browser/page/which.ts), who can play with whom, and which files of the one the other takes. docs/two-engines.md
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { type CampaignManager, G, GAME_SINGLE_PLAYER, GAME_SKIRMISH, type GameLogic, isSameEngine, PlayedBy } from '../src/engine/all.ts'
import { isOurs } from '../src/rust/line.ts'
import { bearsMatch } from '../src/browser/page/hostseat.ts'
import { aboutMissions, askedFor, chooseEngine, chosenEngine, isWebKit, lackingForRust, leavesOf, USUAL, usualHere, wordForOthers } from '../src/browser/page/which.ts'
import { joined, Kept, type Played } from '../src/rust/history.ts'
import { refusal } from '../tools/fallback.ts'
import { gameOf } from '../tools/fault-rust.ts'

test('the address says which engine plays, in each of its words', () => {
  const says = (words: string) => askedFor(new URLSearchParams(words))
  assert.equal(says(''), null)
  assert.equal(says('?map=Meridian'), null)
  for (const words of ['?rust', '?rust&threads=4', '?engine=rust']) assert.equal(says(words), 'rust')
  for (const words of ['?engine=ts', '?engine=typescript', '?engine=ts&rust']) assert.equal(says(words), 'typescript')
})

test('a browser without WebAssembly, or without its SIMD, is known before anything is fetched', t => {
  assert.equal(lackingForRust(), '')
  const { WebAssembly } = globalThis, { validate } = WebAssembly
  t.after(() => Object.assign(globalThis, { WebAssembly: Object.assign(WebAssembly, { validate }) }))
  WebAssembly.validate = () => false
  assert.equal(lackingForRust(), 'SIMD')
  Object.assign(globalThis, { WebAssembly: undefined })
  assert.equal(lackingForRust(), 'WebAssembly')
})

test('only who has chosen the other engine keeps his choice, so that all others go along when the usual one changes', t => {
  const kept = new Map<string, string>()
  Object.assign(globalThis, { localStorage: { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value), removeItem: (key: string) => void kept.delete(key) } })
  t.after(() => void delete (globalThis as { localStorage?: unknown }).localStorage)
  assert.equal(chosenEngine(), USUAL)
  const other = USUAL === 'rust' ? 'typescript' : 'rust'
  chooseEngine(other)
  assert.equal(chosenEngine(), other)
  const word = `?engine=${other === 'rust' ? 'rust' : 'ts'}`
  assert.equal(wordForOthers(new URLSearchParams('?threads=4')), word, 'the link of his room says it')
  chooseEngine(USUAL)
  assert.equal(kept.size, 0)
  assert.equal(wordForOthers(new URLSearchParams()), '')
  assert.equal(wordForOthers(new URLSearchParams(`${word}&threads=4`)), word)
  assert.equal(wordForOthers(new URLSearchParams(`${word}&pack=some-body/wizard.wars&threads=4`)), `${word}&pack=some-body/wizard.wars`, 'and his pack')
  assert.equal(wordForOthers(new URLSearchParams('?pack=../wizards')), '')
})

test('missions can stay with TypeScript, for each of the two games and for the Challenge by itself, and nothing else goes with them', t => {
  const rust = { zeroHour: 'rust', challenge: 'rust', generals: 'rust' } as const, first = { ...rust, generals: 'typescript' } as const, two = { ...first, challenge: 'typescript' } as const
  assert.deepEqual([leavesOf(false, first), leavesOf(true, first)], [{ leavesMissions: false, leavesChallenge: false }, { leavesMissions: true, leavesChallenge: false }])
  assert.deepEqual(leavesOf(false, two), { leavesMissions: false, leavesChallenge: true })
  assert.deepEqual([rust, first, two, { ...two, zeroHour: 'typescript' } as const].map(it => aboutMissions(it)), ['', 'Missions of Generals play with TypeScript.', 'Missions of the Challenge and Generals play with TypeScript.', 'Missions play with TypeScript.'])
  const before = G.TheCampaignManager, at = (mode: number, m_isChallengeCampaign = false): boolean => {
    G.TheCampaignManager = { getCurrentCampaign: () => ({ m_isChallengeCampaign }) } as unknown as CampaignManager
    return isOurs({ isInGame: () => true, isInShellGame: () => false, isInReplayGame: () => false, isInMultiplayerGame: () => false, m_startNewGame: false, m_isWaitingForOthers: false, getGameMode: () => mode } as unknown as GameLogic)
  }
  t.after(() => void Object.assign(PlayedBy, { leavesMissions: false, leavesChallenge: false }, void (G.TheCampaignManager = before)))
  const all = (): boolean[] => [at(GAME_SINGLE_PLAYER), at(GAME_SINGLE_PLAYER, true), at(GAME_SKIRMISH), at(GAME_SKIRMISH, true)]
  assert.deepEqual(all(), [true, true, true, true])
  PlayedBy.leavesChallenge = true
  assert.deepEqual(all(), [true, false, true, true])
  Object.assign(PlayedBy, { leavesMissions: true, leavesChallenge: false })
  assert.deepEqual(all(), [false, true, true, true])
})

test('two builds of the engine in Rust are one engine, and the one in TypeScript is another', () => {
  assert.ok(isSameEngine('rust1.5D0C41AA', 'rust1.00000000'))
  assert.ok(!isSameEngine('rust1.5D0C41AA', ''))
})

test('the file of a fault has all that plays a game of the engine in Rust again, also after the state of another machine', () => {
  const kept = new Kept()
  let game: Played | undefined
  kept.onNews = () => { game = joined(game, kept.news()) }
  kept.begins(Uint8Array.of(1, 2, 3))
  kept.step(new Uint8Array())
  kept.step(Uint8Array.of(7)) // Told before it is carried out.
  assert.deepEqual(game, { handed: 'AQID', orders: [[1, 'Bw==']], sums: [], steps: 2, tookAt: 0 })
  for (let step = 2; step < 40; ++step) kept.step(new Uint8Array())
  kept.says(20, 5)
  kept.says(40, 6)
  kept.step(Uint8Array.of(8))
  assert.deepEqual([game!.orders, game!.sums, game!.steps], [[[1, 'Bw=='], [40, 'CA==']], [[20, 5], [40, 6]], 41])
  kept.takes(30)
  assert.deepEqual([game!.orders, game!.sums, game!.steps, game!.tookAt], [[[1, 'Bw==']], [[20, 5]], 30, 0], 'what the others have not played goes')
  kept.takes(900)
  assert.equal(game!.tookAt, 900, 'and whoever comes late says that he has not seen the beginning')
  // As `History` of rust/line/src/game.rs reads it.
  const numbers = (...values: number[]): number[] => [...new Uint8Array(Uint32Array.from(values).buffer)]
  assert.deepEqual([...gameOf({ handed: 'AQID', orders: [[1, 'Bw==']], sums: [[20, 5]], steps: 41, tookAt: 0 })], [0, ...numbers(3), 1, 2, 3, ...numbers(1, 1, 1), 7, ...numbers(1, 20, 5, 41)])
  kept.begins(Uint8Array.of(9))
  assert.deepEqual(game, { handed: 'CQ==', orders: [], sums: [], steps: 0, tookAt: 0 })
})

test('from the day on a change of the finished rules says why, and one of the client does not have to', () => {
  const change = (files: string[], message: string) => refusal(files, message, 'rust')
  const rule = 'src/engine/stealthupdate.ts', client = ['src/engine/controlbar.ts', 'src/engine/swayclientupdate.ts', 'src/engine/object.ts', 'rust/small/src/stealthupdate.rs']
  assert.match(change([rule, ...client], 'Tanks hide a little faster'), /^src\/engine\/stealthupdate\.ts: these rules are finished/)
  assert.equal(change([rule], 'Whoever hides can be loaded again\n\nfallback: a saved game did not load'), '')
  assert.equal(change(client, 'The radar is round'), '')
  assert.equal(refusal([rule], 'Tanks hide a little faster', 'typescript'), '', 'and before it nobody is asked')
})

test('a browser with WebKit has the engine in TypeScript as its usual one, and no other browser is taken for it', () => {
  const chromium = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko)'
  const webkit = ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Safari/605.1.15', 'Mozilla/5.0 (iPhone; CPU iPhone OS 27_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/150.0.0.0 Mobile/15E148 Safari/604.1']
  const others = [`${chromium} Chrome/150.0.0.0 Safari/537.36`, `${chromium} Chrome/150.0.0.0 Safari/537.36 Edg/150.0.0.0`, `${chromium} HeadlessChrome/150.0.0.0 Safari/537.36`, 'Mozilla/5.0 (X11; Linux x86_64; rv:162.0) Gecko/20100101 Firefox/162.0']
  assert.deepEqual([...webkit, ...others].map(agent => isWebKit(agent)), [true, true, false, false, false, false])
  // Nor does such a page play the match of all others, whatever its computer bears.
  assert.deepEqual([...webkit, ...others].map(userAgent => bearsMatch({ userAgent, hardwareConcurrency: 8, deviceMemory: 8 })), [false, false, true, true, true, true])
  assert.deepEqual([bearsMatch({ userAgent: others[0]!, hardwareConcurrency: 2 }), bearsMatch({ userAgent: others[0]!, hardwareConcurrency: 8, deviceMemory: 2 }), bearsMatch({ userAgent: others[0]!, hardwareConcurrency: 8 })], [false, false, true])
  assert.deepEqual(webkit.map(agent => usualHere(agent)), ['typescript', 'typescript'])
  assert.deepEqual(others.map(agent => usualHere(agent)), others.map(() => USUAL))
})
