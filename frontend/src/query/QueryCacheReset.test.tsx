import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AuthContext, type AuthContextValue } from '../auth/auth-context.ts';
import { QueryCacheReset } from './QueryCacheReset.tsx';

describe('QueryCacheReset', () => {
  it('clears cached queries when the session becomes unauthenticated', async () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(['products', 'list'], [{ name: 'Yerba mate' }]);

    const value: AuthContextValue = {
      user: null,
      status: 'unauthenticated',
      login: async () => undefined,
      register: async () => undefined,
      logout: async () => undefined,
    };

    render(
      <AuthContext.Provider value={value}>
        <QueryClientProvider client={queryClient}>
          <QueryCacheReset />
        </QueryClientProvider>
      </AuthContext.Provider>,
    );

    await waitFor(() => {
      expect(queryClient.getQueryData(['products', 'list'])).toBeUndefined();
    });
  });
});
