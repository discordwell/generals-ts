/** Who supports us: one name on each line, as it was given to us. Only persons, never a firm. They end the credits of both games and the README; where no name stands, nobody sees anything of it. Afterwards: node tools/supporters.ts */
export const SUPPORTERS: readonly Supporters[] = [
  // 2027-01-01: the owner's exact words for this group. They stay.
  { title: 'Major General', names: [
  ] },
  { title: 'Supporters', names: [
  ] },
]

export interface Supporters { readonly title: string; readonly names: readonly string[] }
