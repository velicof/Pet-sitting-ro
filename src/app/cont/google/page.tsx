'use client';
import Link from '@/components/link';
import { useEffect, useState } from 'react';
import { safeNext } from '@/lib/domain';
import { sb } from '@/lib/supabase-browser';
export default function Page() {
  const [bad, setBad] = useState(false);
  useEffect(() => {
    let on = true;
    sb()
      .auth.getSession()
      .then(({ data }: { data: { session: unknown } }) => {
        if (!on) return;
        if (data.session) window.location.replace(safeNext(new URLSearchParams(window.location.search).get('next')));
        else setBad(true);
      });
    return () => {
      on = false;
    };
  }, []);
  return (
    <div className="wrap-narrow pt-10">
      {bad ? (
        <>
          <h1 className="mb-3">Conectarea nu a reușit</h1>
          <Link className="btn btn-main" href="/cont">
            Încearcă din nou
          </Link>
        </>
      ) : (
        <p role="status">Se conectează…</p>
      )}
    </div>
  );
}
