# Configurare online

Aplicația are nevoie de două servicii: un proiect Supabase dedicat, în Uniunea Europeană, și un proiect Vercel separat. Cheile nu se scriu în chat, în Git sau în capturi.

## Preview privat

Proiectul Vercel `pet-sitting-ro` există, este conectat la acest repository și are activă protecția „Vercel Authentication” pe toate adresele. Un push nu publică nimic automat (`vercel.json`). Ramura `preview` este cea din care se fac instalările de probă; `main` ar fi considerată producție.

Baza online este instalată și conectată din 23 decembrie 2026. Variabilele sunt setate numai pentru Preview și nu conțin secrete; `WORKER_TOKEN` și `CRON_SECRET` lipsesc intenționat, fiindcă trimiterea e-mailurilor rulează numai în producție.

Pentru alt proiect Supabase, de pe calculatorul titularului contului Supabase, din folderul proiectului:

```powershell
npm.cmd run online -- REF_PROIECT https://ADRESA_PREVIEW --demo
```

`REF_PROIECT` este codul de 20 de litere din adresa proiectului Supabase. `ADRESA_PREVIEW` este adresa afișată în Vercel pentru ramura `preview`, fără bară la final.

Comanda deschide browserul pentru autentificare, arată numele și regiunea proiectului, apoi:

1. instalează migrațiile care lipsesc;
2. arată diferențele pentru autentificare și cere confirmare: adresa aplicației, confirmarea e-mailului, parola de minimum 10 caractere;
3. creează jetonul notificărilor și programează la 5 minute expirările și mementourile, direct în bază;
4. scrie valorile pentru Vercel în `.env.online`, ignorat de Git;
5. cu `--demo`, cere parola bazei și adaugă datele fictive. Fără `--demo`, baza rămâne goală și conturile demo nu apar.

Apoi, în Vercel: proiectul `pet-sitting-ro`, Settings, Environment Variables, Import .env, fișierul `.env.online`, bifat **doar Preview**. După aceea Deployments, ultimul preview, Redeploy. Verificare: `/api/health` trebuie să răspundă `{"ok":true}`.

Pasul nu a putut fi rulat până la capăt din mediul de construcție, care nu are acces la acel cont Supabase. Părțile locale au fost verificate: migrațiile de la zero, programarea în bază, formatul configurării.

## Variabile

| Variabilă | Rol | Secretă |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | adresa și cheia publicabilă; accesul este limitat de regulile din bază | nu |
| `NEXT_PUBLIC_SITE_URL` | adresa din e-mailuri și linkuri | nu |
| `NEXT_PUBLIC_APP_NAME` | denumirea de lucru | nu |
| `NEXT_PUBLIC_DEMO` | `1` arată conturile demo; în producție `0` | nu |
| `NEXT_PUBLIC_GOOGLE_AUTH` | `1` arată butonul Google, după configurare | nu |
| `PUBLIC_INDEXING` | `1` permite motoarele de căutare, numai în producție | nu |
| `WORKER_TOKEN`, `CRON_SECRET` | procesul de notificări | da |
| `SMTP_URL`, `MAIL_FROM` | trimiterea e-mailurilor | da |

Aplicația nu folosește cheia administrativă Supabase. Nu o adăuga în Vercel.

## E-mail

Serviciul inclus în Supabase trimite numai către membrii organizației Supabase și cel mult 2 mesaje pe oră. Pentru persoane din afară este obligatoriu un furnizor SMTP și un domeniu verificat. Două locuri de completat:

- Supabase, Authentication, SMTP: confirmarea contului și recuperarea parolei. Pe planul Free, proiectele create după 3 iunie 2026 pot folosi șabloanele românești din `supabase/templates` numai după configurarea SMTP. Până atunci mesajele sunt cele implicite, în engleză. Aplicația acceptă ambele forme de link.
- Vercel, `SMTP_URL` (de forma `smtps://utilizator:parola@server:465`) și `MAIL_FROM`: notificările despre rezervări.

Variante fără cost, verificate pe 29 decembrie 2026:

- **Pentru proba proprietarului:** un cont nou pe preview, creat cu adresa unui membru al organizației Supabase, poate primi mesajul de confirmare prin serviciul inclus. Limita de 2 mesaje pe oră este comună cu recuperarea parolei.
- **Pentru pilot:** [Brevo](https://www.brevo.com/free-smtp-server) are un plan gratuit de 300 de e-mailuri pe zi, fără card, și cere un domeniu verificat. Fără cost suplimentar rămâne numai dacă există deja un domeniu; altfel domeniul se plătește anual. Verificarea adaugă înregistrări DNS, deci se face numai cu acordul proprietarului domeniului. Datele SMTP se introduc direct în [Supabase](https://supabase.com/docs/guides/auth/auth-smtp), nu în chat sau în repository.

Confirmarea adresei de e-mail rămâne activă în toate variantele.

Fără SMTP, notificările rămân vizibile în aplicație, iar mesajele așteaptă în coadă.

## Procesul programat

`vercel.json` cheamă `/api/cron` la 5 minute, dar Vercel rulează aceste sarcini numai în producție. În preview, expirările și mementourile merg prin baza de date, iar e-mailurile de rezervare nu pleacă automat.

## Google

1. În Google Cloud creează un client OAuth de tip „Web application”, cu adresa de retur `https://REF_PROIECT.supabase.co/auth/v1/callback`.
2. În Supabase, Authentication, Providers, Google, completează ID-ul și secretul.
3. În Vercel pune `NEXT_PUBLIC_GOOGLE_AUTH=1` și fă Redeploy.

Butonul rămâne ascuns până atunci. Vârsta minimă se cere separat la prima acțiune.

## Testele online

`playwright.online.config.ts` rulează parcursul complet pe preview, cu conturile demo. Citește parola din `.env.online`, un fișier ignorat de Git; `npm run verifica` reface `.env.demo` numai pentru baza locală. Testele își creează anunțul propriu, îl arhivează la final și nu ocupă calendarul conturilor demo.
