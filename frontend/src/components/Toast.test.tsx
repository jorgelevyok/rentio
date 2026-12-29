import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { ToastProvider } from './ToastProvider.tsx';
import { useToast } from './useToast.ts';

function ToastHarness() {
  const { notify } = useToast();

  return (
    <button
      type="button"
      onClick={() => notify({ tone: 'success', message: 'Cambios guardados' })}
    >
      Notificar
    </button>
  );
}

describe('Toast', () => {
  it('shows a notification and allows closing it', async () => {
    const user = userEvent.setup();

    render(
      <ToastProvider>
        <ToastHarness />
      </ToastProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Notificar' }));

    expect(screen.getByRole('status')).toHaveTextContent('Cambios guardados');

    await user.click(
      screen.getByRole('button', { name: 'Cerrar notificación' }),
    );

    expect(screen.queryByText('Cambios guardados')).not.toBeInTheDocument();
  });
});
