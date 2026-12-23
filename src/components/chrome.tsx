'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import type { Me } from '@/lib/types';
import { leave } from './session';
import { Avatar, Icon } from './ui';
export const Logo = ({ name }: { name: string }) => (
  <Link href="/" className="flex items-center gap-2 font-display text-xl font-extrabold tracking-tight text-voronet-deep">
    <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="15" cy="15" r="12.500" fill="#ffc83a" />
      <path
        d="M4.500 11c6-4 14-4 21 1M3 17c8-5 17-4 24 1M7 24c5-5 13-6 19-3M10 4c-3 7-3 15 1 22M18 3c4 7 5 15 1 23"
        fill="none"
        stroke="#17307a"
        strokeWidth="1.700"
        strokeLinecap="round"
      />
      <path d="M25 24c2 1 4 3 5.500 5" fill="none" stroke="#17307a" strokeWidth="2" strokeLinecap="round" />
    </svg>
    {name}
  </Link>
);
export function Header({ me, name }: { me: Me | null; name: string }) {
  const path = usePathname();
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (menu.current) menu.current.open = false;
  }, [path]);
  const item = 'flex min-h-11 items-center rounded-lg px-3 hover:bg-mist';
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-paper">
      <a href="#continut" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-paper focus:p-3">
        Sari la conținut
      </a>
      <div className="wrap flex h-16 items-center justify-between gap-2">
        <Logo name={name} />
        <nav aria-label="Principală" className="flex items-center gap-1">
          <Link href="/cauta" className={`${item} hidden font-semibold md:flex`}>
            Caută
          </Link>
          <Link href="/anunturi" className={`${item} hidden font-semibold md:flex`}>
            Ofer îngrijire
          </Link>
          <Link href="/cereri" className={`${item} hidden font-semibold md:flex`}>
            Cereri
          </Link>
          {me ? (
            <>
              <Link href="/panou" className={`${item} hidden font-semibold md:flex`}>
                Rezervări
              </Link>
              <Link
                href="/notificari"
                className="relative grid size-11 place-items-center rounded-lg hover:bg-mist"
                aria-label={me.unread ? `Notificări, ${me.unread} necitite` : 'Notificări'}
              >
                <Icon n="bell" size={23} />
                {me.unread > 0 && (
                  <span className="num absolute right-0.5 top-0.5 min-w-5 rounded-full bg-sun px-1 text-center text-xs font-bold leading-5">
                    {me.unread > 99 ? '99+' : me.unread}
                  </span>
                )}
              </Link>
              <details
                ref={menu}
                className="relative"
                onKeyDown={(e) => {
                  if (e.key === 'Escape' && menu.current) {
                    menu.current.open = false;
                    menu.current.querySelector('summary')?.focus();
                  }
                }}
              >
                <summary
                  aria-label="Contul meu"
                  className="grid size-11 list-none place-items-center rounded-full [&::-webkit-details-marker]:hidden"
                >
                  <Avatar name={me.first_name} photo={me.photo} size={38} />
                </summary>
                <div className="absolute right-0 mt-2 w-64 rounded-card border border-line bg-paper p-2 shadow-lift">
                  <p className="truncate px-3 py-2 font-semibold">{me.first_name}</p>
                  {[
                    ['/panou', 'Rezervările mele'],
                    ['/animale', 'Animalele mele'],
                    ['/anunturi', 'Anunțurile mele'],
                    ['/calendar', 'Calendarul meu'],
                    ['/cereri', 'Cereri de îngrijire'],
                    ['/favorite', 'Favorite și căutări'],
                    ['/setari', 'Setări cont'],
                    ...(me.role ? [['/admin', 'Moderare']] : []),
                  ].map(([h, t]) => (
                    <Link key={h} href={h} className={item}>
                      {t}
                    </Link>
                  ))}
                  <button type="button" className={`${item} w-full text-left font-semibold text-rust`} onClick={() => leave()}>
                    Ieși din cont
                  </button>
                </div>
              </details>
            </>
          ) : (
            <Link href="/cont" className="btn btn-line">
              Intră în cont
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
export function BottomNav({ signed }: { signed: boolean }) {
  const path = usePathname();
  if (/^\/(anunt|rezervari)\//.test(path)) return null;
  const items = [
    ['/', 'search', 'Caut'],
    ['/cereri', 'list', 'Cereri'],
    ['/panou', 'chat', 'Rezervări'],
    ['/anunturi', 'home', 'Ofer'],
    [signed ? '/setari' : '/cont', 'user', 'Cont'],
  ];
  return (
    <nav aria-label="Secțiuni" className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-paper pb-[env(safe-area-inset-bottom)] md:hidden">
      <ul className="grid grid-cols-5">
        {items.map(([h, i, t]) => {
          const on = h === '/' ? path === '/' || path === '/cauta' : path.startsWith(h);
          return (
            <li key={h}>
              <Link
                href={h}
                aria-current={on ? 'page' : undefined}
                className={`flex min-h-14 flex-col items-center justify-center text-[.8rem] ${on ? 'font-bold text-voronet' : 'text-soft'}`}
              >
                <Icon n={i} size={22} />
                {t}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
