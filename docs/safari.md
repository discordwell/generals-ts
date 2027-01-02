# Safari

What Safari does otherwise than Chromium: what Apple and WebKit write, what it did when it was asked, and what we do about it. For whoever works on the page.

WebKit for Linux, which Playwright brings, plays the game without a picture, since it has no WebGL 2 in a worker. It is not Safari: it ends threads that Safari keeps, and no tab of it ever sleeps. So [`tools/guests/safari.ts`](../tools/guests/safari.ts) asks the real one. GitHub's Mac opens Safari as a person does, presses its keys and clicks with the system's own mouse, and the page writes down what it hears. It runs when `main` gets another version of it ([`safari.yml`](../.github/workflows/safari.yml)), and its answers are notes of the run. Nothing of the game is there.

"Asked" is Safari 27.2 on macOS 26.7, on 1 January 2027.

| Safari | Asked | What we do |
|---|---|---|
| Up to 27.2 it ends no worker that waits for ever in `Atomics.wait` or in WebAssembly, not at `terminate()` and not when the page is loaded anew ([27.3](https://developer.apple.com/documentation/safari-release-notes/safari-27_3-release-notes), 147482360) | Each game that had ended kept all its memory: 1, 2, 3, 4 GB. A thread that naps and then calls the page gives it back within ten seconds; one that naps in a loop of WebAssembly and never calls does not | All our waits end after a second at most, and call the page then: `NAP` in `rust/threads` and `src/rust/waiting.ts`. **A new thread that waits has to do so too** |
| In a hidden tab the page's own thread stands still | From some ten seconds on no timer of the page goes off, and it hears no worker. Workers and their WebSockets go on | What a hidden page has to do in time a worker does, such as saving a game (`src/browser/page/putaway.ts`) |
| It lets a hidden tab sleep, unless one could hear it (`WebPage::isThrottleable` in [WebPage.cpp](https://github.com/WebKit/WebKit/blob/main/Source/WebKit/WebProcess/WebPage/WebPage.cpp)) | After four minutes a silent tab runs 2 of each 20 seconds, and so does one that plays nothing but silence. With a constant of 0.00001 it was awake to the end of the trial, eight minutes | In a room others wait for him, so there the page plays such a sound while it is hidden (`hum` in `src/browser/miles-page.ts`), and Safari shows a loudspeaker on the tab |
| It ends a hidden tab with more than 4 GB, and one in front with more than 8, or 16 on a Mac with more than 16 GB ([MemoryPressureHandler.cpp](https://github.com/WebKit/WebKit/blob/main/Source/WTF/wtf/MemoryPressureHandler.cpp)) | 5 GB in a hidden tab were still there after two minutes | The page holds 1.5 to 1.9 GB in a skirmish |
| Escape ends full screen, and the page does not hear the key. 26.4 speaks of `navigator.keyboard.lock`, but on the Mac there is none | So it is | The game gets the key all the same (`src/browser/input-page.ts`), and the click that shuts its menu brings full screen back (`src/browser/page/full.ts`) |
| While a page holds the mouse, the first Escape does nothing and the second lets it go | So it is | Nothing |
| In a window ⌘ and a number lead to another tab, and ⌘ R loads the page anew. In full screen they are the page's. All other keys with ⌘ that the game has come to the page | So it is | ⌘ and Control both are the game's Ctrl. [playing.md](playing.md) says which to take for groups. Before the page is loaded anew the browser asks |
| Two fingers that part are a `GestureEvent` and no wheel | By a made-up event | It zooms (`input-page.ts`) |
| It shows at most 60 pictures a second, and 30 in Low Power Mode or when the Mac is too hot ([AnimationFrameRate.cpp](https://github.com/WebKit/WebKit/blob/main/Source/WebCore/platform/graphics/AnimationFrameRate.cpp)) | 60 | The game keeps its own time |
| WebGL in a worker is there from macOS 14 on ([17.0](https://webkit.org/blog/14445/webkit-features-in-safari-17-0/)) | With S3TC and BC7, 16,384 points a side, 4 samples | Before that the start page says what helps on a Mac |
| It forgets what a page keeps after seven days on which one uses Safari but not this page ([tracking prevention](https://webkit.org/tracking-prevention/)), and does not promise to keep it when asked | `navigator.storage.persist()` says no | [playing.md](playing.md) says so, and "Saves" copies all to the disk |
| A private window has no files of its own | So it is | The page says that what is saved is gone when it closes |
| Safari and programs from Terminal need no leave for the network of the house. From macOS 15 on Chrome and Firefox do ([TN3179](https://developer.apple.com/documentation/technotes/tn3179-understanding-local-network-privacy)) | | [hosting.md](hosting.md#when-somebody-cannot-get-in) says where it is given |

