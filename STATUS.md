# Starea proiectului

29 decembrie 2026, etapa 2

| Folosire | Verdict |
|---|---|
| Locală, cu date demo | **Gata de probă.** Verificată automat pe Linux, încă neîncercată pe un calculator cu Windows. |
| Preview privat, cu conturi demo | **Gata de probă de la căutare până la recenzie și a doua rezervare.** |
| Pilot privat | **Încă nu.** Lipsesc e-mailul propriu și răspunsurile juridice marcate „blocant”. |
| Producție | **Nu.** Nu este publicată și cere acordul explicit al proprietarului. |

## Ce funcționează

Căutare cu listă și hartă, cinci servicii, tarif sau gratuit, cereri cu oferte private, conversație, întâlnire, acord comun pe aceeași versiune, modificare, anulare, predare, jurnal cu fotografii, recenzii reciproce, „Rezervă din nou”, calendar comun, raportare, blocare, moderare, statistici, export și ștergere de cont. Comisionul este 0.

Rezultatele sunt în [raportul de teste](docs/RAPORT-TESTE.md), imaginile în [docs/capturi](docs/capturi).

## Preview

https://pet-sitting-ro-git-preview-velicofs-projects.vercel.app

Este protejat de autentificarea Vercel și funcționează cu baza online din Frankfurt. Conturile demo sunt la `/demo`, iar parola lor comună este în Supabase, la Vault, cu numele `parola_demo`.

Verificat online pe 29 decembrie 2026, în două sesiuni separate, Ana și Mihai, pe telefon și desktop simulate: anunț nou aprobat de moderator, cerere, mesaje, acord comun, predare, jurnal cu fotografie, final, recenzii în ambele sensuri, „Rezervă din nou” la prețul schimbat și anulare. La fel, o cerere publică cu două oferte private, una gratuită și una contra cost. Versiunea servită acum, `0c1433c`, a fost reverificată online pe telefon; desktopul online a fost verificat pe `9d6505d`.

Revenire: în Vercel, versiunile anterioare de preview din `4d814a4`, `9d6505d` și `1d13344` rămân disponibile. Migrația `20261229000100` este compatibilă și cu ele și are notele de anulare în fișier.

## Etapa 2, ce s-a schimbat

- Un îngrijitor cu altă durată în anunț nu putea trimite nicio ofertă la o cerere publică. Acum poate, cu tarif explicit sau gratuit.
- O noutate sosită între încărcarea paginii și conectarea în timp real se pierdea până la reîncărcare.
- O rezervare confirmată, dar nepredată la timp, oferea un buton care dădea eroare. Acum explică situația și se poate închide.
- Jurnalul și recenzia stau imediat sub „Ce urmează”.
- Un calendar închis și redeschis foarte repede putea rămâne închis.
- `/demo` are și Elena, și Simona, pentru proba cu două oferte. Pagina de cont explică limita de e-mail din preview.
- Supabase Security Advisor: de la 64 la 54 de avertismente, 0 erori. Detaliile sunt în raport.

## Următorul pas

1. Proba proprietarului din [ghidul de cinci minute](README.md#cinci-minute-de-probă), pe telefonul lui și pe Windows.
2. Pentru pilot: serviciu de e-mail propriu ([configurare](docs/CONFIGURARE.md#e-mail)) și răspunsurile marcate „blocant” în [verificările juridice](docs/JURIDIC.md).

## Diferențe față de Rover

- Fără plată, garanție, asigurare sau verificarea identității prin aplicație.
- Fără traseu GPS la plimbare.
- Harta arată limite administrative și zone aproximative, nu străzi.
- Aplicație web instalabilă, nu aplicație din magazin. Notificările apar în aplicație și pe e-mail.
