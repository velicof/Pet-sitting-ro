# Starea proiectului

23 decembrie 2026

| Folosire | Verdict |
|---|---|
| Locală, cu date demo | **Gata de probă.** Verificată automat pe Linux, încă neîncercată pe un calculator cu Windows. |
| Preview privat, cu conturi demo | **Gata de probă.** |
| Pilot privat | **Încă nu.** Lipsesc e-mailul propriu și răspunsurile juridice marcate „blocant”. |
| Producție | **Nu.** Nu este publicată și cere acordul explicit al proprietarului. |

## Ce funcționează

Căutare cu listă și hartă, cinci servicii, tarif sau gratuit, cereri cu oferte private, conversație, întâlnire, acord comun pe aceeași versiune, modificare, anulare, predare, jurnal cu fotografii, recenzii reciproce, „Rezervă din nou”, calendar comun, raportare, blocare, moderare, statistici, export și ștergere de cont. Comisionul este 0.

Rezultatele sunt în [raportul de teste](docs/RAPORT-TESTE.md), imaginile în [docs/capturi](docs/capturi).

## Preview

https://pet-sitting-ro-git-preview-velicofs-projects.vercel.app

Este protejat de autentificarea Vercel și funcționează cu baza online din Frankfurt. Conturile demo sunt la `/demo`, iar parola lor comună este în Supabase, la Vault, cu numele `parola_demo`.

Verificat online pe 23 decembrie 2026, cu două conturi demo: cazare de 270 lei și plimbare gratuită, ambele cu comision 0, mesaje în timp real, acordul ambelor părți și izolarea datelor față de un al treilea cont și de vizitatori.

## Următorul pas

Proba proprietarului, ca proprietar și ca îngrijitor. Pentru persoane din afara organizației Supabase lipsește serviciul de e-mail: fără el nu primesc linkul de confirmare a contului.

## Diferențe față de Rover

- Fără plată, garanție, asigurare sau verificarea identității prin aplicație.
- Fără traseu GPS la plimbare.
- Harta arată limite administrative și zone aproximative, nu străzi.
- Aplicație web instalabilă, nu aplicație din magazin. Notificările apar în aplicație și pe e-mail.
