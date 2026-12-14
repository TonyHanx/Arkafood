import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { type Notice, useNotify } from './notices';
import { ProveedorAvisos } from './ProveedorAvisos';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

function Trigger({ notice }: { notice: Notice }) {
  const notify = useNotify();
  return (
    <button type="button" onClick={() => notify(notice)}>
      Avisar
    </button>
  );
}

function showNotice(notice: Notice) {
  render(
    <MemoryRouter>
      <ProveedorAvisos>
        <Trigger notice={notice} />
      </ProveedorAvisos>
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Avisar' }));
}

function wait(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

describe('ProveedorAvisos', () => {
  it('hides a notice after six seconds', () => {
    showNotice({ message: 'Registro eliminado' });

    wait(5900);
    expect(screen.getByText('Registro eliminado')).toBeInTheDocument();
    wait(200);
    expect(screen.queryByText('Registro eliminado')).not.toBeInTheDocument();
  });

  it('waits while someone is on it', () => {
    showNotice({ message: 'Registro eliminado', action: { label: 'Deshacer', onPress: vi.fn() } });
    const undo = screen.getByRole('button', { name: 'Deshacer' });

    fireEvent.focus(undo);
    wait(20_000);
    expect(undo).toBeInTheDocument();

    fireEvent.blur(undo);
    wait(6000);
    expect(undo).not.toBeInTheDocument();
  });

  it('keeps an error until it is closed', () => {
    showNotice({ message: 'No se eliminó el registro.', isError: true });

    wait(60_000);
    expect(screen.getByRole('alert')).toHaveTextContent('No se eliminó el registro.');

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar aviso' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('gives each notice its full time', () => {
    showNotice({ message: 'Registro eliminado' });
    wait(5000);

    fireEvent.click(screen.getByRole('button', { name: 'Avisar' }));
    wait(5000);

    expect(screen.getByText('Registro eliminado')).toBeInTheDocument();
  });
});
