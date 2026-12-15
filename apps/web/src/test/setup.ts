import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

const focusedBeforeDialog = new WeakMap<HTMLDialogElement, Element | null>();

// jsdom has no modal dialogs: these keep only the parts the app relies on.
HTMLDialogElement.prototype.showModal = function showModal() {
  focusedBeforeDialog.set(this, document.activeElement);
  this.open = true;
};
HTMLDialogElement.prototype.close = function close() {
  if (this.open) {
    this.open = false;
    const previous = focusedBeforeDialog.get(this);
    if (previous instanceof HTMLElement) {
      previous.focus();
    }
    this.dispatchEvent(new Event('close'));
  }
};

// Nor media queries. Reduced motion keeps the numbers still while tests read them.
window.matchMedia = (query) =>
  Object.assign(new EventTarget(), { media: query, matches: true }) as MediaQueryList;

afterEach(() => {
  cleanup();
});
