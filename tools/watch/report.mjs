// What node --test found, a line for each test that failed: @bad ts:FILE:NAME | why
import { relative } from 'node:path'
export default async function* (events) {
  let passed = 0, failed = 0
  for await (const { type, data } of events) {
    if (data?.skip !== undefined || data?.todo !== undefined) continue
    if (type === 'test:pass' && data.nesting === 0) passed++
    if (type !== 'test:fail' || data.details?.type === 'suite') continue
    const file = data.file ? relative(process.cwd(), data.file) : '?', error = data.details?.error
    if (error?.failureType === 'subtestsFailed') continue
    failed++
    const why = String(error?.cause?.message ?? error?.message ?? error).replace(/\s+/g, ' ').slice(0, 400)
    yield `@bad ts:${file}:${data.name.replace(/\s+/g, '_').slice(0, 90)} | ${why} (${Math.round(data.details?.duration_ms ?? 0)} ms)\n`
  }
  yield `${passed} passed, ${failed} failed\n`
}
