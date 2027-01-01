// The first import of a program in Node for which a page has &armies in its address (src/browser/page/many.ts): with --many the engine has room for 64, and that has to be known before it is loaded.

if (process.argv.includes('--many')) Object.assign(globalThis, { isForMany: true })
