import { readFileSync } from 'node:fs';
import { isLocal } from './lib.mjs';
/** Baza online se acceptă numai cu certificatul emis de Supabase (autoritatea publică din supabase-ca.crt). */
export const CA_FILE = new URL('./supabase-ca.crt', import.meta.url);
export const dbSsl = (url) => (isLocal(url) ? false : { ca: readFileSync(CA_FILE, 'utf8'), rejectUnauthorized: true });
