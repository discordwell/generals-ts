// A mod for the old program that becomes a pack (tools/modpack.ts), with a game and a mod that are made up here. judge/modpack.ts does the whole of it with a player's own copy.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readOwnModel } from '../src/formats/ownmodel.ts'
import { beyond, linesOf } from '../tools/modpack/ini.ts'
import { type Bone, glbOf, type Old } from '../tools/modpack/model.ts'
import { partOf, pngOf, sheetOf } from '../tools/modpack/pictures.ts'
import type { Cell, Reading, Thing } from '../tools/modpack/read.ts'
import { convert, textOf } from '../tools/modpack/rules.ts'
import { readPng } from '../judge/png.ts'

const cells = (numbers: Record<string, number>): Cell[] => Object.entries(numbers).map(([path, n]) => ({ path, now: [n], isLater: false, least: 0, most: 1e5 }))
const thing = (name: string, numbers: Record<string, number>, more: Partial<Thing> = {}): Thing =>
  ({ kind: 'Object', name, title: name, side: 'Red', cells: cells(numbers), builders: [], builds: [], needs: [], isBuilding: false, isMan: false, isProjectile: false, about: '', ...more })
const block = (kind: string, name: string, text: string): Reading['blocks'][number] => ({ kind, name, lines: text.split('\n') })
const CAR = 'BuildCost = 100\nWeaponSet\n Weapon = PRIMARY Gun\nEnd\nBody = ActiveBody Tag_1\n MaxHealth = 50\nEnd\nBehavior = PhysicsBehavior Tag_2\n Mass = 5\nEnd\nCommandSet = CarBar'
function game(): Reading {
  return {
    sides: [['The Red', 'Red']], others: [], texts: [],
    things: [
      thing('Hall', { price: 1000 }, { isBuilding: true, builds: ['Yard'] }),
      thing('Yard', { price: 500 }, { isBuilding: true, builders: ['Hall'], builds: ['Car', 'Cart'] }),
      thing('Car', { price: 100, health: 50, 'primary.damage': 10 }, { builders: ['Yard'] }), thing('Cart', { price: 50, health: 20 }, { builders: ['Yard'] }),
    ],
    blocks: [
      block('Object', 'Hall', 'CommandSet = HallBar'), block('Object', 'Yard', 'CommandSet = YardBar\nBody = StructureBody Tag_1\n MaxHealth = 900\nEnd'), block('Object', 'Car', CAR), block('Object', 'Cart', 'BuildCost = 50\nBody = ActiveBody Tag_1\n MaxHealth = 20\nEnd'),
      block('Weapon', 'Gun', 'PrimaryDamage = 10\nDamageType = SMALL_ARMS'), block('CommandButton', 'MakeCar', 'Command = UNIT_BUILD\nObject = Car'), block('CommandButton', 'MakeCart', 'Command = UNIT_BUILD\nObject = Cart'), block('CommandSet', 'YardBar', '1 = MakeCar\n2 = MakeCart'),
    ],
  }
}

test('a new thing is a copy of the one that it is most like, with its own numbers, on the bar of whoever builds it', () => {
  const mod = game()
  mod.things.push(thing('RedCar', { price: 300, health: 75, 'primary.damage': 12 }, { title: 'Fast Car', builders: ['Yard'], needs: [['Hall']], about: 'It is fast' }))
  mod.things.find(({ name }) => name === 'Cart')!.cells = cells({ price: 70, health: 20 })
  mod.blocks.push(block('Object', 'RedCar', CAR.replace('Gun', 'RedGun').replace('100', '300').replace('= 50', '= 75').replace('= 5\n', '= 9\n')), block('Weapon', 'RedGun', 'PrimaryDamage = 12\nDamageType = FLAME'), block('FXList', 'Boom', ''), block('CommandButton', 'MakeRedCar', 'Command = UNIT_BUILD\nObject = RedCar'), block('CommandSet', 'YardBar', '1 = MakeCar\n2 = MakeCart\n3 = MakeRedCar'))
  const { entries, ban, missing } = convert(game(), mod)
  assert.deepEqual(ban, [])
  assert.deepEqual(entries.map(textOf), [
    '  "Fast Car": {\n    like: "Car",\n    at: "Yard",\n    about: "It is fast",\n    needs: ["Hall"],\n    price: 300,\n    health: 75,\n    primary: {\n      damage: 12,\n    },\n  },',
    '  Cart: {\n    price: 70,\n  },',
  ])
  assert.deepEqual(missing.told().map(({ what, who }) => [what, ...who]), [['PhysicsBehavior (Mass)', 'Fast Car'], ['Weapon (DamageType)', 'Fast Car'], ['FXList, new', 'Boom']])
})

test('what nobody builds any more is banned, and what a pack has no room for in a number is told', () => {
  const mod = game()
  mod.things = mod.things.map(one => (one.name === 'Cart' ? { ...one, builders: [] } : one.name === 'Yard' ? { ...one, builds: ['Car'] } : one.name === 'Car' ? { ...one, cells: cells({ price: 2e5, health: 50, 'primary.damage': 10 }) } : one))
  mod.blocks.push(block('CommandSet', 'YardBar', '1 = MakeCar'))
  const { entries, ban, missing } = convert(game(), mod)
  assert.deepEqual([entries, ban], [[], ['Cart']])
  assert.deepEqual([...missing.all.keys()], ['price beyond the ends that a pack has for it, 0 to 100000'])
})

test('an army of its own comes out of the building of the game that its own is like: its builder, and out of him the rest', () => {
  const mod = game(), old = game()
  for (const reading of [mod, old]) {
    reading.things.push(thing('Mason', { price: 10 }, { builders: ['Hall'], builds: ['Hall', 'Yard'] }))
    reading.things.find(({ name }) => name === 'Hall')!.builds = ['Mason']
    Object.assign(reading.things.find(({ name }) => name === 'Hall')!, { builders: ['Mason'] })
    Object.assign(reading.things.find(({ name }) => name === 'Yard')!, { builders: ['Mason'] })
    reading.blocks.push(block('Object', 'Mason', 'CommandSet = MasonBar\nBehavior = DozerAIUpdate Tag_1\n Range = 3\nEnd'))
  }
  const its = { side: 'Blue' }
  mod.sides.push(['The Blue', 'Blue'])
  mod.things.push(
    thing('B_Hall', { price: 1000 }, { ...its, isBuilding: true, builders: ['B_Mason'], builds: ['B_Mason'] }), thing('B_Mason', { price: 20 }, { ...its, builders: ['B_Hall'], builds: ['B_Hall', 'B_Yard'] }),
    thing('B_Yard', { price: 500 }, { ...its, isBuilding: true, builders: ['B_Mason'], builds: ['B_Car'] }), thing('B_Car', { price: 100, health: 50, 'primary.damage': 10 }, { ...its, title: 'Car', builders: ['B_Yard'] }),
  )
  for (const name of ['Hall', 'Mason', 'Yard', 'Car']) mod.blocks.push({ kind: 'Object', name: `B_${name}`, lines: old.blocks.find(block => block.kind === 'Object' && block.name === name)!.lines })
  const { entries } = convert(old, mod), words = new Map(entries.map(({ key, words }) => [key, Object.fromEntries(words)]))
  assert.deepEqual([...words.keys()], ['B_Mason', 'B_Hall', 'B_Yard', 'Car'])
  assert.deepEqual([words.get('B_Mason')!.at, words.get('B_Mason')!.builds, words.get('B_Yard')!.at, words.get('B_Yard')!.builds], ['"Hall"', '["B_Hall","B_Yard"]', undefined, '["Car"]'])
})

test('of two blocks the lines that one has beyond the other, without the names of modules', () => {
  const one = linesOf(block('Object', 'a', 'Draw = W3DModelDraw Tag_1\n DefaultConditionState\n  Model = x\n End\nEnd\nBehavior = AutoHealBehavior Tag_2\n\tHealingAmount  = 3\nEnd')), other = linesOf(block('Object', 'b', 'Draw = W3DModelDraw Tag_9\n ConditionState = DAMAGED\n  Model = X\n End\nEnd'))
  assert.deepEqual(beyond(one, other), [{ path: 'Behavior', value: 'AutoHealBehavior' }, { path: 'AutoHealBehavior.HealingAmount', value: '3' }])
})

test('a picture of the old program comes out as a PNG, upright, and so does a part of it', () => {
  const head = Buffer.alloc(18)
  head.set([0, 0, 2])
  head.writeUInt16LE(2, 12)
  head.writeUInt16LE(2, 14)
  head[16] = 24
  // Blue, green, red, and the lowest row first
  const sheet = sheetOf('x.tga', new Uint8Array(Buffer.concat([head, Buffer.from([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])])))!
  assert.deepEqual([...readPng(Buffer.from(pngOf(sheet, true))).rgb], [9, 8, 7, 12, 11, 10, 3, 2, 1, 6, 5, 4])
  assert.deepEqual([...readPng(Buffer.from(pngOf(partOf(sheet, [1, 0, 2, 2])!, true))).rgb], [12, 11, 10, 6, 5, 4])
})

test('a turret hangs on the bone of the game’s where both have it at the same place, and else it stands still', () => {
  const bone = (name: string, parent: number, x: number): Bone => ({ name, parent, at: Float32Array.of(1, 0, 0, x, 0, 1, 0, 0, 0, 0, 1, 5) })
  const mesh = (Name: string): object => ({ kind: 'mesh', Name, Header: { Attributes: 0 }, Vertex: Float32Array.of(0, 0, 0, 1, 0, 0, 0, 1, 0), VertexNorm: Float32Array.of(0, 0, 1, 0, 0, 1, 0, 0, 1), Poly: Uint16Array.of(0, 1, 2), VertexBoneLink: null, Shaders: [], Textures: [], DefMatDesc: { Passes: [], ColorArray: null } })
  const model = (name: string, x: number): Old => ({ meshes: [mesh(`${name}.BODY`), mesh(`${name}.TURRET`)], lods: [{ kind: 'hlod', Name: name, HierarchyTreeName: name, Lod: [{ MaxScreenSize: 1, ModelName: [`${name}.BODY`, `${name}.TURRET`], BoneIndex: [0, 1] }], Aggregates: {}, ProxyArray: null }], trees: [{ name, bones: [bone('ROOT', -1, 0), bone('TURRET01', 0, x)] }] }) as unknown as Old
  const all = new Map([['mine', model('mine', 3)], ['near', model('near', 3.1)], ['far', model('far', 9)]])
  const made = (like: string): { bones: string[]; at: number[]; still: string[] } => {
    const { bytes, still } = glbOf('mine', name => all.get(name) ?? null, () => 'has none', like), own = readOwnModel(bytes), turret = own.meshes.find(({ name }) => name === 'TURRET')!
    return { bones: own.bones.map(({ name }) => name), at: [...turret.places.subarray(0, 3)].map(value => value + 0), still }
  }
  assert.deepEqual(made('near'), { bones: ['TURRET01'], at: [3, 0, 5], still: [] })
  assert.deepEqual(made('far'), { bones: [], at: [3, 0, 5], still: ['TURRET'] })
})
