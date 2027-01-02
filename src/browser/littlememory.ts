/** The browser says how much memory the machine has, in gigabytes, or nothing. Many cards have no other than that. Older ones say 8 for all that have more. */
export const memorySaid = (navigator as { deviceMemory?: number }).deviceMemory
/** What takes several hundred megabytes for a while is too much beside a game where all have 8 GB together, often the card too. */
export const hasLittleMemory = memorySaid !== undefined && memorySaid <= 8
