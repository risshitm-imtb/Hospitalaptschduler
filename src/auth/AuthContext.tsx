import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { api } from '../services/api';
import { useToast } from '../components/Toast';
import { PageSkeleton } from '../components/ui';
import { homeFor } from '../utils/format';
import type { Role, User } from '../types';

export type DemoAccount = { role: Role; name: string; login: string; password: string };
type Auth = {
  user: User | null; ready: boolean; online: boolean; demo: DemoAccount[] | null;
  setUser: (u: User | null) => void; signOut: () => Promise<void>; checkStatus: () => Promise<void>;
};
const Ctx = createContext<Auth>(null!);
export const useAuth = () => useContext(Ctx);

// The session itself is an HttpOnly cookie. Nothing about the patient is kept in browser storage.
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null), [ready, setReady] = useState(false), [online, setOnline] = useState(true), [demo, setDemo] = useState<DemoAccount[] | null>(null);
  const toast = useToast();

  const checkStatus = async () => {
    try {
      const s = await api<{ online: boolean; demo: DemoAccount[] | null }>('/status');
      setOnline(s.online); setDemo(s.demo);
    } catch { setOnline(false); }
  };
  useEffect(() => {
    void Promise.all([checkStatus(), api<{ user: User | null }>('/auth/me').then(r => setUser(r.user), () => {})]).then(() => setReady(true));
    const offline = () => setOnline(false);
    const signedOut = () => setUser(u => { if (u) toast('You have been signed out. Please sign in again.', 'error'); return null; });
    addEventListener('portal:offline', offline);
    addEventListener('portal:signed-out', signedOut);
    return () => { removeEventListener('portal:offline', offline); removeEventListener('portal:signed-out', signedOut); };
  }, []);
  useEffect(() => {
    if (online) return;
    const t = setInterval(checkStatus, 10_000);
    return () => clearInterval(t);
  }, [online]);

  const signOut = async () => { await api('/auth/logout', 'POST'); setUser(null); };
  return <Ctx.Provider value={{ user, ready, online, demo, setUser, signOut, checkStatus }}>{children}</Ctx.Provider>;
}

/** Hides pages from the wrong role. The server checks every request again. */
export function RequireRole({ role, children }: { role: Role; children: ReactNode }) {
  const { user, ready } = useAuth(), at = useLocation();
  if (!ready) return <div className="mx-auto max-w-5xl p-6"><PageSkeleton /></div>;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(at.pathname + at.search)}`} replace />;
  if (user.role !== role) return <Navigate to={homeFor[user.role]} replace />;
  return children;
}
