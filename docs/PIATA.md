# Rover și piața din România

Surse consultate la 22 și 23 decembrie 2026. **O** înseamnă observat pe pagini publice, **D** declarat de operator în documentația lui, **I** ipoteza noastră. Zonele cu cont din Rover nu au fost accesate, deci ecranele lor nu sunt descrise ca observate.

## Matricea Rover

| Mecanism | Dovadă | Soluția noastră | Stare | Rută | Test |
|---|---|---|---|---|---|
| Servicii: cazare, house sitting, vizite, îngrijire de zi, plimbare, dresaj | D [servicii](https://support.rover.com/hc/en-us/articles/205979666-What-services-are-offered-on-Rover) | Primele cinci. Fără dresaj, neinclus în mandat | gata | `/cauta` | T02, T03, T07 |
| Căutare după loc, date, animal, cu filtre și hartă | D [căutare](https://support.rover.com/hc/en-us/articles/203062280-How-do-I-find-a-sitter-or-dog-walker-for-my-pet) | Fără cont, cu cartiere, fără diacritice, hartă proprie | gata | `/`, `/cauta` | T02, T14 |
| Contactarea mai multor îngrijitori | D, aceeași sursă | Comparație până la trei și cerere publicată cu oferte private | gata | `/compara`, `/cereri` | T04 |
| Tarif pentru animal suplimentar, sărbători, durată, preluare târzie | D [tarife](https://support.rover.com/hc/en-us/articles/208655356-How-do-I-manage-my-rates-for-additional-services) | Suplimente explicite, nopți speciale, a doua durată. Fără tarif separat de pui, pisică suplimentară sau îmbăiere | gata, redus intenționat | `/anunturi` | T06, T07 |
| Ajutor gratuit | nu am găsit | „Gratuit” ales separat pe fiecare serviciu | gata, diferență proprie | `/anunturi` | T03, T05 |
| Meet & Greet înainte de rezervare | D [întâlnire](https://support.rover.com/hc/en-us/articles/202838464-What-are-the-best-practices-for-Meet-Greets) | Propunere, acceptare, reprogramare, listă de discutat. Nu confirmă rezervarea | gata | `/rezervari/…` | T02 |
| Ambele părți acceptă rezervarea | D, aceeași sursă | Acord pe aceeași versiune; orice schimbare cere un acord nou | gata | `/rezervari/…` | T02, T08 |
| Modificare trimisă de îngrijitor, acceptată de client în 72 h | D [modificări](https://support.rover.com/hc/en-us/articles/115005121123-How-do-I-modify-a-booking) | Oricare poate propune. Originalul rămâne până la acord | gata, mai flexibil | `/rezervari/…` | T08 |
| Rover Card: fotografii, mesaj, traseu, nevoi, hrană, apă, ore | D [raport](https://support.rover.com/hc/en-us/articles/211573246-What-are-Rover-Cards-and-how-do-I-send-them) | Jurnal cu start, final, fotografii, hrană, apă, plimbare, litieră, observații | gata, fără GPS | `/rezervari/…` | T12 |
| Rezervare repetată precompletată | D [repetare](https://support.rover.com/hc/en-us/articles/208406613-How-do-I-rebook-with-a-sitter-or-dog-walker) | Aceeași gazdă și animale, date noi, preț actual | gata | `/rezervari/…` | T13 |
| Plată în aplicație, comision, garanție | D [raport SEC 2023](https://www.sec.gov/Archives/edgar/data/1826018/000182601823000058/rovr-20230930.htm) | Plată directă, 0% comision. Fără garanție financiară | diferit intenționat | `/termeni` | T02, T16 |
| Verificarea antecedentelor | din studiul însoțitor | Numai „E-mail confirmat” și „Profil aprobat de moderator” | diferit | `/siguranta` | T11 |
| Asistență permanentă | din studiul însoțitor | Raportare și moderare, fără promisiune 24/7 | diferit | `/sesizari` | T11 |

Diferența inevitabilă: fără plată în aplicație nu putem opri banii până la final, rambursa sau garanta. De aceea politica de anulare este afișată înainte de acord, iar aplicația nu scrie niciodată „Achitat”.

De ce contează repetarea: Rover a declarat că 85% din rezervările din ianuarie–septembrie 2023 au fost repetate (D, cifră preluată din studiul însoțitor). Ipoteza noastră (I) este că și aici valoarea vine din relația stabilă, nu din prima căutare.

## Concurența locală

| Platformă | Ce oferă | Bani | Ce am preluat ca idee |
|---|---|---|---|
| [Sheltr](https://sheltr.ro/) | 27 de îngrijitori afișați (O). Aprobare manuală, detaliile continuă pe WhatsApp (D) | fără comision, plată directă (D) | Cel mai apropiat model. Ne diferențiem prin acord, calendar, jurnal și date private limitate în timp |
| [PawHelper](https://www.pawhelper.ro/info/termeni-si-conditii) | verificarea actului, promovare contra cost (D) | plată în avans, comision 15% (D) | Nimic plătit pentru poziție |
| [Petme](https://petme.social/ro/ingrijitori-caini/bucuresti) | rețea socială și îngrijitori, prospețimea disponibilității (O) | 0% pentru proprietar, îngrijitorul păstrează până la 90% (D) | Calendarul confirmat recent contează la ordonare |
| [TotoPet](https://www.totopet.app/) | verificare și test, urmărirea plimbării, fișă de sănătate (D) | aplicație gratuită, plată directă (D) | Fișa animalului, separată în vizibil și privat |
| [CareToPets](https://www.caretopets.com/ro/home/caretopets_closing) | cereri publicate de proprietari, cu buget și număr de oferte (O) | se închide | Cererea cu oferte private, fără expunerea perioadei exacte |

CareToPets a încheiat înscrierile la 20 decembrie 2026, se închide la 1 februarie 2027 și anunță că nu transferă date (O). Nu importăm nimic. Cine vine de acolo își face profilul singur, în câțiva pași cu salvare automată, din `/anunturi`, și își poate lua textele și fotografiile proprii din vechiul cont.

## Exemple de prețuri în București

| Serviciu | Afișat ca minim | Sursă | Observație |
|---|---|---|---|
| Plimbare | de la 25 lei | Sheltr (O) | minim, nu preț final |
| Plimbare | 30–65 lei | Petme (O) | variază pe profil |
| Vizită | de la 30 lei | Sheltr (O) | minim |
| Noapte | de la 50 lei | Sheltr și Petme (O) | minim |
| Zi, la domiciliul proprietarului | de la 30 lei | Sheltr (O) | minim |

„De la” nu spune cât plătește omul pentru animalul și datele lui. Același exemplu, comparat:

| Trei nopți, un câine mediu | Platformă fără comision, 90 lei | Platformă cu 15% reținut de la îngrijitor | La noi, plătit | La noi, gratuit |
|---|---|---|---|---|
| Plătește proprietarul | 270 lei | 270 lei | 270 lei | 0 lei |
| Primește îngrijitorul | 270 lei | 229,50 lei | 270 lei | 0 lei |
| Primește platforma | 0 lei | 40,50 lei | 0 lei | 0 lei |

Tarifele de 90 lei sunt exemplul din mandat, nu o recomandare. Aplicația nu publică și nu sugerează tarife de piață.
