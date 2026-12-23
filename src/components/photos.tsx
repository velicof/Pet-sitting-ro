'use client';
import { useEffect, useRef, useState } from 'react';
import { sb } from '@/lib/supabase-browser';
import { Icon } from './ui';
export async function upload(file: File, kind: 'listing' | 'profile' | 'pet' | 'chat' | 'journal', ref = ''): Promise<string> {
  let body: Blob = file;
  if (file.size > 1_500_000 || /hei[cf]/i.test(file.type + file.name)) {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
      const k = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
      const c = document.createElement('canvas');
      c.width = Math.round(bmp.width * k);
      c.height = Math.round(bmp.height * k);
      c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
      body = (await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.88))) ?? file;
    } catch {
      /* serverul decide dacă fișierul este valid */
    }
  }
  const f = new FormData();
  f.set('file', body, 'foto');
  f.set('kind', kind);
  f.set('ref', ref);
  const { AppError } = await import('@/lib/supabase-browser');
  let r: Response;
  try {
    r = await fetch('/api/upload', { method: 'POST', body: f });
  } catch {
    throw new AppError('network');
  }
  const j = await r
    .json()
    .catch(() => ({ error: r.status === 413 ? 'Fotografia este prea mare. Alege una sub 4 MB.' : 'Fotografia nu s-a încărcat.' }));
  if (!r.ok) {
    const e = new AppError('');
    e.message = j.error;
    throw e;
  }
  return j.path as string;
}
export function PhotoButton({
  onFile,
  busy,
  label = 'Adaugă fotografie',
  className = 'btn btn-line',
}: {
  onFile: (f: File) => void;
  busy?: boolean;
  label?: string;
  className?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={ref}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        aria-label={label}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) onFile(f);
        }}
      />
      <button type="button" className={className} disabled={busy} onClick={() => ref.current?.click()}>
        <Icon n="camera" />
        {busy ? 'Se încarcă…' : label}
      </button>
    </>
  );
}
/** Fotografie privată prin link temporar, valabil 5 minute. */
export function PrivatePhoto({
  path,
  alt,
  className = '',
  size = 'thumb',
}: {
  path: string;
  alt: string;
  className?: string;
  size?: 'thumb' | 'full';
}) {
  const [url, setUrl] = useState('');
  const [bad, setBad] = useState(false);
  const [n, setN] = useState(0);
  useEffect(() => {
    let on = true;
    sb()
      .storage.from('private-media')
      .createSignedUrl(size === 'thumb' ? path.replace('.webp', '_t.webp') : path, 300)
      .then(({ data }: { data: { signedUrl: string } | null }) => {
        if (on) {
          if (data) setUrl(data.signedUrl);
          else setBad(true);
        }
      });
    return () => {
      on = false;
    };
  }, [path, size, n]);
  if (bad)
    return <div className={`grid place-items-center bg-mist p-2 text-center text-sm text-soft ${className}`}>Fotografia nu este disponibilă</div>;
  return url ? (
    <img src={url} alt={alt} className={className} onError={() => (n < 1 ? setN(n + 1) : setBad(true))} />
  ) : (
    <div className={`animate-pulse bg-haze ${className}`} />
  );
}
