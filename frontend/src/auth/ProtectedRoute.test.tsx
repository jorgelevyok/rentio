import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it } from 'vitest';
import { AuthContext, type AuthContextValue } from './auth-context.ts';
import { ProtectedRoute } from './ProtectedRoute.tsx';

function renderProtectedRoute(status: AuthContextValue['status']) {
  const value: AuthContextValue = {
    user: null,
    status,
    login: async () => undefined,
    register: async () => undefined,
    logout: async () => undefined,
  };

  return render(
    <AuthContext.Provider value={value}>
      <MemoryRouter initialEntries={['/dashboard']}>
        <Routes>
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <p>Panel privado</p>
              </ProtectedRoute>
            }
          />
          <Route path="/login" element={<p>Pantalla de ingreso</p>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

describe('ProtectedRoute', () => {
  it('shows a loading state while the session is being checked', () => {
    renderProtectedRoute('loading');

    expect(screen.getByText('Verificando sesión…')).toBeVisible();
    expect(screen.queryByText('Panel privado')).not.toBeInTheDocument();
  });

  it('redirects anonymous users to login', () => {
    renderProtectedRoute('unauthenticated');

    expect(screen.getByText('Pantalla de ingreso')).toBeVisible();
    expect(screen.queryByText('Panel privado')).not.toBeInTheDocument();
  });

  it('shows an offline error when the API cannot be reached', () => {
    renderProtectedRoute('offline');

    expect(
      screen.getByText(
        'No hay conexión con el servidor. Reintentá cuando la API esté disponible.',
      ),
    ).toBeVisible();
  });
});
