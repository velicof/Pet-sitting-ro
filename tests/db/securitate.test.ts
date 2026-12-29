import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Client } from 'pg';
import { anon, code, confirmed, db, day, listing, nights, ok, person, pet, request, uuid, type Person } from './helpers';
let sql: Client, s: Person, o: Person, third: Person, blocked: Person, mod: Person, dog: string, l: string, b: string;
const px = Buffer.from('UklGRiQAAABXRUJQVlA4IBgAAAAwAQCdASoBAAEAAwA0JaQAA3AA/vuUAAA=', 'base64');
beforeAll(async () => {
  sql = await db();
  [s, o, third, blocked, mod] = await Promise.all(['Gazda', 'Ana', 'Terț', 'Blocat', 'Mod'].map((n) => person(sql, n)));
  await sql.query(`insert into private.user_roles(user_id, role) values ($1,'moderator')`, [mod.id]);
  dog = await pet(o);
  await ok(
    o.c.from('pet_private').upsert({
      pet_id: dog,
      vet_name: 'Dr. Secret',
      emergency_phone: '0711111111',
      care_instructions: 'x',
      restrictions: '',
      allergies: '',
      vet_phone: '',
      emergency_name: '',
    }),
  );
  l = await listing(s, sql, 'boarding', { max_pets: 1 });
  await ok(s.c.from('sitter_settings').update({ home_capacity: 3 }).eq('user_id', s.id));
  b = await confirmed(o, s, l, nights(5, 2), [dog]);
  await ok(o.c.rpc('save_handover', { p_booking: b, p: { phone: '0722222222', address: 'Strada Ascunsă 1' } }));
  await ok(o.c.rpc('send_message', { p_booking: b, p_key: uuid(), p_body: 'mesaj secret' }));
  await ok(o.c.from('blocks').insert({ blocked_id: blocked.id }));
});
afterAll(() => sql.end());
const TABLES = [
  'bookings',
  'proposals',
  'messages',
  'message_reads',
  'meetings',
  'meeting_checks',
  'booking_handover',
  'care_entries',
  'pet_private',
  'pets',
  'profile_private',
  'care_requests',
  'cases',
  'audit_events',
  'notifications',
  'blocks',
  'saved_searches',
  'favorites',
  'sitter_settings',
  'sitter_weekly',
  'sitter_exceptions',
];
describe('T10: acces privat', () => {
  it('vizitatorul nu citește tabele private', async () => {
    for (const t of TABLES) {
      const { data, error } = await anon().from(t).select('*').limit(1);
      expect(error?.code ?? (data?.length === 0 ? 'gol' : 'EXPUS'), t).toMatch(/42501|gol/);
    }
  });
  it('un terț și un utilizator blocat nu văd nimic din rezervare', async () => {
    for (const p of [third, blocked]) {
      for (const t of ['bookings', 'proposals', 'messages', 'booking_handover', 'care_entries', 'pet_private', 'pets', 'meetings'])
        expect(await ok(p.c.from(t).select('*')), t).toEqual([]);
      expect(await ok(p.c.rpc('get_booking', { p_id: b }))).toBeNull();
      expect(await code(p.c.rpc('send_message', { p_booking: b, p_key: uuid(), p_body: 'x' }))).toBe('rezervare_inexistenta');
      expect(await code(p.c.rpc('accept_proposal', { p_booking: b, p_version: 1 }))).toBe('rezervare_inexistenta');
    }
    expect(await ok(mod.c.from('messages').select('*'))).toEqual([]);
    expect(await ok(mod.c.from('booking_handover').select('*'))).toEqual([]);
  });
  it('blocarea oprește cererile noi în ambele sensuri', async () => {
    const lb = await listing(blocked, sql, 'boarding');
    expect(await code(request(o, lb, nights(40, 1), [dog]))).toBe('contact_blocat');
    const r = await ok(o.c.rpc('search_listings', { p: { service: 'boarding', place_id: 900001, limit: 50, demo: true } }));
    expect(r.items.map((x: any) => x.id)).not.toContain(lb);
  });
  it('datele private se deschid după confirmare și se închid la anulare și la 48 h după finalizare', async () => {
    const s2 = await person(sql, 'Fereastra');
    const l2 = await listing(s2, sql, 'boarding');
    const r = await ok<string>(request(o, l2, nights(60, 1), [dog]));
    expect(await ok(s2.c.from('pets').select('id'))).toHaveLength(1);
    expect(await ok(s2.c.from('pet_private').select('*'))).toEqual([]);
    expect((await ok(s2.c.rpc('get_booking', { p_id: r }))).pets[0].private).toBeNull();
    await ok(s2.c.rpc('accept_proposal', { p_booking: r, p_version: 1 }));
    await ok(o.c.rpc('accept_proposal', { p_booking: r, p_version: 1 }));
    expect(await ok(s2.c.from('pet_private').select('vet_name'))).toEqual([{ vet_name: 'Dr. Secret' }]);
    await sql.query(`update public.bookings set status='completed', completed_at=now()-interval '49 hours' where id=$1`, [r]);
    expect(await ok(s2.c.from('pet_private').select('*'))).toEqual([]);
    expect((await ok(s2.c.rpc('get_booking', { p_id: r }))).handover).toBeNull();
    const r2 = await confirmed(o, s2, l2, nights(63, 1), [dog]);
    await ok(o.c.rpc('cancel_booking', { p_booking: r2, p_reason: 'test' }));
    expect(await ok(s2.c.from('pet_private').select('*'))).toEqual([]);
    expect(await ok(s2.c.from('pets').select('id'))).toEqual([]);
  });
  it('fișiere private: RLS și linkuri care expiră', async () => {
    const path = `chat/${b}/${uuid()}.webp`;
    await ok(o.c.storage.from('private-media').upload(path, px, { contentType: 'image/webp' }));
    expect((await s.c.storage.from('private-media').download(path)).error).toBeNull();
    for (const c of [third.c, blocked.c, mod.c, anon()]) {
      expect((await c.storage.from('private-media').download(path)).error).not.toBeNull();
      expect((await c.storage.from('private-media').createSignedUrl(path, 60)).data).toBeNull();
    }
    expect((await third.c.storage.from('private-media').upload(`chat/${b}/${uuid()}.webp`, px, { contentType: 'image/webp' })).error).not.toBeNull();
    expect(
      (await third.c.storage.from('public-media').upload(`listing/${s.id}/${uuid()}.webp`, px, { contentType: 'image/webp' })).error,
    ).not.toBeNull();
    expect(
      (await o.c.storage.from('private-media').upload(`chat/${b}/x.html`, Buffer.from('<script>'), { contentType: 'text/html' })).error,
    ).not.toBeNull();
    const u = (await ok(o.c.storage.from('private-media').createSignedUrl(path, 2))).signedUrl;
    expect((await fetch(u)).status).toBe(200);
    await new Promise((r) => setTimeout(r, 3200));
    expect((await fetch(u)).ok).toBe(false);
  });
  it('canalele private resping terții', async () => {
    const sub = async (p: Person, topic: string) => {
      await p.c.realtime.setAuth((await p.c.auth.getSession()).data.session!.access_token);
      return new Promise<string>((res) => {
        const t = setTimeout(() => res('TIMED_OUT'), 8000);
        p.c.channel(topic, { config: { private: true } }).subscribe((st) => {
          if (st !== 'CLOSED') {
            clearTimeout(t);
            res(st);
          }
        });
      });
    };
    expect(await sub(o, `booking:${b}`)).toBe('SUBSCRIBED');
    expect(await sub(third, `booking:${b}`)).toBe('CHANNEL_ERROR');
    expect(await sub(third, `user:${o.id}`)).toBe('CHANNEL_ERROR');
    await Promise.all([o.c.removeAllChannels(), third.c.removeAllChannels()]);
  });
  it('cererea publică nu expune identitatea sau datele exacte pentru servicii la domiciliu', async () => {
    const ls = await listing(s, sql, 'drop_in');
    expect(ls).toBeTruthy();
    const r = await ok<string>(
      o.c.rpc('create_care_request', {
        p_key: uuid(),
        p: {
          service: 'drop_in',
          place_id: 900001,
          schedule: { from: day(9), to: day(10), times: ['09:00'], duration: 30 },
          pet_ids: [dog],
          budget_mode: 'BUGET_DESCHIS',
        },
      }),
    );
    const list = await ok(s.c.rpc('list_care_requests'));
    const it0 = list.items.find((x: any) => x.id === r);
    expect(it0.schedule).toBeNull();
    expect(it0.starts_at).toBeNull();
    const txt = JSON.stringify(it0);
    for (const x of ['Ana', 'Rex', o.id, 'owner']) expect(txt).not.toContain(x);
    expect(await ok(third.c.rpc('get_care_request', { p_id: r }))).toBeNull();
    expect((await ok(third.c.rpc('list_care_requests'))).eligible).toBe(false);
  });
});
describe('T11: roluri și moderare', () => {
  it('nimeni nu își schimbă rolul, starea sau aprobarea', async () => {
    for (const patch of [{ status: 'active' }, { approved_at: new Date().toISOString() }, { is_demo: false }])
      expect((await third.c.from('profiles').update(patch).eq('id', third.id)).error?.code).toBe('42501');
    expect((await s.c.from('listings').update({ status: 'approved' }).eq('id', l)).error?.code).toBe('42501');
    expect((await s.c.from('reviews').insert({ rating: 5 })).error?.code).toBe('42501');
    expect((await o.c.from('proposals').update({ total_bani: 1 }).eq('booking_id', b)).error?.code).toBe('42501');
    await third.c.auth.updateUser({ data: { role: 'admin', is_admin: true } });
    expect(await code(third.c.rpc('mod_queue', { p_tab: 'anunturi' }))).toBe('acces_interzis');
    expect(await code(third.c.rpc('mod_user', { p_id: s.id, p_action: 'suspend', p_reason: 'test' }))).toBe('acces_interzis');
    expect(await code(third.c.rpc('admin_metrics', { p_from: day(0), p_to: day(0) }))).toBe('acces_interzis');
    expect(
      (
        await third.c
          .schema('private' as any)
          .from('user_roles')
          .select('*')
      ).error,
    ).not.toBeNull();
    expect(await code(anon().rpc('worker_claim_emails', { p_token: 'x' }))).toBe('acces_interzis');
  });
  it('raport → moderator → istoric; suspendarea păstrează rezervarea activă', async () => {
    const c = await ok<string>(
      o.c.rpc('open_case', { p: { kind: 'incident', booking_id: b, reason: 'comportament', details: 'detalii', severity: 'urgent' } }),
    );
    expect(await ok(third.c.from('cases').select('id'))).toEqual([]);
    expect((await ok(mod.c.rpc('mod_queue', { p_tab: 'cazuri' }))).map((x: any) => x.id)).toContain(c);
    expect(await code(mod.c.rpc('mod_open_conversation', { p_case: c, p_reason: 'scurt' }))).toBe('justificare_scurta');
    const conv = await ok(mod.c.rpc('mod_open_conversation', { p_case: c, p_reason: 'Verific incidentul raportat de proprietar' }));
    expect(JSON.stringify(conv)).toContain('mesaj secret');
    await ok(mod.c.rpc('mod_user', { p_id: s.id, p_action: 'suspend', p_reason: 'Incident grav' }));
    const audit = await ok(mod.c.from('audit_events').select('action,reason').eq('actor_id', mod.id));
    expect(audit.map((a: any) => a.action)).toEqual(expect.arrayContaining(['conversation_open', 'user_suspend']));
    expect(await code(request(third, l, nights(20, 1), [await pet(third, 'Pufi')]))).toBe('anunt_indisponibil');
    expect(await code(s.c.rpc('open_sitter_calendar'))).toBe('cont_suspendat');
    await ok(s.c.rpc('send_message', { p_booking: b, p_key: uuid(), p_body: 'Sunt aici' }));
    await sql.query(`update public.bookings set starts_at=now() where id=$1`, [b]);
    expect(await ok(s.c.rpc('start_care', { p_booking: b }))).toBe('in_progress');
    await ok(s.c.rpc('open_case', { p: { kind: 'appeal', reason: 'contestatie', details: 'Vă rog să reanalizați' } }));
    await ok(mod.c.rpc('mod_case', { p_id: c, p_status: 'resolved', p_resolution: 'Clarificat cu ambele părți' }));
    await ok(mod.c.rpc('mod_user', { p_id: s.id, p_action: 'restore', p_reason: 'Contestație admisă' }));
  });
  it('T01: ciornă → moderare → publicat → pauză → reactivare', async () => {
    const id = uuid();
    await ok(s.c.from('listings').insert({ id, service: 'day_care' }));
    expect(await code(s.c.rpc('set_listing_status', { p_id: id, p_action: 'submit' }))).toBe('anunt_incomplet');
    await ok(
      s.c
        .from('listings')
        .update({ title: 'Zi', description: 'D', pricing_mode: 'GRATUIT', place_id: 900001, species: ['pisica'] })
        .eq('id', id),
    );
    expect(await code(s.c.rpc('set_listing_status', { p_id: id, p_action: 'submit' }))).toBe('foto_necesara');
    await ok(s.c.from('listing_photos').insert({ listing_id: id, path: `listing/${s.id}/a.webp` }));
    await ok(s.c.rpc('set_listing_status', { p_id: id, p_action: 'submit' }));
    const found = async () =>
      (await ok(anon().rpc('search_listings', { p: { service: 'day_care', place_id: 900001, limit: 50, demo: true } }))).items.some(
        (x: any) => x.id === id,
      );
    expect(await found()).toBe(false);
    await ok(mod.c.rpc('mod_listing', { p_id: id, p_decision: 'approve', p_reason: 'Complet' }));
    expect(await found()).toBe(true);
    await ok(s.c.rpc('set_listing_status', { p_id: id, p_action: 'pause' }));
    expect(await found()).toBe(false);
    await ok(s.c.rpc('set_listing_status', { p_id: id, p_action: 'resume' }));
    expect(await found()).toBe(true);
    await ok(s.c.from('listings').update({ title: 'Titlu nou' }).eq('id', id));
    expect((await ok(mod.c.rpc('mod_queue', { p_tab: 'anunturi' }))).map((x: any) => x.id)).toContain(id);
  });
});
describe('T14 și T16', () => {
  it('conturile demo nu apar fără semnul mediului de test', async () => {
    const f = async (demo: boolean) =>
      (await ok(anon().rpc('search_listings', { p: { service: 'boarding', limit: 50, demo } }))).items.filter((x: any) => x.demo).length;
    const g = await person(sql, 'Vizibil');
    await listing(g, sql, 'boarding');
    expect(await f(true)).toBeGreaterThan(0);
    expect(await f(false)).toBe(0);
  });
  it('începutul comun aduce cartierul și orașul înaintea satelor', async () => {
    const f = async (q: string) => (await ok(anon().rpc('search_places', { p_q: q }))).map((x: { label: string }) => x.label);
    expect((await f('ghenc'))[0]).toContain('Ghencea');
    expect((await f('timi')).slice(0, 2).join()).toContain('Timișoara');
    expect((await f('drumul t'))[0]).toContain('Drumul Taberei');
  });
  it('căutare fără diacritice și localități cu nume repetat', async () => {
    const f = async (q: string) => (await ok(anon().rpc('search_places', { p_q: q }))).map((x: any) => x.label);
    expect((await f('drumul taberei'))[0]).toContain('Drumul Taberei');
    expect((await f('bucuresti'))[0]).toBe('București');
    expect((await f('iasi'))[0]).toContain('Iași');
    expect((await f('sectorul 6'))[0]).toContain('Sectorul 6');
    expect((await f('cluj napoca'))[0]).toContain('Cluj-Napoca');
    expect((await f('drumul tabrei')).join()).toContain('Drumul Taberei');
  });
  it('ștergerea contului este blocată de rezervări active, apoi anonimizează', async () => {
    const x = await person(sql, 'Plec');
    const p = await pet(x, 'Fetița');
    const s2 = await person(sql, 'Gazdă nouă');
    const l2 = await listing(s2, sql, 'boarding');
    const bk = await confirmed(x, s2, l2, nights(33, 1), [p]);
    const exp = await ok(x.c.rpc('export_my_data'));
    expect(exp.animale[0].name).toBe('Fetița');
    expect(JSON.stringify(exp)).not.toContain('Gazdă nouă');
    expect(await code(x.c.rpc('delete_my_account', { p_confirm: 'STERGE' }))).toBe('rezervari_active');
    await ok(x.c.rpc('cancel_booking', { p_booking: bk, p_reason: 'Plec' }));
    await ok(x.c.rpc('delete_my_account', { p_confirm: 'STERGE' }));
    expect((await x.c.auth.signInWithPassword({ email: x.email, password: 'Parola-test-1' })).error).not.toBeNull();
    expect((await sql.query('select first_name,status from public.profiles where id=$1', [x.id])).rows[0]).toEqual({
      first_name: 'Cont șters',
      status: 'deleted',
    });
    expect(JSON.stringify(await ok(s2.c.rpc('get_booking', { p_id: bk })))).not.toContain('Fetița');
  });
  it('T16: 270 + 0 finalizate, 150 anulată → 2 finalizări, 270 lei, venit 0; demo separat', async () => {
    const [h, ow] = [await person(sql, 'Metrici'), await person(sql, 'Client')];
    const p = await pet(ow);
    const COUNTY = 'TL';
    const tulcea = (await sql.query(`select id from public.places where name='Tulcea' and kind='uat'`)).rows[0].id;
    const l3 = await listing(h, sql, 'boarding', { place_id: tulcea });
    const l4 = await listing(h, sql, 'walking', { place_id: tulcea, pricing_mode: 'GRATUIT', base_price_bani: null });
    const l5 = await listing(h, sql, 'day_care', { place_id: tulcea, base_price_bani: 15000 });
    const done = async (x: string) => {
      await sql.query(`update public.bookings set status='in_progress' where id=$1`, [x]);
      await ok(h.c.rpc('finish_care', { p_booking: x }));
      await ok(ow.c.rpc('finish_care', { p_booking: x }));
    };
    const get = (demo: boolean) => ok(mod.c.rpc('admin_metrics', { p_from: day(-1), p_to: day(1), p_county: COUNTY, p_demo: demo }));
    const base = await get(true);
    await done(await confirmed(ow, h, l3, nights(3, 3), [p]));
    await done(await confirmed(ow, h, l4, { from: day(8), to: day(8), times: ['10:00'], duration: 30 }, [p]));
    await ok(
      ow.c.rpc('cancel_booking', {
        p_booking: await confirmed(ow, h, l5, { from: day(9), to: day(9), start_time: '09:00', end_time: '17:00' }, [p]),
        p_reason: 'test',
      }),
    );
    const m = await get(true);
    expect([
      m.completed - base.completed,
      m.agreed_value_bani - base.agreed_value_bani,
      m.cancelled - base.cancelled,
      m.platform_revenue_bani,
    ]).toEqual([2, 27000, 1, 0]);
    expect(await get(false)).toMatchObject({ completed: 0, agreed_value_bani: 0, needs: 0 });
  });
  it('cozile de e-mail reîncearcă și nu dublează', async () => {
    await sql.query(
      `insert into private.worker_tokens values ('worker', encode(extensions.digest('jeton-test','sha256'),'hex')) on conflict (name) do update set token_hash=excluded.token_hash`,
    );
    const n = (await sql.query(`select id from private.email_outbox where sent_at is null order by id desc limit 1`)).rows[0].id;
    await sql.query(`update private.email_outbox set next_attempt_at=now()+interval '1 day' where id<>$1 and sent_at is null`, [n]);
    const claim = () => ok<any[]>(anon().rpc('worker_claim_emails', { p_token: 'jeton-test' }));
    const [a, c] = await Promise.all([claim(), claim()]);
    expect(a.length + c.length).toBe(1);
    await ok(anon().rpc('worker_email_result', { p_token: 'jeton-test', p_id: n, p_ok: false, p_error: 'SMTP oprit' }));
    expect(await claim()).toEqual([]);
    await sql.query('update private.email_outbox set next_attempt_at=now() where id=$1', [n]);
    expect(await claim()).toHaveLength(1);
    await ok(anon().rpc('worker_email_result', { p_token: 'jeton-test', p_id: n, p_ok: true }));
    expect(await claim()).toEqual([]);
  });
  it('nicio funcție proprie nu are search_path variabil, iar întreținerea nu este chemată din conturi', async () => {
    const f = await sql.query(`select p.oid::regprocedure::text f from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname in ('public','private') and not exists (select 1 from unnest(coalesce(p.proconfig,'{}')) c where c like 'search_path=%')`);
    expect(f.rows).toEqual([]);
    const w = await sql.query(
      `select count(*)::int n from pg_proc p where p.proname like 'worker\\_%' and has_function_privilege('authenticated', p.oid, 'execute')`,
    );
    expect(w.rows[0].n).toBe(0);
  });
});
