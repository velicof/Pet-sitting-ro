'use client';
import { useRouter } from 'next/navigation';
import { Alert, Icon, SERVICE_ICON, useAction } from '@/components/ui';
import { SERVICE, SERVICES } from '@/lib/domain';
import { call, newKey, sb } from '@/lib/supabase-browser';
export function NewListing() {
  const router = useRouter();
  const act = useAction();
  return (
    <>
      <div className="grid gap-2 sm:grid-cols-2">
        {SERVICES.map((s) => (
          <button
            key={s}
            type="button"
            disabled={act.busy}
            className="card flex min-h-18 items-center gap-3 p-3 text-left hover:border-voronet"
            onClick={() =>
              act.run(async () => {
                await call('open_sitter_calendar');
                const id = newKey();
                const { error } = await sb().from('listings').insert({ id, service: s });
                if (error) throw new Error(error.message);
                router.push(`/anunturi/${id}`);
              })
            }
          >
            <Icon n={SERVICE_ICON[s]} size={26} className="text-voronet" />
            <span>
              <strong className="block">{SERVICE[s].name}</strong>
              <span className="hint">{SERVICE[s].hint}</span>
            </span>
          </button>
        ))}
      </div>
      <div className="mt-3">
        <Alert>{act.error}</Alert>
      </div>
    </>
  );
}
