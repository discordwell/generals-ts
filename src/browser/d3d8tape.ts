// What the engine's worker and the worker that draws say to each other. docs/two-threads.md says why the picture has a thread of its own and how the two keep time.
//
// The engine draws as ever, on a Direct3D 8 that has no card (d3d8record.ts): it writes each call onto a tape. The other worker plays the newest tape on the card (d3d8play.ts), as often as the screen wants a picture, and
// moves what is on its way between two tapes. It knows nothing of the game.

import type { Errand } from '../net/errands.ts'
import type { Spared } from './sparing.ts'

/**
 * The commands of a tape. It is a row of words of 32 bits. The lowest 8 bits of a command's first word are its number, the others say how many words it has, this one included: so whoever does not know a command goes on
 * behind it. Beside each stands what is in the words that follow; f is a float, all else whole numbers. Textures and buffers go by numbers of their own, 0 is none or the screen. Bytes lie in a piece of memory beside the
 * words, from the byte `at` on.
 */
export const OP = {
  // What lasts. It is done once, when the tape comes, also when nobody sees its picture.
  /** Width, height, format, has it a depth buffer, format of that. All states are as at the start of a device behind it. */
  RESET: 1,
  /** Number, bytes, usage, FVF, pool. */
  VERTEXBUFFER: 2,
  /** Number, bytes, usage, format, pool. */
  INDEXBUFFER: 3,
  /** Number, kind (1 flat, 2 cube, 3 volume), width, height, depth, levels, usage, format, pool. */
  TEXTURE: 4,
  /** Number. It stays as long as a tape that uses it may still be drawn. */
  FREE: 5,
  /** Into a static buffer: number, from which byte, bytes, piece, at. */
  WRITE: 6,
  /** Into a texture: number, surface, left, top, right, bottom, piece, at. The rows lie close together. */
  PIXELS: 8,
  /** Number: to the card with it, and no copy of it is needed any longer. */
  PRELOAD: 9,
  /** Number, level. */
  SETLOD: 10,
  /** Handle, words of the declaration, words of the function, then both. */
  SHADER: 11,
  /** Handle, words of the function, then it. */
  PIXELSHADER: 12,
  /** Handle. */
  DELETESHADER: 13,
  /** 256 numbers of red, of green and of blue. */
  GAMMA: 41,
  /** What the crate rust/draw gets to know: which of its functions (TOLD), a number for it, bytes, piece, at. */
  CRATE: 60,
  /**
   * A picture for the crate: its number there, WebGL's filters for smaller and for larger ones, what is beyond its edges to the side and above, 1 if it is flat and 2 if whoever lives wears it, how many textures, and their numbers.
   * Those are the layers of one, three if it takes the colour of a player, and all their bytes come right before. A flat one stays the texture that it is, and changes with it.
   */
  SKIN: 62,

  /** A texture and the file that its picture is from: number, the lower and the higher half of its checksum (FNV-1a of 64 bits), the colour of a player that was put into it or 0; then how many pictures in it are drawn each by itself, and for each left, top, right and bottom. */
  SHOWS: 80,

  /** A texture that is put together of files, and how many: then for each the checksum of the file or 0, 0, and the left and the upper edge and the side of its square. */
  PIECES: 81,

  // What draws. It is done anew for each picture, in this order.
  /** 256 render states, 32 for each of 8 stages. Each tape begins with it and with all the rest that a device keeps, so that it needs nothing of the one before. */
  STATES: 20,
  /** Texture or 0, surface, with the screen's depth buffer? */
  TARGET: 21,
  /** From a texture or 0, surface; to a texture or 0, surface; left, top, width, height, to x, to y. */
  COPY: 22,
  /** Flags, colour, f depth, stencil, how many rectangles, four for each. */
  CLEAR: 23,
  /** Which one, 16 f. */
  TRANSFORM: 24,
  /** x, y, width, height, f nearest, f farthest. */
  VIEWPORT: 25,
  /** 17 f: diffuse, ambient, specular, emissive, power. */
  MATERIAL: 26,
  /** Which one, is it on, kind, 25 f in the order of D3DLIGHT8. */
  LIGHT: 27,
  /** Which one, is it on. */
  LIGHTENABLE: 28,
  /** Which one, value. */
  RENDERSTATE: 29,
  /** Stage, number. */
  SETTEXTURE: 30,
  /** Stage, which one, value. */
  STAGESTATE: 31,
  /** Handle or FVF. */
  SETSHADER: 32,
  /** From which one, how many, four f for each. */
  CONSTANTS: 33,
  /** From which one, 16 f. A shader of the game gets in four constants where the camera sees the world, and with these its camera can be another one. */
  THROUGH: 64,
  /** Handle. */
  SETPIXELSHADER: 34,
  /** From which one, how many, four f for each. */
  PIXELCONSTANTS: 35,
  /** Which one, number, stride. */
  STREAM: 36,
  /** Number, first vertex. */
  INDICES: 37,
  /** Into a dynamic buffer: number, from which byte, bytes, piece, at, flags of the lock, then whose vertices these are and how many bytes one has. 0 where they stay as they are. */
  WRITEDYNAMIC: 7,
  /** Kind, first vertex, how many. */
  DRAW: 38,
  /** Kind, lowest vertex, vertices, first index, how many. */
  DRAWINDEXED: 39,
  /** Kind, how many, piece, at, stride. */
  DRAWUP: 40,

  // What D3D8.Moves (src/engine/d3d8.ts) says of what is drawn. Whatever moves has a number that no other thing ever gets.
  /** Whom the next draws show. 0: what stays where it is. */
  WHO: 50,
  /** Whom, 12 f: where he stands, the rows of a Matrix3D. Once in a tape. */
  PLACE: 51,
  /** Beside whom the next draws lie flat on the screen. */
  BESIDE: 52,

  /**
   * The crate draws a part of the ground or what stands on it (GroundPart of src/engine/crate.ts) with the states and textures as they are now: how many textures of its own it has, how many are thrown on it behind them, is it a
   * mirror of water that sees it, how many f follow, and these: twelve for each light (`Light` of rust/draw/src/format.rs), or how trees sway.
   */
  GROUND: 63,
  /** The crate draws here, with the camera as it is now: Stage of src/engine/crate.ts, f milliseconds of the game's clock for what moves by itself. */
  WORLD: 61,
  /** Shadows are in the bits `mask` of the stencil buffer, and the next draw darkens them with `color`. A mask of 0: there are none, and no such draw. */
  DARKEN: 70,
  /** 1: what is drawn from here on is the surface of water. 0: until here, f milliseconds of the game's clock. */
  WATER: 72,
  /** 1: what is drawn from here on lies on the ground and has the light of the map in the colours of its corners. 2: so do the marks of blasts, for which the crate may have holes of its own. 0: until here. */
  PAINTED: 75,
  /** 1: what is drawn from here on are the tracks of vehicles as the original has them, and the crate may have its own in their place. 0: until here. f milliseconds of the game's clock. */
  TRACKS: 73,
  /** The number of a model of the crate, from 1 on: what is drawn from here on is that, and is left out if the crate has one of ours in its place. 0: until here. */
  INSTEAD: 76,
  /** The world is drawn, and what comes now lies flat on the screen. */
  DONE: 71,
} as const

/** The functions of rust/drawpage by their numbers on the tape. Of set_own and set_own_tree the crate hears only when our file is there: ownmodels.ts. Behind the first one the crate knows nothing any more: so it begins, also after the card was lost. */
export const TOLD = ['restart', 'add_model', 'add_animation', 'add_skin', 'set_weather', 'set_ground', 'set_shadows', 'take_frame', 'take_effects', 'set_trees', 'tell_puff', 'set_own', 'add_tracks', 'expect_own', 'set_own_tree', 'set_props'] as const
export const TELL = { RESTART: 0, MODEL: 1, ANIMATION: 2, SKIN: 3, WEATHER: 4, GROUND: 5, SHADOWS: 6, FRAME: 7, EFFECTS: 8, TREES: 9, PUFF: 10, OWN: 11, TRACKS: 12, AHEAD: 13, OWN_TREES: 14, PROPS: 15 } as const

/** Milliseconds, by the clock of the engine's worker. */
type Time = number

/** What a picture shows, and when it is its time. */
export interface PictureTime {
  /** Frames of the logic that have run, over all games since the engine began. Between two tapes there may be several. */
  frame: number
  /** When this frame is due by the pace of the game: not when it ran, and not when the tape was done. */
  at: Time
  /** From one frame to the next, as the game goes now: 1000 / 30, or more when this machine or another one in the room is too slow for that. */
  step: number
  /** So many frames may what moves go on beyond this one while the next is not there. 0, but in a game over a network, where an order has a long way already (FARTHEST in framepacer.ts). */
  beyond: number
  /** When the engine heard the player before it drew this. Whoever measures how long a click takes asks for it. */
  heard: Time
  /** Nothing is on its way in it, and it is shown as soon as it is there: a film, or the picture while a map loads. */
  isAtOnce: boolean
  /** Nobody shall see it: the card gets what the first picture of a game needs, while the loading screen stands. */
  isRehearsal?: boolean
  /** Nobody has touched mouse or keys for a while, and only clouds, flags, smoke and water go on: 30 pictures a second are enough (rest.ts). */
  isCalm?: boolean
  /** Is each move of the camera told by a letter of its own? Else it goes with the tapes, as in a scene that a script directs, or behind somebody whom it follows. */
  isCameraTold: boolean
}

/** Where the camera stands, told as soon as the player has moved it, also between two tapes. */
export interface Look {
  /** As Direct3D has it (D3DTS_VIEW). */
  view: Float32Array
  at: Time
  /** Until then it stood where the letter before said. */
  since: Time
  sent: Time
}

/** One picture, or a part of what a map brings along while it loads. All buffers are handed over, and come back as `Returned`. */
export interface Tape {
  words: ArrayBuffer
  /** So many words are used. */
  count: number
  /** Of 1 MB each. What is larger has a piece of its own size. */
  pieces: ArrayBuffer[]
  /** So many bytes of them are used. */
  bytes: number
  /** Null: this is no whole picture, and only what lasts counts. */
  time: PictureTime | null
  /** When it was handed over. The tape that has come the soonest says how far the clocks of the two workers are apart. */
  sent: Time
}

/** What the card can do: what the engine asks a device for before and while it makes one. It is known before the engine starts, so nothing has to be asked over the way between the two. */
export interface Card {
  /** D3DCAPS8 of the real device. */
  caps: Record<string, number>
  /** Its name and its version of WebGL, for the file of a fault. */
  name: string
  /** A processor draws in its place, so there should be less to draw (gamelod.ts). */
  isProcessor: boolean
  /** Is the crate rust/draw there, and can it draw on this card? Without it all is on the tape. */
  hasCrate: boolean
}

/** Letters to the worker that draws, by linkTo over a MessagePort. */
export interface ToPainter {
  tape: Tape
  look: Look
  /** Wants the picture that is on the screen. */
  'read screen': undefined
}

/** Letters to the worker that draws, beside tapes and looks. */
export interface ToPainter {
  /** What gives way from now on, since the processors have not enough time. */
  spared: Spared
  /** What may be fetched beside the match from now on */
  errand: Errand
}

/** Letters to the engine's worker. */
export interface ToEngine {
  /** The first letter. The engine starts when it is there. Null: there is no WebGL 2 in this worker, and the engine draws by itself as before. */
  card: Card | null
  /** Buffers of a tape that will not be drawn again. */
  returned: { words: ArrayBuffer; pieces: ArrayBuffer[] }
  /** The newest tape was shown for the first time, and with those before it that makes so many since the start. As long as more than WAITING have not been shown the engine draws none, and the logic goes on. */
  shown: { pictures: number; /** From one picture to the next, in the mean of the last second. */ every: number }
  /** So much is done of a picture that nobody shall see, from 0 to 1. */
  rehearsed: number
  /** The crate has stopped with this error. From now on all has to be on the tape. */
  broken: string
  /** As it lies in a surface of D3DFMT_A8R8G8B8, one row close behind the other. */
  screen: { width: number; height: number; pixels: Uint8Array<ArrayBuffer> }
  /** The card is gone, or it is back and empty. Then the engine hears D3DERR_DEVICENOTRESET, and makes its things anew. */
  lost: boolean
}

/** Of these one is drawn while the next one lies ready. */
export const WAITING = 2
