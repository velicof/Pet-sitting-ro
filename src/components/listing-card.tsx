'use client';
import Link from '@/components/link';
import { publicPhoto } from '@/lib/config';
import { lei, priceLabel, SERVICE, units } from '@/lib/domain';
import type { SearchItem } from '@/lib/types';
import { Favorite } from './favorite';
import { Icon, Rating } from './ui';
export function ListingCard({
  l,
  href,
  signed,
  back,
  compare,
  onCompare,
  eager = false,
}: {
  l: SearchItem;
  href: string;
  signed: boolean;
  back: string;
  compare?: boolean;
  onCompare?: () => void;
  eager?: boolean;
}) {
  return (
    <article className="card relative grid grid-cols-[7.500rem_1fr] overflow-hidden sm:grid-cols-[13rem_1fr]" data-testid="anunt">
      {l.photo ? (
        // Imaginea nu dă înălțimea rândului, deci cardul nu se mișcă la încărcare.
        <div className="relative min-h-40 bg-haze">
          <img
            src={publicPhoto(l.photo, true)}
            alt=""
            loading={eager ? 'eager' : 'lazy'}
            className="absolute inset-0 h-full w-full object-cover"
          />
        </div>
      ) : (
        <div className="grid min-h-40 place-items-center bg-haze text-voronet">
          <Icon n="paw" size={36} />
        </div>
      )}
      <div className="absolute left-2 top-2 z-10">
        <Favorite id={l.id} on={l.favorite} signed={signed} name={l.title} back={back} />
      </div>
      <div className="flex min-w-0 flex-col p-3 sm:p-4">
        <h3 className="line-clamp-2 text-[1.05rem]">
          <Link href={href} className="after:absolute after:inset-0">
            {l.title}
          </Link>
        </h3>
        <p className="text-[.95rem] text-soft">
          {l.first_name}, {l.place.split(',').slice(0, 2).join(',')}
          {l.km !== null && (l.km < 0.5 ? ', în zona căutată' : `, la ~${String(l.km).replace('.', ',')} km`)}
        </p>
        <div className="my-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[.92rem]">
          <Rating rating={l.rating} reviews={l.reviews} />
          {l.experience_years > 0 && (
            <span className="hidden sm:inline">{l.experience_years === 1 ? 'un an' : `${l.experience_years} ani`} cu animale</span>
          )}
          {l.fenced_yard && <span className="hidden sm:inline">curte împrejmuită</span>}
        </div>
        <div className="num mt-auto flex flex-wrap items-end justify-between gap-x-3">
          <p>
            <strong className={`text-lg ${l.mode === 'GRATUIT' ? 'text-leaf' : ''}`}>{priceLabel(l)}</strong>
            {l.duration_min && <span className="hint"> · {l.duration_min} min</span>}
            {l.quote && l.mode !== 'GRATUIT' && (
              <span className="block text-[.95rem]">
                {lei(l.quote.total_bani)} în total, {units(l.service, l.quote.units)}
              </span>
            )}
          </p>
          {onCompare && (
            <label className="check relative z-10 text-[.92rem]">
              <input type="checkbox" checked={compare} onChange={onCompare} />
              Compară
            </label>
          )}
        </div>
        <span className="sr-only">{SERVICE[l.service].name}</span>
      </div>
    </article>
  );
}
