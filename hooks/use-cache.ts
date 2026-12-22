import { useMutation } from '@tanstack/react-query';
import { useApi } from '@/lib/api/client';

export function useResetLeaderboardCache() {
  const api = useApi();
  return useMutation({
    mutationFn: () => api.cache.resetLeaderboard(),
  });
}
