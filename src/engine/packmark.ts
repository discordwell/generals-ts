// Ours and not translated: by what a game and the page know a pack (docs/packs.md). The page takes this file without the engine.

/** The pack out of which a list was made. `address`: author/pack, where others can get it, or ''. `sum`: SHA-256 of its one file */
export interface PackMark { address: string; version: string; sum: string }

/** As `?pack=` and the list say where a pack lies: that is a repository at GitHub, and its names have no other letters */
export const PACK_ADDRESS = /^[A-Za-z\d](?:[A-Za-z\d-]{0,38})\/(?!\.)[\w.-]{1,100}$/
