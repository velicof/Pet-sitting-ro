export const APP_NAME = process.env.NEXT_PUBLIC_APP_NAME || 'Ghemotoc';
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '');
export const IS_DEMO = process.env.NEXT_PUBLIC_DEMO === '1';
/** Preview pe Supabase fără SMTP propriu: serviciul inclus scrie numai membrilor organizației. */
export const MAIL_LIMITED = IS_DEMO && /\.supabase\.co/.test(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '');
export const MAIL_NOTE =
  'Mediu de test: confirmarea și recuperarea ajung numai la membrii proiectului Supabase. Pentru probă, folosește „Conturi demo”.';
export const GOOGLE_AUTH = process.env.NEXT_PUBLIC_GOOGLE_AUTH === '1';
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';
export const TERMS_VERSION = 'pilot-2026-12';
export const publicPhoto = (path: string, thumb = false) =>
  `${SUPABASE_URL}/storage/v1/object/public/public-media/${thumb ? path.replace(/\.webp$/, '_t.webp') : path}`;
