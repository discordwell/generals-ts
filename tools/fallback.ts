// Since everybody plays the engine in Rust the rules of the one in TypeScript are only a fallback (docs/two-engines.md). Whoever changes one of them says why in the commit message, in a line that begins with "fallback:".
//
//   node tools/fallback.ts MESSAGE     for git's hook commit-msg: looks at what is about to be committed. MESSAGE is the file with the message
//   node tools/fallback.ts --list      the files of src/engine that are rules. All others are the client, which both engines have

import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { USUAL } from '../src/browser/page/which.ts'

/** By the names of Electronic Arts' files: who has a turn, and what it does. */
const RULE = /^src\/engine\/(?!\w*clientupdate|ini|specialpower\.)(ai\w*|squad|turretai|\w+(update|behavior|body|collide|contain|create|die|helper|upgrade|power|_generals)|specialability|specialpowermodule|scriptconditions|experiencetracker|firingtracker|armorset|large(crowd|follow|ground|group|path|trace|way))\.ts$/
export const isRule = (file: string): boolean => RULE.test(file)

/** What to say to whoever commits this, or ''. */
export function refusal(files: readonly string[], message: string, usual = USUAL): string {
  const rules = files.filter(isRule)
  if (usual !== 'rust' || rules.length === 0 || /^fallback: *\S.{9}/m.test(message)) return ''
  return `${rules.slice(0, 5).join(', ')}${rules.length > 5 ? ` and ${rules.length - 5} more` : ''}: these rules are finished. They are here for browsers that cannot take the engine in Rust and as the second opinion in tests. Do not make them faster, tidier or richer, and do not port new things into them.
A change here needs a reason: a game does not start with them any more, it comes to another state than in Rust, or the page needs it. Then say it in the message, in a line that begins with "fallback:". Everything else belongs into rust/.`
}

/** No other error of this program is one of whoever commits. */
const REFUSED = 3

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [message] = process.argv.slice(2)
  if (message === '--list') console.log(readdirSync(join(import.meta.dirname, '../src/engine')).filter(name => isRule(`src/engine/${name}`)).join('\n'))
  else if (!message) throw new Error('usage: node tools/fallback.ts MESSAGE | --list')
  else {
    const words = refusal(execFileSync('git', ['diff', '--cached', '--name-only'], { encoding: 'utf8' }).split('\n'), readFileSync(message, 'utf8'))
    if (words !== '') {
      console.error(words)
      process.exitCode = REFUSED
    }
  }
}
