// The engine in TypeScript as such a program: it shows that the text says everything, and is an example for the next one.
import { parseArgs } from 'node:util'
import { readScene } from './scene.ts'
import { openEngine, playInTypeScript } from './typescript.ts'

const { values, positionals } = parseArgs({ allowPositionals: true, options: { seed: { type: 'string', default: '3' }, rate: { type: 'string', default: '30' }, rules: { type: 'string', default: 'original' }, generals: { type: 'boolean', default: false } } })
if (values.rate !== '30') throw new Error('this engine knows only 30 steps in a second')
let text = ''
for await (const part of process.stdin.setEncoding('utf8')) text += part
const scene = readScene(text)
openEngine(positionals[0]!, values.generals, [scene.width])
process.stdout.write(playInTypeScript(scene, { seed: Number(values.seed), isGenerals: values.generals }).map(line => `${line.join(' ')}\n`).join(''), () => process.exit())
