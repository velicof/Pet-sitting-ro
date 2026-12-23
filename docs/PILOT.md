# Pilot de 30 de zile și costuri

Aplicația acceptă toată România. Oferta se concentrează în **Drumul Taberei, Ghencea și Lujerului–Militari**, pentru ca o căutare să găsească pe cineva la câteva stații distanță. Nimic din acest document nu a fost trimis sau publicat.

## Ipoteze, nu standarde de piață

| Ce urmărim în 30 de zile | Țintă | Unde se vede |
|---|---|---|
| Îngrijitori cu disponibilitate reală în următoarele 14 zile | 30 | Admin, Statistici |
| Cereri valide | 50 | la fel, separat pe contact direct și cerere publicată |
| Cereri cu răspuns uman în 24 h | 70% | cu numărător și numitor |
| Confirmări | minimum 15 | la fel |
| Finalizări | minimum 10 | la fel |

La 60 de zile se verifică revenirile. Atingerea unei ținte nu activează nimic automat, nici taxe. Dacă răspunsul în 24 h rămâne sub 50% după două săptămâni, oprește atragerea proprietarilor și lucrează întâi cu îngrijitorii.

## Calendar

| Zile | Ce faci | Când treci mai departe |
|---|---|---|
| −14…−1 | Răspunsuri la întrebările juridice blocante, e-mail real, primul moderator, probă pe telefoane fizice, 5 discuții cu fiecare parte | un parcurs complet reușit între două persoane de încredere |
| 1–7 | Doar îngrijitori: 10–15 invitați personal, ajutați să termine anunțul și calendarul | 10 anunțuri aprobate cu zile libere |
| 8–14 | Primii proprietari, prin cunoscuți, cabinete și grupuri locale, cu acordul administratorilor | 10 cereri, răspuns median sub 24 h |
| 15–23 | Extindere în cele trei zone. Sună-i pe cei care au renunțat | 25 de îngrijitori, primele 5 finalizări |
| 24–30 | Discuții cu cei care au finalizat, corectarea celor mai mari două blocaje | decizie: continui, schimbi sau oprești |

Zilnic: moderare și cererile fără răspuns de peste 12 ore. Săptămânal: copie de siguranță, căutările fără rezultat pe zonă, motivele de anulare.

## Mesaj pentru îngrijitori

> Bună, [prenume]! Pregătesc o aplicație prin care vecinii din [zonă] găsesc pe cineva care să aibă grijă de câinele sau pisica lor. Tu alegi serviciile, zilele și dacă ajuți gratuit sau ceri un tarif. Nu există comision, iar banii îi primești direct de la proprietar.
>
> Căutăm primii 30 de oameni pentru probă. Profilul durează cam zece minute. Vrei să ți-l arăt?

## Mesaj pentru proprietari

> Bună, [prenume]! Cine are grijă de [animal] când pleci? Testăm în [zonă] o aplicație în care vezi îngrijitori din apropiere, vorbești cu ei și îi cunoști înainte să confirmi. Unii ajută gratuit, alții au un tarif afișat. Aplicația nu ia comision și nu cere cardul.
>
> Suntem la început, deci s-ar putea să nu găsești imediat pe cineva. Dacă încerci, mi-ar ajuta mult să-mi spui unde te-ai oprit.

## Zece discuții cu proprietari

Întreabă despre ultima dată când s-a întâmplat, nu despre ce ar face. Nu prezenta aplicația înainte de întrebarea 9.

1. Povestește-mi ultima dată când ai avut nevoie să aibă altcineva grijă de animal. Când a fost?
2. Cui ai cerut prima dată? De ce acelei persoane?
3. Cu câte zile înainte ai început să cauți și cât a durat?
4. Ce variante ai luat în calcul și de ce ai renunțat la ele?
5. Cât ai plătit sau ce ai oferit în schimb? Cum ați ajuns la sumă?
6. Ce te-a făcut să ai încredere? Ce te-a neliniștit?
7. Ce informații ai transmis despre animal și casă? Ce nu ai vrea să afle un necunoscut?
8. Ce ai fi vrut să vezi cât ai fost plecat?
9. (Arată căutarea.) Caută pentru data reală. Unde te-ai opri și de ce?
10. Dacă persoana ar fi bună, ai mai folosi aplicația data viitoare sau ai suna-o direct?

## Zece discuții cu îngrijitori

1. Când ai avut ultima dată grijă de animalul altcuiva? Cum s-a întâmplat?
2. Câte cereri ai avut în ultimele trei luni și câte ai refuzat? De ce?
3. În ce zile și ore poți cu adevărat, luna aceasta?
4. Cât ai cerut ultima dată? Când ai face-o gratuit și când nu?
5. Ce animal sau situație nu ai accepta?
6. Ce vrei să știi înainte să spui da?
7. S-a întâmplat ceva neplăcut? Cum s-a rezolvat?
8. Cum ai primit banii și a fost vreodată o problemă?
9. (Arată publicarea.) Fă-ți anunțul. Unde te-ai opri și de ce?
10. Ce te-ar face să renunți după prima săptămână?

## Costuri

Prețuri publice citite la 22–23 decembrie 2026, fără TVA, în dolari pe lună. Vercel Pro este deja plătit de titular pentru alte proiecte.

| | Test privat | Pilot, sub 500 de conturi | Creștere, aproximativ 5.000 de conturi active |
|---|---|---|---|
| Vercel | 0 în plus, consum de câțiva cenți din creditul inclus de 20 $ | estimat sub 5 $, din același credit | 10–40 $ consum, de măsurat |
| [Supabase](https://supabase.com/pricing) | Free, 0 $ | Pro, 25 $: fără oprire după 7 zile inactive, copii zilnice | 25 $ plus trafic peste 250 GB |
| E-mail, de exemplu [Resend](https://resend.com/pricing) | 0 $ | 0 $ până la 100 pe zi | 20 $ pentru 50.000 |
| Domeniu | – | aproximativ 1 $ | aproximativ 1 $ |
| Hartă și localități | 0 $ | 0 $ | 0 $ |
| **Total nou** | **0 $** | **aproximativ 26 $** | **55–90 $**, estimare |

Ce atingem întâi: pe Free, traficul de 5 GB. La aproximativ 400 KB pentru o vizită nouă, plus fotografiile din anunțuri, ajunge pentru câteva mii de vizite. Fotografiile sunt redimensionate la încărcare și au variantă mică pentru liste. Coloana „Creștere” este un calcul, nu o măsurătoare.

Riscul mai mare decât serverele este timpul de moderare: 15 minute pe zi înseamnă 7–8 ore pe lună.
