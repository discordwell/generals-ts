// Into the clipboard, also where the browser gives a page none.

/** Of a text that is there, or on its way: Safari wants to be asked before the first wait. */
export async function copyText(coming: string | Promise<string>): Promise<void> {
  if (isSecureContext) return navigator.clipboard.write([new ClipboardItem({ 'text/plain': Promise.resolve(coming).then(text => new Blob([text], { type: 'text/plain' })) })])
  const text = await coming
  const field = document.createElement('textarea')
  field.value = text
  ;(document.querySelector('dialog[open]') ?? document.body).append(field) // Behind an open dialog nothing can be selected.
  field.select()
  document.execCommand('copy')
  field.remove()
}
