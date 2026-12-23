# Raport de teste

Rulat pe 23 decembrie 2026, ora 16:41 (România), pe commitul `23f5185`, printr-o singură comandă pornită de la zero: `npm run verifica`. Oricine o poate repeta. După acest commit s-au adăugat numai documente, capturi și scriptul care le face.

Mediu: Linux, Node 22.24.0, Next.js 16.5.3, React 19.3, Playwright 1.63.0 cu Chromium și WebKit, PostgreSQL din Supabase local în Docker.

## Rezultat

| Etapă | Trecute | Eșuate | Omise |
|---|---|---|---|
| Teste unitare | 13 | 0 | 0 |
| Teste SQL și drepturi de acces | 37 | 0 | 0 |
| Scenarii în Chromium, telefon și desktop | 54 | 0 | 1 |
| Scenarii în WebKit, motorul Safari | 8 | 0 | 0 |

Au trecut și instalarea curată, baza refăcută din migrații, ESLint, TypeScript, build-ul, pornirea, configurația de producție fără date demo, copia de siguranță restaurată într-o bază separată, proba cu 10.000 de anunțuri și `npm audit` cu 0 vulnerabilități.

Scenariul omis este ghidul de cinci minute pe desktop. Folosește conturile demo comune, deci rulează o singură dată, pe telefon, unde a trecut.

## Scenariile cerute

| Nr. | Ce s-a verificat | Rezultat |
|---|---|---|
| T01 | Anunț nou, fotografii, moderare, editare, pauză, reactivare | trecut |
| T02 | Cazare 3 nopți, întâlnire, acord comun, 270 lei, comision 0 | trecut, și în WebKit |
| T03 | „Doar gratuit”, plimbare până la final, total 0 | trecut, și în WebKit |
| T04 | Cerere publicată, două oferte private, o singură rezervare | trecut |
| T05 | Tarif respins la „Doar gratuit”, și în bază | trecut |
| T06 | Două animale și o noapte specială, 360 lei | trecut |
| T07 | Șase vizite 210 lei, cinci vizite 175 lei | trecut |
| T08 | Oferta schimbată anulează acordul, modificarea refuzată păstrează originalul | trecut |
| T09 | Ultimul loc cerut simultan, intervale adiacente, schimbarea orei | trecut |
| T10 | Terț, persoană blocată și vizitator fără acces la date private | trecut |
| T11 | Raport, decizie, istoric, suspendare, contestație | trecut |
| T12 | Două ferestre, reconectare, e-mail oprit, predare, recenzii | trecut, și în WebKit |
| T13 | „Rezervă din nou” la prețul actual, fără date vechi | trecut |
| T14 | Localitate fără rezultate, fără diacritice, recuperare, export, ștergere | trecut |
| T15 | Refacere de la zero, demo, restaurare, producție fără demo, test de bază pe preview | trecut, cu proba online de mai jos |
| T16 | Statistici: 2 finalizări, 270 lei, venit 0 lei, fără date de test | trecut |

Drepturile de acces sunt testate cu conturi obișnuite și cheia publică. Accesul administrativ la baza locală este folosit doar pentru pregătirea datelor și pentru a citi rezultatul.

Ecranele fiecărui rol sunt verificate automat la 360, 390, 768 și 1440 px: fără derulare laterală și fără abateri WCAG 2.2 AA detectate de axe. O unealtă automată nu găsește toate problemele de accesibilitate.

## Proba online, 23 decembrie 2026

Un scenariu, `tests/online/roluri.spec.ts`, rulat pe preview cu telefon simulat și două ferestre, plus un al treilea cont și un vizitator. **1 trecut, 0 eșuat.** A verificat: 270 lei și 0 lei, comision 0, mesaj primit fără reîncărcare, acordul ambelor părți, nicio eroare în consolă. Al treilea cont și vizitatorul nu au putut citi rezervarea, oferta, mesajele, detaliile de predare, jurnalul sau fotografia privată și nu au putut accepta în locul altcuiva.

Paginile principale au răspuns în 0,4 până la 0,6 secunde.

## Viteză

| Căutare pe 10.021 de anunțuri | Mediană | 95% sub |
|---|---|---|
| Drumul Taberei, 5 km, 3 nopți, 874 de rezultate | 397 ms | 479 ms |
| Doar gratuit, 25 km, fără date | 27 ms | 35 ms |
| Toată țara, după preț | 75 ms | 96 ms |

Sunt timpi din baza locală, pe 4 nuclee, fără rețea. Prima încărcare transferă circa 326 KB pe pagina principală, 370 KB la căutare și 394 KB la anunț, măsurate în aceeași zi, înaintea ultimelor corecturi.

## Defecte găsite la probe și reparate

- Butonul „Confirmă rezervarea” se muta cu 24 px când răspundea cealaltă parte, iar o apăsare se putea pierde. După reparare, apăsarea nu s-a mai pierdut în 20 de repetări în WebKit. Trei dintre acele repetări au căzut din alt motiv: testele creaseră peste 24 de anunțuri și cel căutat era pe pagina a doua.
- Punctul ales pe hartă putea rămâne sub cartelă sau sub alt punct.
- Ora relativă producea o eroare de afișare când se schimba minutul în timpul încărcării.
- Pe telefon se încărca și harta de desktop, invizibilă.
- Linkul implicit Supabase de confirmare a contului nu era acceptat.
- Istoricul moderării afișa coduri tehnice în engleză.

Primele trei au fost găsite de verificarea completă anterioară, care avea 3 scenarii eșuate. Nicio aserțiune nu a fost slăbită pentru a trece.

## Ce nu a fost testat

- Un telefon fizic. S-au folosit dimensiuni și atingeri simulate.
- Pornirea pe un calculator cu Windows. Comenzile și ghidul sunt pregătite pentru el, dar au rulat pe Linux.
- `npm run online` într-un cont real. Baza online a fost instalată din editorul SQL Supabase, cu aceleași migrații.
- Crearea unui cont nou și recuperarea parolei pe preview, care cer primirea unui e-mail.
- Livrarea e-mailurilor către o cutie reală. Local ajung în Mailpit.
- Trafic simultan mare și un audit de securitate independent.
