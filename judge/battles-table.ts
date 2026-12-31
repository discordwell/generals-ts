/** The tables of judge/battles.ts: a short one at the top of README.md, a long one in docs/battles.md. */
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

interface Result { battle: number; group: string; map: number; sides: number[]; levels: string; last: number; same: number; parts?: { frame: number; cause: string }; stopped?: string }

const END = '<!-- to here -->'
const line = (...cells: (string | number)[]): string => `| ${cells.join(' | ')} |`
const percent = (part: number, whole: number): string => `${Math.floor(part / whole * 1000) / 10} %`

export function writeTables(all: Result[], groups: Record<string, string>, root: string, isGenerals: boolean): void {
  const call = `node judge/battles.ts <results>${isGenerals ? ' --generals' : ''} --table`, BEGIN = `<!-- ${call} writes from here -->`, page = isGenerals ? 'docs/battles-generals.md' : 'docs/battles.md'
  if (!all.length) throw new Error('there are no results')
  const whole = (r: Result): boolean => !r.parts && !r.stopped
  const sum = (rs: Result[], of: (r: Result) => number): number => rs.reduce((n, r) => n + of(r), 0)
  const row = (name: string, rs: Result[]): string => line(name, rs.length, rs.filter(whole).length, sum(rs, r => r.last).toLocaleString('en'), percent(sum(rs, r => Math.min(r.same, r.last)), sum(rs, r => r.last)))
  const short = [
    line('Battles', 'Number', 'The same to the end', 'Frames', 'Frames before a first difference'), line('---', '---:', '---:', '---:', '---:'),
    ...Object.entries(groups).flatMap(([group, name]) => { const rs = all.filter(r => r.group === group); return rs.length ? [row(name, rs)] : [] }),
    row('**All**', all),
    '', `[Each battle](${page}). The missions and challenges are held against the original in the same way: [each mission](${isGenerals ? 'docs/missions-generals.md' : 'docs/missions.md'}).`,
  ].join('\n')

  const readme = join(root, 'README.md')
  const text = readFileSync(readme, 'utf8')
  const from = text.indexOf(BEGIN), to = text.indexOf(END, from)
  if (from === -1 || to < from) throw new Error('README.md has lost the two marks between which the table stands')
  writeFileSync(readme, `${text.slice(0, from + BEGIN.length)}\n${short}\n${text.slice(to)}`)

  const causes = new Map<string, Result[]>()
  for (const r of all) if (r.parts) causes.set(r.parts.cause, [...causes.get(r.parts.cause) ?? [], r])
  const earliest = (rs: Result[]): Result => rs.reduce((a, b) => a.parts!.frame <= b.parts!.frame ? a : b)
  const STRENGTH: Record<string, string> = { E: 'easy', M: 'medium', H: 'hard' }
  writeFileSync(join(root, page), `# Battles against the original${isGenerals ? ': the first game' : ''}

Written by \`${call}\`. Computer players fight in the reference (\`tools/original\`) and in the port. The random numbers are compared in every frame, and in every
thirtieth the state of all objects, players, teams and scripts. A battle counts as the same up to the first frame in which one bit differs. \`node judge/battles.ts\` plays any of them again by its number.

Maps are numbered in the order of their names, sides in the order of the game's rules: 0 USA, 1 China, 2 GLA${isGenerals ? '' : ', 3 to 5 the generals of the USA, 6 to 8 those of China, 9 to 11 those of the GLA'}.
"The cause as one frame shows it" is the first random number or field that differs in the first frame that differs. What led to it can lie elsewhere.

## First differences

${causes.size ? [line('The cause as one frame shows it', 'Battles', 'Earliest', 'in battle'), line('---', '---:', '---:', '---:'),
  ...[...causes].sort((a, b) => b[1].length - a[1].length).map(([cause, rs]) => line(cause, rs.length, earliest(rs).parts!.frame, earliest(rs).battle))].join('\n') : 'None.'}

## All battles

${[line('Battle', 'Map', 'Sides', 'Strength', 'Frames', 'The same', 'First difference'), line('---:', '---:', '---', '---', '---:', '---:', '---'),
  ...all.map(r => line(r.battle, r.map, r.sides.join(' '), [...r.levels].map(l => STRENGTH[l]).join(' '), r.last, whole(r) ? 'all' : r.same, r.parts ? r.parts.cause : r.stopped ? r.stopped.split(':')[0]! : ''))].join('\n')}
`)
  console.log(short)
}

/** docs/missions.md and docs/missions-generals.md: every mission is a number, since its name belongs to the game. */
export function writeMissions(all: Result[], root: string, isGenerals: boolean): void {
  const STRENGTH: Record<string, string> = { E: 'easy', M: 'medium', H: 'hard' }
  const whole = (r: Result): boolean => !r.parts && !r.stopped, count = new Set(all.map(r => r.map)).size
  writeFileSync(join(root, isGenerals ? 'docs/missions-generals.md' : 'docs/missions.md'), `# Missions against the original${isGenerals ? ': the first game' : ''}

Written by \`node judge/battles.ts <results> --missions${isGenerals ? ' --generals' : ''} --table\`. The missions${isGenerals ? '' : ' and challenges'} of the game, and its other maps for one player, are played in the reference (\`tools/original\`) and in the port
with a camera that their scripts move and wait for. In the first round nobody plays; in the others somebody gives orders, whose choices follow from the number. Compared as in \`docs/battles.md\`, and
the place of the camera in every frame.

Campaigns are numbered as in the game's rules; - is a map that belongs to none. A mission that is lost ends before the frame to which it was to be played.

${all.filter(whole).length} of ${all.length} runs of ${count} missions are the same to the end.

${[line('Run', 'Campaign', 'Mission', 'Strength', 'Orders', 'Frames', 'The same', 'First difference'), line('---:', '---:', '---:', '---', '---', '---:', '---:', '---'),
  ...all.map(r => line(r.battle, r.sides[0] === -1 ? '-' : r.sides[0]! + 1, r.sides[1]!, STRENGTH[r.levels]!, r.battle === r.map ? 'none' : 'yes', r.last, whole(r) ? `all ${r.same}` : r.same,
    r.parts ? r.parts.cause : r.stopped ? r.stopped.split(':')[0]! : ''))].join('\n')}
`)
}
