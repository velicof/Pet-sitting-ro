# Jurnal de decizii

23 decembrie 2026. Deciziile sunt reversibile, cu excepția celor marcate.

| Decizie | De ce | Alternativa respinsă |
|---|---|---|
| Regulile în PostgreSQL, funcții cu verificarea identității | Prețul, concurența și accesul nu pot fi ocolite din browser și vor fi comune cu o aplicație mobilă | Logică dublată în server și client |
| Nicio cheie administrativă în aplicație | O scurgere din Vercel nu deschide toată baza | Client cu cheia de serviciu |
| Bani întregi, versiuni de ofertă cu liniile copiate | Totalul nu se schimbă odată cu anunțul | Recalcul la afișare |
| Plata nu are nicio stare în aplicație | Aplicația nu o poate cunoaște | Câmp „plătit”, bifat de membri |
| Fără cod de taxare, nici dezactivat | Cerința ca monetizarea să nu poată porni din greșeală | Comutator de configurare |
| Detalii private de la confirmare până la 48 h după final | Timp pentru obiecte uitate sau întrebări, fără acces permanent | Acces nelimitat |
| Anularea șterge imediat adresa și telefoanele | Nu mai există un scop | Păstrare 30 de zile |
| Finalizare de o singură parte după 48 h, dacă nu există incident deschis | Nimeni nu rămâne blocat, dar nici nu se finalizează singură | Finalizare automată |
| Recenzii ascunse până răspund ambii sau trec 14 zile | Mai puține recenzii de represalii | Publicare imediată |
| Hartă proprie din limite ANCPI | Fără cheie, cost sau transmiterea zonei către terți | Plăci comerciale |
| Fără GPS la plimbare | Un browser nu urmărește fiabil în fundal; mandatul îl lasă opțional | Traseu incomplet prezentat ca sigur |
| Fără preîncărcarea linkurilor | Mai puțin trafic pe telefon și mai puține cereri la bază | Comportamentul implicit |
| Confirmarea acceptă și linkul implicit Supabase | Pe planul Free, fără SMTP, șabloanele nu se pot schimba | Blocarea conturilor noi online |
| Expirările rulează și din baza de date, prin `pg_cron` | Sarcinile Vercel rulează numai în producție | Preview cu cereri care nu expiră |
| Publicarea automată la push este oprită, preview din ramura `preview` | Primul deployment din `main` devine producție, care cere acord | Producție involuntară |
| Conexiunile la baza online verifică certificatul Supabase | Parola și datele nu pot fi interceptate | Criptare fără verificare |
| `Ghemotoc` ca nume de lucru, schimbabil din configurare | Neverificat ca marcă sau domeniu | Alegere definitivă |

## Rămase pentru Ionel

- Un viitor model de monetizare. Azi nu există niciunul în cod.
- Repository-ul este public. Poate deveni privat fără schimbări în aplicație.
- Producția, domeniul, furnizorul de e-mail și planul Supabase Pro.
