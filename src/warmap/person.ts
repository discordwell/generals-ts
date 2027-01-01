// What those who watch a match of many, and a stream of it, may know of each who plays: numbers that one understands at a glance. Whoever plays is told none of it.

/** What the host says of a player to whoever watches: `Row::words` in rust/warmap/src/lib.rs, in this order. */
const WORDS = ['isAlive', 'units', 'buildings', 'ready', 'value', 'earned', 'kills', 'losses', 'outAt', 'by', 'oil', 'markets', 'zones', 'hackers'] as const
export const ROW = WORDS.length
export interface Row {
  isAlive: boolean
  /** Who can fight, without dozers, workers and trucks */
  units: number
  /** Those without which one is out */
  buildings: number
  /** Superweapons that can be fired now */
  ready: number
  /** What his units have cost */
  value: number
  /** All money that has come in */
  earned: number
  /** Units and buildings of others that he has destroyed, and his own that are lost */
  kills: number
  losses: number
  /** The second in which he was out. Null: he lives, or nobody knows. */
  outAt: number | null
  /** Who has beaten him: a number in the engine. Null: nobody has, or nobody knows who. */
  by: number | null
  /** What brings money without supplies: buildings of the map, black markets, drop zones, hackers */
  sources: { oil: number; markets: number; zones: number; hackers: number }
}
export function rowOf(words: ArrayLike<number>): Row {
  const [isAlive, units, buildings, ready, value, earned, kills, losses, outAt, by, oil, markets, zones, hackers] = Array.from({ length: ROW }, (_, at) => words[at] ?? 0) as [number, number, number, number, number, number, number, number, number, number, number, number, number, number]
  return { isAlive: isAlive !== 0, units, buildings, ready, value, earned, kills, losses, outAt: outAt === 0 ? null : outAt - 1, by: by === 0 ? null : by - 1, sources: { oil, markets, zones, hackers } }
}

export interface Person extends Omit<Row, 'earned' | 'by'> {
  /** His second sign beside the colour: 1 to 64 */
  number: number
  /** 0xrrggbb */
  colour: number
  /** What he plays, as the game names it, or his name. */
  army: string
  /** Of how many others he has destroyed the most when they went */
  beaten: number
  /** Dollars in the last minute. -1: nobody has looked for so long yet. */
  income: number
  /** The number of whoever has beaten him */
  by: number | null
}

/** What a person is before anybody has counted, and for whoever plays and is told none of it */
export const UNTOLD = { ready: -1, value: -1, income: -1, kills: -1, losses: -1, outAt: null, by: null, sources: { oil: 0, markets: 0, zones: 0, hackers: 0 } } as const satisfies Partial<Person>

/** Who is ahead, by units and buildings. */
export const worthOf = ({ units, buildings, beaten }: Pick<Person, 'units' | 'buildings' | 'beaten'>): number => units + 2 * buildings + 10 * beaten

/** Those who live, whoever leads (story.ts) before the strongest, and then the others, the last of them to go first */
export const ranked = (persons: readonly Person[], leader: number | null): Person[] =>
  [...persons].sort((a, b) => Number(b.isAlive) - Number(a.isAlive) || Number(b.number === leader) - Number(a.number === leader) || (a.isAlive ? worthOf(b) - worthOf(a) : (b.outAt ?? 0) - (a.outAt ?? 0)) || a.number - b.number)

/** How much has come in during the last minute, out of how much has in all. */
export class Income {
  private readonly past = new Map<number, { at: number; earned: number }[]>()
  /** Call it about once in a second. -1 as long as nobody has looked for half a minute. */
  of(who: number, at: number, earned: number): number {
    let past = this.past.get(who)
    if (!past || (past.at(-1)?.at ?? 0) > at) this.past.set(who, (past = [])) // The match has gone back.
    past.push({ at, earned })
    while (past.length > 2 && past[1]!.at <= at - 60) past.shift()
    const [first] = past, took = at - first!.at
    return took < 30 ? -1 : Math.round((earned - first!.earned) * 60 / took)
  }
}

/** Who has beaten whom: whoever has destroyed the most of his of late, and not in the whole match. rust/warmap/src/lib.rs does the same. */
const KEEPS = 0.9847, LITTLE = 3
export class Harm {
  private readonly all = new Map<string, { all: number; late: number }>()
  private at = 0
  /** `all`: how much `who` has destroyed of `whom` since the beginning. A building counts five, a unit one. */
  count(who: number, whom: number, all: number): void {
    const key = `${who} ${whom}`, before = this.all.get(key)
    if (before) Object.assign(before, { all, late: before.late + all - before.all })
    else if (all > 0) this.all.set(key, { all, late: all })
  }
  /** Time passes: half of it is forgotten after 45 seconds. Before `count` */
  pass(at: number): void {
    const left = KEEPS ** Math.max(0, at - this.at)
    this.at = at
    for (const it of this.all.values()) it.late *= left
  }
  /** `others`: those of his enemies who still live */
  victorOver(whom: number, others: readonly number[]): number | null {
    let most = LITTLE, found: number | null = null
    for (const who of others) {
      const late = this.all.get(`${who} ${whom}`)?.late ?? 0
      if (late >= most && (found === null || late > most)) [most, found] = [late, who]
    }
    return found
  }
}
