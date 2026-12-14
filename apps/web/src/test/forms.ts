import { fireEvent, screen } from '@testing-library/react';

import { formatDayTitle, todayInLima } from '../lib/dates';

export function fill(label: string | RegExp, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

export function choose(option: string) {
  fireEvent.click(screen.getByRole('radio', { name: option }));
}

export function press(button: string) {
  fireEvent.click(screen.getByRole('button', { name: button }));
}

export function findTitle(name: string) {
  return screen.findByRole('heading', { level: 1, name });
}

/** The diary has today's date as its title. */
export function findToday() {
  return findTitle(formatDayTitle(todayInLima()));
}
