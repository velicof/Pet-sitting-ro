import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createServerClient } from '@supabase/ssr';
import { SUPABASE_KEY, SUPABASE_URL } from './config';
import type { Me } from './types';

export async function serverClient() {
  const jar = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => jar.set(name, value, options));
        } catch {
          /* în componente server cookie-urile se scriu din proxy */
        }
      },
    },
  });
}
/** Identitatea este validată la serverul de autentificare, nu citită doar din cookie. */
export const getMe = cache(async (): Promise<Me | null> => {
  const jar = await cookies();
  if (!jar.getAll().some((c) => c.name.startsWith('sb-'))) return null;
  const sb = await serverClient();
  const { data } = await sb.auth.getUser();
  if (!data.user) return null;
  const { data: me } = await sb.rpc('me');
  return me ? { ...(me as Me), email: data.user.email ?? '' } : null;
});
export async function requireMe(next: string): Promise<Me> {
  const me = await getMe();
  if (!me) redirect(`/cont?next=${encodeURIComponent(next)}`);
  return me;
}
export async function rpc<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  const sb = await serverClient();
  const { data, error } = await sb.rpc(name, args);
  if (error) throw new Error(error.message);
  return data as T;
}
