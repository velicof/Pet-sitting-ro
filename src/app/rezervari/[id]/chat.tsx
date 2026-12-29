'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { PhotoButton, PrivatePhoto, upload } from '@/components/photos';
import { Icon, Sheet } from '@/components/ui';
import { fmtInstantDay, fmtTime } from '@/lib/dates';
import { AppError, call, message, newKey, sb } from '@/lib/supabase-browser';
import type { Message } from '@/lib/types';
type Pending = { key: string; body: string; image: string | null; error: string; retry: boolean };
const COLS = 'id,sender_id,kind,body,image_path,created_at';
export function Chat({
  id,
  me,
  partner,
  first,
  open,
  why,
  onChanged,
}: {
  id: string;
  me: string;
  partner: string;
  first: Message[];
  open: boolean;
  why: string;
  onChanged: () => void;
}) {
  const [list, setList] = useState(first);
  const [wait, setWait] = useState<Pending[]>([]);
  const [text, setText] = useState('');
  const [live, setLive] = useState<'wait' | 'on' | 'off'>('wait');
  const [more, setMore] = useState(first.length === 50);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [zoom, setZoom] = useState('');
  const box = useRef<HTMLDivElement>(null);
  const last = useRef(first.at(-1)?.id ?? 0);
  const queue = useRef<Pending[]>([]);
  const changed = useRef(onChanged);
  useEffect(() => {
    changed.current = onChanged;
  }, [onChanged]);
  const merge = useCallback((rows: Message[]) => {
    if (!rows.length) return;
    last.current = Math.max(last.current, ...rows.map((r) => r.id));
    setList((cur) => {
      const m = new Map(cur.map((x) => [x.id, x]));
      rows.forEach((r) => m.set(r.id, r));
      return [...m.values()].sort((a, b) => a.id - b.id);
    });
  }, []);
  const read = useCallback(() => {
    if (document.visibilityState === 'visible') call('mark_read', { p_booking: id }).catch(() => undefined);
  }, [id]);
  const pull = useCallback(async () => {
    const before = last.current;
    const { data } = await sb().from('messages').select(COLS).eq('booking_id', id).gt('id', before).order('id').limit(200);
    if (data?.length) {
      merge(data as Message[]);
      read();
    }
  }, [id, merge, read]);
  const send = useCallback(
    async (p: Pending) => {
      try {
        const mid = await call<number>('send_message', { p_booking: id, p_key: p.key, p_body: p.body, p_image: p.image });
        queue.current = queue.current.filter((x) => x.key !== p.key);
        const { data } = await sb().from('messages').select(COLS).eq('id', mid).single();
        if (data) merge([data as Message]);
        setWait((w) => w.filter((x) => x.key !== p.key));
      } catch (e) {
        const net = /fetch|network|load failed/i.test(e instanceof AppError ? e.code : '');
        const f = { ...p, error: net ? 'Netrimis. Se retrimite când revine conexiunea.' : message(e), retry: net };
        queue.current = [...queue.current.filter((x) => x.key !== p.key), f];
        setWait((w) => w.map((x) => (x.key === p.key ? f : x)));
      }
    },
    [id, merge],
  );
  const push = (body: string, image: string | null = null) => {
    const p = { key: newKey(), body, image, error: '', retry: false };
    setWait((w) => [...w, p]);
    send(p);
  };
  useEffect(() => {
    let alive = true;
    const c = sb();
    read();
    const flush = () => {
      pull();
      queue.current.filter((p) => p.retry).forEach((p) => send(p));
    };
    const ch = c
      .channel(`booking:${id}`, { config: { private: true } })
      .on('broadcast', { event: 'message' }, () => pull())
      .on('broadcast', { event: 'changed' }, () => {
        pull();
        changed.current();
      });
    c.realtime.setAuth().then(() => {
      if (alive)
        ch.subscribe((s: string) => {
          if (!alive) return;
          setLive(s === 'SUBSCRIBED' ? 'on' : 'off');
          if (s === 'SUBSCRIBED') {
            // Ce s-a schimbat între încărcarea paginii și conectare nu mai vine ca eveniment.
            flush();
            changed.current();
          }
        });
    });
    const show = () => {
      if (document.visibilityState === 'visible') {
        flush();
        changed.current();
      }
    };
    const on = () => {
      flush();
      changed.current();
    };
    const off = () => setLive('off');
    document.addEventListener('visibilitychange', show);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    const t = setInterval(() => {
      if (document.visibilityState === 'visible' && ch.state !== 'joined') on();
    }, 15000);
    return () => {
      alive = false;
      clearInterval(t);
      document.removeEventListener('visibilitychange', show);
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
      c.removeChannel(ch);
    };
  }, [id, pull, read, send]);
  const count = list.length + wait.length;
  const tail = list.at(-1)?.id;
  useEffect(() => {
    const el = box.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [tail, wait.length]);
  const older = async () => {
    const { data } = await sb().from('messages').select(COLS).eq('booking_id', id).lt('id', list[0].id).order('id', { ascending: false }).limit(50);
    if (data) {
      merge(data as Message[]);
      setMore(data.length === 50);
    }
  };
  const photo = async (f: File) => {
    setBusy(true);
    setErr('');
    try {
      push('', await upload(f, 'chat', id));
    } catch (e) {
      setErr(message(e));
    }
    setBusy(false);
  };
  return (
    <section aria-label="Conversație" className="card flex h-[min(70dvh,44rem)] min-h-96 flex-col">
      <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
        <h2>Conversație</h2>
        {live === 'off' && (
          <span role="status" className="text-sm text-rust">
            Se reconectează…
          </span>
        )}
      </div>
      <div
        ref={box}
        data-testid="mesaje"
        role="log"
        aria-live="polite"
        tabIndex={0}
        aria-label="Mesaje"
        className="flex-1 space-y-2 overflow-y-auto px-3 py-3 sm:px-4"
      >
        {more && (
          <button type="button" className="link mx-auto block min-h-11" onClick={older}>
            Mesaje mai vechi
          </button>
        )}
        {!count && <p className="text-soft">Scrie primul mesaj. Povestiți despre rutină, program și cum se înțelege animalul cu alții.</p>}
        {list.map((m, i) => {
          const day = fmtInstantDay(m.created_at);
          const head = i === 0 || fmtInstantDay(list[i - 1].created_at) !== day;
          const mine = m.sender_id === me;
          return (
            <div key={m.id}>
              {head && <p className="py-2 text-center text-sm text-soft">{day}</p>}
              {m.kind === 'system' ? (
                <p className="mx-auto max-w-[90%] rounded-lg bg-mist px-3 py-2 text-center text-[.92rem] text-soft">{m.body}</p>
              ) : (
                <div className={`flex ${mine ? 'justify-end' : ''}`}>
                  <div className={`max-w-[82%] rounded-2xl px-3.5 py-2 ${mine ? 'rounded-br-md bg-voronet text-white' : 'rounded-bl-md bg-haze'}`}>
                    <span className="sr-only">{mine ? 'Tu' : partner}: </span>
                    {m.image_path && (
                      <button type="button" className="mb-1 block" aria-label="Deschide fotografia" onClick={() => setZoom(m.image_path!)}>
                        <PrivatePhoto path={m.image_path} alt="Fotografie din conversație" className="h-44 w-56 rounded-lg object-cover" />
                      </button>
                    )}
                    {m.body && <p className="pre">{m.body}</p>}
                    <time dateTime={m.created_at} className={`num block text-right text-xs ${mine ? 'text-white/85' : 'text-soft'}`}>
                      {fmtTime(m.created_at)}
                    </time>
                  </div>
                </div>
              )}
            </div>
          );
        })}
        {wait.map((p) => (
          <div key={p.key} className="flex justify-end">
            <div className="max-w-[82%] rounded-2xl rounded-br-md bg-haze px-3.5 py-2">
              <p className="pre">{p.body || 'Fotografie'}</p>
              {p.error ? (
                <p className="text-sm text-rust">
                  {p.error}{' '}
                  <button
                    type="button"
                    className="font-semibold underline"
                    onClick={() => {
                      setWait((w) => w.map((x) => (x.key === p.key ? { ...x, error: '' } : x)));
                      send({ ...p, error: '' });
                    }}
                  >
                    Încearcă din nou
                  </button>
                </p>
              ) : (
                <p className="text-right text-xs text-soft">se trimite…</p>
              )}
            </div>
          </div>
        ))}
      </div>
      {open ? (
        <form
          className="border-t border-line p-2.5"
          onSubmit={(e) => {
            e.preventDefault();
            if (!text.trim()) return;
            push(text.trim());
            setText('');
          }}
        >
          {err && (
            <p role="alert" className="px-1 pb-2 text-rust">
              {err}
            </p>
          )}
          <div className="flex items-end gap-2">
            <PhotoButton onFile={photo} busy={busy} label="Foto" className="btn btn-line flex-none px-3" />
            <textarea
              aria-label={`Mesaj pentru ${partner}`}
              rows={1}
              maxLength={3000}
              className="field max-h-32 flex-1 !min-h-11 resize-none"
              placeholder="Scrie un mesaj"
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && window.matchMedia('(pointer: fine)').matches) {
                  e.preventDefault();
                  e.currentTarget.form?.requestSubmit();
                }
              }}
            />
            <button className="btn btn-main size-11 flex-none p-0" aria-label="Trimite mesajul" disabled={!text.trim()}>
              <Icon n="send" />
            </button>
          </div>
        </form>
      ) : (
        <p className="border-t border-line px-4 py-3 text-soft">{why}</p>
      )}
      <Sheet open={!!zoom} onClose={() => setZoom('')} title="Fotografie">
        {zoom && <PrivatePhoto size="full" path={zoom} alt="Fotografie din conversație" className="max-h-[70dvh] w-full object-contain" />}
      </Sheet>
    </section>
  );
}
