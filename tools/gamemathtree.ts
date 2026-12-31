/** The syntax tree of the reference's mathematics as clang gives it, for tools/gamemath.ts (TypeScript) and tools/gamemath-rust.ts (Rust). */
import { execFileSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
import { join } from 'node:path'

export interface Node {
  id: string
  kind: string
  name?: string
  opcode?: string
  isPostfix?: boolean
  castKind?: string
  value?: string
  init?: string
  storageClass?: string
  targetLabelDeclId?: string
  declId?: string
  argType?: { qualType: string }
  type?: { qualType: string; desugaredQualType?: string }
  computeLHSType?: { qualType: string; desugaredQualType?: string }
  computeResultType?: { qualType: string; desugaredQualType?: string }
  referencedDecl?: Node
  inner?: Node[]
}

/** What the engine calls, by way of wwmath.h and BaseFunctions.h. */
export const ROOTS = [
  'gm_sinf', 'gm_cosf', 'gm_tanf', 'gm_asinf', 'gm_acosf', 'gm_atanf', 'gm_atan2f', 'gm_powf', 'gm_expf', 'gm_logf', 'gm_log10f', 'gm_sinhf', 'gm_coshf',
  'gm_tanhf', 'gm_sin', 'gm_cos', 'gm_tan', 'gm_asin', 'gm_acos', 'gm_exp', 'gm_log', 'gm_log10', 'gm_sinh', 'gm_cosh', 'gm_tanh',
]

export type Type = 'float' | 'double' | 'int' | 'uint' | 'other'

export function typeOf(t: Node['type']): Type {
  const q = (t?.desugaredQualType ?? t?.qualType ?? '').replace(/\b(const|volatile|static)\b/g, '').trim()
  if (q === 'float' || q === 'double') return q
  if (q === 'int' || q === 'int32_t' || q === '__int32_t' || q === 'short' || q === 'char') return 'int'
  if (q === 'unsigned int' || q === 'uint32_t' || q === '__uint32_t' || q === 'u_int32_t') return 'uint'
  return 'other'
}

export const elementType = (t: Node['type']): Type => {
  const q = t?.desugaredQualType ?? t?.qualType ?? ''
  return typeOf({ qualType: q.replace(/\[\d*\]|\*/g, '').trim() })
}
export const isArray = (t: Node['type']): boolean => /\[\d*\]/.test(t?.qualType ?? '')
export const isPointer = (t: Node['type']): boolean => /\*/.test(t?.qualType ?? '')

export const strip = (n: Node): Node => (n.kind === 'ParenExpr' || n.kind === 'ConstantExpr' ? strip(n.inner![0]!) : n)

const SIZE: Record<string, number> = { float: 4, double: 8, 'long double': 16 }

/** `sizeof(a) > sizeof(b)`, with which the C asks for excess precision: known here, and null for any other condition. */
export function known(node: Node): boolean | null {
  const n = strip(node)
  if (n.kind !== 'BinaryOperator' || (n.opcode !== '>' && n.opcode !== '>=')) return null
  const sizes = n.inner!.map(k => strip(k)).map(k => (k.kind === 'UnaryExprOrTypeTraitExpr' ? SIZE[(k.argType?.qualType ?? '').replace('volatile ', '')] : undefined))
  return sizes[0] === undefined || sizes[1] === undefined ? null : n.opcode === '>' ? sizes[0] > sizes[1] : sizes[0] >= sizes[1]
}

export const COMPARE = new Set(['<', '>', '<=', '>=', '==', '!='])

/** The shortest decimal number that is this float. */
export function shortest(f: number): number {
  for (let digits = 1; digits <= 9; digits++) {
    const short = Number(f.toPrecision(digits))
    if (Math.fround(short) === f) return short
  }
  return f
}

/** Locals whose address goes to another function, by their ids. */
export function addressed(n: Node, found = new Set<string>()): Set<string> {
  if (n.kind === 'CallExpr') {
    for (const argument of n.inner!.slice(1).map(strip)) {
      const target = argument.kind === 'UnaryOperator' && argument.opcode === '&' ? strip(argument.inner![0]!) : null
      if (target?.kind === 'DeclRefExpr') found.add(target.referencedDecl!.id)
    }
  }
  n.inner?.forEach(k => addressed(k, found))
  return found
}

/** The functions of GameMath by name, and what stands outside of them by id. */
export function readGameMath(folder: string): { functions: Map<string, Node>; globals: Map<string, Node> } {
  const functions = new Map<string, Node>()
  const globals = new Map<string, Node>()
  for (const part of ['float', 'double']) {
    for (const file of readdirSync(join(folder, part)).filter(f => f.endsWith('.c')).sort()) {
      const flags = ['-I', join(folder, 'include'), '-I', join(folder, 'common'), '-ffp-contract=off', '-fsyntax-only', '-Xclang', '-ast-dump=json']
      const out = execFileSync('clang', [...flags, join(folder, part, file)], { maxBuffer: 1 << 30, stdio: ['ignore', 'pipe', 'ignore'] })
      for (const node of (JSON.parse(out.toString()) as Node).inner ?? []) {
        // An id is an address inside one run of clang: make it unique across files.
        const stamp = (n: Node): void => {
          if (n.id) n.id = `${part}/${file}:${n.id}`
          if (n.referencedDecl) stamp(n.referencedDecl)
          n.inner?.forEach(stamp)
        }
        stamp(node)
        if (node.kind === 'FunctionDecl' && node.name && node.inner?.some(c => c.kind === 'CompoundStmt') && !functions.has(node.name)) functions.set(node.name, node)
        if (node.kind === 'VarDecl') globals.set(node.id, node)
      }
    }
  }
  return { functions, globals }
}

/** What stands at the head of each translation. */
export const NOTICE = `/*
 * ====================================================
 * Copyright (C) 1993 by Sun Microsystems, Inc. All rights reserved.
 *
 * Developed at SunPro, a Sun Microsystems, Inc. business.
 * Permission to use, copy, modify, and distribute this
 * software is freely granted, provided that this notice
 * is preserved.
 * ====================================================
 *
 * Changes by Ian Lance Taylor, Bruce D. Evans, Steven G. Kargl and the FreeBSD Project,
 * Copyright 1992-2018 The FreeBSD Project, all rights reserved. Its conditions are in NOTICES.md.
 *
 * __ldexp_expf, __ldexp_exp, __frexp_expf and __frexp_exp:
 * Copyright (c) 2011 David Schultz <das@FreeBSD.ORG>
 * All rights reserved.
 *
 * Redistribution and use in source and binary forms, with or without
 * modification, are permitted provided that the following conditions
 * are met:
 * 1. Redistributions of source code must retain the above copyright
 *    notice, this list of conditions and the following disclaimer.
 * 2. Redistributions in binary form must reproduce the above copyright
 *    notice, this list of conditions and the following disclaimer in the
 *    documentation and/or other materials provided with the distribution.
 *
 * THIS SOFTWARE IS PROVIDED BY THE AUTHOR AND CONTRIBUTORS \`\`AS IS'' AND
 * ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
 * IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE
 * ARE DISCLAIMED.  IN NO EVENT SHALL THE AUTHOR OR CONTRIBUTORS BE LIABLE
 * FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
 * DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS
 * OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION)
 * HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT
 * LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY
 * OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF
 * SUCH DAMAGE.
 */`
