// What a graphics card refuses: a game as it is played, drawn by the processor, and behind each call to WebGL the question whether it was an error. Whoever draws hears nothing of one: the thing is not there, and nobody knows why.
//
//   node tools/draw/refused.ts FOLDER [--map NAME] [--rust 1] [--units 25] [--enhance 324]      FOLDER as for tools/play.ts
//
// It begins with Original, goes over to Upscaled, lets armies fight, changes the graphics seven times in the midst of that, stays with Original for as long as the card then gives all back, and takes the card away. For each of these it says how many
// pictures there were, and what was refused, by whom, and what was set then. It ends with 1 if there was something.

import { parseArgs } from 'node:util'
import { RULES_LARGE_BATTLES } from '../../src/engine/large.ts'
import { BEST } from '../../src/browser/page/settings.ts'
import { lookAtFight, middleOfMap, placeArmies } from '../armies.ts'
import { openGame } from '../play.ts'

const { values, positionals: [folder] } = parseArgs({
  allowPositionals: true,
  options: { map: { type: 'string', default: 'tournament desert' }, rust: { type: 'string', default: '0' }, units: { type: 'string', default: '25' }, enhance: { type: 'string', default: '324' } },
})
if (!folder) throw new Error('usage: node tools/draw/refused.ts FOLDER [options], see the head of this file')

/** In the worker that draws */
interface Painter { refused: Map<string, { count: number; who: string }>; asks(is: boolean): number; player: { d3d: { gl: WebGL2RenderingContext }; isHeld: boolean } }

/** Runs there: wraps all of WebGL. */
function watch(): void {
  const own = WebGL2RenderingContext.prototype as unknown as Record<string, unknown>, refused = ((self as unknown as Painter).refused = new Map())
  const { getError, isContextLost } = WebGL2RenderingContext.prototype, { attachShader, shaderSource } = WebGL2RenderingContext.prototype
  const texts = new WeakMap<object, string>()
  const state = (gl: WebGL2RenderingContext): string => {
    const program = gl.getParameter(gl.CURRENT_PROGRAM) as WebGLProgram | null, out = [`a program with ${(program && texts.get(program)) || 'nothing'} defined`]
    if (!program) return 'no program'
    for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_ATTRIBUTES); i++) {
      const { name } = gl.getActiveAttrib(program, i)!, at = gl.getAttribLocation(program, name)
      if (at >= 0 && !gl.getVertexAttrib(at, gl.VERTEX_ATTRIB_ARRAY_ENABLED)) out.push(`no array for ${name}`)
    }
    out.push(`masks ${[0, 1].map(i => (gl.getParameter(gl.MAX_DRAW_BUFFERS) > i && gl.getExtension('OES_draw_buffers_indexed') ? (gl.getIndexedParameter(gl.COLOR_WRITEMASK, i) as boolean[]).map(Number).join('') : '?')).join(' and ')}`)
    return out.join(', ')
  }
  for (const name of Object.getOwnPropertyNames(own)) {
    const { value } = Object.getOwnPropertyDescriptor(own, name)!
    if (typeof value !== 'function' || ['getError', 'isContextLost', 'constructor'].includes(name)) continue
    own[name] = function (this: WebGL2RenderingContext, ...words: unknown[]): unknown {
      const answer = (value as (...words: unknown[]) => unknown).apply(this, words), error = getError.call(this)
      if (error === 0 || isContextLost.call(this)) return answer
      const what = `${name}(${words.map(word => (word && typeof word === 'object' ? word.constructor.name : String(word))).join(', ').slice(0, 100)}): 0x${error.toString(16)}`, known = refused.get(what)
      if (known) known.count++
      else refused.set(what, { count: 1, who: `${name.startsWith('draw') ? `${state(this)}; ` : ''}${new Error().stack!.split('\n').slice(2, 10).flatMap(line => /^at (?:new )?(?!https?:)(?:\S*\b_\w*\d)?([\w.]+) /.exec(line.trim())?.[1] ?? []).join(' < ')}` })
      while (getError.call(this) !== 0);
      return answer
    }
  }
  WebGL2RenderingContext.prototype.shaderSource = function (shader, source) {
    texts.set(shader, source.split('\n').filter(line => line.startsWith('#define')).map(line => line.slice(8, 30)).join(', '))
    shaderSource.call(this, shader, source)
  }
  WebGL2RenderingContext.prototype.attachShader = function (program, shader) {
    texts.set(program, texts.get(shader) ?? '')
    attachShader.call(this, program, shader)
  }
}

const sleep = (seconds: number): Promise<void> => new Promise(done => setTimeout(done, 1000 * seconds)), most = parseInt(values.enhance, 16)
const game = await openGame(folder, {
  width: 800, height: 500, isDrawn: true, rust: values.rust, pictures: 20, settings: { ...BEST, graphics: 'original' },
  skirmish: { map: values.map, seed: 1, slots: 'HPlayer,0,0,TT,-1,2,-1,-1,1:CM,-1,3,-1,-1:CM,-1,4,-1,-1', cash: 20000, speed: 30, rules: RULES_LARGE_BATTLES }, onMessage: text => { if (!/404|15 seconds/.test(text)) console.log(`  page: ${text.slice(0, 300)}`) },
})
let all = 0, seen = 0
async function say(when: string): Promise<void> {
  const { pictures, refused } = await game.screen()!.evaluate(() => {
    const { asks, refused } = self as unknown as Painter, all = [...refused]
    refused.clear()
    return { pictures: asks(true), refused: all }
  })
  console.log(`${when}: ${pictures - seen} pictures, ${refused.length === 0 ? 'nothing refused' : `REFUSED ${refused.length} kinds of calls`}`)
  for (const [what, { count, who }] of refused) console.log(`  ${count} times ${what}\n    ${who}`)
  ;[seen, all] = [pictures, all + refused.length]
}
/** As the page says it when a player has chosen */
const choose = (most: number): Promise<void> => game.screen()!.evaluate(most => void self.dispatchEvent(new MessageEvent('message', { data: ['graphics', { most, isFixed: true, borne: null, art: [] }] })), most)
try {
  while (!game.screen()) await sleep(0.03)
  await game.screen()!.evaluate(watch)
  while (!(await game.evaluate('times.ready > 0 && Engine.G.TheGameLogic.isInGame() && Engine.G.TheGameLogic.getFrame() > 30'))) { await sleep(0.3); await game.check() }
  await say('Original')
  await choose(most)
  await sleep(25)
  await say('Upscaled')
  await game.evaluate(`void (middle => ((${placeArmies})(Engine, ${Number(values.units)}, middle), globalThis.rust?.again(), (${lookAtFight})(Engine)))((${middleOfMap})(Engine))`)
  await sleep(25)
  await say('armies fight')
  for (const enhance of [0x320, 0x104, 0x8324, 0, 0x324, 0x2000320, most]) { await choose(enhance); await sleep(2.5) }
  await say('seven choices in the fight')
  await choose(0)
  await sleep(13)
  await say('Original for 13 s')
  await choose(most)
  await sleep(10)
  await say('Upscaled again')
  await game.screen()!.evaluate(() => {
    const card = (self as unknown as Painter).player.d3d.gl.getExtension('WEBGL_lose_context')!
    card.loseContext()
    setTimeout(() => card.restoreContext(), 1500)
  })
  await sleep(20)
  // What the lost card had is of no use to the next one, which says so.
  await game.screen()!.evaluate(() => { for (const what of (self as unknown as Painter).refused.keys()) if (/^(delete|getAttached)/.test(what)) (self as unknown as Painter).refused.delete(what) })
  await say('behind a lost card')
  if (await game.screen()!.evaluate(() => (self as unknown as Painter).player.isHeld)) throw new Error('nothing is drawn behind the lost card')
} finally { await game.close() }
process.exit(all > 0 ? 1 : 0)
