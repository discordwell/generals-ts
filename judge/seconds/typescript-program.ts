// The engine in TypeScript as such a program: it shows that the text says everything, and is an example for the next one.
import { parseArgs } from 'node:util'
import { readScenes } from './scene.ts'
import { openEngine, playInTypeScript } from './typescript.ts'

const { values } = parseArgs({ options: { rate: { type: 'string', default: '30' }, rules: { type: 'string', default: 'original' }, generals: { type: 'boolean', default: false } } })
if (values.rate !== '30') throw new Error('this engine knows only 30 steps in a second')
let text = ''
for await (const part of process.stdin.setEncoding('utf8')) text += part
const scenes = readScenes(text)
openEngine(process.env['ZEROHOUR']!, values.generals, [...new Set(scenes.map(({ width }) => width))].sort((a, b) => a - b))
const answers = scenes.map(scene => [`scene ${scene.name} ${scene.seed}`, ...playInTypeScript(scene, { isGenerals: values.generals }).map(line => line.join(' ')), 'end', ''].join('\n'))
process.stdout.write(answers.join(''), () => process.exit())
