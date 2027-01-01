// Packs of somebody who means ill, in the page: pictures of 30,000 points, sounds that say a second and hold an hour, models that name their parts over and over, and a hundred pictures that are fine one by one. What is broken is left out with a word
// for the author, and the game goes on. Says yes or NO to each thing that it looks at.
//
//   node tools/packspoil.ts FOLDER [--only broken,heavy,room,lies] [--browser chromium] [--out .audit/packspoil]        FOLDER as for tools/play.ts

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { parseArgs } from 'node:util'
import { crc32, deflateSync } from 'node:zlib'
import { GlbWriter, type Gltf } from '../src/formats/glb.ts'
import { encodeWav } from '../src/formats/wav.ts'
import { serve } from './page.ts'
import { type Game, openGame } from './play.ts'

declare const Engine: typeof import('../src/engine/all.ts')

const { values, positionals: [folder = ''] } = parseArgs({ allowPositionals: true, options: { only: { type: 'string', default: 'broken,heavy,room,lies' }, browser: { type: 'string', default: 'chromium' }, out: { type: 'string', default: '.audit/packspoil' } } })
if (!folder) throw new Error('usage: node tools/packspoil.ts FOLDER')
mkdirSync(values.out, { recursive: true })
const packs = mkdtempSync(join(tmpdir(), 'packspoil-'))

// ---- what is in them

const text = (words: string): Uint8Array => new TextEncoder().encode(words)
/** One colour, so a picture of four million points has four kilobytes. `says`: what its head says instead */
function png(width: number, height: number, says: [number, number] = [width, height]): Uint8Array {
  const chunk = (name: string, data: Uint8Array): Buffer => {
    const all = Buffer.concat([Buffer.alloc(4), Buffer.from(name), data, Buffer.alloc(4)])
    all.writeUInt32BE(data.length, 0)
    all.writeUInt32BE(crc32(all.subarray(4, 8 + data.length)), 8 + data.length)
    return all
  }
  const head = Buffer.alloc(13)
  head.writeUInt32BE(says[0], 0)
  head.writeUInt32BE(says[1], 4)
  head[8] = 8
  return Buffer.concat([Buffer.from([0x89, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(Buffer.alloc((width + 1) * height))), chunk('IEND', Buffer.alloc(0))])
}
function wav(format: number, bits: number, align: number, samples = 4000): Uint8Array {
  const file = encodeWav(1, 8000, new Int16Array(samples)), view = new DataView(file.buffer)
  for (const [at, value] of [[20, format], [34, bits], [32, align]] as const) view.setUint16(at, value, true)
  return file
}
/** Opus with an hour of packets, whose pages all say that one second is over */
function liar(): Uint8Array {
  const page = (packets: Uint8Array[], flags: number, time: number, number: number): Buffer => {
    const head = Buffer.alloc(27 + packets.length)
    head.write('OggS')
    head[5] = flags
    head.writeUInt32LE(time, 6)
    head.writeUInt32LE(1, 14)
    head.writeUInt32LE(number, 18)
    head[26] = packets.length
    packets.forEach(({ length }, i) => void (head[27 + i] = length))
    return Buffer.concat([head, ...packets])
  }
  return Buffer.concat([page([Buffer.from([...text('OpusHead'), 1, 1, 0, 0, 0x80, 0xbb, 0, 0, 0, 0, 0])], 2, 0, 0), page([Buffer.from([...text('OpusTags'), 0, 0, 0, 0, 0, 0, 0, 0])], 0, 0, 1), ...Array.from({ length: 300 }, (_, i) => page(Array.from({ length: 200 }, () => Uint8Array.of(0x18, 1)), 0, 48000, i + 2))])
}
/** A triangle, and what `change` makes of it */
function glb(change: (json: Gltf, glb: GlbWriter) => void): Uint8Array {
  const json: Gltf = { asset: { version: '2.0' }, nodes: [{ name: 'body', mesh: 0 }], meshes: [], materials: [{ name: 'skin' }] }, glb = new GlbWriter(json)
  json.meshes!.push({ primitives: [{ attributes: { POSITION: glb.numbers(new Float32Array([0, 0, 0, 5, 0, 0, 0, 5, 0]), 'VEC3'), NORMAL: glb.numbers(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]), 'VEC3'), TEXCOORD_0: glb.numbers(new Float32Array(6), 'VEC2') }, indices: glb.numbers(new Uint32Array([0, 1, 2]), 'SCALAR') }] })
  change(json, glb)
  return glb.end()
}
/** With pictures of four million points each on every material */
const forTheCard = glb((json, glb) => {
  json.images = Array.from({ length: 24 }, () => ({ mimeType: 'image/png', bufferView: glb.bytes(png(2048, 2048)) }))
  json.textures = json.images.map((_, source) => ({ source }))
  json.materials = Array.from({ length: 8 }, (_, i) => ({ name: `skin${i}`, pbrMetallicRoughness: { baseColorTexture: { index: 3 * i }, metallicRoughnessTexture: { index: 3 * i + 1 } }, normalTexture: { index: 3 * i + 2 } }))
})

/** What each unit has that is broken, and under which word */
const BROKEN: Record<string, [word: string, file: string, bytes: Uint8Array]> = {
  'Points': ['picture', 'points.png', png(1, 1, [30_000, 30_000])], 'Cut': ['picture', 'cut.png', png(640, 512).slice(0, 200)], 'Words': ['picture', 'words.png', text('no picture')], 'Lies': ['picture', 'lies.png', png(8, 8, [512, 512])],
  'Hang': ['sounds', 'hang.wav', wav(0x55, 16, 0)], 'Law': ['sounds', 'law.wav', wav(7, 8, 1)], 'Liar': ['sounds', 'liar.ogg', liar()], 'Long': ['sounds', 'long.wav', wav(1, 16, 2, 400_000)], 'Noise': ['sounds', 'noise.ogg', text('OggS and nothing')],
  'Ring': ['model', 'ring.glb', glb(json => void (json.nodes![0]!.children = [0]))], 'Many': ['model', 'many.glb', glb(json => void json.nodes!.push(...Array.from({ length: 100_000 }, () => ({ mesh: 0 }))))], 'Card': ['model', 'card.glb', forTheCard],
  'Far': ['model', 'far.glb', glb(json => void (json.nodes![0]!.translation = [1e30, 0, 0]))], 'Empty': ['model', 'empty.glb', new Uint8Array(30)],
}
/** These are of a kind that the browser can play after all. */
const IS_FINE = ['law.wav']
function lay(name: string, files: Record<string, Uint8Array>): void {
  for (const [path, bytes] of Object.entries(files)) {
    mkdirSync(dirname(join(packs, name, path)), { recursive: true })
    writeFileSync(join(packs, name, path), bytes)
  }
}
const head = (name: string, more = ''): Uint8Array => text(`{ name: "${name}", author: "somebody", version: 1, says: "Nothing in it is as it should be" ${more} }`)
lay('broken', {
  'pack.json5': head('Broken', ', brand: { logo: "points.png", title: "cut.png", theme: "liar.ogg", music: ["noise.ogg", "hang.wav"] }'),
  'rules/units.json5': text(Object.entries(BROKEN).map(([name, [word, file]]) => `"${name}": { like: "Ranger", ${word === 'sounds' ? `sounds: { select: "${file}" }` : `${word}: "${file}"`} }`).join(',\n')),
  ...Object.fromEntries(Object.values(BROKEN).map(([, file, bytes]) => [`assets/${file}`, bytes])),
})
const HEAVY = 400
lay('own', { 'pack.json5': head('Own'), 'rules/units.json5': text('"Ranger": { price: 5 }') })
lay('heavy', {
  'pack.json5': head('Heavy'), 'rules/units.json5': text(Array.from({ length: HEAVY }, (_, i) => `U${i}: { like: "USA: Ranger", picture: "p${i}.png" }`).join(',\n')),
  ...Object.fromEntries(Array.from({ length: HEAVY }, (_, i) => [`assets/p${i}.png`, png(2048, 2048)])),
})

// ---- what the page makes of them

let failures = 0
const check = (is: boolean, what: string): void => {
  console.log(`${is ? 'yes' : 'NO '} ${what}`)
  if (!is) failures++
}
const sleep = (ms: number): Promise<void> => new Promise(done => setTimeout(done, ms))
async function until(what: string, is: () => Promise<boolean>, seconds: number): Promise<number> {
  const began = performance.now()
  while (!(await is().catch(() => false))) {
    if (performance.now() > began + seconds * 1000) throw new Error(`no ${what} after ${seconds} s`)
    await sleep(200)
  }
  return (performance.now() - began) / 1000
}
/** Null when nobody answers: then the engine stands still. */
const asked = <T>(game: Game, question: () => T, seconds = 20): Promise<T | null> => Promise.race([game.ask(question), sleep(seconds * 1000).then(() => null)])
async function press(game: Game, name: string): Promise<void> {
  for (let tries = 0; tries < 120; tries++) {
    const window = (await game.windows()).find(it => it.name === name)
    if (window) {
      await sleep(1500) // It slides in first.
      return game.page.mouse.click(window.x + window.width / 2, window.y + window.height / 2)
    }
    await game.page.mouse.move(300 + (tries % 2) * 100, 300)
    await sleep(1000)
  }
  throw new Error(`${name} does not come`)
}
const { address, ticket, server } = await serve(0, folder, undefined, [], undefined, packs)
const shown = (game: Game): Promise<string> => game.page.locator('.changes summary').textContent({ timeout: 1000 }).then(text => text ?? '', () => '')
const open = (pack: string, said: string[], more = {}): Promise<Game> => openGame(folder, { link: `${address}${pack}#${ticket}`, rust: '0', browser: values.browser as 'chromium', words: ['-nologo', '-noshellmap', '-quickstart'], settings: {}, onMessage: text => void said.push(text), ...more })
async function toSkirmish(game: Game): Promise<void> { for (const name of ['MainMenu.wnd:ButtonSinglePlayer', 'MainMenu.wnd:ButtonSkirmish']) await press(game, name) }

async function broken(): Promise<void> {
  const said: string[] = [], game = await open('?pack=examples/broken', said)
  try {
    await toSkirmish(game)
    await until('pack beside the menu', async () => (await shown(game)) !== '', 120)
    check((await shown(game)).startsWith('Broken'), `a pack with nothing in it that is as it should be is there all the same: "${await shown(game)}"`)
    for (const [name, [word, file]] of Object.entries(BROKEN)) {
      const words = said.find(text => text.includes(`assets/${file}`))
      check((words === undefined) === IS_FINE.includes(file), `${name}, ${word}: ${words?.replace(/^.*line 1: /, '') ?? 'taken'}`)
    }
    await press(game, 'SkirmishGameOptionsMenu.wnd:ButtonStart')
    await until('game', () => game.ask(() => Engine.G.TheGameLogic!.isInGame() && !Engine.G.TheGameLogic!.isLoadingMap() && Engine.G.TheGameLogic!.getFrame() > 30), 240)
    const stood = await asked(game, () => {
      const { Coord3D, G, GameMessage_Type, pickAndPlayUnitVoiceResponse } = Engine, me = G.ThePlayerList!.getLocalPlayer()!, base = [...function* () { for (let it = G.TheGameLogic!.getFirstObject(); it; it = it.getNextObject()) yield it }()].find(it => it.getControllingPlayer() === me)!, { x, y } = base.getPosition()!
      let count = 0
      for (let it = G.TheThingFactory!.firstTemplate(); it; it = it.friend_getNextTemplate()) {
        if (!it.getName().startsWith('Pack_') || it.getDefaultOwningSide() !== 'America') continue
        const thing = G.TheThingFactory!.newObject(it, me.getDefaultTeam()!)!, at = new Coord3D(x - 150 + 20 * count++, y - 130, 0)
        at.z = G.TheTerrainLogic!.getGroundHeight(at.x, at.y)
        thing.setPosition(at)
        G.TheInGameUI!.deselectAllDrawables()
        G.TheInGameUI!.selectDrawable(thing.getDrawable()!)
        pickAndPlayUnitVoiceResponse(G.TheInGameUI!.getAllSelectedLocalDrawables(), GameMessage_Type.MSG_CREATE_SELECTED_GROUP)
      }
      G.TheTacticalView!.lookAt(new Coord3D(x, y - 130, 0))
      return count
    })
    const before = await asked(game, () => Engine.G.TheGameLogic!.getFrame())
    await sleep(3000)
    const after = await asked(game, () => Engine.G.TheGameLogic!.getFrame())
    check(stood === Object.keys(BROKEN).length && before !== null && after !== null && after > before, `${stood} of them stand there and have been clicked, and the game goes on from ${before} to ${after}`)
    await game.page.screenshot({ path: join(values.out, 'broken.png') })
  } finally {
    await game.close()
  }
}

async function heavy(): Promise<void> {
  const said: string[] = [], began = performance.now(), game = await open('?pack=examples/heavy', said)
  try {
    await toSkirmish(game)
    await until('pack beside the menu', async () => (await shown(game)) !== '', 240)
    const left = said.filter(text => text.includes('all pictures together')).length
    check(left > HEAVY / 2 && left < HEAVY, `of ${HEAVY} pictures with four million points each ${HEAVY - left} are taken, and it is there ${((performance.now() - began) / 1000).toFixed(0)} s after the page`)
  } finally {
    await game.close()
  }
}

/** What the page of a host who has changed it sends to his guests in the place of a list: none of it is played, each has one sentence, and the next one is as if nothing had been. */
async function lies(): Promise<void> {
  const games: Game[] = [], line = { line: `${address.replace(/^http/, 'ws')}line`, isCardIdle: false }
  const many = (count: number, one: (i: number) => string): string => Array.from({ length: count }, (_, i) => `|${one(i)}`).join('')
  /** `unit`: somebody who is trained, `bar` and `button`: where, and another button. Their names are the game's, and the running one says them. */
  const listsOf = ({ unit, bar, button }: { unit: string; bar: string; button: string }): Record<string, string> => ({
    'two thousand modules and as many copies': `B1*Good game*1${many(2000, i => `#*${unit}*AutoHealBehavior*t${i}`)}${many(2000, i => `+*Object*a${i}*${unit}`)}`,
    "another button on somebody's bar": `B1*Good game*1|=*CommandSet*${bar}**1*${button}`,
    'a script that calls itself': 'B1*Good game*1|army*A*ffffff|script*Pack.a**called|if*CONDITION_TRUE|do*CALL_SUBROUTINE*Pack.a|script*Pack.b**once|if*CONDITION_TRUE|do*CALL_SUBROUTINE*Pack.a',
    'a name that turns the line around': `B1*Good%E2%80%AEgame*1|=*Object*${unit}**BuildCost*5`,
    'no list at all': 'B1*Good game*1|{}',
  })
  const isReady = (game: Game): Promise<boolean> => game.ask(() => Engine.G.TheLAN!.GetMyGame()!.getConstSlot(1)!.hasMap())
  try {
    for (const i of [0, 1]) {
      const code = i === 0 ? '' : await games[0]!.ask(() => Engine.G.TheLAN!.m_lobby.room!.code), game = await open(code, [], line)
      games.push(game)
      await until('engine', () => game.ask(() => typeof Engine !== 'undefined' && (Engine.G.TheShell?.isShellActive() ?? false)), 120)
      if (i === 0) await game.ask(() => Engine.enterRoom(''))
      await until('room', () => game.ask(() => Engine.LANGameOptionsMenuFile.parentLanGameOptions !== null && Engine.G.TheLAN !== null), 60)
    }
    const [host, guest] = games as [Game, Game]
    await until('guest', () => isReady(guest), 60)
    await guest.ask(() => {
      const lan = Engine.G.TheLAN! as unknown as { say(words: string): void; heard: string[] }, say = lan.say.bind(lan)
      lan.heard = []
      lan.say = words => (lan.heard.push(words), say(words))
    })
    const names = await host.ask(() => {
      for (let set = Engine.G.TheControlBar!.m_commandSets; set; set = set.friend_getNext()) {
        const [first, ...others] = set.m_command, unit = first?.getCommandType() === Engine.GUICommandType.GUI_COMMAND_UNIT_BUILD ? first.getThingTemplate() : null, other = others.find(button => button !== null)
        if (unit && other) return { unit: unit.getName(), bar: set.getName(), button: other.getName() }
      }
      throw new Error('nobody is trained anywhere')
    })
    for (const [what, list] of Object.entries(listsOf(names))) {
      // Past his own page, which would look at it too
      await host.ask(list => {
        const lan = Engine.G.TheLAN!, word = Engine.wordOfList(list) || `${Engine.signOf(list)} Good game`
        lan.m_lobby.offer(`balance ${word.slice(0, 16)}`, new TextEncoder().encode(list), '')
        lan.RequestGameSetting('balance', word)
      }, list)
      const began = performance.now()
      await until('word', () => guest.ask(() => (Engine.G.TheLAN as unknown as { heard: string[] }).heard.length > 0), 30).catch(() => 0)
      const heard = await guest.ask(() => (Engine.G.TheLAN as unknown as { heard: string[] }).heard.splice(0))
      check(heard.length === 1 && !(await isReady(guest)), `${what}: "${heard.join('", "').slice(0, 60)}", after ${((performance.now() - began) / 1000).toFixed(1)} s`)
    }
    await host.ask(() => Engine.G.TheLAN!.RequestBalance(''))
    await until('guest', () => isReady(guest), 30)
    check(true, 'and without it he can begin again')
  } finally {
    for (const game of games) await game.close()
  }
}

/** Somebody has been a guest in a stranger's room with a pack, and goes. */
async function room(): Promise<void> {
  const games: Game[] = [], line = { line: `${address.replace(/^http/, 'ws')}line`, isCardIdle: false }
  const isIn = (game: Game): Promise<boolean> => game.ask(() => Engine.LANGameOptionsMenuFile.parentLanGameOptions !== null && Engine.G.TheLAN !== null)
  try {
    // The guest has a pack of his own on his page.
    for (const i of [0, 1]) {
      const code = i === 0 ? '?pack=examples/broken' : `${await games[0]!.ask(() => Engine.G.TheLAN!.m_lobby.room!.code)}?pack=examples/own`, game = await open(code, [], line)
      games.push(game)
      await until('engine', () => game.ask(() => typeof Engine !== 'undefined' && (Engine.G.TheShell?.isShellActive() ?? false)), 120)
      if (i === 0) await game.ask(() => Engine.enterRoom(''))
      await until('room', () => isIn(game), 60)
      if (i === 0) await until('pack in the room', () => game.ask(() => (Engine.G.TheLAN!.m_lobby.room?.values.get('pack') ?? '') !== ''), 60)
    }
    const guest = games[1]!
    await until('pack at the guest', () => guest.ask(() => Engine.G.TheLAN!.GetMyGame()!.getConstSlot(1)!.hasMap()), 60)
    check((await shown(guest)).startsWith('Broken'), `the guest has the broken pack of the room, and can begin: "${await shown(guest)}"`)
    await press(guest, 'LanGameOptionsMenu.wnd:ButtonBack')
    await until('way out', async () => !(await isIn(guest)), 30)
    await sleep(2000)
    await guest.page.screenshot({ path: join(values.out, 'room-left.png') })
    for (let tries = 0; tries < 5 && !(await guest.windows()).some(({ name }) => name === 'MainMenu.wnd:ButtonSinglePlayer'); tries++) {
      const back = (await guest.windows()).find(({ name }) => name.endsWith(':ButtonBack'))
      if (back) await guest.page.mouse.click(back.x + back.width / 2, back.y + back.height / 2)
      await sleep(2000)
    }
    await toSkirmish(guest)
    await sleep(3000)
    check((await shown(guest)).startsWith('Own'), `behind the room his own skirmish has his own pack again: "${await shown(guest)}"`)
  } catch (error) {
    for (const [i, game] of games.entries()) await game.page.screenshot({ path: join(values.out, `stuck-${i}.png`) }).catch(() => {})
    throw error
  } finally {
    for (const game of games) await game.close()
  }
}

for (const [name, play] of Object.entries({ broken, heavy, room, lies })) if (values.only.split(',').includes(name)) {
  console.log(`-- ${name}`)
  await play().catch((error: unknown) => {
    console.error(error)
    failures++
  })
}
server.close()
rmSync(packs, { recursive: true })
process.exit(failures > 0 ? 1 : 0)
