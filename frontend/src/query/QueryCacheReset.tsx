import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useAuth } from '../auth/useAuth.ts';

export function QueryCacheReset() {
  const { status } = useAuth();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (status === 'unauthenticated') {
      queryClient.clear();
    }
  }, [queryClient, status]);

  return null;
}
