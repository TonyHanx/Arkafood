import { render, screen } from '@testing-library/react';
import { lazy } from 'react';
import { expect, it, vi } from 'vitest';

import { MarcoGrafico } from './MarcoGrafico';

it('offers a reload when the code of the chart does not arrive', async () => {
  // React reports the error it recovered from.
  const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
  const Missing = lazy(() => Promise.reject(new Error('Failed to fetch the module')));

  render(
    <>
      <MarcoGrafico>
        <Missing />
      </MarcoGrafico>
      <p>La tabla</p>
    </>,
  );

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'No pudimos cargar el gráfico. Sus datos están en la tabla.',
  );
  expect(screen.getByRole('button', { name: 'Recargar la página' })).toBeInTheDocument();
  expect(screen.getByText('La tabla')).toBeInTheDocument();
  consoleError.mockRestore();
});
