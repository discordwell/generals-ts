// Runs beside the engine that tools/touches/trace.ts has written: keeps for each field of each object which turn wrote and which read it last.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const { fields, kinds, sites, setters } = JSON.parse(readFileSync(join(import.meta.dirname, 'sites.json'), 'utf8'))
const from = Number(process.env.TRACE_FROM ?? 1), to = Number(process.env.TRACE_TO ?? Infinity), out = process.env.TRACE
const FIELD = Int32Array.from(sites, s => s.field), N = fields.length
const reads = new Float64Array(sites.length), writes = new Float64Array(sites.length)
const shared = kinds.map(k => k !== 'unit')
const PARTS = new Set(['Object.m_weaponSet', 'WeaponSet.m_weapons', 'AIUpdateInterface.m_locomotorSet', 'AIUpdateInterface.m_curLocomotor', 'AIUpdateInterface.m_path', 'LocomotorSet.m_locomotors', 'Object.m_experienceTracker', 'Object.m_partitionData', 'Path.m_path'])
const isPart = fields.map(f => PARTS.has(f)), nameOf = fields.map(f => f.slice(f.indexOf('.') + 1))

const names = [], numbers = new Map()
const kindOf = name => { let n = numbers.get(name); if (n === undefined) { numbers.set(name, n = names.length); names.push({ name, turns: 0, draws: 0 }) } return n }
let on = false, frame = 0
const OUTSIDE = { kind: kindOf('outside'), owner: null, frame: -1 }
let turn = OUTSIDE
const flow = new Map(), stale = new Map(), again = new Map(), done = new Map(), asked = new Map(), drawn = new Map()
/** How deep the turn stands in what it does to others, and how often each such deed was done: TRACE_DEEDS is a file with their names, { "Object.attemptDamage": "damage", ... }. */
let deep = 0
const deeds = new Map(), seen = new Map(), after = new Map()
const add = (map, key) => map.set(key, (map.get(key) ?? 0) + 1)

const SHADOW = Symbol('shadow')
function shadow(o) {
  const s = { owner: undefined, fields: new Map() }
  Object.defineProperty(o, SHADOW, { value: s, enumerable: false, writable: true })
  return s
}
function ownerOf(o, s) {
  if (s.owner) return s.owner
  let of = null
  if (o.m_behaviors !== undefined && o.m_id !== undefined) of = o
  else if (o.m_energy !== undefined && o.m_playerIndex !== undefined) of = o
  else if (o.m_object) of = o.m_object
  else if (o.m_machine) of = o.m_machine.m_owner
  else if (o.m_owner) of = o.m_owner
  else if (o.m_parent) of = o.m_parent
  else if (o.m_player) of = o.m_player
  if (of) s.owner = of
  return of
}
const recordOf = (s, field) => { let r = s.fields.get(field); if (!r) s.fields.set(field, r = { w: null, at: 0, r: null, old: NaN, inDeed: false }); return r }

/** A number for what a field holds, to know later whether it has really changed. NaN, which equals nothing, for what is not made of numbers. */
function mark(v) {
  if (typeof v === 'number') return v
  if (typeof v === 'boolean') return v ? 1 : 0
  if (v === null || typeof v !== 'object' || Array.isArray(v) || ArrayBuffer.isView(v)) return NaN
  if (typeof v.sum === 'function') return v.sum()
  let sum = 7
  for (const key in v) {
    const x = v[key]
    if (typeof x === 'number') sum = (sum * 31 + x) % 9007199254740881
    else if (ArrayBuffer.isView(x) && x.length < 40) for (const y of x) sum = (sum * 31 + y) % 9007199254740881
    else return NaN
  }
  return sum
}

function read(o, site) {
  const field = FIELD[site], s = o[SHADOW] ?? shadow(o), r = recordOf(s, field), w = r.w
  reads[site]++
  if (isPart[field]) {
    const part = o[nameOf[field]], owner = ownerOf(o, s)
    if (part && typeof part === 'object' && owner) for (const p of Array.isArray(part) ? part : [part]) if (p) (p[SHADOW] ?? shadow(p)).owner = owner
  }
  const own = !shared[field] && ownerOf(o, s) === turn.owner || turn.owner !== null && ownerOf(o, s) === turn.owner
  if (!own) add(asked, turn.kind * N + field)
  if (!own && deep === 0) add(seen, turn.kind * N + field)
  if (w !== null && w.frame === frame) {
    if (w === turn) {
      if (!own) add(again, r.at * sites.length + site)
      if (deep === 0 && r.inDeed) add(after, r.at * sites.length + site)
    }
    else if (r.old !== mark(o[nameOf[field]])) add(flow, ((w.kind * 4096 + turn.kind) * N + field) * 2 + (w.owner === turn.owner ? 1 : 0))
  }
  r.r = turn
}
function wrote(o, site) {
  const field = FIELD[site], s = o[SHADOW] ?? shadow(o), r = recordOf(s, field), last = r.r
  writes[site]++
  const own = turn.owner !== null && ownerOf(o, s) === turn.owner
  if (!own) add(done, turn.kind * N + field)
  if (r.w === null || r.w.frame !== frame) r.old = mark(o[nameOf[field]])
  if (last !== null && last.frame === frame && last !== turn) add(stale, ((last.kind * 4096 + turn.kind) * N + field) * 2 + (last.owner === turn.owner ? 1 : 0))
  r.w = turn
  r.at = site
  r.inDeed = deep > 0
}
const G = globalThis
G.$r = (o, site) => { if (on && o) read(o, site); return o }
G.$w = (o, site) => { if (on && o) wrote(o, site); return o }
G.$b = (o, site) => { if (on && o) { read(o, site); wrote(o, site) } return o }
G.$d = site => { if (on) { names[turn.kind].draws++; add(drawn, turn.kind * sites.length + site) } }
for (const [field, name] of setters) G[`$s${field}`] = new Function('look', 'wrote', `return (o, site, v) => { if (look() && o.${name} !== v) wrote(o, site); return o.${name} = v }`)(() => on, wrote)

const begin = (name, owner) => { const before = { turn, deep }, kind = kindOf(name); names[kind].turns++; turn = { kind, owner, frame }; deep = 0; return before }
const end = before => { ({ turn, deep } = before) }
/** What the module is about: for an AI the states in which its machines stand. */
function nameOfTurn(module) {
  let name = module.constructor.name
  const machine = module.m_stateMachine
  if (machine) {
    let state = machine.m_temporaryState ?? machine.m_currentState
    for (let depth = 0; state && depth < 4; depth++) {
      name += `/${state.constructor.name}`
      state = Object.values(state).find(v => v && typeof v === 'object' && 'm_currentState' in v && v !== state.m_machine)?.m_currentState
    }
  }
  return name
}
const part = (Class, method, name = `${Class.name}.${method}`, ownerFrom = () => null) => {
  const old = Class.prototype[method]
  if (!old) throw new Error(`there is no ${name}`)
  Class.prototype[method] = function (...args) {
    if (!on) return old.apply(this, args)
    const before = begin(name, ownerFrom(this, args))
    try { return old.apply(this, args) } finally { end(before) }
  }
}

const E = await import(join(import.meta.dirname, 'src/engine/all.js'))
const logic = E.GameLogic.prototype, update = logic.updateLatched
logic.updateLatched = function () {
  frame = this.m_frame
  on = frame >= from && frame <= to
  const before = on ? begin('the frame itself', null) : { turn, deep }
  if (on) wrap(this)
  try { return update.call(this) } finally { end(before); on = false }
}
/** The loop sets m_curUpdateModule before and behind each update(). */
let wrapped = null
function wrap(it) {
  if (wrapped === it) return
  wrapped = it
  let value = it.m_curUpdateModule, before = { turn, deep }
  Object.defineProperty(it, 'm_curUpdateModule', { get: () => value, set: u => {
    if (u) before = begin(nameOfTurn(u.m_module), u.m_object)
    else if (value) end(before)
    value = u
  }, enumerable: true, configurable: true })
}
part(E.ScriptEngine, 'update'); part(E.TerrainLogic, 'update'); part(E.GameLogic, 'processCommandList'); part(E.AI, 'update'); part(E.Pathfinder, 'processPathfindQueue')
part(E.Player, 'update', 'Player.update', p => p); part(E.BuildAssistant, 'update'); part(E.PartitionManager, 'update'); part(E.GameLogic, 'processDestroyList')
part(E.WeaponStore, 'update'); part(E.VictoryConditions, 'update')

if (process.env.TRACE_DEEDS) for (const [name, kind] of Object.entries(JSON.parse(readFileSync(process.env.TRACE_DEEDS, 'utf8')))) {
  const [cls, method] = name.split('.'), prototype = E[cls]?.prototype
  if (!prototype || !Object.hasOwn(prototype, method) || typeof prototype[method] !== 'function') continue
  const old = prototype[method], number = kindOf(`deed ${kind}`)
  prototype[method] = function (...args) {
    if (!on) return old.apply(this, args)
    if (deep === 0) add(deeds, `${turn.kind} ${number} ${name}`)
    deep++
    try { return old.apply(this, args) } finally { deep-- }
  }
}

process.on('exit', () => {
  if (!out) return
  const list = (map, size) => [...map].sort((a, b) => b[1] - a[1]).slice(0, size)
  const pair = ([key, n]) => { const same = key % 2; key = (key - same) / 2; const field = key % N; key = (key - field) / N; return [key % 4096, (key - key % 4096) / 4096, field, same, n] }
  writeFileSync(out, JSON.stringify({
    fields, kinds, sites, names, frames: [from, frame], reads: [...reads], writes: [...writes],
    flow: list(flow, 1e6).map(pair).map(([to, by, field, same, n]) => [by, to, field, same, n]), stale: list(stale, 1e6).map(pair).map(([by, reader, field, same, n]) => [reader, by, field, same, n]),
    again: list(again, 1e6).map(([key, n]) => [Math.floor(key / sites.length), key % sites.length, n]),
    done: list(done, 1e6).map(([key, n]) => [Math.floor(key / N), key % N, n]), asked: list(asked, 1e6).map(([key, n]) => [Math.floor(key / N), key % N, n]),
    seen: list(seen, 1e6).map(([key, n]) => [Math.floor(key / N), key % N, n]), after: list(after, 1e6).map(([key, n]) => [Math.floor(key / sites.length), key % sites.length, n]),
    deeds: list(deeds, 1e6).map(([key, n]) => [...key.split(' ').map((x, i) => i < 2 ? Number(x) : x), n]),
    drawn: list(drawn, 1e6).map(([key, n]) => [Math.floor(key / sites.length), key % sites.length, n]),
  }))
})
