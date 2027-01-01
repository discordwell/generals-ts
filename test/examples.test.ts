// The example packs (packs/): each can be opened, and every file that its rules name lies in it, and none that nobody names. judge/packplay.ts plays them to their end with the player's own copy of the game.

import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { brandIn } from '../src/packs/brand.ts'
import { openPack } from '../src/packs/pack.ts'
import { filesOf } from '../tools/pack.ts'

const folder = join(import.meta.dirname, '..', 'packs')
for (const name of readdirSync(folder)) test(`packs/${name} can be opened, with all its files and no more`, () => {
  const files = filesOf(join(folder, name)), { pack, mistakes } = openPack(files), wrong: string[] = []
  assert.deepEqual(mistakes, [])
  const { logo, title, theme, music } = brandIn(pack!.head, ({ message }) => void wrong.push(message))
  assert.deepEqual(wrong, [])
  const briefings = [...pack!.campaign?.missions.values() ?? []].flatMap(({ briefing }) => [briefing.picture, briefing.voice]).filter(file => file !== '')
  const named = new Set([...[logo, title, theme, ...music].filter(file => file !== ''), ...briefings, ...[...pack!.set.matchAll(/"([\w-]+\.(?:glb|png|jpg|ogg))"/g)].map(([, file]) => file!)])
  assert.deepEqual([...named].sort(), [...pack!.assets.keys()].sort())
  // A campaign of the game's own things has no rules, so there is nothing to call by another name.
  if (pack!.campaign && ![...files.keys()].some(path => /^(rules|events)\//.test(path))) return
  // German stands beside English, and behind words that the pack truly says. names.json5 lets somebody with the German game open it himself (docs/pack-brand.md).
  const said = JSON.stringify(pack!.head) + pack!.set.replaceAll('\\"', '"')
  for (const text of pack!.texts.get('de')!.keys()) assert.ok(said.includes(`"${text}"`) || pack!.set.includes(text), `nobody says "${text}"`)
  assert.ok(pack!.names.size > 0)
  if (pack!.play.map !== undefined) assert.ok(pack!.maps.has(`${pack!.play.map}/${pack!.play.map}.map`))
})
