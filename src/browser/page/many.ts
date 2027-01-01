// The first import of worker.ts, so that it runs before the engine is loaded: how many the engine has room for (src/engine/many.ts).

if (new URLSearchParams(self.location.search).has('armies')) Object.assign(globalThis, { isForMany: true })
