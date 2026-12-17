import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Hoja } from './Hoja';

function renderSheet() {
  const onClose = vi.fn();
  render(
    <Hoja title="Guardar comida" onClose={onClose}>
      <label>
        Nombre
        <input defaultValue="Desayuno" />
      </label>
    </Hoja>,
  );
  return { onClose, dialog: screen.getByRole('dialog'), name: screen.getByLabelText('Nombre') };
}

describe('Hoja', () => {
  it('stays open when a text selection starts in a field and ends on the backdrop', () => {
    const { onClose, dialog, name } = renderSheet();

    fireEvent.pointerDown(name);
    // The browser sends that click to the dialog, the closest element under both ends.
    fireEvent.click(dialog);

    expect(onClose).not.toHaveBeenCalled();
  });

  it('closes with a click on the backdrop', () => {
    const { onClose, dialog } = renderSheet();

    fireEvent.pointerDown(dialog);
    fireEvent.click(dialog);

    expect(onClose).toHaveBeenCalledOnce();
  });

  it('stays open with a click inside', () => {
    const { onClose, name } = renderSheet();

    fireEvent.pointerDown(name);
    fireEvent.click(name);

    expect(onClose).not.toHaveBeenCalled();
  });

  it('needs the click on the backdrop too', () => {
    const { onClose, dialog, name } = renderSheet();

    fireEvent.pointerDown(dialog);
    fireEvent.click(name);

    expect(onClose).not.toHaveBeenCalled();
  });

  it('only counts the press of the same click', () => {
    const { onClose, dialog, name } = renderSheet();

    fireEvent.pointerDown(dialog);
    fireEvent.pointerDown(name);
    fireEvent.click(dialog);

    expect(onClose).not.toHaveBeenCalled();
  });

  it('closes with its button', () => {
    const { onClose } = renderSheet();

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }));

    expect(onClose).toHaveBeenCalledOnce();
  });
});
