'use client';
import { useRouter } from 'next/navigation';
import { Icon, useAction } from '@/components/ui';
import { sb } from '@/lib/supabase-browser';
export function RemoveSearch({ id, label }: { id: string; label: string }) {
  const r = useRouter();
  const act = useAction();
  return (
    <button
      type="button"
      className="grid size-11 place-items-center rounded-lg hover:bg-mist"
      disabled={act.busy}
      aria-label={`Șterge căutarea ${label}`}
      onClick={() =>
        act.run(async () => {
          await sb().from('saved_searches').delete().eq('id', id);
          r.refresh();
        })
      }
    >
      <Icon n="x" size={18} />
    </button>
  );
}
