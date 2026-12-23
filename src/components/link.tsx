import NextLink from 'next/link';
import type { ComponentProps } from 'react';
/** Navigare fără preîncărcare: paginile sunt personale și dinamice, iar cererile în avans ar consuma date și server degeaba. */
export default function Link(p: ComponentProps<typeof NextLink>) {
  return <NextLink prefetch={false} {...p} />;
}
