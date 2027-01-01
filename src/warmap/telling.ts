// A war as it comes second by second (track.ts), made into what one reads of it: who has what, where the most fight, and the line that says what goes on.

import { Director, type Fight, type Stands, steady } from '../rust/match/director.ts'
import { Income, type Person } from './person.ts'
import { type Line, Story } from './story.ts'
import { type Army, type Head, over, type Second, wordsOf } from './track.ts'

const FIGHTS = 3
export interface Told {
  /** Second of the match */
  at: number
  persons: Person[]
  fights: readonly Fight[]
  line: Line
}

export class Telling {
  private readonly head: Head
  private readonly byPlayer: ReadonlyMap<number, Army>
  private readonly director: Director
  private readonly story: Story
  private readonly income = new Income()
  private fights: readonly Fight[] = []
  private readonly names = new Map<number, string>()

  constructor(head: Head) {
    this.head = head
    this.byPlayer = new Map(head.players.map(it => [it.player, it]))
    // Only for where the most fight: nobody looks through its camera.
    this.director = new Director(head.width, head.height, { near: 1, low: 1, usual: 1, high: 1 }, () => null, { x: 0, y: 0 }, 0)
    this.story = new Story(head.places)
  }
  /** Somebody is called so from now on. A computer is called after its army. */
  call(number: number, name: string): void { this.names.set(number, name) }
  private numberOf(player: number): number { return this.byPlayer.get(player)?.number ?? 0 }

  hear({ frame, things, hits, strikes, rows }: Second): Told {
    const at = frame / this.head.steps, beaten = new Map<number, number>()
    for (const { by } of rows.values()) if (by !== null) beaten.set(by, (beaten.get(by) ?? 0) + 1)
    const persons = [...rows].flatMap(([player, { earned, by, ...row }]): Person[] => {
      const who = this.byPlayer.get(player)
      return who ? [{ ...row, number: who.number, colour: who.colour, army: this.names.get(who.number) ?? (who.name || wordsOf(who.side)), by: by === null ? null : this.numberOf(by), beaten: beaten.get(player) ?? 0, income: this.income.of(who.number, at, earned) }] : []
    })
    const stands: Stands[] = []
    for (const { player, kind, x, y } of over(things)) stands.push({ x, y, owner: this.numberOf(player), counts: kind === 0 ? 0.5 : 1 })
    for (const { player, kind: whose, ...place } of over(hits)) {
      this.story.hit(this.numberOf(player), this.numberOf(whose), at)
      this.director.see(place, 1)
    }
    this.director.step(at)
    this.director.crowd(stands)
    this.fights = steady(this.fights, this.director.fights(FIGHTS)).slice(0, FIGHTS)
    const fired = [...over(strikes)].map(({ player, x, y }) => ({ by: this.numberOf(player), x, y }))
    return { at, persons, fights: this.fights, line: this.story.hear({ at, persons, fights: this.fights, stands, strikes: fired }) }
  }
}
