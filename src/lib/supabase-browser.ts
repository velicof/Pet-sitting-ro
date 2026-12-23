'use client';
import { createBrowserClient } from '@supabase/ssr';
import { SUPABASE_KEY, SUPABASE_URL } from './config';
import { errorText } from './errors';
let client: ReturnType<typeof createBrowserClient> | null = null;
export const sb = () => (client ??= createBrowserClient(SUPABASE_URL, SUPABASE_KEY));
export class AppError extends Error {
  constructor(public code: string) {
    super(errorText(code));
  }
}
export async function call<T = unknown>(name: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await sb().rpc(name, args);
  if (error) throw new AppError(error.message);
  return data as T;
}
export const newKey = () =>
  crypto.randomUUID?.() ??
  '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) =>
    (+c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (+c / 4)))).toString(16),
  );
export const message = (e: unknown) => (e instanceof AppError ? e.message : errorText(e instanceof Error ? e.message : ''));
