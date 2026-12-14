import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// jsdom has no modal dialogs: these keep only the parts the app relies on.
HTMLDialogElement.prototype.showModal = function showModal() {
  this.open = true;
};
HTMLDialogElement.prototype.close = function close() {
  if (this.open) {
    this.open = false;
    this.dispatchEvent(new Event('close'));
  }
};

// Nor media queries. Reduced motion keeps the numbers still while tests read them.
window.matchMedia = (query) =>
  Object.assign(new EventTarget(), { media: query, matches: true }) as MediaQueryList;

afterEach(() => {
  cleanup();
});
