# Arhitectură

O singură aplicație Next.js (App Router) și o bază PostgreSQL în Supabase. Regulile care contează (preț, disponibilitate, acord, acces) stau în baza de date, în funcții SQL. Interfața le apelează cu identitatea utilizatorului, iar o viitoare aplicație mobilă poate folosi aceleași funcții. Aplicația nu conține nicio cheie administrativă.

```mermaid
flowchart LR
  T[Telefon sau calculator] -->|pagini| N[Next.js]
  T -->|RPC, RLS, canale private| S[(Supabase: Postgres, Auth, Storage, Realtime)]
  N -->|identitatea utilizatorului| S
  C[Cron] -->|jeton dedicat| N
  N -->|SMTP| E[E-mail]
```

## Relații

```mermaid
erDiagram
  profiles ||--|| profile_private : "nume, telefon"
  profiles ||--o{ pets : are
  pets ||--|| pet_private : "îngrijire, veterinar"
  profiles ||--o| sitter_settings : "capacitate comună"
  profiles ||--o{ sitter_weekly : program
  profiles ||--o{ sitter_exceptions : "zile blocate"
  profiles ||--o{ listings : "un anunț pe serviciu"
  places ||--o{ listings : "zonă aproximativă"
  listings ||--o{ listing_photos : ""
  listings ||--o{ listing_special_prices : "nopți speciale"
  listings ||--o| listing_moderation : motiv
  profiles ||--o{ care_requests : publică
  care_requests ||--o{ bookings : "oferte primite"
  listings ||--o{ bookings : ""
  bookings ||--|{ proposals : "versiuni de ofertă"
  bookings ||--o{ booking_slots : "locuri ocupate"
  bookings ||--o{ pet_slots : "animal ocupat"
  bookings ||--o{ messages : ""
  bookings ||--o{ meetings : ""
  bookings ||--o| booking_handover : "detalii private"
  bookings ||--o{ care_entries : jurnal
  bookings ||--o{ reviews : "cel mult una de persoană"
  bookings ||--o{ cases : incidente
  profiles ||--o{ notifications : ""
  profiles ||--o{ blocks : ""
  profiles ||--o{ favorites : ""
  profiles ||--o{ saved_searches : ""
```

Separat, în schema `private`, neexpusă prin API: roluri, coada de e-mail, jetonul procesului programat, evenimente de căutare fără cont asociat, limite de frecvență. `audit_events` păstrează deciziile.

## Stările unei rezervări

```mermaid
stateDiagram-v2
  [*] --> requested: cerere sau ofertă
  requested --> confirmed: ambele părți acceptă aceeași versiune
  requested --> declined: refuz
  requested --> withdrawn: retragere
  requested --> expired: termen depășit
  requested --> closed: altă ofertă a câștigat sau cont închis
  confirmed --> in_progress: îngrijitorul confirmă primirea
  confirmed --> cancelled: anulare cu motiv
  confirmed --> no_show: neprezentare
  in_progress --> completed: ambele confirmări
  in_progress --> completed: una singură, după 48 h, fără incident deschis
```

O modificare după confirmare este o versiune nouă. Originalul rămâne valabil până când o acceptă ambii. Locurile se verifică din nou, sub blocare, chiar în momentul confirmării. Un index unic permite o singură ofertă câștigătoare pe cerere.

## Cine vede ce și până când

| Date | În timpul cererii | De la confirmare | După anulare | După finalizare |
|---|---|---|---|---|
| Fișa de potrivire a animalului | îngrijitorul contactat | îngrijitorul | închis | închis la 48 h |
| Îngrijire, alergii, veterinar, urgență | nimeni | îngrijitorul | închis imediat | închis la 48 h |
| Adresă, telefoane, plan de urgență | nimeni | ambele părți | șterse | închise la 48 h, șterse la 30 de zile |
| Conversația | părțile | părțile | doar citire | părțile; se închide la 14 zile |
| Jurnalul și fotografiile lui | nu există | ambele părți | închis | proprietarul; îngrijitorul 30 de zile |
| Fotografii private | link temporar, după aceeași regulă ca datele | la fel | la fel | la fel |

Vizitatorul vede doar anunțurile aprobate, cu zona, nu cu adresa. Cererile proprietarilor apar numai îngrijitorilor autentificați cu un anunț aprobat potrivit, fără nume și, pentru serviciile la domiciliu, fără zilele exacte. Moderatorul nu are acces implicit la conversații: le poate deschide numai dintr-un caz activ, cu o justificare care intră în istoric.

## Preț

Bani întregi. `GRATUIT` înseamnă total 0, fără suplimente. `CU_TARIF` cere o bază pozitivă. Bugetul deschis aparține cererii și nu este un preț. Tariful special înlocuiește baza numai pentru noaptea respectivă. Fiecare versiune păstrează propriile linii, reguli și total, deci schimbarea tarifului din anunț nu rescrie istoricul.

## Locuri și hartă

14.048 de localități, sectoare și cartiere, cu surse și licențe în `/surse-date`. Harta este desenată din limite administrative servite de aplicație. Nicio adresă sau poziție nu ajunge la un furnizor de hărți.
