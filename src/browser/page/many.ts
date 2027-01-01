// The first import of worker.ts, so that it runs before the engine is loaded: how many the engine has room for (src/engine/many.ts).

const words = new URLSearchParams(self.location.search)
if (words.has('armies') || words.has('many')) Object.assign(globalThis, { isForMany: true })
