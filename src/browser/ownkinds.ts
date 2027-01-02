// The names of the grounds and puffs that we have drawn ourselves. In a file without imports, since the worker that draws asks for them too: with owngrounds.ts or ownpuffs.ts its script had the whole engine in it, 3.5 MB.

/** In the order of rust/paint/src/ground.rs */
export const KINDS = ['sand', 'dunes', 'earth', 'gravel', 'grass', 'snow', 'concrete', 'asphalt', 'litter'] as const

/** In the order of rust/paint/src/puff.rs */
export const PUFFS = ['smoke', 'dust', 'fire', 'earth'] as const
