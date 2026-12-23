import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { requireMe } from '@/lib/supabase-server';
export const metadata: Metadata = { title: 'Moderare', robots: { index: false } };
export default async function Layout({ children }: { children: React.ReactNode }) {
  const me = await requireMe('/admin');
  if (!me.role) notFound();
  return children;
}
