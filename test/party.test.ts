// Several who play a mission together (docs/own-armies.md): both engines read the same lists of what a script's sentence means for them, and the signs of the maps are right.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { Condition_ConditionType, ScriptAction_ScriptActionType, asks, goes, signOfMap } from '../src/engine/all.ts'

const rust = readFileSync(join(import.meta.dirname, '../rust/scripts/src/party.rs'), 'utf8')
/** The names before `=> Kind::Arm` in a function of party.rs, with what stands as a condition behind them */
function arms(name: string, kind: string): { names: string[]; isGuarded: boolean; arm: string }[] {
  const body = rust.slice(rust.indexOf(`pub fn ${name}(`)).split('\n}')[0]!.replace(/\/\/.*/g, '')
  return [...body.matchAll(new RegExp(`((?:\\s*\\|?\\s*[CA]::[A-Z_]+)+)( if !isOfHim)? => ${kind}::(\\w+)`, 'g'))].map(([, names, guard, arm]) => ({ names: [...names!.matchAll(/::([A-Z_]+)/g)].map(it => it[1]!), isGuarded: Boolean(guard), arm: arm! }))
}

test('what a question about the player asks of several is the same in both engines', () => {
  const words = { All: 'all', Together: 'together', First: 'first' }, known = new Map(arms('asks', 'Asks').flatMap(({ names, arm }) => names.map(name => [name, words[arm as keyof typeof words]])))
  assert.ok(known.size > 15, 'party.rs is read')
  for (const [name, number] of Object.entries(Condition_ConditionType)) assert.equal(asks(number), known.get(name) ?? 'one', name)
})

test('to whom an action goes is the same in both engines', () => {
  const words = { ByTurns: 'turns', First: 'first' }, all = arms('goes', 'Goes')
  assert.ok(all.length >= 3, 'party.rs is read')
  for (const [name, number] of Object.entries(ScriptAction_ScriptActionType)) {
    for (const isOfHim of [false, true]) {
      const arm = all.find(it => it.names.includes(name) && !(it.isGuarded && isOfHim))
      assert.equal(goes(number, isOfHim), arm ? words[arm.arm as keyof typeof words] : 'each', name)
    }
  }
})

test('a map has its sign wherever its file lies', () => {
  assert.equal(signOfMap('Maps\\Field\\FIELD.map'), signOfMap('C:\\somewhere/field.map'))
  assert.notEqual(signOfMap('field.map'), signOfMap('fields.map'))
})
