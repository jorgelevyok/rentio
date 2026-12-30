import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/types.ts';
import { AuthContext, type AuthContextValue } from '../auth/auth-context.ts';
import { LoginPage } from './LoginPage.tsx';

function renderLogin(login: AuthContextValue['login']) {
  const value: AuthContextValue = {
    user: null,
    status: 'unauthenticated',
    login,
    register: async () => undefined,
    logout: async () => undefined,
  };

  return render(
    <AuthContext.Provider value={value}>
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

describe('LoginPage', () => {
  it('shows validation errors when the form is submitted empty', async () => {
    const user = userEvent.setup({ delay: null });
    renderLogin(vi.fn());

    await user.click(screen.getByRole('button', { name: 'Ingresar' }));

    expect(await screen.findByText('Ingresá un correo válido')).toBeVisible();
    expect(screen.getByText('Ingresá tu contraseña')).toBeVisible();
  });

  it('shows the API error when credentials are rejected', async () => {
    const user = userEvent.setup({ delay: null });
    const login = vi.fn().mockRejectedValue(
      new ApiError({
        statusCode: 401,
        message: 'Correo o contraseña incorrectos',
        error: 'Unauthorized',
      }),
    );

    renderLogin(login);

    await user.type(
      screen.getByLabelText('Correo electrónico'),
      'ana@rentio.test',
    );
    await user.type(screen.getByLabelText('Contraseña'), 'password1');
    await user.click(screen.getByRole('button', { name: 'Ingresar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Correo o contraseña incorrectos',
    );
  });
});
