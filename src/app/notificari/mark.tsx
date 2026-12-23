'use client';
import { useRouter } from 'next/navigation';
import { useAction } from '@/components/ui';
import { sb } from '@/lib/supabase-browser';
export function MarkAll() {
  const r = useRouter();
  const act = useAction();
  return (
    <button
      type="button"
      className="btn btn-line"
      disabled={act.busy}
      onClick={() =>
        act.run(async () => {
          await sb().from('notifications').update({ read_at: new Date().toISOString() }).is('read_at', null);
          r.refresh();
        })
      }
    >
      Marchează toate ca citite
    </button>
  );
}
