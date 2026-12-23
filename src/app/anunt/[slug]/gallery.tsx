'use client';
import dynamic from 'next/dynamic';
import { useState } from 'react';
import { Icon, Sheet } from '@/components/ui';
import { publicPhoto } from '@/lib/config';
const ZoneMap = dynamic(() => import('@/components/map'), { ssr: false, loading: () => <div className="h-72 rounded-card bg-mist" /> });
export const ListingMap = ({ lat, lon, county, km }: { lat: number; lon: number; county: string; km: number }) => (
  <ZoneMap className="h-72 rounded-card border border-line" center={{ lat, lon }} county={county} zoom={12} circleKm={km} />
);
export function Gallery({ photos, title }: { photos: { path: string; alt: string }[]; title: string }) {
  const [at, setAt] = useState<number | null>(null);
  if (!photos.length)
    return (
      <div className="grid h-48 place-items-center rounded-card bg-haze text-voronet">
        <Icon n="paw" size={56} />
      </div>
    );
  return (
    <>
      <div
        className={`grid h-64 gap-2 overflow-hidden rounded-card sm:h-96 ${photos.length > 2 ? 'grid-cols-[2fr_1fr] grid-rows-2' : photos.length === 2 ? 'grid-cols-2' : ''}`}
      >
        {photos.slice(0, 3).map((p, i) => (
          <button
            key={p.path}
            type="button"
            onClick={() => setAt(i)}
            aria-label={
              i === 2 && photos.length > 3 ? `Vezi toate ${photos.length} fotografiile` : `Deschide fotografia ${i + 1} din ${photos.length}`
            }
            className={`relative min-h-0 overflow-hidden ${i === 0 && photos.length > 2 ? 'row-span-2' : ''}`}
          >
            <img
              src={publicPhoto(p.path, i > 0)}
              alt={p.alt || `${title}, fotografia ${i + 1}`}
              className="h-full w-full bg-haze object-cover"
              fetchPriority={i ? 'auto' : 'high'}
            />
            {i === 2 && photos.length > 3 && (
              <span className="absolute inset-0 grid place-items-center bg-ink/55 font-bold text-white">Vezi toate {photos.length}</span>
            )}
          </button>
        ))}
      </div>
      <Sheet open={at !== null} onClose={() => setAt(null)} title={`Fotografia ${(at ?? 0) + 1} din ${photos.length}`}>
        {at !== null && (
          <>
            <img src={publicPhoto(photos[at].path)} alt={photos[at].alt || title} className="max-h-[62dvh] w-full rounded-lg object-contain" />
            <div className="mt-3 flex justify-between">
              <button type="button" className="btn btn-line" disabled={at === 0} onClick={() => setAt(at - 1)}>
                Înapoi
              </button>
              <button type="button" className="btn btn-line" disabled={at === photos.length - 1} onClick={() => setAt(at + 1)}>
                Următoarea
              </button>
            </div>
          </>
        )}
      </Sheet>
    </>
  );
}
export function Share({ url, title }: { url: string; title: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-line"
      onClick={async () => {
        try {
          if (navigator.share) await navigator.share({ url, title });
          else {
            await navigator.clipboard.writeText(url);
            setOk(true);
            setTimeout(() => setOk(false), 2500);
          }
        } catch {
          /* renunțat */
        }
      }}
    >
      <Icon n="share" />
      <span aria-live="polite">{ok ? 'Link copiat' : 'Distribuie'}</span>
    </button>
  );
}
