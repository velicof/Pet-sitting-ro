'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { sb } from '@/lib/supabase-browser';
import { Icon } from './ui';
export function Favorite({
  id,
  on: initial,
  signed,
  name,
  back,
  wide = false,
}: {
  id: string;
  on: boolean;
  signed: boolean;
  name: string;
  back: string;
  wide?: boolean;
}) {
  const [on, setOn] = useState(initial);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={wide ? undefined : on ? `Scoate ${name} din favorite` : `Adaugă ${name} la favorite`}
      disabled={busy}
      className={wide ? 'btn btn-line' : 'grid size-11 place-items-center rounded-full bg-paper shadow-lift'}
      onClick={async (e) => {
        e.preventDefault();
        if (!signed) {
          router.push(`/cont?next=${encodeURIComponent(back)}`);
          return;
        }
        setBusy(true);
        const q = on ? await sb().from('favorites').delete().eq('listing_id', id) : await sb().from('favorites').insert({ listing_id: id });
        if (!q.error || q.error.code === '23505') setOn(!on);
        setBusy(false);
      }}
    >
      <Icon n="heart" fill={on} className={on ? 'text-rust' : ''} />
      {wide && (on ? 'Salvat' : 'Salvează')}
    </button>
  );
}
