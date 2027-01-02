// The missile defender has one tube, and only while he takes a new one does one see a second: that one comes neither out of nothing nor is the empty one suddenly gone where one sees it (docs/men.md, "What he carries he uses"). Once the empty tube vanished from the ground while its strap stood in the
// air, once the new one came out of the empty one, and once it hung behind his pack all the time: in a match that was a black cross, as long as he is tall.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { type Men, type Movement, PLACE, readMen, SIZE, TURN } from '../src/formats/movements.ts'

const men: Men = readMen(readFileSync(new URL('../models/men/movements.glb', import.meta.url)))
const numberOf = (bone: string): number => men.bones.findIndex(({ name }) => name === bone)
const LOAD = numberOf('load'), OTHER = numberOf('other'), BAG = numberOf('bag')
/** Half as thick as the tube is at its caps */
const THICK = 0.61
/** From the tube's middle to its handle, and from there to the wrist of a hand that holds it */
const HANDLE = 1.13, WRIST = 1.1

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

const pictures = ({ seconds }: Movement): number[] => Array.from({ length: Math.round(seconds * 30) + 1 }, (_, picture) => Math.min(picture / 30, seconds))
const apart = (a: number[], b: number[]): number => Math.hypot(...a.map((k, i) => k - b[i]!))

/** Farther than this, or turned by more than 60 degrees, no tube goes from one picture to the next, and a shot or a blow moves it farthest. */
const STEP = 3.5, TURNS = Math.cos(60 * Math.PI / 180)
type Tube = { bone: string; middle: number[]; mouth: number[] }
/** Those that one sees: what is in the ground as deep as it is thick is gone. */
function tubes(movement: Movement, second: number): Tube[] {
  return ['load', 'other'].flatMap(bone => {
    const { size, place, turn } = pose(movement, numberOf(bone), second)
    assert.ok(size < 1e-3 || Math.abs(size - 1) < 1e-3, `${bone} has the size ${size} at ${second.toFixed(2)} s`)
    return size > 0.5 && place[2]! > -THICK ? [{ bone, middle: place, mouth: turned(turn, [1, 0, 0]) }] : []
  })
}
const isSame = (a: Tube, b: Tube): boolean => Math.hypot(...a.middle.map((k, i) => k - b.middle[i]!)) < STEP && a.mouth.reduce((sum, k, i) => sum + k * b.mouth[i]!, 0) > TURNS

for (const movement of men.movements.filter(({ name }) => name.startsWith('tube/'))) {
  test(`${movement.name}: no tube comes or goes where one sees it${movement.name === 'tube/load' ? '' : ', and he has only one'}`, () => {
    // The drawing leaves away until his next shot what has the size 0 at the end of `load` (`used_up` in rust/draw/src/enhance_men.rs).
    assert.ok(!movement.tracks.some(track => track.bone === BAG && track.what === SIZE), 'the bag at his hip is always there')
    let was = tubes(movement, 0), came = 0
    for (const second of pictures(movement)) {
      const is = tubes(movement, second), when = `at ${second.toFixed(2)} s`
      if (movement.name !== 'tube/load') assert.deepEqual(is.map(({ bone }) => bone), ['load'], when)
      const goes = was.filter(tube => !is.some(after => isSame(tube, after))), comes = is.filter(tube => !was.some(before => isSame(before, tube)))
      assert.equal(is.length - comes.length, was.length - goes.length, `one tube becomes two, or two become one, ${when}`)
      for (const { bone, middle } of goes) assert.ok(middle[2]! < 0, `the tube on ${bone} is gone ${when}`)
      for (const { bone, middle } of comes) {
        const { place, turn } = pose(movement, numberOf(bone), second), handle = turned(turn, [0, -HANDLE, 0]).map((k, i) => k + place[i]!)
        assert.ok(middle[2]! < 0 && apart(handle, pose(movement, numberOf('hand_r'), second).place) < WRIST, `the tube on ${bone} comes out of nothing ${when}, at ${middle.map(k => k.toFixed(2)).join(' ')}`)
      }
      came += comes.length
      was = is
    }
    assert.deepEqual([was.map(({ bone }) => bone), came], [['load'], movement.name === 'tube/load' ? 1 : 0])
  })
}

const at = (name: string): Movement => men.movements.find(movement => movement.name === name)!
/** Who was never taught to fall: they have three ways to die, one of each, and the guard of the United Nations falls as they do (tools/models/men/moves_folk.py). */
const IN_NO_ARMY = /^(folk|skirt|handbag|yoke|hoe|sower|basket|angry(_throw|_rifle|_aloft|_throw_aloft|_loud)?|guns|hip_held|level|sentry|burning)\//

test('no magazine hangs in the air: it is in the weapon, in his hand or not to be seen', () => {
  const inHand = (name: string): number => name === 'commando/load' ? 1.5 : 1.3          // a drum is thicker, and he has it by its flat side
  for (const movement of men.movements.filter(({ name }) => /^(rifle|bayonet|commando)\/load$|^pistol\/reload$/.test(name))) {
    const inWeapon = apart(pose(movement, LOAD, 0).place, pose(movement, numberOf('weapon'), 0).place)
    for (const second of pictures(movement)) {
      const { place, size } = pose(movement, LOAD, second)
      if (size > 0.5) assert.ok(apart(place, pose(movement, numberOf('weapon'), second).place) < inWeapon + 0.1 || apart(place, pose(movement, numberOf('hand_l'), second).place) < inHand(movement.name), `${movement.name} at ${second.toFixed(2)} s: ${place.map(k => k.toFixed(2)).join(' ')}`)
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
  const falls = men.movements.filter(({ name }) => /\/(die_back|crash)$/.test(name) && !IN_NO_ARMY.test(name)), hasOne = falls.filter(({ name }) => !men.movements.some(movement => movement.name === `${name}_2`))
  assert.deepEqual(hasOne.map(({ name }) => name).sort(), ['bomber/die_back', 'sneak/die_back', 'thief/die_back'])          // these three fall on their faces, each in his own way
  for (const { name } of falls.filter(fall => !hasOne.includes(fall))) {
    const ends = ['', '_2', '_3'].map(ending => at(name + ending)).map(movement => ['hand_l', 'hand_r', 'foot_l', 'foot_r', 'head'].map(bone => pose(movement, numberOf(bone), movement.seconds).place))
    for (const [a, b] of [[0, 1], [0, 2], [1, 2]] as const) assert.ok(ends[a]!.filter((place, i) => apart(place, ends[b]![i]!) > 1.5).length >= 3, `${name}: the endings ${a + 1} and ${b + 1}`)
  }
})

test('who is shot is not thrown: for half a second he keeps himself up, then he goes down, and at the end he lies flat, half in the ground', () => {
  // Two strangers saw dead men where the original still shows one on his feet, and others long after his were under the ground.
  const falls = men.movements.filter(({ name }) => /\/die_(back|front|spin)(_low)?(_[23])?(_empty)?$/.test(name) && !/^(burning|lotus|pilot|pilot_silk|pilot_wheel|spray)\//.test(name))          // these have deaths of their own
  assert.ok(falls.length > 120)
  const high = (movement: Movement, second: number, ...bones: string[]): number => Math.max(...bones.map(bone => pose(movement, numberOf(bone), second).place[2]!))
  for (const movement of falls) {
    assert.ok(high(movement, 0.5, 'head') > 7.5, `${movement.name}: after half a second his head is ${high(movement, 0.5, 'head').toFixed(1)} high`)
    const lies = ['hips', 'chest', 'head', 'hand_l', 'hand_r', 'foot_l', 'foot_r'].map(bone => high(movement, movement.seconds, bone))
    if (!IN_NO_ARMY.test(movement.name)) assert.ok(Math.max(...lies) < 1.5 && lies.reduce((a, b) => a + b) / lies.length < 0.75, `${movement.name}: he lies ${lies.map(k => k.toFixed(2)).join(' ')} high`)
  }
})

test('on parade both hands hold the rifle all the time, slantwise before the breast, and a pilot who gives himself up is on his knees at once', () => {
  const march = at('bayonet/march')
  for (const second of pictures(march)) {
    const { place, turn } = pose(march, numberOf('weapon'), second), along = turned(turn, [1, 0, 0])
    assert.ok(along[2]! > 0.6 && Math.abs(along[1]!) > 0.5, `the bayonet is up and to the side at ${second.toFixed(2)} s`)
    // A stranger saw a parade without rifles: shoulder and sleeve hid them from above.
    const mouth = place.map((k, i) => k + 6.9 * along[i]!), head = pose(march, numberOf('head'), second).place
    assert.ok(mouth[2]! > head[2]! + 0.5 && mouth[1]! < -3, `its mouth is at ${mouth.map(k => k.toFixed(1)).join(' ')}, his head at ${head.map(k => k.toFixed(1)).join(' ')}`)
    for (const hand of ['hand_l', 'hand_r']) assert.ok(apart(pose(march, numberOf(hand), second).place, place) < 4.5, `${hand} at ${second.toFixed(2)} s`)
  }
  const kneels = at('pilot/surrender')
  assert.ok(pictures(kneels).filter(second => second > 0.35).every(second => pose(kneels, numberOf('hips'), second).place[2]! < 4.7))
})

test('a pistol lies within a step of the hand that has let it go', () => {
  for (const movement of men.movements.filter(({ name }) => /^pistol\/(die_(back|front|spin)|crash)/.test(name))) {
    const far = apart(pose(movement, numberOf('weapon'), movement.seconds).place, pose(movement, numberOf('hand_r'), movement.seconds).place)
    assert.ok(far < 4, `${movement.name}: ${far.toFixed(1)}`)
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

test('the tank hunter has a rocket in the mouth of his launcher, but for three pictures behind each shot, and the next one comes out of the tube and not through its wall', () => {
  const mouth = 3.3
  for (const name of ['fire', 'fire_on', 'fire_on_2', 'fire_on_3']) {
    const movement = at(`rpg/${name}`)
    for (const second of pictures(movement)) {
      const { ahead, size } = rocket(movement, LOAD, second), when = `${name} at ${second.toFixed(2)} s: ${size.toFixed(2)} large, ${ahead.toFixed(2)} ahead`
      if (second < 0.01 || second > 0.18) assert.ok(size > 0.97 && Math.abs(ahead - IN_MOUTH) < 0.25, when)
      else if (second < 0.09) assert.ok(size < 1e-3, when)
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
  assert.deepEqual(hurt.map(({ name }) => name).sort(), ['angry/hurt_aim', 'angry_aloft/hurt_aim', 'angry_loud/hurt_aim', 'angry_rifle/hurt_aim', 'bayonet/hurt_aim', 'commando/hurt_aim', 'hip/hurt_aim', 'long/hurt_aim', 'pistol/hurt_aim', 'pistol_leads/hurt_aim', 'rifle/hurt_aim', 'rpg/hurt_aim', 'rpg/hurt_brace', 'sentry/hurt_aim', 'shoulder/hurt_aim', 'shoulder_night/hurt_aim', 'sniper/hurt_aim', 'spray/hurt_aim', 'stinger/hurt_aim', 'tube/hurt_aim', 'tube/hurt_brace', 'tube_night/hurt_aim', 'tube_night/hurt_brace'])
  for (const movement of hurt) {
    const stance = at(movement.name.replace('hurt_', '')), far = (bone: string, second: number): number => apart(pose(movement, numberOf(bone), second).place, pose(stance, numberOf(bone), 0).place)
    assert.ok(movement.seconds < 0.34, movement.name)
    for (const bone of ['head', 'weapon', 'hips']) assert.ok(far(bone, movement.seconds) < 0.2, `${movement.name}: ${bone} ends ${far(bone, movement.seconds).toFixed(2)} away`)
    assert.ok(far('head', 0.1) > 0.5, `${movement.name}: his head moves by ${far('head', 0.1).toFixed(2)}`)
    for (const second of pictures(movement)) for (const foot of ['foot_l', 'foot_r']) assert.ok(far(foot, second) < 0.05, `${movement.name}: ${foot} slides`)
  }
})

test('who stands in several ways ends each of them where the others begin, and so does what he does in between', () => {
  const ways = men.movements.filter(({ name }) => name.endsWith('/stand_2')).map(({ name }) => name.replace('stand_2', ''))
  assert.deepEqual([...ways].sort(), ['angry/', 'angry_aloft/', 'angry_loud/', 'angry_rifle/', 'angry_throw/', 'angry_throw_aloft/', 'folk/', 'handbag/', 'skirt/'])
  for (const way of ways) {
    const all = ['stand', 'stand_2', 'stand_3', 'look_about'].flatMap(name => at(way + name) ?? [])
    for (const bone of ['head', 'hand_l', 'hand_r', 'foot_l', 'foot_r'].map(numberOf)) {
      const first = pose(all[0]!, bone, 0).place
      for (const movement of all) for (const second of [0, movement.seconds]) assert.ok(apart(first, pose(movement, bone, second).place) < 0.3, `${movement.name} at ${second} s: ${men.bones[bone]!.name}`)
    }
  }
})

test('who flees throws himself ahead with an arm up, and who hurries looks back once a round', () => {
  // A stranger saw them in the films of the missions: they ran upright, as if for a bus.
  for (const way of ['folk/', 'skirt/', 'handbag/']) {
    const flees = at(`${way}panic`), quick = at(`${way}panic_2`), head = numberOf('head'), of = (movement: Movement, bone: string, second: number): number[] => pose(movement, numberOf(bone), second).place
    assert.ok(flees.way > 0 && quick.way > 0)
    for (const movement of [flees, quick]) for (const second of pictures(movement)) {
      const ahead = of(movement, 'head', second)[0]! - of(movement, 'hips', second)[0]!, high = Math.max(...['hand_l', 'hand_r'].map(hand => of(movement, hand, second)[2]!)) - of(movement, 'neck', second)[2]!
      assert.ok(ahead > 2 && high > -0.3, `${movement.name} at ${second.toFixed(2)} s: his head is ${ahead.toFixed(1)} before his hips, a hand ${high.toFixed(1)} above his neck`)
    }
    const ahead = pictures(quick).map(second => turned(pose(quick, head, second).turn, [1, 0, 0])[0]!)
    assert.ok(Math.min(...ahead) < -0.3 && Math.max(...ahead) > 0.9, `${quick.name}: his face points ${ahead.map(x => x.toFixed(1)).join(' ')} ahead`)
  }
})

test('Jarmen Kell creeps: bent low, his rifle level ahead, a foot always on the ground', () => {
  // The film of China's seventh mission follows close behind him for ten seconds. A stranger saw him jog there upright like anybody, the barrel over the other shoulder.
  const upright = pose(at('sniper/run'), numberOf('head'), 0).place[2]!
  for (const name of ['walk', 'run', 'stand']) {
    const movement = at(`long/${name}`)
    for (const second of pictures(movement)) {
      const { place } = pose(movement, numberOf('head'), second), [ahead, , up] = turned(pose(movement, numberOf('weapon'), second).turn, [1, 0, 0]), lowest = Math.min(...['foot_l', 'foot_r'].map(foot => pose(movement, numberOf(foot), second).place[2]!)), when = `${name} at ${second.toFixed(2)} s`
      assert.ok(place[2]! < upright - 0.5 && place[0]! > 1.5, `${when}: his head is at ${place.map(k => k.toFixed(1)).join(' ')}`)
      assert.ok(ahead! > 0.95 && up! > 0 && up! < 0.25, `${when}: the barrel points ${ahead!.toFixed(2)} ahead and ${up!.toFixed(2)} up`)
      assert.ok(lowest < 2.2, `${when}: no foot stands`)
    }
  }
})

test('a Ranger at rest has his rifle on his shoulder, where one sees it from behind, and comes from there and back to there', () => {
  const weapon = numberOf('weapon'), stock = (name: string, second: number): number[] => { const { place, turn } = pose(at(name), weapon, second), barrel = turned(turn, [1, 0, 0]); return place.map((k, i) => k - 2.6 * barrel[i]!) }
  const lies = (name: string, second: number): void => { const [x, , z] = stock(name, second); assert.ok(x! < -3 && z! > 11, `${name} at ${second.toFixed(2)} s: the end of the stock is ${x!.toFixed(1)} ahead and ${z!.toFixed(1)} high`) }
  for (const second of pictures(at('shoulder/stand'))) lies('shoulder/stand', second)
  for (const name of ['look_about', 'shift_weight', 'helmet', 'hurt', 'load', 'raise', 'set_off']) lies(`shoulder/${name}`, 0)
  for (const name of ['look_about', 'shift_weight', 'helmet', 'hurt', 'load', 'lower', 'halt', 'touch_down', 'strike_b']) lies(`shoulder/${name}`, at(`shoulder/${name}`).seconds)
  for (const name of ['raise', 'look_about', 'set_off']) lies(`shoulder_night/${name}`, 0)
  for (const name of ['lower', 'halt', 'look_about', 'strike_b']) lies(`shoulder_night/${name}`, at(`shoulder_night/${name}`).seconds)
})

test('the mob throws one stone, and the next one comes from the ground', () => {
  const strike = at('angry_throw/strike'), weapon = numberOf('weapon'), seen = pictures(strike).map(second => pose(strike, weapon, second).size > 0.5), leaves = seen.indexOf(false), comes = seen.indexOf(true, leaves)
  assert.ok(seen[0] && leaves > 0 && leaves < 5 && comes > leaves && seen.slice(comes).every(Boolean), seen.map(Number).join(''))
  const { place } = pose(strike, weapon, comes / 30)
  assert.ok(place[2]! < 1.3 && apart(place, pose(strike, numberOf('hand_r'), comes / 30).place) < 1.2, `it comes at ${place.map(k => k.toFixed(1)).join(' ')}`)
})

test('once the mob is armed each of them has a rifle in the hand and nothing else, whatever he does, and its flash stands at the end of it', () => {
  const armed = men.movements.filter(({ name }) => name.startsWith('angry_rifle/')), [rifle, pistol, load, hand] = ['other', 'weapon', 'load', 'hand_r'].map(numberOf) as [number, number, number, number]
  assert.ok(armed.length > 12)
  for (const movement of armed) for (const second of pictures(movement)) {
    const when = `${movement.name} at ${second.toFixed(2)} s`, { place, turn, size } = pose(movement, rifle, second)
    assert.ok(size > 0.99 && pose(movement, pistol, second).size < 0.01 && pose(movement, load, second).size < 0.01, when)
    if (/\/(die_|crash|flail|blown_up)/.test(movement.name)) continue
    assert.ok(apart(place, pose(movement, hand, second).place) < 1.3, `${when}: the rifle is not in his hand`)
    // The flash hangs on the pistol's barrel, 2.3 long, and the rifle's is 6.
    const [end, flash] = [turned(turn, [6, 0, 0]), turned(pose(movement, pistol, second).turn, [2.3, 0, 0])], at = pose(movement, pistol, second).place
    assert.ok(apart(end.map((k, i) => k + place[i]!), flash.map((k, i) => k + at[i]!)) < 0.2, `${when}: the flash stands beside the barrel`)
  }
})

test('who has brought something along holds it up in his left fist until he is shot, and it never goes into the ground', () => {
  const held = men.movements.filter(({ name }) => /^angry(_throw)?_(aloft|loud)\//.test(name)), thing = BAG, hand = numberOf('hand_l')
  assert.ok(held.length > 30)
  for (const movement of held) for (const second of pictures(movement)) {
    const when = `${movement.name} at ${second.toFixed(2)} s`, { place, turn } = pose(movement, thing, second)
    // Who is dead is pressed into the ground a little, and what lies by him with him (`lies_low` of moves_falls.py).
    assert.ok(place[2]! > (/\/(die_|crash)/.test(movement.name) ? -0.5 : 0), `${when}: it lies ${place[2]!.toFixed(2)} high`)
    if (/\/(die_|crash|flail|blown_up)/.test(movement.name)) continue
    // Its handle is along z, and the longest reaches 3.6 below the fist.
    assert.ok(apart(place, pose(movement, hand, second).place) < 1.1, `${when}: it is not in the hand`)
    if (!movement.name.startsWith('angry_loud/')) assert.ok(place[2]! + turned(turn, [0, 0, -3.6])[2]! > -0.1, `${when}: its end is in the ground`)
  }
})

test('what the mob and the partisan have in their hands lies on the ground near hand or feet when they are dead', () => {
  for (const movement of men.movements.filter(({ name }) => /^(angry(_throw|_rifle|_aloft|_throw_aloft|_loud)?|guns)\/die_/.test(name))) {
    for (const [thing, hand] of movement.name.startsWith('guns') ? [['weapon', 'hand_r'], ['other', 'hand_l']] as const : [[movement.name.startsWith('angry_rifle') ? 'other' : 'weapon', 'hand_r']] as const) {
      const lies = pose(movement, numberOf(thing), movement.seconds).place, far = Math.min(...[hand, 'foot_l', 'foot_r'].map(bone => apart(lies, pose(movement, numberOf(bone), movement.seconds).place)))
      assert.ok(lies[2]! < 1 && far < 7, `${movement.name}: ${thing} lies ${far.toFixed(1)} from ${hand} and both feet, ${lies[2]!.toFixed(1)} high`)
    }
  }
})

test('who dies of poison begs with a hand high above his head, and it trembles and sinks: from above nobody takes it for a shot', () => {
  const dies = at('gas/stand'), high = (second: number): number => Math.max(...['hand_l', 'hand_r'].map(hand => pose(dies, numberOf(hand), second).place[2]!)) - pose(dies, numberOf('head'), second).place[2]!
  const begs = pictures(dies).filter(second => second > 2 && high(second) > 1.5)          // before that he still stands and is thrown about
  assert.ok(begs.length >= 18 && begs.at(-1)! - begs[0]! < 1.5, `${begs.length} pictures, from ${begs[0]} s to ${begs.at(-1)} s`)
  assert.ok(high(dies.seconds) < 1)
})

test('the terrorist runs at his victim with both hands above his head all the way, and on every other way he does not', () => {
  // As in 2003: one knows from across the map that he is no longer on his way to somewhere but at somebody.
  const charge = at('bomber/charge'), run = at('bomber/run'), above = (movement: Movement, second: number): number[] => ['hand_l', 'hand_r'].map(hand => pose(movement, numberOf(hand), second).place[2]! - pose(movement, numberOf('head'), second).place[2]!)
  assert.ok(charge.way > 0)
  for (const second of pictures(charge)) assert.ok(above(charge, second).every(high => high > 1), `at ${second.toFixed(2)} s: ${above(charge, second).map(high => high.toFixed(1)).join(' ')}`)
  for (const second of pictures(run)) assert.ok(above(run, second).every(high => high < 0))
  assert.deepEqual(men.movements.filter(({ name }) => name.endsWith('/charge')).map(({ name }) => name), ['bomber/charge'])
})

test('whoever has empty hands holds both lines of his parachute, and who is shot there lets both arms hang and lies where it sets him down', () => {
  for (const way of ['bare', 'bomber', 'pilot', 'sneak', 'thief', 'thrower', 'worker']) {
    const high = (movement: Movement, hand: string, second: number): number => pose(movement, numberOf(hand), second).place[2]! - pose(movement, numberOf('chest'), second).place[2]!
    for (const second of pictures(at(`${way}/hang`))) for (const hand of ['hand_l', 'hand_r']) assert.ok(high(at(`${way}/hang`), hand, second) > 4, `${way}: ${hand} at ${second.toFixed(2)} s`)
    for (const second of pictures(at(`${way}/hang_dead`))) for (const hand of ['hand_l', 'hand_r']) assert.ok(high(at(`${way}/hang_dead`), hand, second) < 0, `${way}: ${hand} at ${second.toFixed(2)} s`)
  }
  const landed = men.movements.filter(({ name }) => name.endsWith('/die_landed'))
  assert.ok(landed.length > 15)
  for (const movement of landed) for (const bone of ['hips', 'head', 'foot_l', 'foot_r']) assert.ok(pose(movement, numberOf(bone), movement.seconds).place[2]! < 1.9, `${movement.name}: ${bone}`)
})

test('the secret policeman holds his case far out before him and turns with it to both sides', () => {
  const listens = at('police/shift_weight'), held = pictures(listens).filter(second => second > 1.4 && second < 4.9).map(second => [pose(listens, numberOf('weapon'), second).place, pose(listens, numberOf('chest'), second).place] as const)
  for (const [box, chest] of held) assert.ok(Math.hypot(box[0]! - chest[0]!, box[1]! - chest[1]!) > 3)
  assert.ok(Math.max(...held.map(([box]) => box[1]!)) > 1 && Math.min(...held.map(([box]) => box[1]!)) < -2)
})

test('who is shot at the keys of his case falls over it', () => {
  for (const way of ['case', 'lotus']) {
    const dies = at(`${way}/die_at_work`), chest = pose(dies, numberOf('chest'), dies.seconds), box = pose(dies, numberOf('weapon'), dies.seconds).place
    const stood = pose(dies, numberOf('weapon'), 0).place
    assert.ok(Math.hypot(box[0]! - stood[0]!, box[1]! - stood[1]!) < 0.1, `${way}: the case stays where it was`)
    assert.ok(Math.hypot(chest.place[0]! - box[0]!, chest.place[1]! - box[1]!) < 2.5 && turned(chest.turn, [1, 0, 0])[2]! < -0.8, `${way}: breast down, ${chest.place.map(k => k.toFixed(1)).join(' ')}`)
  }
})

const ODD = { bayonet_hat: 'bayonet', bayonet_helmet: 'bayonet', bayonet_goose: 'bayonet', hip_helmet: 'hip' }
const FALLS = ['die_back', 'die_back_2', 'die_back_3', 'die_front', 'die_spin']
test('whoever wears something that brings movements of its own goes and falls as fast, as far and on the same feet as all others', () => {
  for (const [way, usual] of Object.entries(ODD)) for (const name of ['walk', 'run', ...FALLS]) {
    const his = at(`${way}/${name}`)!, theirs = at(`${usual}/${name}`)!
    assert.deepEqual([his.seconds, his.way, his.isRound], [theirs.seconds, theirs.way, theirs.isRound], his.name)
    for (const bone of ['hips', 'foot_l', 'foot_r'].map(numberOf)) for (const second of pictures(his)) assert.ok(apart(pose(his, bone, second).place, pose(theirs, bone, second).place) < 0.1, `${his.name} at ${second.toFixed(2)} s: ${men.bones[bone]!.name}`)
  }
})

test('who has a hat holds it on with his left hand as he goes, and when he falls it rolls away and lies on the ground', () => {
  const hat = numberOf('hat'), head = numberOf('head'), hand = numberOf('hand_l')
  for (const name of ['walk', 'run']) for (const second of pictures(at(`bayonet_hat/${name}`)!)) assert.ok(apart(pose(at(`bayonet_hat/${name}`)!, hat, second).place, pose(at(`bayonet_hat/${name}`)!, hand, second).place) < 2.2, `${name} at ${second.toFixed(2)} s`)
  for (const way of ['bayonet_hat', 'bayonet_helmet', 'hip_helmet']) for (const name of FALLS) {
    const falls = at(`${way}/${name}`)!, lies = pose(falls, hat, falls.seconds).place
    assert.ok(lies[2]! > 0.4 && lies[2]! < 0.7 && Math.hypot(lies[0]!, lies[1]!) < 6 && apart(lies, pose(falls, head, falls.seconds).place) > 4, `${falls.name}: ${lies.map(k => k.toFixed(1))}`)
    assert.ok(pictures(falls).every(second => pose(falls, hat, second).place[2]! > 0), `${falls.name}: never below the ground`)
  }
})

test('the goose in his pack ducks when he fires, and when he falls she puts her head out again', () => {
  const pet = numberOf('pet'), pack = numberOf('pack'), above = (name: string, second: number): number => pose(at(`bayonet_goose/${name}`)!, pet, second).place[2]! - pose(at(`bayonet_goose/${name}`)!, pack, second).place[2]!
  assert.ok(above('stand', 0) - above('fire', 0.1) > 1.5)
  for (const name of FALLS) assert.ok(above(name, at(`bayonet_goose/${name}`)!.seconds) > 2, name)
})

test('by night who has night vision has it before his eyes as long as he goes, aims or shoots, his hand is there when it goes down or up, and nobody comes later for it; by day it stays up', () => {
  const nv = numberOf('nv'), head = numberOf('head'), hand = numberOf('hand_l'), isOn = ({ tracks }: Movement): boolean => tracks.some(({ bone }) => bone === nv)
  /** 0 turned up on the helmet, 1 before his eyes, by how it lies against his head */
  const down = (movement: Movement, second: number): number => { const [a, b] = [nv, head].map(bone => turned(pose(movement, bone, second).turn, [1, 0, 0])); return Math.acos(Math.min(1, a!.reduce((sum, k, i) => sum + k * b![i]!, 0))) * 180 / Math.PI / 64 }
  assert.deepEqual([...new Set(men.movements.filter(isOn).map(({ name }) => name.split('/')[0]))].sort(), ['shoulder_night', 'tube_night'])
  for (const [way, only] of [['shoulder', []], ['tube', ['brace', 'fire_on', 'fire_on_2', 'fire_on_3', 'recover', 'hurt_brace']]] as const) {
    for (const name of ['run', 'walk', 'aim', 'fire', 'hurt_aim', 'take_aim', ...only]) {
      const his = at(`${way}_night/${name}`), theirs = at(`${way}/${name}`)
      assert.deepEqual([his.seconds, his.way, his.isRound], [theirs.seconds, theirs.way, theirs.isRound], his.name)
      assert.ok(pictures(his).every(second => down(his, second) > 0.95), his.name)
    }
    for (const [name, from, to] of [['raise', 0, 1], ['lower', 1, 0], ['halt', 1, 0], ['look_about', 0, 0], ['dash_off', 1, 1], ['set_off', 1, 1]] as const) {
      const his = at(`${way}_night/${name}`), all = pictures(his), lies = all.map(second => down(his, second)), near = all.map(second => apart(pose(his, hand, second).place, pose(his, nv, second).place))
      assert.deepEqual([Math.round(lies[0]! * 20) / 20, Math.round(lies.at(-1)! * 20) / 20, Math.round(Math.max(...lies))], [from, to, 1], his.name)
      assert.ok(Math.min(...near) < 2, `${his.name}: his hand comes no nearer than ${Math.min(...near).toFixed(1)}`)
      lies.forEach((is, i) => assert.ok(i === 0 || Math.abs(is - lies[i - 1]!) < 0.1 || near[i]! < 2, `${his.name} at ${all[i]!.toFixed(2)} s: it moves and his hand is ${near[i]!.toFixed(1)} away`))
    }
  }
})

test('everybody has a shade that was traced from outside his clothes', () => {
  // Until 1 January 2027 the faces were laid the wrong way round for Blender, and all men were a quarter darker than their makers had seen them: nothing of them was more open than .5. kit.py writes into each file how open his open parts are.
  const folder = new URL('../models/', import.meta.url)
  const shades = readdirSync(folder).filter(name => name.endsWith('.glb')).flatMap(name => {
    const file = readFileSync(new URL(name, folder)), json = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12))) as { scenes?: { extras?: { carries?: string; shade?: number } }[] }
    return (json.scenes ?? []).flatMap(({ extras }) => (extras?.carries === undefined ? [] : [{ name, shade: extras.shade ?? 0 }]))
  })
  assert.ok(shades.length > 50, `${shades.length} men`)
  assert.deepEqual(shades.filter(({ shade }) => shade < 0.8), [])
})
