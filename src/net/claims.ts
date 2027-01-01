// Somebody who was playing in the match that runs comes from another computer, or with another browser, and has nothing by which the relay would know him. He says his name on the start page, and whoever hosts says whether it is he. Nobody
// gets a place by a name alone.

/** What he hears: nobody of that name is missing, or is still connected; the host is asked; he has his place, or not. */
export type Answer = 'nobody' | 'here' | 'asked' | 'yes' | 'no'

/** What whoever hosts reads of him. `isSameHouse`: he comes from the address from which the missing one came last. */
export interface Asking { id: number; name: string; isSameHouse: boolean }
interface Claim extends Asking {
  token: string
  address: string
  /** The token of the one he says he is. */
  of: string
  askedAt: number
}

/** His page asks every two seconds, and once a minute when he looks at something else. After so many milliseconds without a word he has gone. */
const HEARD = 75_000
/** So many can ask at the same time, and so many for the place of the same one. */
const MOST = 8
const MOST_FOR_ONE = 3
/** After so many times no from the host nobody from that address is asked about in this match any more. */
const NOES = 2

export class Claims {
  private all: Claim[] = []
  /** To these pages the host has said no, and they have not heard it yet. */
  private readonly refused = new Set<string>()
  private readonly noes = new Map<string, number>()
  private count = 0

  /** Those who ask now. `isIn`: whoever has this token watches meanwhile. */
  asking(now: number, isIn: (token: string) => boolean = () => false): readonly Asking[] {
    if (this.all.length > 0) this.all = this.all.filter(claim => {
      if (isIn(claim.token)) claim.askedAt = now
      return now - claim.askedAt < HEARD
    })
    return this.all
  }
  ask(claim: Omit<Claim, 'id' | 'askedAt'>, now: number): Answer {
    this.asking(now)
    const { token, address, of } = claim, known = this.all.find(other => other.token === token && other.of === of)
    if (known) known.askedAt = now
    else if (this.refused.delete(token) || (this.noes.get(address) ?? 0) >= NOES || this.all.length >= MOST || this.all.filter(other => other.of === of).length >= MOST_FOR_ONE) return 'no'
    else this.all = [...this.all.filter(other => other.token !== token), { ...claim, id: ++this.count, askedAt: now }]
    return 'asked'
  }
  get(id: number): Claim | undefined { return this.all.find(claim => claim.id === id) }
  /** It is he: whoever else says so is not. */
  grant({ token, of }: Claim): void {
    for (const other of this.all) if (other.of === of && other.token !== token) this.refused.add(other.token)
    this.all = this.all.filter(other => other.of !== of)
  }
  refuse(claim: Claim): void {
    this.all = this.all.filter(other => other !== claim)
    this.refused.add(claim.token)
    this.noes.set(claim.address, (this.noes.get(claim.address) ?? 0) + 1)
  }
}
