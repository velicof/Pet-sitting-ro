'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { call } from '@/lib/supabase-browser';
import type { Place } from '@/lib/types';
import { Icon } from './ui';
export function PlaceInput({
  label = 'Localitate sau cartier',
  value,
  id,
  onChange,
  invalid,
  hint,
}: {
  label?: string;
  value: string;
  id: number | null;
  onChange: (id: number | null, label: string, kind?: string) => void;
  invalid?: boolean;
  hint?: string;
}) {
  const [text, setText] = useState(value);
  const [items, setItems] = useState<Place[]>([]);
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const [state, setState] = useState<'' | 'none' | 'err'>('');
  const uid = useId();
  const seq = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const search = (q: string) => {
    clearTimeout(timer.current);
    const n = ++seq.current;
    if (q.trim().length < 2) {
      setItems([]);
      setOpen(false);
      return;
    }
    timer.current = setTimeout(async () => {
      try {
        const r = await call<Place[]>('search_places', { p_q: q });
        if (n !== seq.current) return;
        setItems(r);
        setAt(0);
        setState(r.length ? '' : 'none');
        setOpen(true);
      } catch {
        if (n === seq.current) {
          setItems([]);
          setState('err');
          setOpen(true);
        }
      }
    }, 160);
  };
  const pick = (p: Place) => {
    seq.current++;
    setText(p.label);
    setOpen(false);
    onChange(p.id, p.label, p.kind);
  };
  return (
    <div className="relative">
      <label className="label" htmlFor={uid}>
        {label}
      </label>
      <div className="relative">
        <Icon n="pin" size={18} className="pointer-events-none absolute left-3 top-3 text-soft" />
        <input
          id={uid}
          className="field pl-9"
          role="combobox"
          aria-expanded={open}
          aria-controls={`${uid}-l`}
          aria-autocomplete="list"
          aria-activedescendant={open && items[at] ? `${uid}-${at}` : undefined}
          aria-invalid={invalid || undefined}
          aria-describedby={hint ? `${uid}-h` : undefined}
          autoComplete="off"
          placeholder="ex. Drumul Taberei"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (id) onChange(null, '');
            search(e.target.value);
          }}
          onFocus={() => {
            if (!id && items.length) setOpen(true);
          }}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setOpen(false);
              return;
            }
            if (!open || !items.length) return;
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setAt((at + 1) % items.length);
            }
            if (e.key === 'ArrowUp') {
              e.preventDefault();
              setAt((at + items.length - 1) % items.length);
            }
            if (e.key === 'Enter') {
              e.preventDefault();
              pick(items[at]);
            }
          }}
        />
      </div>
      {hint && (
        <p id={`${uid}-h`} className="hint mt-1">
          {hint}
        </p>
      )}
      {open && (
        <ul
          id={`${uid}-l`}
          role="listbox"
          aria-label="Locuri găsite"
          className="absolute z-30 mt-1 max-h-72 w-full overflow-y-auto rounded-lg border border-line bg-paper py-1 shadow-lift"
        >
          {items.map((p, i) => (
            <li
              key={p.id}
              id={`${uid}-${i}`}
              role="option"
              aria-selected={i === at}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(p);
              }}
              className={`min-h-11 px-3 py-2.5 ${i === at ? 'bg-haze' : ''}`}
            >
              {p.label}
            </li>
          ))}
          {!items.length && (
            <li role="option" aria-selected="false" aria-disabled="true" className="px-3 py-2.5 text-soft">
              {state === 'err' ? 'Nu există conexiune. Încearcă din nou.' : 'Nu am găsit locul. Verifică numele.'}
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
