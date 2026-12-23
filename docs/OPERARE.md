# Operare

## Primul moderator

Nu există cont cu parolă prestabilită. Persoana își creează un cont obișnuit și confirmă e-mailul. Titularul bazei rulează apoi, în Supabase, SQL Editor:

```sql
insert into private.user_roles (user_id, role, granted_by)
select id, 'admin', 'sql-editor' from auth.users
where email = 'ADRESA' and email_confirmed_at is not null
on conflict (user_id) do update set role = excluded.role;
```

Rolul `admin` poate suspenda și un moderator; `moderator` nu poate. Retragerea: `delete from private.user_roles where user_id = '…';`. Pe calculatorul local există `node scripts/moderator.mjs ADRESA [moderator|admin|retrage]`. Rolurile nu pot fi schimbate din aplicație.

## Rutina zilnică, aproximativ 15 minute

1. **Cazuri**, cele urgente primele. Notează ce ai făcut și pune „În analiză”.
2. **Anunțuri.** Aprobă dacă descrierea se potrivește cu serviciul, fotografiile par proprii și nu apar telefon, adresă sau alte persoane. Respinge cu un motiv pe care omul îl poate rezolva. Un anunț aprobat și editat revine la verificare fără să dispară.
3. **Profiluri.** „Profil aprobat de moderator” înseamnă că ai citit profilul. Nu înseamnă identitate verificată.
4. **Cereri** și **Recenzii.** Ascunde doar conținutul care încalcă regulile. O recenzie negativă, dar civilizată, rămâne.
5. **Erori.** Dacă apar e-mailuri eșuate, verifică furnizorul SMTP.

Orice decizie cere un motiv, care apare în Istoric. O persoană afectată poate contesta din aplicație; de preferat, alt moderator analizează contestația.

## Incident

| Situație | În primele minute | Apoi |
|---|---|---|
| Pericol pentru un animal sau o persoană | Spune-le să sune la 112 sau la clinică. Aplicația nu înlocuiește urgențele. | Caz urgent. Păstrează legătura cu ambele părți până când animalul este în siguranță. |
| Animal pierdut ori rănit | Contactul de urgență și clinica din planul convenit | Cere fiecăreia faptele, cu ore. Nu stabili tu vinovatul. |
| Neprezentare | Verifică dacă celălalt poate găsi rapid o soluție | Marchează situația din rezervare. Repetarea justifică suspendarea. |
| Refuz de a înapoia animalul | Îndrumă proprietarul către poliție | Suspendă contul. Păstrează istoricul. |
| Plată cerută în avans, înșelătorie | Avertizează persoana să nu plătească | Suspendă contul și caută conturi asemănătoare. |
| Date personale expuse | Ascunde conținutul, oprește accesul | Notează ora și ce date. Evaluează cu specialistul notificarea ANSPDCP, care are termen de 72 de ore. |

Conversația se deschide numai dintr-un caz activ legat de rezervare, cu o justificare de minimum 15 caractere. Deschiderea se înregistrează.

Suspendarea oprește cererile și anunțurile noi, dar nu anulează rezervările active: persoanele pot vorbi și pot încheia îngrijirea. Blocarea între doi membri funcționează la fel.

Operatorul nu poate returna bani, pentru că nu i-a încasat, și nu garantează prestația.

## Copii de siguranță

Planul Supabase Free nu include copii automate. Săptămânal și înaintea oricărei migrații, din folderul proiectului, cu mediul local pornit:

```powershell
$env:COPIE_DB_URL="…"      # Supabase, Connect, Session pooler
$env:COPIE_API_URL="https://REF_PROIECT.supabase.co"
$env:COPIE_SECRET_KEY="…"  # Settings, API Keys; numai în această fereastră
npm.cmd run copie -- --la-distanta
npm.cmd run copie:verifica
```

Prima comandă salvează baza și fotografiile în `backups`. A doua le restaurează într-o bază separată, compară numărul de rânduri și amprenta fiecărui fișier, apoi șterge baza de probă. Copia conține date personale: păstreaz-o criptată și șterge-o după 30 de zile. Închide fereastra la final, ca să dispară cheile.

Restaurare reală: proiect Supabase nou, `pg_restore` din `baza.dump`, încărcarea fișierelor, `npm run online`, apoi schimbarea variabilelor din Vercel. Proiectul vechi rămâne neatins până la verificare.

## Publicare

Producția nu este publicată și cere acordul lui Ionel, după [verificările juridice](JURIDIC.md). Ordinea:

1. `npm run verifica` trece integral pe versiunea respectivă.
2. Copie de siguranță verificată.
3. `npx supabase db push --remote=REF --dry-run`, apoi fără `--dry-run`. Migrațiile adaugă; ștergerile de coloane se fac într-o versiune ulterioară.
4. Vercel, variabile pentru Production, cu `NEXT_PUBLIC_DEMO=0`. `PUBLIC_INDEXING=1` numai la lansare.
5. Deployment din `main`, apoi probă: căutare, cont, cerere, mesaj, confirmare, anulare.

## Revenire

- **Aplicația:** Vercel, Deployments, versiunea anterioară, Instant Rollback. Durează sub un minut și nu atinge baza.
- **Baza:** o migrație nouă care corectează. Restaurarea unei copii pierde ce s-a scris după ea, deci rămâne ultima soluție.
- **Oprire de urgență:** în Supabase, Authentication, dezactivează înscrierile noi. Rezervările active rămân accesibile.
