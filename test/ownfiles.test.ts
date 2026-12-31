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
  const never = (question: string): never => assert.fail(question)
  await takeIn([file(`${ZERO_HOUR}/SkirmishStats.ini`, 'Wins = 5\n'), file(`${ZERO_HOUR}/Options.ini`, 'Gamma = 50\n'), file(`${GENERALS}/skirmishstats.ini`, 'Wins = 2\n')], never)
  const all = { [`${ZERO_HOUR}\\SkirmishStats.ini`]: 'Wins = 5\n', [`${ZERO_HOUR}\\Options.ini`]: 'Gamma = 50\n', [`${GENERALS}\\SkirmishStats.ini`]: 'Wins = 2\n' }
  assert.deepEqual(await contents(), all)
  const zip = file('all.zip', '')
  zip.source = new File([await writeAll(await ownFiles())], 'all.zip')

  assert.match((await takeIn([zip], never)).words, /^Taken in: .*Zero Hour.*Generals\.$/)
  await takeIn([file('SkirmishStats.ini', 'Wins = 6\n')], () => true)
  assert.equal((await contents())[`${ZERO_HOUR}\\SkirmishStats.ini`], 'Wins = 6\n')

  const questions: string[] = []
  const { words } = await takeIn([zip], question => (questions.push(question), false))
  assert.equal(questions.length, 1)
  assert.match(questions[0]!, /medals and wins\./)
  assert.match(words, /Not taken: medals and wins of Zero Hour/)
  assert.deepEqual(await contents(), { ...all, [`${ZERO_HOUR}\\SkirmishStats.ini`]: 'Wins = 6\n' })
  assert.match((await takeIn([file('Options.ini', '\0\0')], never)).words, /damaged/)

  await takeIn([file(`${ZERO_HOUR}/Skirmish.ini`, 'Map = a\n'), file('old/Skirmish.ini', 'Map = b\n')], never)
  assert.equal((await contents())[`${ZERO_HOUR}\\Skirmish.ini`], 'Map = a\n')
})
