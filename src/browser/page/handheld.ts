// Telephones and tablets. Friends write to each other there, so the link of a room is often opened on one first.

/** Whether this is one without a mouse. Nobody can play on it, and nobody has the game there. A tablet of Apple's says of itself that it is a Mac. */
export const isHandheld = /Android|iPhone|iPod/.test(navigator.userAgent) || (matchMedia('(any-pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches)

/** What it says there. `isGuest`: whoever has opened the link of a room. */
export const onHandheld = (isGuest: boolean): string => `This game runs on a computer, not on a phone or a tablet. Open this ${isGuest ? 'link' : 'page'} there.`
