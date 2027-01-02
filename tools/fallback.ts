// Since everybody plays the engine in Rust the rules of the one in TypeScript are only a fallback (docs/two-engines.md). Whoever changes one of them says why in the commit message, in a line that begins with "fallback:".
//
//   node tools/fallback.ts             what is here and not on main yet, committed or not: `pnpm check` asks this
//   node tools/fallback.ts MESSAGE     for git's hook commit-msg: looks at what is about to be committed. MESSAGE is the file with the message
//   node tools/fallback.ts --list      the files of src/engine that are rules, and where in rust/ each of them is played. All others are the client, which both engines have

import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { USUAL } from '../src/browser/page/which.ts'

const root = join(import.meta.dirname, '..')

/** By the names of Electronic Arts' files: who has a turn, and what it does. */
const RULE = /^src\/engine\/(?!\w*clientupdate|ini|specialpower\.)(ai\w*|squad|turretai|\w+(update|behavior|body|collide|contain|create|die|helper|upgrade|power|_generals)|specialability|specialpowermodule|scriptconditions|experiencetracker|firingtracker|armorset|weapon|locomotor|large(crowd|follow|ground|group|path|trace|way))\.ts$/
export const isRule = (file: string): boolean => RULE.test(file)

/** What stands in rust/ under another name, or in several files. */
const ELSEWHERE: Readonly<Record<string, string>> = {
  ai: 'rust/ai/src', aiguardretaliate: 'rust/ai/src/aiguard.rs', aipathfind: 'rust/paths/src', largepath: 'rust/large/src/taut.rs', scriptconditions: 'rust/scripts/src/conditions.rs', squad: 'rust/object/src/player.rs',
}

/** Where the rules of a file of src/engine are that people play. */
export function inRust(file: string): string {
  const name = file.replace(/^.*\/|\.ts$/g, ''), large = `rust/large/src/${name.replace('large', '')}.rs`
  if (ELSEWHERE[name]) return ELSEWHERE[name]
  if (name.startsWith('large') && existsSync(join(root, large))) return large
  // `object` has the fields that several areas look into and `rules` what the INI files say: the rule itself is in another crate, if there is one.
  const crates = readdirSync(join(root, 'rust')).filter(crate => crate !== 'object' && crate !== 'rules').sort()
  return [...crates.map(crate => `rust/${crate}/src/${name}.rs`), `rust/object/src/${name}.rs`, `rust/rules/src/${name}.rs`, `rust/rules/src/modules/${name}.rs`].find(path => existsSync(join(root, path))) ?? 'rust/'
}

/** What to say to whoever commits this, or ''. */
export function refusal(files: readonly string[], message: string, usual = USUAL): string {
  const rules = files.filter(isRule)
  if (usual !== 'rust' || rules.length === 0 || /^fallback: *\S.{9}/m.test(message)) return ''
  return `These rules are finished. They are the fallback for browsers that cannot take the engine in Rust, and what people play is in rust/. Change it there:
${rules.slice(0, 5).map(file => `  ${file}  ->  ${inRust(file)}`).join('\n')}${rules.length > 5 ? `\n  and ${rules.length - 5} more: node tools/fallback.ts --list` : ''}
A true repair of the fallback (a game does not start with it, it comes to another state than in Rust, or the page needs it) says so in a line of its commit message:
  fallback: why`
}

const git = (...args: string[]): string => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 28 })
const lines = (text: string): string[] => text.split('\n').filter(line => line !== '')
const isThere = (...args: string[]): boolean => {
  try {
    git(...args)
    return true
  } catch {
    return false
  }
}

/** Up to this commit whoever changed a rule was not asked for a reason: what had been written before the day came onto main in the hour after it. A copy whose `origin/main` is an old one has those commits before it, and they are not its own. */
const ASKED_SINCE = '2ab415d7c3807c98fd18b61b16802f79c352ffa5'

/** All that is not on main yet, each commit by itself. Without git, as in a ZIP, nobody is asked. */
function notOnMain(): { what: string, files: string[], message: string }[] {
  if (!isThere('rev-parse', 'HEAD')) return []
  const open = { what: 'Not committed yet', files: [...lines(git('diff', '--name-only', 'HEAD')), ...lines(git('ls-files', '--others', '--exclude-standard', '--full-name'))], message: '' }
  if (!isThere('rev-parse', '--verify', 'origin/main')) return [open]
  const commits = git('log', '--no-merges', '--name-only', '--format=%x00%h %s%x01%B%x01', 'origin/main..HEAD', ...(isThere('rev-parse', '--verify', `${ASKED_SINCE}^{commit}`) ? [`^${ASKED_SINCE}`] : [])).split('\0').slice(1)
  return [...commits.map(commit => {
    const [what, message, files] = commit.split('\x01') as [string, string, string]
    return { what, message, files: lines(files) }
  }), open]
}

/** No other error of this program is one of whoever commits. */
const REFUSED = 3

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [message] = process.argv.slice(2), say = (words: string): void => {
    console.error(words)
    process.exitCode = REFUSED
  }
  if (message === '--list') for (const name of readdirSync(join(root, 'src/engine')).filter(name => isRule(`src/engine/${name}`))) console.log(`${name}  ${inRust(name)}`)
  else if (message) {
    const words = refusal(lines(git('diff', '--cached', '--name-only')), readFileSync(message, 'utf8'))
    if (words !== '') say(words)
  } else for (const { what, files, message } of notOnMain()) {
    const words = refusal(files, message)
    if (words !== '') say(`${what}\n${words}`)
  }
}
