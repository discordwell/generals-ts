// What the missile defender has in his hands neither grows out of nothing nor is suddenly gone where one sees it (docs/men.md, "What he carries he uses"). Once the empty tube vanished from the ground while its strap stood in the air, and the new one grew beside his open hand.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { type Men, type Movement, PLACE, readMen, SIZE, TURN } from '../src/formats/movements.ts'

const men: Men = readMen(readFileSync(new URL('../models/men/movements.glb', import.meta.url)))
const numberOf = (bone: string): number => men.bones.findIndex(({ name }) => name === bone)
const LOAD = numberOf('load'), OTHER = numberOf('other')
/** Half as thick as the tube is at its caps */
const THICK = 1.01

type Pose = { place: number[]; turn: number[]; size: number }
const times = ([a, b, c, d]: number[], [e, f, g, h]: number[]): number[] => [d! * e! + a! * h! + b! * g! - c! * f!, d! * f! - a! * g! + b! * h! + c! * e!, d! * g! + a! * f! - b! * e! + c! * h!, d! * h! - a! * e! - b! * f! - c! * g!]
const turned = (turn: number[], [x, y, z]: number[]): number[] => times(times(turn, [x!, y!, z!, 0]), [-turn[0]!, -turn[1]!, -turn[2]!, turn[3]!]).slice(0, 3)
/** A bone in the model, at a second of a movement */
function pose({ tracks }: Movement, bone: number, second: number): Pose {
  const { parent, turn, place } = men.bones[bone]!, own: Pose = { place: [...place], turn: [...turn], size: bone === OTHER && !tracks.some(track => track.bone === OTHER) ? 0 : 1 }
  for (const track of tracks.filter(track => track.bone === bone)) {
    const wide = track.what === TURN ? 4 : track.what === PLACE ? 3 : 1, next = track.times.findIndex(time => time > second + 1e-4), to = next < 0 ? track.times.length - 1 : next, from = next < 0 ? to : Math.max(0, next - 1)
    const part = to > from ? (second - track.times[from]!) / (track.times[to]! - track.times[from]!) : 0, at = (key: number, k: number): number => track.values[wide * key + k]!
    const sign = wide === 4 && [0, 1, 2, 3].reduce((sum, k) => sum + at(from, k) * at(to, k), 0) < 0 ? -1 : 1, value = Array.from({ length: wide }, (_, k) => at(from, k) * (1 - part) + sign * at(to, k) * part)
    if (track.what === TURN) own.turn = value.map(k => k / Math.hypot(...value))
    else if (track.what === PLACE) own.place = value
    else if (track.what === SIZE) own.size = value[0]!
  }
  if (parent < 0) return own
  const on = pose({ tracks } as Movement, parent, second)
  return { place: turned(on.turn, own.place).map((k, i) => k + on.place[i]!), turn: times(on.turn, own.turn), size: own.size }
}

for (const movement of men.movements.filter(({ name }) => name.startsWith('tube/'))) {
  test(`${movement.name}: no tube comes or goes where one sees it`, () => {
    let was: Record<number, Pose> | undefined
    const last = Math.round(movement.seconds * 30)
    for (let picture = 0; picture <= last; picture++) {
      const second = Math.min(picture / 30, movement.seconds), is: Record<number, Pose> = { [LOAD]: pose(movement, LOAD, second), [OTHER]: pose(movement, OTHER, second) }
      for (const [bone, beside] of [[LOAD, OTHER], [OTHER, LOAD]] as const) {
        const { size, place, turn } = is[bone]!, when = `${men.bones[bone]!.name} at ${second.toFixed(2)} s`
        assert.ok(size < 1e-3 || Math.abs(size - 1) < 1e-3, `${when} has the size ${size}`)
        const changes = was ? Math.abs(was[bone]!.size - size) > 0.5 : false, ends = picture === last && bone === OTHER && size > 0.5
        if (!changes && !ends) continue
        const shown = size > 0.5 ? is : was!, one = shown[bone]!, two = shown[beside]!
        const isInside = two.size > 0.5 && Math.hypot(...one.place.map((k, i) => k - two.place[i]!)) < 0.05 && Math.abs(one.turn.reduce((sum, k, i) => sum + k * two.turn[i]!, 0)) > 0.999
        assert.ok(isInside || one.place[2]! < -THICK, `${when} ${size > 0.5 ? 'comes' : 'goes'} in sight, at ${place.map(k => k.toFixed(2)).join(' ')}, turned ${turn.map(k => k.toFixed(2)).join(' ')}`)
      }
      was = is
    }
  })
}

const at = (name: string): Movement => men.movements.find(movement => movement.name === name)!
const pictures = ({ seconds }: Movement): number[] => Array.from({ length: Math.round(seconds * 30) + 1 }, (_, picture) => Math.min(picture / 30, seconds))
const apart = (a: number[], b: number[]): number => Math.hypot(...a.map((k, i) => k - b[i]!))

test('no magazine hangs in the air: it is in the weapon, in his hand or not to be seen', () => {
  for (const movement of men.movements.filter(({ name }) => /^(rifle|bayonet|commando)\/load$|^pistol\/reload$/.test(name))) {
    const inWeapon = apart(pose(movement, LOAD, 0).place, pose(movement, numberOf('weapon'), 0).place)
    for (const second of pictures(movement)) {
      const { place, size } = pose(movement, LOAD, second)
      if (size > 0.5) assert.ok(apart(place, pose(movement, numberOf('weapon'), second).place) < inWeapon + 0.1 || apart(place, pose(movement, numberOf('hand_l'), second).place) < 1.3, `${movement.name} at ${second.toFixed(2)} s: ${place.map(k => k.toFixed(2)).join(' ')}`)
    }
  }
})

test('who falls with an empty launcher has no rocket in it, and else falls as he does with one', () => {
  const empty = men.movements.filter(({ name }) => name.endsWith('_empty'))
  assert.ok(['rpg', 'stinger'].every(way => ['die_back', 'die_back_2', 'die_back_3', 'die_front', 'die_spin', 'blown_up', 'flail', 'crash', 'crash_2', 'crash_3'].every(name => empty.some(movement => movement.name === `${way}/${name}_empty`))))
  for (const movement of empty) {
    const full = at(movement.name.replace('_empty', ''))
    assert.equal(movement.seconds, full.seconds)
    assert.ok(pictures(movement).every(second => pose(movement, LOAD, second).size < 1e-3), movement.name)
    assert.ok(apart(pose(movement, numberOf('head'), movement.seconds).place, pose(full, numberOf('head'), full.seconds).place) < 0.01, movement.name)
  }
})

test('who falls on his back comes to lie in three ways: of hands, feet and head at least three lie elsewhere', () => {
  for (const { name } of men.movements.filter(({ name }) => /\/(die_back|crash)$/.test(name))) {
    const ends = ['', '_2', '_3'].map(ending => at(name + ending)).map(movement => ['hand_l', 'hand_r', 'foot_l', 'foot_r', 'head'].map(bone => pose(movement, numberOf(bone), movement.seconds).place))
    for (const [a, b] of [[0, 1], [0, 2], [1, 2]] as const) assert.ok(ends[a]!.filter((place, i) => apart(place, ends[b]![i]!) > 1.5).length >= 3, `${name}: the endings ${a + 1} and ${b + 1}`)
  }
})

test('the ring of the mine detector stays close over the ground through the whole sweep', () => {
  // In the space of a bone, as the file is read, x points to the mouth and y down.
  const sweep = at('worker/aim'), ring = [7.1, -0.16, 0], axis = [Math.SQRT1_2, Math.SQRT1_2, 0]
  for (const second of pictures(sweep)) {
    const { place, turn } = pose(sweep, LOAD, second), middle = place[2]! + turned(turn, ring)[2]!, edge = Math.abs(turned(turn, axis)[2]!)
    assert.ok(middle > 0.2 && middle < 0.9 && edge > 0.97, `at ${second.toFixed(2)} s its middle is ${middle.toFixed(2)} high, and it is turned away from the ground by ${(Math.acos(edge) * 180 / Math.PI).toFixed(0)} degrees`)
  }
})

/** So far before the grip a rocket lies in the mouth, in the files of all who carry such a launcher */
const IN_MOUTH = 4.2
/** How far along the barrel a rocket's middle lies before the grip, and how large it is. A movement that says nothing of its place leaves it in the mouth. */
function rocket(movement: Movement, bone: number, second: number): { ahead: number; size: number } {
  if (bone === LOAD && !movement.tracks.some(track => track.bone === LOAD && track.what === PLACE)) return { ahead: IN_MOUTH, size: pose(movement, LOAD, second).size }
  const weapon = pose(movement, numberOf('weapon'), second), { place, size } = pose(movement, bone, second), barrel = turned(weapon.turn, [1, 0, 0])
  return { ahead: place.reduce((sum, k, i) => sum + (k - weapon.place[i]!) * barrel[i]!, 0), size }
}

test('the tank hunter has a rocket in the mouth of his launcher, but for half a second behind each shot, and the next one comes out of the tube and not through its wall', () => {
  const mouth = 3.3
  for (const name of ['fire', 'fire_on', 'fire_on_2', 'fire_on_3']) {
    const movement = at(`rpg/${name}`)
    for (const second of pictures(movement)) {
      const { ahead, size } = rocket(movement, LOAD, second), when = `${name} at ${second.toFixed(2)} s: ${size.toFixed(2)} large, ${ahead.toFixed(2)} ahead`
      if (second < 0.01 || second > 0.56) assert.ok(size > 0.97 && Math.abs(ahead - IN_MOUTH) < 0.25, when)
      else if (second < 0.36) assert.ok(size < 1e-3, when)
      else assert.ok(ahead > mouth || size < 0.62, when)
    }
  }
  for (const name of ['brace', 'recover', 'hurt_aim', 'hurt_brace']) for (const second of pictures(at(`rpg/${name}`))) assert.equal(rocket(at(`rpg/${name}`), LOAD, second).size, 1, `${name} at ${second.toFixed(2)} s`)
  for (const second of pictures(at('rpg/load'))) {
    const isThere = [LOAD, OTHER].map(bone => rocket(at('rpg/load'), bone, second)).some(({ ahead, size }) => size > 0.95 && ahead > IN_MOUTH - 0.25 && ahead < IN_MOUTH + 2)
    assert.ok(isThere, `load at ${second.toFixed(2)} s: nothing in the mouth`)
  }
})

test('who aims and is hit ducks where he stands, and is back in his aim within a third of a second', () => {
  const hurt = men.movements.filter(({ name }) => /\/hurt_(aim|brace)$/.test(name))
  assert.deepEqual(hurt.map(({ name }) => name).sort(), ['bayonet/hurt_aim', 'commando/hurt_aim', 'hip/hurt_aim', 'long/hurt_aim', 'pistol/hurt_aim', 'rifle/hurt_aim', 'rpg/hurt_aim', 'rpg/hurt_brace', 'stinger/hurt_aim', 'tube/hurt_aim', 'tube/hurt_brace'])
  for (const movement of hurt) {
    const stance = at(movement.name.replace('hurt_', '')), far = (bone: string, second: number): number => apart(pose(movement, numberOf(bone), second).place, pose(stance, numberOf(bone), 0).place)
    assert.ok(movement.seconds < 0.34, movement.name)
    for (const bone of ['head', 'weapon', 'hips']) assert.ok(far(bone, movement.seconds) < 0.2, `${movement.name}: ${bone} ends ${far(bone, movement.seconds).toFixed(2)} away`)
    assert.ok(far('head', 0.1) > 0.5, `${movement.name}: his head moves by ${far('head', 0.1).toFixed(2)}`)
    for (const second of pictures(movement)) for (const foot of ['foot_l', 'foot_r']) assert.ok(far(foot, second) < 0.05, `${movement.name}: ${foot} slides`)
  }
})
