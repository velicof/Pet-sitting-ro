'use client';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { sb } from '@/lib/supabase-browser';
let leaving = false; // ieșirea pornită din această filă își alege singură destinația
/** Curăță orice urmă locală și reîncarcă aplicația, ca următorul utilizator al telefonului să nu vadă nimic. */
export async function leave(to = '/') {
  leaving = true;
  try {
    await sb().removeAllChannels();
    await sb().auth.signOut({ scope: 'local' });
  } catch {
    /* sesiunea locală se șterge oricum mai jos */
  }
  try {
    sessionStorage.clear();
    localStorage.clear();
    if ('caches' in window) await Promise.all((await caches.keys()).map((k) => caches.delete(k)));
  } catch {
    /* stocare indisponibilă */
  }
  document.cookie
    .split(';')
    .map((c) => c.split('=')[0].trim())
    .filter((n) => n.startsWith('sb-'))
    .forEach((n) => {
      document.cookie = `${n}=; Max-Age=0; path=/`;
    });
  window.location.replace(to);
}
export function SessionGuard({ userId }: { userId: string | null }) {
  const router = useRouter();
  useEffect(() => {
    const show = (e: PageTransitionEvent) => {
      if (e.persisted) window.location.reload();
    };
    window.addEventListener('pageshow', show);
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    if (!userId) return () => window.removeEventListener('pageshow', show);
    const c = sb();
    let alive = true;
    let t: ReturnType<typeof setTimeout>;
    const refresh = () => {
      clearTimeout(t);
      t = setTimeout(() => alive && router.refresh(), 400);
    };
    const ch = c.channel(`user:${userId}`, { config: { private: true } }).on('broadcast', { event: 'notification' }, refresh);
    c.realtime.setAuth().then(() => {
      if (alive) ch.subscribe();
    });
    const { data } = c.auth.onAuthStateChange((ev: string, session: { user: { id: string } } | null) => {
      if (leaving) return;
      if (ev === 'SIGNED_OUT' || (session && session.user.id !== userId)) window.location.replace('/');
    });
    return () => {
      alive = false;
      clearTimeout(t);
      window.removeEventListener('pageshow', show);
      data.subscription.unsubscribe();
      c.removeChannel(ch);
    };
  }, [userId, router]);
  return null;
}
