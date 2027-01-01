import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ownFiles, takeIn, writeAll } from '../src/browser/page/ownfiles.ts'

const ZERO_HOUR = 'Command and Conquer Generals Zero Hour Data'
const GENERALS = 'Command and Conquer Generals Data'
const file = (path: string, text: string): { path: string; size: number; time: number; source: File } => ({ path, size: text.length, time: 0, source: new File([text], path) })
const contents = async (): Promise<Record<string, string>> => Object.fromEntries(await Promise.all((await ownFiles()).flatMap(({ parts }) => parts).map(async ({ path, file }) => [path.slice('C:\\Documents\\'.length), await file.text()])))

// Without a browser nothing is kept, and the page holds what it has taken in.
test('medals and options go to the disk and come back, for each game, and take the place of others only when the player says so', async t => {
  t.mock.method(console, 'warn', () => {})
  const never = async (question: string): Promise<boolean> => assert.fail(question)
  await takeIn([file(`${ZERO_HOUR}/SkirmishStats.ini`, 'Wins = 5\n'), file(`${ZERO_HOUR}/Options.ini`, 'Gamma = 50\n'), file(`${GENERALS}/skirmishstats.ini`, 'Wins = 2\n')], never)
  const all = { [`${ZERO_HOUR}\\SkirmishStats.ini`]: 'Wins = 5\n', [`${ZERO_HOUR}\\Options.ini`]: 'Gamma = 50\n', [`${GENERALS}\\SkirmishStats.ini`]: 'Wins = 2\n' }
  assert.deepEqual(await contents(), all)
  const zip = file('all.zip', '')
  zip.source = new File([await writeAll(await ownFiles())], 'all.zip')

  assert.match(await takeIn([zip], never), /^Added: .*Zero Hour.*Generals.*\.$/)
  await takeIn([file('SkirmishStats.ini', 'Wins = 6\n')], async () => true)
  assert.equal((await contents())[`${ZERO_HOUR}\\SkirmishStats.ini`], 'Wins = 6\n')

  const questions: string[] = []
  await takeIn([zip], async question => (questions.push(question), false))
  assert.deepEqual(questions, ['Replace 1 file?'])
  assert.deepEqual(await contents(), { ...all, [`${ZERO_HOUR}\\SkirmishStats.ini`]: 'Wins = 6\n' })
  for (const bad of ['\0\0', ' '.repeat(1 << 14), `Gamma = ${'5'.repeat(1 << 20)}`]) assert.match(await takeIn([file('Options.ini', bad)], never), /Cannot read: Options\.ini/)

  await takeIn([file(`${ZERO_HOUR}/Skirmish.ini`, 'Map = a\n'), file('old/Skirmish.ini', 'Map = b\n')], never)
  assert.equal((await contents())[`${ZERO_HOUR}\\Skirmish.ini`], 'Map = a\n')
})

test('a data folder has another name in each language, and what lies in it says which game it belongs to', async () => {
  const recording = new Uint8Array(1 << 7) // of the first game's version 1.8, played on the first of a month
  recording.set(new TextEncoder().encode('GENREP'))
  const view = new DataView(recording.buffer)
  ;[2003, 5, 0, 1].forEach((part, i) => view.setUint16(30 + 2 * i, part, true))
  view.setUint32(50, 0x10008, true)
  const replay = { ...file('Der Erste/Replays/Eins.rep', ''), source: new File([recording], 'Eins.rep') }
  await takeIn(
    [
      file('Die Zweite/Skirmish.ini', 'SlotList = a\nStartingCash = 5000\n'), file('Die Zweite/SkirmishStats.ini', 'Wins = 9\n'),
      replay, file('Der Erste/SkirmishStats.ini', 'Wins = 4\n'), file('Der Erste/Maps/Insel/Insel.map', 'map'),
      file('Encore/Options.ini', 'Gamma = 40\nUseAlternateMouse = no\n'),
    ],
    async () => true,
  )
  const all = await contents()
  assert.equal(all[`${ZERO_HOUR}\\SkirmishStats.ini`], 'Wins = 9\n')
  assert.equal(all[`${GENERALS}\\SkirmishStats.ini`], 'Wins = 4\n')
  assert.equal(all[`${GENERALS}\\Maps\\Insel\\Insel.map`], 'map')
  assert.equal(all[`${GENERALS}\\Options.ini`], 'Gamma = 40\nUseAlternateMouse = no\n')

  // Options that no word of Zero Hour stands in, beside medals or a recording of Zero Hour.
  await takeIn([file('Stunde Null/Options.ini', 'Gamma = 60\nUseAlternateMouse = no\n'), file('Stunde Null/SkirmishStats.ini', 'ChallengeCampaign1_0 = 1\n')], async () => true)
  assert.equal((await contents())[`${ZERO_HOUR}\\Options.ini`], 'Gamma = 60\nUseAlternateMouse = no\n')
  view.setUint32(50, 0x10004, true)
  await takeIn([file('Heure H/Options.ini', 'Gamma = 70\nUseAlternateMouse = no\n'), { ...replay, path: 'Heure H/Replays/Un.rep', source: new File([recording], 'Un.rep') }], async () => true)
  assert.equal((await contents())[`${ZERO_HOUR}\\Options.ini`], 'Gamma = 70\nUseAlternateMouse = no\n')
})
