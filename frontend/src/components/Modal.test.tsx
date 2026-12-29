import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { Modal } from './Modal.tsx';

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute('open');
  };
});

describe('Modal', () => {
  it('closes with the keyboard escape action', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    render(
      <Modal open title="Confirmar" onClose={onClose}>
        Contenido
      </Modal>,
    );

    expect(screen.getByRole('dialog', { name: 'Confirmar' })).toBeVisible();

    await user.keyboard('{Escape}');
    screen.getByRole('dialog').dispatchEvent(new Event('cancel'));

    expect(onClose).toHaveBeenCalled();
  });
});
