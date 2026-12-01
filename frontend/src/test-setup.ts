import { afterEach } from 'vitest'
import { installViewportStub, resetViewport } from './test-viewport'

// jsdom does not implement the modal methods of <dialog>; this stub is enough for the
// components: showModal opens it, close closes it and fires "close" like a browser.
if (typeof HTMLDialogElement !== 'undefined') {
  HTMLDialogElement.prototype.showModal = function showModal(
    this: HTMLDialogElement,
  ) {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    if (this.hasAttribute('open')) {
      this.removeAttribute('open')
      this.dispatchEvent(new Event('close'))
    }
  }
}

// `matchMedia` answers only the 64rem query: narrow (the header) unless a test calls
// `setWide(true)` from `./test-viewport`. Every other query reports no match, so
// `Tooltip`'s hover logic runs and sees `(hover: hover)` as false.
installViewportStub()
afterEach(resetViewport)
