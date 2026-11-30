'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import type { Me, SiteSettings } from '@/lib/types';

type SessionCtx = { me: Me | null; loading: boolean; refresh: () => Promise<void>; logout: () => Promise<void> };

const SiteContext = createContext<SiteSettings | null>(null);
const SessionContext = createContext<SessionCtx>({ me: null, loading: true, refresh: async () => {}, logout: async () => {} });

export function Providers({ site, children }: { site: SiteSettings; children: React.ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      setMe(await api<Me>('/auth/me'));
    } catch {
      setMe(null);
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    await api('/auth/logout', { method: 'POST' }).catch(() => null);
    setMe(null);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return (
    <SiteContext.Provider value={site}>
      <SessionContext.Provider value={{ me, loading, refresh, logout }}>{children}</SessionContext.Provider>
    </SiteContext.Provider>
  );
}

export const useSite = () => useContext(SiteContext)!;
export const useSession = () => useContext(SessionContext);
