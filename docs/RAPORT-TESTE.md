# Raport de teste

29 decembrie 2026, etapa 2. Versiunea testată: `0c1433c`.

Mediu: Linux, Node 22.24.0, Next.js 16.5.3, React 19.3, Playwright 1.63.0 cu Chromium și WebKit, PostgreSQL din Supabase local în Docker.

## Local

| Etapă | Trecute | Eșuate | Omise | Commit |
|---|---|---|---|---|
| Teste unitare | 13 | 0 | 0 | `4d814a4` |
| Teste SQL și drepturi de acces | 39 | 0 | 0 | `4d814a4` |
| Scenarii în Chromium, telefon și desktop | 59 | 0 | 0 | `0c1433c` |
| Scenarii în WebKit, motorul Safari | 9 | 0 | 0 | `0c1433c` |
| Parcursul complet și cele două oferte, telefon și desktop | 4 | 0 | 0 | `0c1433c` |
| Același parcurs în WebKit, 360 px | 2 | 0 | 0 | `0c1433c` |

`npm run verifica`, pornit de la zero pe `4d814a4`, a trecut toate etapele, cu o excepție: 58 de scenarii Chromium trecute și unul eșuat, calendarul închis și redeschis repede de la tastatură. Era un defect real. După reparație testul a fost întărit cu cinci redeschideri și a trecut de 24 de ori din 24, apoi au fost reluate toate scenariile din browser. La prima reluare au căzut alte două, fiindcă anunțurile lăsate de teste împingeau anunțul căutat pe pagina a doua de rezultate; testele își arhivează acum anunțurile, iar reluarea completă a trecut 59 din 59. Între cele două commituri s-au schimbat numai dialogul comun și testele, deci etapele fără browser nu au fost repetate.

Parcursul complet local a căzut o dată pe ambele formate după multe rulări, fiindcă Ana atinsese limita de 15 cereri pe oră. Contorul a fost golit numai în baza locală de test, limita a rămas neschimbată, iar reluarea a trecut.

Au trecut și instalarea curată, baza refăcută din migrații, ESLint, TypeScript, build-ul, configurația de producție fără date demo, copia de siguranță restaurată separat, căutarea pe 10.000 de anunțuri și `npm audit` cu 0 vulnerabilități.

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

## Online, pe preview, 29 decembrie 2026

Dispozitive simulate, sesiuni separate, fără schimbarea ceasului, fără stări modificate manual.

| Scenariu | Telefon 390 px | Desktop 1440 px |
|---|---|---|
| Anunț, aprobare, cerere, mesaje, acord, predare, jurnal cu fotografie, final, recenzii, „Rezervă din nou”, anulare | trecut pe `0c1433c` | trecut pe `9d6505d` |
| Cerere publică, oferte private de 0 și 50 lei, alegere, anulare | trecut pe `0c1433c` | trecut pe `9d6505d` |
| 270 lei și 0 lei, acces refuzat unui al treilea cont și vizitatorilor | trecut pe 23 decembrie | trecut pe `9d6505d` |

Prima rulare online a etapei a eșuat la afișarea jurnalului: noutatea sosită în timpul încărcării se pierdea. Defectul a fost reparat și are test propriu.

Neconfirmat online, dar verificat local cu timp controlat sau cutie poștală locală: confirmarea contului și recuperarea parolei prin e-mail, publicarea unei recenzii singure după 14 zile, încheierea de către o singură parte după 48 de ore. Un cont nou încercat pe preview cu o adresă fictivă a fost refuzat de serviciul Supabase și nu a creat nimic.

## Supabase Security Advisor

0 erori, 54 de avertismente (64 înainte) și 2 informări. Nimic nu a fost ascuns, nicio politică nu a fost relaxată.

| Cauză | Nr. | Impact și decizie |
|---|---|---|
| Funcții apelabile de utilizatori autentificați | 45 | Este API-ul aplicației. Fiecare funcție verifică utilizatorul, iar cele de administrare verifică rolul. Rămân. |
| Funcții apelabile de vizitatori | 8 | Cinci sunt căutarea și anunțurile publice. Trei sunt pentru procesul programat și cer un secret. Rămân. |
| Verificarea parolelor compromise | 1 | Disponibilă numai pe planul Supabase Pro. Rămâne dezactivată la buget 0. |
| Tabele cu RLS fără politici (informare) | 2 | Accesul direct este interzis tuturor, intenționat. |

Cele 10 dispărute: 7 funcții fără `search_path` fix și 3 funcții de proces retrase utilizatorilor autentificați. Drepturile au fost reverificate online cu vizitator, proprietar, îngrijitor și moderator.

## Viteză

| Căutare pe 10.021 de anunțuri | Mediană | 95% sub |
|---|---|---|
| Drumul Taberei, 5 km, 3 nopți, 874 de rezultate | 304 ms | 370 ms |
| Doar gratuit, 25 km, fără date | 30 ms | 37 ms |
| Toată țara, după preț | 62 ms | 84 ms |

Sunt timpi din baza locală, pe 4 nuclee, fără rețea. Prima încărcare transferă circa 326 KB pe pagina principală, 370 KB la căutare și 394 KB la anunț, măsurate pe 23 decembrie.

## Defecte reparate în etapa 2

- Oferta la o cerere publică era refuzată când îngrijitorul avea altă durată în anunț.
- Noutățile sosite între încărcare și conectarea în timp real nu apăreau.
- O rezervare nepredată la timp avea un buton care dădea eroare.
- Calendarul închis și redeschis foarte repede putea rămâne închis.

Fiecare are test de regresie.

## Defecte reparate pe 23 decembrie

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
- Confirmarea unui cont nou și recuperarea parolei pe preview, care cer primirea unui e-mail.
- Livrarea e-mailurilor către o cutie reală. Local ajung în Mailpit.
- Trafic simultan mare și un audit de securitate independent.
