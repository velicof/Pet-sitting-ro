# Starea proiectului

23 decembrie 2026

| Folosire | Verdict |
|---|---|
| Locală, cu date demo | **Gata de probă.** Verificată automat pe Linux, încă neîncercată pe un calculator cu Windows. |
| Pilot privat | **Încă nu.** Lipsesc baza online, e-mailul propriu și răspunsurile juridice marcate „blocant”. |
| Producție | **Nu.** Nu este publicată și cere acordul explicit al proprietarului. |

## Ce funcționează

Căutare cu listă și hartă, cinci servicii, tarif sau gratuit, cereri cu oferte private, conversație, întâlnire, acord comun pe aceeași versiune, modificare, anulare, predare, jurnal cu fotografii, recenzii reciproce, „Rezervă din nou”, calendar comun, raportare, blocare, moderare, statistici, export și ștergere de cont. Comisionul este 0.

Rezultatele sunt în [raportul de teste](docs/RAPORT-TESTE.md), imaginile în [docs/capturi](docs/capturi).

## Preview

https://pet-sitting-ro-git-preview-velicofs-projects.vercel.app

Este protejat de autentificarea Vercel. Pornește, dar afișează „baza de date nu este conectată încă”.

## Următorul pas

Conectarea bazei online, cu comanda `npm run online`, apoi importul fișierului `.env.online` în Vercel, numai pentru Preview, și Redeploy. Pașii sunt în [docs/CONFIGURARE.md](docs/CONFIGURARE.md). Comanda nu a fost încă rulată pe un cont real.

## Diferențe față de Rover

- Fără plată, garanție, asigurare sau verificarea identității prin aplicație.
- Fără traseu GPS la plimbare.
- Harta arată limite administrative și zone aproximative, nu străzi.
- Aplicație web instalabilă, nu aplicație din magazin. Notificările apar în aplicație și pe e-mail.
