// A game in a room may go on with 30 steps a second in place of 60 (rust/xfer/src/rate.rs): then every number of the state that counts steps, or is so much in a step, has to become another one. Whoever gives a class such a field writes it
// into the table there, and this test names those that look like one and stand neither there nor here.

import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const rust = fileURLToPath(new URL('../rust', import.meta.url))
const LOOKS_LIKE_ONE = /frame|time|until|delay|countdown|timer|since|when|began|begins|settles|expir|deadline|life|sleep|speed|[^e]vel$|velocity|accel|rate$|spin$|lift|braking|lag$|wait|inertia/i
/** They look like one and are none, each with its reason. */
const NONE: Record<string, string> = {
  'AIMoveAndTightenState.m_okToRepathTimes': 'how many times',
  'BridgeScaffoldBehavior.m_lateralSpeed BridgeScaffoldBehavior.m_verticalSpeed': 'nobody asks for them',
  'DeliverPayloadData.m_visibleItemsDroppedPerInterval': 'how many',
  'DynamicShroudClearingRangeUpdate.m_visionChangePerInterval': 'an interval is as long as before',
  'InCrowd.aimSpeed': 'for a frame of the original, and so are all speeds of a crowd',
  'Handed.frame': 'of the page, at the start',
  'Locomotor.m_brakingFactor': 'a part',
  'Member.since': 'what has become of somebody, as bits',
  'MinefieldBehavior.m_virtualMinesRemaining SpawnBehavior.m_initialBurstCountdown SpawnBehavior.m_oneShotCountdown': 'how many are left',
  'MobMemberSlavedUpdate.m_catchUpCrisisTimer': 'how many times he has thought of it',
  'Path.m_cpopCountdown': 'how many questions are left',
  'Pathfinder.m_pathsPerFrame': 'it is made larger in the next step when it is too small',
  'Player.m_specialPowerReadyTimerList Player.m_squads': 'a list',
  'QueueProductionExitUpdate.m_creationClearDistance': 'a way',
  'ScriptEngine.m_closeWindowTimer ScriptEngine.m_curFadeFrame ScriptEngine.m_endGameTimer ScriptEngine.m_fadeFramesDecrease ScriptEngine.m_fadeFramesHold ScriptEngine.m_fadeFramesIncrease SequentialScript.m_framesToWait SequentialScript.m_timesToLoop': 'scripts have 30 turns a second with 60 steps too',
  'SlowDeathBehavior.m_acceleratedTimeScale': 'a part',
  'StealthUpdate.m_pulsePhaseRate': 'for a frame of the original, as the rule asks for it',
  'StructureToppleUpdate.m_delayBurstLocation WeaponDelayedDamageInfo.m_delayDamagePos': 'a place',
  'TeamTemplateInfo.m_initialIdleFrames': 'in frames of the original, as the map says it',
  'UpdateModule.m_nextCallFrameAndPhase': 'NextCall in world/src/updates.rs does it by itself',
}

const files = readdirSync(rust, { recursive: true, encoding: 'utf8' }).filter(file => /^[^/]+\/src\/.*\.rs$/.test(file) && !/^(fields|fight)\//.test(file)) // The small fight is a world of its own.
const texts = files.map(file => readFileSync(`${rust}/${file}`, 'utf8').replace(/^\s*\/\/.*$/gm, ''))

interface Field { class: string; name: string; type: string }
/** All fields of `fields!` that are in the state */
function fields(): Field[] {
  const all: Field[] = []
  for (const text of texts) {
    for (const [, name, body] of text.matchAll(/\n    (?:pub(?:\(crate\))? )?struct (\w+)[^{;]*\{\n(.*?)\n    \}/gs)) {
      for (const [, field, type, how] of body!.matchAll(/^ {8}(\w+)\s*:\s*(.*?),\s*(save|state|derived)\b[^;]*;/gms)) if (how !== 'derived') all.push({ class: name!, name: field!, type: type!.replace(/\s*=.*/s, '') })
    }
  }
  return all
}
/** Whatever they are called: a rule puts so many steps after this one into them, or asks whether this step is before or behind them. */
const NOW = String.raw`(?:now|w\.getFrame\(\))`, asked = new Set(texts.flatMap(text => [...text.matchAll(new RegExp(String.raw`\.(\w+) (?:= ${NOW} \+|[<>]=? ${NOW}\b)|\b${NOW} [<>]=? [\w.[\]]*\.(\w+)\b(?!\()`, 'g'))].map(([, one, other]) => one ?? other!)))
const isNumber = ({ type }: Field): boolean => !/bool|String|ID\b|Ref\b|Idx<|Flags|Type\b|State|Level|Mask/.test(type) && /\b(u16|u32|i32|f32|Real|Coord3D|Vec<)/.test(type)

const table = new Map([...readFileSync(`${rust}/xfer/src/rate.rs`, 'utf8').split('#[cfg(test)]')[0]!.matchAll(/\(\s*"(\w+)",\s*"([\w ]+)",?\s*\)/g)].flatMap(([, name, words]) => words!.split(' ').map(word => [`${name}.${word}`, true])))

test('each field of the state that counts steps of the game is in the table of rust/xfer/src/rate.rs', () => {
  const none = new Set(Object.keys(NONE).flatMap(names => names.split(' '))), all = fields(), known = new Set(all.map(field => `${field.class}.${field.name}`))
  assert.ok(all.length > 1500 && table.size > 200, `${all.length} fields, ${table.size} in the table`)
  assert.deepEqual([...table.keys()].filter(name => !known.has(name)), [], 'in the table, and there is no such field')
  assert.deepEqual(all.filter(field => (LOOKS_LIKE_ONE.test(field.name) || asked.has(field.name)) && isNumber(field)).map(field => `${field.class}.${field.name}`).filter(name => !table.has(name) && !none.has(name)), [], 'does it count steps?')
})

test('whatever writes its state by hand hands the change on to those in it that count steps', () => {
  const classes = new Set([...table.keys()].map(name => name.split('.')[0]!))
  const forgets = texts.flatMap(text => [...text.matchAll(/\nimpl (?:\w+::)?State for (\w+) \{\n(.*?)\n\}/gs)].filter(([, , body]) => !body!.includes('fn retime(')).flatMap(([, name]) => {
    const [, holds = ''] = new RegExp(`\\n(?:pub )?struct ${name} \\{\\n(.*?)\\n\\}`, 's').exec(text) ?? []
    return [...holds.replace(/Idx<\w+>/g, '').matchAll(/\w+/g)].map(([word]) => word).filter(word => classes.has(word)).map(word => `${name} has ${word}`)
  }))
  assert.deepEqual(forgets, [])
})

test('a rule does not turn a number over that the tables have for a step already', () => {
  const TURNED = /\b(?:parseDuration|parseVelocity|parseAngularVelocity|parseHeightToSpeed|parseAcceleration|parseFrictionPerSec|inFrames|perFrame)/
  const ofStep = new Set(texts.flatMap(text => [...text.matchAll(/^ {8}(m_\w+): [^;"]*"\w+": ([^;]+);/gm)]).filter(([, , parse]) => TURNED.test(parse!)).map(([, name]) => name!))
  assert.ok(ofStep.size > 150, `${ofStep.size} fields`)
  // twins.rs has a `frames` that goes the other way, into those of the page.
  const twice = texts.filter(text => !text.includes('fn frames(w: &World')).flatMap(text => [...text.matchAll(/\b(?:perStep|frames)\(w, (?:[\w.]|\[\w+\])*\b(m_\w+)\)/g)]).filter(([, name]) => ofStep.has(name!)).map(([call]) => call)
  assert.deepEqual(twice, [])
})
