/**
 * The slots of a match with the armies and places that the native one has: `said` are the lines of `film places`. What is left to chance a page draws in another order, and the names of the computers' scripts say at which place
 * they stand: on a page that has begun with other places they would ask for somebody else's base as soon as the game goes on from a state.
 */
export function settledSlots(slots: string, said: string): string {
  const all = slots.split(':').map(slot => slot.split(',')), taken = all.filter(([who]) => /^[HC]/.test(who!)), there = [...said.matchAll(/^army (\d+) place (\d+)$/gm)]
  if (there.length !== taken.length) throw new Error(`${taken.length} play by the settings, and ${there.length} in the native match`)
  // Of a person name, address, port and readiness stand before the colour.
  for (const [at, [, army, place]] of there.entries()) taken[at]!.splice(taken[at]![0]!.startsWith('H') ? 5 : 2, 2, army!, place!)
  return all.map(slot => slot.join(',')).join(':')
}
