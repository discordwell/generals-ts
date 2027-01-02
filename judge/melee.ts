/**
 * Computer players, everybody against everybody, until one is left: is that a good game? Who lives how long, who is after whom and how far away he is, from how many sides one is attacked, what money lies unused and what armies stand still, whose
 * superweapons strike whom. The Rust engine plays it without a screen (rust/melee), and here are the tables and the pictures.
 *
 *   node judge/melee.ts <folder of Zero Hour, with Generals in ZH_Generals> --map Meridian --count 8 --seeds 1-4 --to FOLDER [--levels MH] [--sides 2,3,4] [--minutes 60] [--threads 1] [--jobs 2] [-- teams=3]
 *   node judge/melee.ts --read FOLDER/meridian-8-1.jsonl,...                           only the tables of games that have been played
 *       --long             a line for each player at the end and every ten minutes
 *       --strongest 5      what the strongest five have at minutes 10, 20, 30 and 60, and all of them beside each other: units, buildings, money that lies there, bases, and what comes without supplies
 *       --ground FILE.png  pictures too, one for two minutes: node tools/maps.ts meridian --check --picture FOLDER makes the ground. A line goes from each attacker to his victim: thin to the one he has chosen, thick to those whom he hits
 *       --pairs            who of two with the same army and another level lives longer: of games with `--levels HM --sides 2,2,3,3,4,4`, where two that follow each other are such a pair
 *       --every 2          so many minutes from picture to picture
 *       --falls 20         how each level stands from minute to minute, and how the first twenty who fell did so, each half minute of it: what he had, who was after him with how much, who stood before his doors, and what fell by whose shot. Of games
 *                          that were played with `-- falls=yes`
 *       --maps FOLDER      other maps of ours than those of this repository, as `node tools/maps.ts --to` has made them
 *   node judge/melee.ts --same FOLDER,FOLDER        games that two builds have played with `-- sums=yes`: in which minute the first one parts from the second. What is meant for more than eight players leaves those of eight as they were, to the last bit. --but AISkirmishPlayer: what has got a new field
 *
 *   node judge/melee.ts <folder of Zero Hour> --starts --map Whitehorn --seeds 1-24 --minutes 12 --to FOLDER       who wins from where: hard computers, all of one side, the twelve sides in turn, places dealt out evenly. With --read only the table
 *
 * Sides are those of the rules, 2 to 13, or -1 for one by chance.
 */
import { execFile } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { parseArgs, promisify } from 'node:util'
import { type Picture, readPng, writePng } from './png.ts'

const own = process.argv.indexOf('--'), passed = own < 0 ? [] : process.argv.slice(own + 1)
const { values, positionals: [game] } = parseArgs({
  args: process.argv.slice(2, own < 0 ? undefined : own), allowPositionals: true, options: {
    map: { type: 'string', default: 'Meridian' }, count: { type: 'string', default: '8' }, seeds: { type: 'string', default: '1' }, to: { type: 'string', default: '.' }, levels: { type: 'string', default: 'MH' }, sides: { type: 'string', default: '-1' },
    minutes: { type: 'string', default: '60' }, threads: { type: 'string', default: '1' }, jobs: { type: 'string', default: '2' }, read: { type: 'string' }, same: { type: 'string' }, maps: { type: 'string' }, but: { type: 'string', default: '' }, long: { type: 'boolean', default: false }, strongest: { type: 'string' }, pairs: { type: 'boolean', default: false }, starts: { type: 'boolean', default: false }, ground: { type: 'string' }, falls: { type: 'string' }, every: { type: 'string', default: '2' },
  },
})

type Counts = Record<string, number>
interface Stand {
  player: number; enemy: number | null; far: number; nearer: number; money: number; earned: number; spent: number; supplies: number; power: [number, number]
  infantry: number; vehicles: number; aircraft: number; dozers: number; trucks: number; hackers: number; army: number; value: number; home: number; idle: number; inside: number; making: number; stillHome: number; stillAway: number
  buildings: number; factories: number; defences: number; centers: number; derricks: number; markets: number; zones: number; superweapons: number; unfinished: number; /** Dollars a minute without supplies, and how many of them no gun guards against planes */ earns: number; bare: number
  built: [number, number]; lost: [number, number]; hitBy: Counts; killedUnits: Counts; killedBuildings: Counts; /** How many, against whom (0: on the way home), and where */ armies: [number, number, number, number][]; things: number[]
}
interface Minute { what: 'minute'; frame: number; minute: number; took: number; players: Stand[] }
interface Who { player: number; side: string; level: number; place: number; x: number; y: number }
type Line =
  | { what: 'game'; steps: number; players: Who[] } | Minute
  | { what: 'out'; frame: number; player: number; left: number; by: Counts }
  | { what: 'enemy'; frame: number; player: number; is: number | null; was: number | null; for: number }
  | { what: 'superweapon'; frame: number; player: number; name: string }
  | { what: 'strike'; frame: number; player: number; name: string; on: number | null; waited: number }
  | { what: 'end'; frame: number; left: number[] }
  | { what: 'pulse'; frame: number; players: Pulse[] }
  | { what: 'sum'; frame: number; sums: Record<string, string> }
/** What rust/melee/src/falls.rs says every ten seconds of each: what stands at home and away, in money, who is after him, whose armies go against him with how much, and what has fallen: b building, g gun, w who works, p plane, s soldier */
interface Pulse {
  player: number; money: number; earned: number; home: number; away: number; guns: number; planes: number; works: number; buildings: number; danger: number; seen: number; hunters: number[]; against: [number, number][]; armies: [number, number, number][]
  fell: [kind: string, name: string, many: number, cost: number, who: number, weapon: string, atHome: 0 | 1][]
}
interface Game { name: string; steps: number; who: Map<number, Who>; lines: Line[]; minutes: Minute[] }

const only = <K extends Line['what']>({ lines }: Game, what: K): Extract<Line, { what: K }>[] => lines.filter((line): line is Extract<Line, { what: K }> => line.what === what)
function read(path: string): Game {
  const lines = readFileSync(path, 'utf8').split('\n').filter(Boolean).map(line => JSON.parse(line) as Line), first = lines[0]
  if (first?.what !== 'game') throw new Error(`${path} is no game`)
  return { name: basename(path, '.jsonl'), steps: first.steps, who: new Map(first.players.map(who => [who.player, who])), lines, minutes: lines.filter((line): line is Minute => line.what === 'minute') }
}
const sum = (all: number[]): number => all.reduce((a, b) => a + b, 0)
const middle = (all: number[]): number => all.length ? [...all].sort((a, b) => a - b)[all.length >> 1]! : 0
const share = (part: number, of: number): string => of ? `${Math.round(100 * part / of)}` : '-'
function table(rows: (string | number)[][]): string {
  const widths = rows[0]!.map((_, i) => Math.max(...rows.map(row => String(row[i]).length)))
  return rows.map(row => row.map((cell, i) => i ? String(cell).padStart(widths[i]!) : String(cell).padEnd(widths[i]!)).join('  ')).join('\n')
}

/** How many of those who live have been hit by others in this minute, and from how many sides the worst hit ones */
function sides(minute: Minute): { hit: number; most: number; average: number } {
  const counts = minute.players.map(({ hitBy }) => Object.values(hitBy).filter(seconds => seconds > 2).length), hit = counts.filter(Boolean)
  return { hit: hit.length, most: Math.max(0, ...counts), average: hit.length ? sum(hit) / hit.length : 0 }
}
/** How many are after the one whom most are after */
function most(minute: Minute): number {
  const after = new Map<number, number>()
  for (const { enemy } of minute.players) if (enemy !== null) after.set(enemy, (after.get(enemy) ?? 0) + 1)
  return Math.max(0, ...after.values())
}
const named = (game: Game, player: number | null): string => player === null ? 'nobody' : `${player} ${game.who.get(player)!.side}`
const minutesOf = (game: Game, frame: number): number => frame / game.steps / 60

function tell(game: Game): void {
  console.log(`\n== ${game.name}: ${[...game.who.values()].map(({ player, side, level }) => `${player} ${side}${'EMH'[level] ?? level}`).join(', ')}`)
  const rows: (string | number)[][] = [['min', 'alive', 'army', 'inside%', 'home%', 'idle%', 'still home%', 'still away%', 'armies', 'largest', 'buildings', 'money middle', 'most', 'poor', 'rich', 'earned/min', 'supplies', 'far', 'nearer', 'most after one', 'hit', 'sides', 'most sides', 'strikes', 's/min']]
  let before: Minute | undefined
  for (const minute of game.minutes) {
    const of = (what: (stand: Stand) => number): number[] => minute.players.map(what), army = sum(of(it => it.army)), { hit, most: worst, average } = sides(minute)
    const earned = before ? sum(minute.players.map(it => it.earned - (before!.players.find(({ player }) => player === it.player)?.earned ?? 0))) : 0
    const struck = only(game, 'strike').filter(({ frame }) => frame <= minute.frame && frame > minute.frame - 60 * game.steps).length
    if (minute.minute <= 10 || Math.round(minute.minute) % 5 === 0 || minute === game.minutes.at(-1)) {
      rows.push([minute.minute.toFixed(0), minute.players.length, army, share(sum(of(it => it.inside)), army), share(sum(of(it => it.home)), army), share(sum(of(it => it.idle)), army), share(sum(of(it => it.stillHome)), army), share(sum(of(it => it.stillAway)), army), sum(of(it => it.armies.length)), Math.max(0, ...minute.players.flatMap(it => it.armies.map(([many]) => many))), sum(of(it => it.buildings)),
        middle(of(it => it.money)), Math.max(...of(it => it.money)), of(it => it.money).filter(money => money < 500).length, of(it => it.money).filter(money => money > 10000).length, earned, sum(of(it => it.supplies)),
        middle(of(it => it.far)).toFixed(0), middle(of(it => it.nearer)), most(minute), hit, average.toFixed(1), worst, struck, minute.took.toFixed(1)])
    }
    before = minute
  }
  console.log(table(rows))
  for (const { frame, player, left, by } of only(game, 'out')) console.log(`${minutesOf(game, frame).toFixed(1)} min: ${named(game, player)} is out, hit by ${Object.entries(by).sort(([, a], [, b]) => b - a).map(([who, seconds]) => `${named(game, Number(who))} (${seconds} s)`).join(', ') || 'nobody'}. ${left} left`)
  const weapons = only(game, 'superweapon'), strikes = only(game, 'strike')
  console.log(`superweapons: ${weapons.length} by ${new Set(weapons.map(it => it.player)).size} players, the first after ${weapons[0] ? minutesOf(game, weapons[0].frame).toFixed(1) : '-'} min; ${strikes.length} strikes on ${new Set(strikes.map(it => it.on)).size} players, ready and not fired for ${middle(strikes.map(it => it.waited))} s in the middle, ${Math.max(0, ...strikes.map(it => it.waited))} s at most`)
  const changes = only(game, 'enemy')
  console.log(`enemies: chosen ${changes.length} times, ${(changes.length / game.who.size).toFixed(1)} times each; kept for ${middle(changes.filter(it => it.was !== null).map(it => it.for / 60)).toFixed(1)} min in the middle`)
  if (values.long) for (const minute of game.minutes.filter(({ minute }) => Math.round(minute) % 10 === 0 || minute === game.minutes.at(-1)!.minute)) console.log(`-- ${minute.minute.toFixed(1)} min\n${each(game, minute)}`)
}
function each(game: Game, { players }: Minute): string {
  const said = (counts: Counts): string => Object.entries(counts).sort(([, a], [, b]) => b - a).slice(0, 4).map(([who, n]) => `${who}:${n}`).join(' ')
  return table([['player', 'after', 'far', 'nearer', 'money', 'earned', 'supplies', 'power', 'inf/veh/air', 'doz/tru/hack', 'home', 'inside', 'making', 'idle', 'still h/a', 'armies', 'bldg', 'fac', 'def', 'cen/der/mar/zon', 'super', 'built', 'lost', 'hit by (s)'], ...players.map(it => [
    `${named(game, it.player)}${'EMH'[game.who.get(it.player)!.level] ?? ''}`, it.enemy ?? '-', it.far, it.nearer, it.money, it.earned, it.supplies, it.power.join('/'), `${it.infantry}/${it.vehicles}/${it.aircraft}`, `${it.dozers}/${it.trucks}/${it.hackers}`,
    it.home, it.inside, it.making, it.idle, `${it.stillHome}/${it.stillAway}`, it.armies.map(([many, whom]) => `${many}>${whom || 'home'}`).join(' '), `${it.buildings}${it.unfinished ? `(${it.unfinished})` : ''}`, it.factories, it.defences, `${it.centers}/${it.derricks}/${it.markets}/${it.zones}`, it.superweapons, it.built.join('/'), it.lost.join('/'), said(it.hitBy)])])
}
/** Where he has five buildings and more, each within 400 of the next one. */
function basesOf({ things }: Stand): number {
  const left = Array.from({ length: things.length / 3 }, (_, i) => things.slice(3 * i, 3 * i + 3)).filter(([isBuilding]) => isBuilding)
  let bases = 0
  for (let first = left.pop(); first; first = left.pop()) {
    const base = [first]
    for (const [, x, y] of base) for (let i = left.length - 1; i >= 0; i--) if (Math.hypot(left[i]![1]! - x!, left[i]![2]! - y!) < 400) base.push(...left.splice(i, 1))
    if (base.length >= 5) bases++
  }
  return bases
}
/** Those whose armies have cost the most, and whether their money and their bases grow with them */
function strongest(games: Game[], most: number): void {
  const head = ['units', 'their worth', 'of 100 at home', 'buildings', 'factories', 'superweapons', 'bases', 'supply centers', 'idle money', 'earned a minute', 'of it without supplies']
  const all: (string | number)[][] = [['minute', 'of', 'alive', ...head]], numbers = (game: Game, minute: Minute, it: Stand): number[] => {
    const before = game.minutes.find(({ frame }) => frame === minute.frame - 300 * game.steps)?.players.find(({ player }) => player === it.player)?.earned ?? 0
    return [it.infantry + it.vehicles + it.aircraft, it.value, Math.round(100 * it.home / Math.max(1, it.army)), it.buildings, it.factories, it.superweapons, basesOf(it), it.centers, it.money, Math.round((it.earned - before) / 5), it.earns]
  }
  for (const at of [10, 20, 30, 60]) {
    const found = games.flatMap(game => game.minutes.filter(it => Math.round(it.minute) === at).map(minute => ({ game, minute, rows: [...minute.players].sort((a, b) => b.value - a.value).map(it => ({ it, row: numbers(game, minute, it) })) })))
    for (const { game, minute, rows } of found) console.log(`\n${game.name}, minute ${at}, ${minute.players.length} alive\n${table([['player', ...head], ...rows.slice(0, most).map(({ it, row }) => [`${named(game, it.player)}${'EMHB'[game.who.get(it.player)!.level] ?? ''}`, ...row])])}`)
    const mean = (name: string, pick: (rows: (typeof found)[number]['rows']) => (typeof found)[number]['rows']): void => {
      const own = found.flatMap(({ rows }) => pick(rows)).map(({ row }) => row)
      if (own.length) all.push([at, name, (sum(found.map(({ rows }) => rows.length)) / found.length).toFixed(0), ...head.map((_, i) => middle(own.map(row => row[i]!)))])
    }
    mean(`the strongest ${most}`, rows => rows.slice(0, most))
    mean('all others', rows => rows.slice(most))
  }
  console.log(`\n== ${games.length} games, each number the one in the middle\n${table(all)}`)
}
/** Each army is there twice in a game, once for each level: who of the two lived longer, or has more when it is over. What one game says of its pairs hangs together, so the doubt is that of the games among each other. */
function pairs(games: Game[]): void {
  const won = new Map<string, { armies: Map<string, [number, number]>; shares: number[]; left: [number, number] }>()
  for (const game of games) {
    const all = [...game.who.values()], out = new Map(only(game, 'out').map(it => [it.player, it.frame])), last = new Map(game.minutes.at(-1)!.players.map(it => [it.player, it.value + it.earned])), points = new Map<string, [number, number]>()
    for (let i = 0; i + 1 < all.length; i += 2) {
      const two = [all[i]!, all[i + 1]!].sort((a, b) => b.level - a.level) as [Who, Who]
      if (two[0].side !== two[1].side || two[0].level === two[1].level) continue
      const key = two.map(({ level }) => 'EMHB'[level]).join(' : '), [ends, has] = [out, last].map(from => two.map(({ player }) => from.get(player) ?? (from === out ? Infinity : 0))) as [[number, number], [number, number]]
      const first = ends[0] === ends[1] ? Number(has[0] > has[1]) : Number(ends[0] > ends[1]), to = won.get(key) ?? won.set(key, { armies: new Map(), shares: [], left: [0, 0] }).get(key)!
      for (const [name, from] of [[two[0].side, to.armies], [key, points]] as const) { const sofar = from.get(name) ?? [0, 0]; from.set(name, [sofar[0] + first, sofar[1] + 1 - first]) }
      ends.forEach((end, i) => { if (end === Infinity) to.left[i]!++ })
    }
    for (const [key, [a, b]] of points) won.get(key)!.shares.push(100 * a / (a + b))
  }
  for (const [key, { armies, shares, left }] of won) {
    const all = [...armies.values()], [a, b] = [0, 1].map(i => sum(all.map(it => it[i]!))) as [number, number], mean = sum(shares) / shares.length, off = Math.sqrt(sum(shares.map(it => (it - mean) ** 2)) / Math.max(1, shares.length - 1) / shares.length)
    console.log(`\n== ${key}, ${shares.length} games: of ${a + b} pairs ${a} : ${b} lived longer, ${mean.toFixed(0)} of 100, +- ${off.toFixed(1)}. Alive at the end ${left.join(' : ')}\n${table([['army', key], ...[...armies].sort(([a], [b]) => (a < b ? -1 : 1)).map(([side, points]) => [side, points.join(' : ')])])}`)
  }
}
/** All games beside each other: what the order asks of a large game */
function compare(games: Game[]): void {
  const alive = (game: Game, minute: number): number | string => {
    const line = game.minutes.find(it => Math.round(it.minute) === minute)
    return line ? line.players.length : game.minutes.at(-1)!.minute < minute ? game.minutes.at(-1)!.players.length : '-'
  }
  console.log(`\n${table([['game', 'players', '10 min', '20', '30', '40', '50', '60', 'over after', 'left', 'money unused, middle', 'strikes', 's'], ...games.map(game => {
    const last = game.minutes.at(-1)!, left = only(game, 'end')[0]?.left ?? last.players.map(it => it.player)
    return [game.name, game.who.size, ...[10, 20, 30, 40, 50, 60].map(minute => alive(game, minute)), left.length < 2 ? last.minute.toFixed(1) : '-', left.map(player => named(game, player)).slice(0, 3).join(', ') + (left.length > 3 ? ' ...' : ''),
      middle(game.minutes.flatMap(({ players }) => players.map(it => it.money))), only(game, 'strike').length, sum(game.minutes.map(it => it.took)).toFixed(0)]
  })])}`)
}

/** Is every place of a map worth the same? What its player has earned after ten minutes, or at the end of a shorter game, against the mean of all, says more than who is ahead at the end. */
function starts(games: Game[]): void {
  const places = [...new Set(games.flatMap(({ who }) => [...who.values()].map(it => it.place)))].sort((a, b) => a - b), mean = (all: number[]): number => sum(all) / Math.max(1, all.length)
  const rows = new Map(places.map(place => [place, { wins: 0, order: [] as number[], earned: [] as number[], centers: [] as number[], derricks: [] as number[], hunters: [] as number[] }]))
  for (const game of games) {
    const last = game.minutes.at(-1)!, ten = game.minutes.find(it => Math.round(it.minute) === 10) ?? last, out = new Map(only(game, 'out').map(it => [it.player, it.frame])), usual = mean(ten.players.map(it => it.earned))
    const has = new Map(last.players.map(it => [it.player, it.value + it.earned])), row = (player: number): NonNullable<ReturnType<typeof rows.get>> => rows.get(game.who.get(player)!.place)!
    ;[...game.who.keys()].sort((a, b) => (out.get(b) ?? Infinity) - (out.get(a) ?? Infinity) || (has.get(b) ?? 0) - (has.get(a) ?? 0)).forEach((player, i) => { row(player).order.push(i + 1); if (i === 0) row(player).wins++ })
    for (const it of ten.players) {
      const to = row(it.player)
      to.earned.push(100 * it.earned / usual - 100)
      to.centers.push(it.centers)
      to.derricks.push(it.derricks)
      to.hunters.push(ten.players.filter(({ enemy }) => enemy === it.player).length)
    }
  }
  const error = (all: number[]): number => Math.sqrt(sum(all.map(it => (it - mean(all)) ** 2)) / Math.max(1, all.length - 1) / Math.max(1, all.length))
  console.log(`\n== who wins from where, ${games.length} games\n${table([['start', 'wins', 'place', 'earned, % off the mean', '+-', 'supply centers', 'derricks', 'hunted by'], ...[...rows].map(([place, it]) =>
    [place, it.wins, mean(it.order).toFixed(1), mean(it.earned).toFixed(1), error(it.earned).toFixed(1), mean(it.centers).toFixed(1), mean(it.derricks).toFixed(1), mean(it.hunters).toFixed(1)])])}`)
  // How much of that is the starts' own: what the means differ more than the matches of one start let expect, and each mean drawn to the middle by as much as is chance (Morris, Parametric empirical Bayes)
  const all = [...rows.values()].map(it => it.earned), count = sum(all.map(it => it.length)), each = count / all.length, chance = sum(all.map(it => error(it) ** 2 * it.length * (it.length - 1))) / (count - all.length)
  const between = Math.max(0, sum(all.map(it => it.length * mean(it) ** 2)) / (all.length - 1) - chance) / each, own = all.map(it => mean(it) * between / (between + chance / it.length))
  console.log(`without chance: starts differ by ${Math.sqrt(between).toFixed(1)} % (one standard deviation), the poorest is at ${Math.min(...own).toFixed(1)} %, the richest at ${Math.max(...own).toFixed(1)} %`)
}

/** The land of each level: of the squares of 400 by 400 in which somebody has a building, those in which it has more of them than anybody else */
function landOf(game: Game, at: number): Map<number, number> {
  const minute = game.minutes.find(({ frame }) => frame === at), squares = new Map<string, Map<number, number>>(), land = new Map<number, number>()
  for (const { player, things } of minute?.players ?? []) for (let i = 0; i < things.length; i += 3) if (things[i]) {
    const key = `${Math.floor(things[i + 1]! / 400)} ${Math.floor(things[i + 2]! / 400)}`, square = squares.get(key) ?? new Map<number, number>()
    squares.set(key, square.set(player, (square.get(player) ?? 0) + 1))
  }
  for (const square of squares.values()) {
    const level = game.who.get([...square].sort((a, b) => b[1] - a[1])[0]![0])!.level
    land.set(level, (land.get(level) ?? 0) + 1)
  }
  return land
}
/** How each level stands beside the others in the same wars */
function levels(games: Game[]): void {
  const rows: (string | number)[][] = [['min', 'level', 'alive of 100', 'of the land', 'of all buildings', 'of all that is earned', 'soldiers at home', 'away', 'guns', 'buildings', 'before its doors', 'hunted by', 'armies against it']]
  for (const minute of [1, 2, 3, 4, 6, 8, 10, 15, 20, 30, 40, 50, 60]) {
    const all = games.flatMap(game => only(game, 'pulse').filter(({ frame }) => frame === minute * 60 * game.steps).map(({ players }) => ({ game, players }))), has = (of: (it: Pulse) => number): number => sum(all.flatMap(({ players }) => players.map(of)))
    for (const level of [3, 2, 1, 0]) {
      const begun = sum(all.map(({ game }) => [...game.who.values()].filter(who => who.level === level).length)), own = all.flatMap(({ game, players }) => players.filter(({ player }) => game.who.get(player)!.level === level))
      const mean = (of: (it: Pulse) => number): string => (sum(own.map(of)) / own.length).toFixed(0)
      const land = all.map(({ game }) => landOf(game, minute * 60 * game.steps)), squares = (of: (it: Map<number, number>) => number[]): number => sum(land.flatMap(of))
      if (begun) rows.push([minute, 'EMHB'[level]!, share(own.length, begun), share(squares(it => [it.get(level) ?? 0]), squares(it => [...it.values()])), share(sum(own.map(it => it.buildings)), has(it => it.buildings)), share(sum(own.map(it => it.earned)), has(it => it.earned)), ...own.length ? [mean(it => it.home), mean(it => it.away), mean(it => it.guns),
        mean(it => it.buildings), mean(it => it.danger), (sum(own.map(it => it.hunters.length)) / own.length).toFixed(1), mean(it => sum(it.against.map(([, worth]) => worth)))] : Array<string>(7).fill('-')])
    }
  }
  console.log(`\n== how the levels stand, ${games.length} games\n${table(rows)}`)
}
/** How each of the first who fell did so */
function falls(game: Game, left: number): number {
  const pulses = only(game, 'pulse'), level = (player: number): string => 'EMHB'[game.who.get(player)?.level ?? 9] ?? ''
  for (const { frame, player, by } of only(game, 'out').slice(0, left)) {
    left--
    console.log(`\n${game.name}: ${named(game, player)}${level(player)} fell after ${minutesOf(game, frame).toFixed(1)} min, hit at the end by ${Object.keys(by).map(who => `${named(game, Number(who))}${level(Number(who))}`).join(', ')}`)
    const mine = pulses.flatMap(({ frame, players }) => players.filter(it => it.player === player).map(it => ({ frame, ...it })))
    const rows: (string | number)[][] = [['min', 'money', 'earned', 'home', 'away', 'guns', 'planes', 'work', 'buildings', 'before its doors', 'against it', 'fell', 'by']]
    for (let i = 2; i < mine.length; i += 3) {
      const it = mine[i]!, fell = new Map<string, number>(), from = new Map<number, number>()
      for (const { fell: all } of mine.slice(i - 2, i + 1)) for (const [kind, , , cost, who, , atHome] of all) {
        fell.set(kind + (atHome ? '' : ' away'), (fell.get(kind + (atHome ? '' : ' away')) ?? 0) + cost)
        from.set(who, (from.get(who) ?? 0) + cost)
      }
      rows.push([minutesOf(game, it.frame).toFixed(1), it.money, it.earned, it.home, it.away, it.guns, it.planes, it.works, it.buildings, it.danger, it.against.map(([who, worth]) => `${who}${level(who)}:${worth}`).join(' ') || '-', [...fell].map(([kind, cost]) => `${kind}:${cost}`).join(' ') || '-',
        [...from].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([who, cost]) => `${who || 'nobody'}${level(who)}:${cost}`).join(' ') || '-'])
    }
    console.log(table(rows))
  }
  return left
}

// ---- pictures

type Colour = [number, number, number]
/** Steps of the golden angle, in three kinds of light: neighbours in number are far apart in colour. */
function colourOf(player: number): Colour {
  const hue = (player * 137.508) % 360 / 60, [light, strong] = ([[1, 1], [1, 0.5], [0.72, 1]] as const)[player % 3]!
  return [5, 3, 1].map(n => Math.round(255 * light * (1 - strong * Math.max(0, Math.min((n + hue) % 6, 4 - (n + hue) % 6, 1))))) as Colour
}
function pictures(game: Game, ground: string): void {
  const from = readPng(readFileSync(ground)), size = from.width, xs = [...game.who.values()].map(it => it.x)
  // The maps of this repository are square, and their bases lie as far from one edge as from the other.
  const width = Math.min(...xs) + Math.max(...xs), scale = width / size
  const at = (x: number, y: number): [number, number] => [Math.round(x / scale), size - 1 - Math.round(y / scale)]
  for (const minute of game.minutes.filter(it => Math.round(it.minute) % Number(values.every) === 0 || it === game.minutes.at(-1))) {
    const to: Picture = { width: size, height: size, rgb: from.rgb.map(part => part * 0.5) }
    const box = (x: number, y: number, half: number, colour: Colour): void => {
      for (let j = Math.max(0, y - half); j <= Math.min(size - 1, y + half); j++) for (let i = Math.max(0, x - half); i <= Math.min(size - 1, x + half); i++) to.rgb.set(colour, (j * size + i) * 3)
    }
    const line = ([x, y]: [number, number], [u, v]: [number, number], half: number, colour: Colour): void => {
      const steps = Math.max(1, Math.hypot(u - x, v - y))
      for (let i = 0; i <= steps; i++) box(Math.round(x + (u - x) * i / steps), Math.round(y + (v - y) * i / steps), i > steps * 0.85 ? half + 1 : half, colour)
    }
    const base = (player: number): [number, number] => at(game.who.get(player)!.x, game.who.get(player)!.y)
    for (const { player, enemy } of minute.players) if (enemy !== null) line(base(player), base(enemy), 0, colourOf(player))
    for (const { player, hitBy } of minute.players) for (const [who, seconds] of Object.entries(hitBy)) if (seconds > 5) line(base(Number(who)), base(player), 2, colourOf(Number(who)))
    for (const { player, things } of minute.players) for (let i = 0; i < things.length; i += 3) {
      const [x, y] = at(things[i + 1]!, things[i + 2]!)
      box(x, y, things[i] ? 3 : 1, things[i] ? [0, 0, 0] : colourOf(player))
      if (things[i]) box(x, y, 2, colourOf(player))
    }
    for (const player of game.who.keys()) if (!minute.players.some(it => it.player === player)) { const [x, y] = base(player); line([x - 6, y - 6], [x + 6, y + 6], 1, [0, 0, 0]); line([x - 6, y + 6], [x + 6, y - 6], 1, [0, 0, 0]) }
    writeFileSync(join(values.to, `${game.name}-${minute.minute.toFixed(0).padStart(2, '0')}.png`), writePng(to))
  }
}

async function play(): Promise<string[]> {
  if (!game) throw new Error('usage: node judge/melee.ts <folder of Zero Hour> --map Meridian --count 8 --seeds 1-4 --to FOLDER | --read FILE,FILE')
  mkdirSync(values.to, { recursive: true })
  const root = resolve(import.meta.dirname, '..'), [from, to = from] = values.seeds.split('-').map(Number) as [number, number?], waiting = Array.from({ length: to! - from + 1 }, (_, i) => from + i), done: string[] = []
  const env = { ...process.env, ZEROHOUR: resolve(game), GENERALS: join(resolve(game), 'ZH_Generals') }
  await Promise.all(Array.from({ length: Number(values.jobs) }, async () => {
    for (let seed = waiting.shift(); seed !== undefined; seed = waiting.shift()) {
      const out = join(values.to, `${values.map.toLowerCase().replaceAll(' ', '-')}-${values.count}-${seed}.jsonl`)
      const words = ['run', 'melee', out, `map=${values.map}`, `count=${values.count}`, `levels=${values.starts ? 'H' : values.levels}`, `sides=${values.starts ? 2 + seed % 12 : values.sides}`, `seed=${seed}`, ...values.starts ? ['deal=yes'] : [], `minutes=${values.minutes}`, `threads=${values.threads}`, `maps=${values.maps ? resolve(values.maps) : join(root, 'maps')}`, ...passed]
      try {
        const { stdout } = await promisify(execFile)(join(root, 'rust/x'), words, { env, maxBuffer: 1 << 26 })
        console.log(`${seed}: ${stdout.trim().replaceAll('\n', '. ')}`)
      } catch (error) {
        const text = ((error as { stderr?: string }).stderr ?? String(error)).split('\n'), at = text.findIndex(line => line.includes('panicked at'))
        console.log(`${seed} STOPPED: ${text.slice(Math.max(0, at), Math.max(0, at) + 3).join(' ').slice(0, 600)}`)
      }
      if (existsSync(out)) done.push(out)
    }
  }))
  return done
}

/** The sums of both, minute by minute and class by class */
function same([one, other]: string[], but: string[]): void {
  const names = readdirSync(one!).filter(name => name.endsWith('.jsonl')), apart = new Set<string>()
  for (const name of names) {
    const sums = (folder: string): { frame: number; sums: Record<string, string> }[] => only(read(join(folder, name)), 'sum'), a = sums(one!), b = sums(other!)
    const differ = (i: number): string[] => [...new Set([...Object.keys(a[i]!.sums), ...Object.keys(b[i]?.sums ?? {})])].filter(part => !but.includes(part) && a[i]!.sums[part] !== b[i]?.sums[part]), at = a.findIndex((_, i) => differ(i).length)
    if (!a.length || a.length !== b.length || at >= 0) apart.add(name)
    console.log(`${name}: ${!a.length ? 'has no sums' : at >= 0 ? `PARTS between frame ${at ? a[at - 1]!.frame : 0} and ${a[at]!.frame}: ${differ(at).join(', ')}` : a.length !== b.length ? `${a.length} minutes and ${b.length}` : `the same in all ${a.length} minutes`}`)
  }
  process.exit(apart.size || !names.length ? 1 : 0)
}
if (values.same) same(values.same.split(','), values.but.split(','))

const games = (values.read ? values.read.split(',') : await play()).map(read).filter(({ minutes }) => minutes.length)
for (const one of games) {
  if (!values.starts) tell(one)
  if (values.ground) pictures(one, values.ground)
}
if (values.falls) { levels(games); games.reduce((left, game) => falls(game, left), Number(values.falls)) }
if (values.pairs) pairs(games)
if (values.strongest) strongest(games, Number(values.strongest))
if (values.starts) starts(games)
else if (games.length) compare(games)
