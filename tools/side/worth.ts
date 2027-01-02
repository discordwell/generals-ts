// What a machine is worth that somebody has just rented, in less than a minute: what it is, how quick its processors are beside those on which the evenings were tried, how much of them is taken away from it, and its line. docs/evening.md

import { on } from './there.ts'

/** A battle that is as much for the rules as the fullest minutes of a match of sixty-four: `host curve` in rust/host. */
const BATTLE = 'people=0 computers=64 level=H seed=7 totals=10000 second=10 lasts=3 rounds=1'
/** So many milliseconds a step of it takes one thread of a processor with 4.3 GHz of which nothing is taken away (1 January 2027). */
const OURS = 53
/** A match makes sixty steps a second, or thirty when those fill more than it has, and they take the rules so much less: TWICE in rust/host/src/rate.rs. */
const STEPS = 60, TWICE = 1.7
/** Percent of each second that the rules and the reading of the engine may fill with thirty steps. Where they fill all of it the clock falls behind. */
const FULL = 90
/** Percent of its processors that may be taken away: all threads of a step wait for the one whose processor is gone. */
const TAKEN = 2
/** For the rules, and the letters beside them. */
const PROCESSORS = 8
/** Megabits a second: the letters for sixty-four players are some 13. */
const LINE = 50
const SECONDS = 10, MEGABYTES = 24
/** Something large that lies near every firm, for the line. */
const LARGE = `https://nodejs.org/dist/${process.version}/node-${process.version}-linux-x64.tar.gz`

export interface Worth {
  kind: string
  /** GHz. */
  clock: number
  processors: number
  /** Gigabytes, and of the cache that several processors share megabytes. */
  memory: number
  cache: number
  system: string
  /** Percent of its processors, while all of them work. */
  taken: number
  /** Megabits a second: from a large server to it, and from it to us, whose own line may not bear more. */
  line: [gets: number, gives: number]
  /** Milliseconds of a step of the battle on one thread, and on all. `reads`: of each second, to read the engine for the letters. Null: nobody has tried it. */
  battle: { one: number; all: number; reads: number } | null
}

/** What it says of itself, and the first line of /proc/stat before and behind some seconds in which all its processors work. */
const LOOK = `of() { echo "$(sed -n "s/^$1[^:]*: *//p" /proc/cpuinfo | sort -rn | head -1)"; }
before=$(head -1 /proc/stat)
for i in $(seq $(nproc)); do timeout ${SECONDS} bash -c 'while :; do :; done' & done
sleep ${SECONDS - 1}
echo "$before$(head -1 /proc/stat)"
of 'model name'
of 'cpu MHz'
nproc
awk '/^MemTotal/ { print $2 }' /proc/meminfo
cat /sys/devices/system/cpu/cpu0/cache/index3/size 2> /dev/null || echo 0
(. /etc/os-release; echo "$PRETTY_NAME")
wait; true`
/** Of two such lines: what somebody else has had in between, in percent of all. */
export function takenBetween(lines: string): number {
  const [before = [], after = []] = lines.split('cpu').slice(1).map(text => text.trim().split(/\s+/).slice(0, 8).map(Number)), all = after.map((value, i) => value - before[i]!)
  return (all[7] ?? 0) * 100 / Math.max(1, all.reduce((sum, value) => sum + value, 0))
}
/** Of the rows that `host curve` prints, those with one thread and with the most: threads, milliseconds a step, the middle one, of 99 in 100, the longest, and of a second for reading. */
export function battleIn(said: string): Worth['battle'] {
  const rows = said.split('\n').map(line => line.trim().split(/\s+/)).filter(words => words.length > 8 && words.slice(0, 6).every(word => /^[\d.]+$/.test(word))).map(words => words.map(Number)).toSorted(([a], [b]) => a! - b!)
  const one = rows[0], all = rows.at(-1)
  return one?.[0] === 1 && all ? { one: one[1]!, all: all[1]!, reads: all[5]! } : null
}

/** `place`: a folder there with what `tools/machine.ts pack` has made. Without it nobody knows how quick it is. Nothing else may run there, and it has curl (needs.ts). */
export async function worthOf(name: string, place = ''): Promise<Worth> {
  const [stats = '', kind = '', clock = '', processors = '', memory = '', cache = '', system = ''] = (await on(name, LOOK, { seconds: SECONDS + 30 })).split('\n')
  const lasts = async (script: string): Promise<number> => {
    const began = performance.now()
    await on(name, script, { seconds: 120 })
    return (performance.now() - began) / 1000
  }
  const gets = Number(await on(name, `curl -s -m 30 -o /dev/null -w '%{speed_download}' ${LARGE} || true`, { seconds: 40 })) * 8 / 1e6
  const nothing = await lasts('true'), gives = MEGABYTES * 8 / Math.max(0.01, await lasts(`head -c ${MEGABYTES}000000 /dev/zero`) - nothing)
  const battle = place ? battleIn(await on(name, `cd ${place} && ZEROHOUR=$PWD/game GENERALS= MODS=yes ./host curve ${BATTLE} on=1,$(nproc)`, { seconds: 300 })) : null
  return { kind, clock: Number(clock) / 1000, processors: Number(processors), memory: Number(memory) / 1e6, cache: parseInt(cache) / 1024, system, taken: takenBetween(stats), line: [Math.round(gets), Math.round(gives)], battle }
}

/** Percent of each second that the fullest minutes take, with sixty steps or with thirty. */
const fills = ({ all, reads }: NonNullable<Worth['battle']>, isHalf = false): number => (all * STEPS / (isHalf ? TWICE : 1) + reads) / 10
/** Why it cannot play a match of sixty-four for all, a sentence for each. None: it can. */
export function against({ processors, taken, line, battle }: Worth): string[] {
  return [
    ...(processors < PROCESSORS ? [`it has ${processors} processors, and ${PROCESSORS} are needed`] : []),
    ...(taken > TAKEN ? [`${taken.toFixed(1)} % of its processors are taken away from it when all of them work, and ${TAKEN} may be: rent one whose processors are its own`] : []),
    ...(battle && fills(battle, true) > FULL ? [`the fullest minutes would take ${fills(battle, true).toFixed(0)} % of its time with thirty steps a second, and ${FULL} may be`] : []),
    ...(line[0] < LINE ? [`its line bears ${line[0]} Mbit/s, and ${LINE} are needed`] : []),
  ]
}
export function textOf(name: string, worth: Worth): string {
  const { kind, clock, processors, memory, cache, system, taken, line: [gets, gives], battle } = worth, reasons = against(worth)
  return [
    `${name}: ${kind || 'a processor that does not say its name'}, ${processors}${clock > 0 ? ` at ${clock.toFixed(1)} GHz` : ''}, ${cache} MB cache; ${memory.toFixed(0)} GB; ${system}`,
    `  ${taken.toFixed(1)} % of its processors are taken away from it when all of them work. Its line bears ${gets} Mbit/s, and ${gives} at least from it to here`,
    ...(battle ? [`  One thread is ${(OURS / battle.one).toFixed(2)} times as quick as one of ours with 4.3 GHz. The fullest minutes of a match of sixty-four take ${fills(battle).toFixed(0)} % of its time with sixty steps a second, and ${fills(battle, true).toFixed(0)} with thirty`,
      reasons.length === 0 ? '  YES, it can be the one that plays' : `  NO, it cannot be the one that plays: ${reasons.join('; ')}`] : []),
  ].join('\n')
}
