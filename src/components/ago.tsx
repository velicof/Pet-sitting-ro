import { ago } from '@/lib/dates';
/** Timpul relativ se poate schimba între server și telefon; diferența de un minut nu este o eroare. */
export const Ago = ({ at, before = '' }: { at: string; before?: string }) => (
  <time dateTime={at} suppressHydrationWarning>
    {before}
    {ago(at)}
  </time>
);
