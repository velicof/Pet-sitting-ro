# Ghemotoc (denumire de lucru)

Aplicație web instalabilă pe telefon, prin care proprietarii de animale și îngrijitorii din România se găsesc, discută și confirmă o îngrijire, gratuită sau contra cost. Platforma percepe 0 lei și 0% comision ambelor părți. Banii se plătesc direct între membri; aplicația păstrează doar acordul.

Starea la zi este în [STATUS.md](STATUS.md). Mandatul este în [PROMPT.md](PROMPT.md).

## Pornire pe Windows

Ai nevoie, o singură dată, de:

1. [Docker Desktop](https://www.docker.com/products/docker-desktop/). Deschide-l și așteaptă mesajul „Engine running”.
2. [Node.js](https://nodejs.org/) 22.12 sau o versiune 22 mai nouă.
3. [Git](https://git-scm.com/download/win).

Apoi, în PowerShell:

```powershell
git clone https://github.com/velicof/Pet-sitting-ro.git
cd Pet-sitting-ro
npm.cmd ci
npm.cmd run local
```

Prima pornire descarcă aproximativ 2 GB pentru baza de date. Când vezi adresele în fereastră:

| Ce | Unde |
|---|---|
| Aplicația | http://localhost:3000 |
| Conturile demo | http://localhost:3000/demo |
| Parola demo | fișierul `.env.demo` din folder, creat pe calculatorul tău |
| E-mailurile trimise de aplicație | http://localhost:54324 |

Oprire: `Ctrl+C`, apoi `npm.cmd run opreste`. Datele rămân. Următoarea pornire: `npm.cmd run local`.

## Cinci minute de probă

Folosește două ferestre, una normală și una privată (Ctrl+Shift+N), ca să fii simultan proprietar și îngrijitor.

1. **Contra cost.** În prima fereastră intră ca Ana. Alege Cazare, „Drumul Taberei”, trei nopți de peste aproximativ două săptămâni și Câine. Deschide anunțul lui Mihai de lângă Parcul Moghioroș: 90 lei pe noapte, 270 lei în total. Trimite cererea.
2. În fereastra privată intră ca Mihai. Deschide cererea, scrie-i Anei și confirmă. Confirmă apoi și ca Ana. Rezervarea devine valabilă, cu comision 0 lei.
3. **Gratuit.** Ca Ana, alege Plimbări, „Drumul Taberei”, ziua de mâine, apoi „Doar gratuit”. Trimite-i cererea lui Mihai și confirmați amândoi. Totalul este 0 lei.
4. Ca Mihai apasă „Am primit animalul”, adaugă ceva în jurnal și încheie. Ca Ana confirmă că animalul este înapoi și lasă o recenzie. Predarea se deschide cu cel mult 24 de ore înainte de începere.
5. Intră ca moderator ca să vezi anunțurile de aprobat, sesizările și statisticile.

Exact acești pași sunt verificați automat în `tests/e2e/ghid.spec.ts`, mai puțin recenzia, care are testul ei.

## Dacă ceva nu pornește

| Mesaj | Rezolvare |
|---|---|
| „Supabase nu a pornit” | Docker Desktop nu este deschis sau încă pornește. Repetă comanda după „Engine running”. |
| Docker cere WSL | Rulează `wsl --install` într-un PowerShell deschis ca administrator, repornește calculatorul. |
| „npm.ps1 cannot be loaded” | Scrie `npm.cmd` în loc de `npm`, ca în comenzile de mai sus. |
| Portul 3000 este ocupat | Închide cealaltă aplicație sau schimbă `NEXT_PUBLIC_SITE_URL` în `.env.local`, apoi adaugă noua adresă în `supabase/config.jsonc`. |
| Datele demo sunt amestecate după probe | `npm.cmd run demo` le reface. |

## Comenzi

| Comandă | Ce face |
|---|---|
| `npm run local` | pregătește baza, compilează dacă e nevoie și pornește |
| `npm run dev` | mod de dezvoltare, după `npm run setup` |
| `npm run verifica` | verificarea completă de la zero, 8 până la 10 minute. **Șterge baza locală.** |
| `npm run demo` / `demo:sterge` | reface sau șterge datele demo |
| `npm run copie` / `copie:verifica` | copie de siguranță, apoi restaurare într-o bază separată |
| `npm run online` | instalează baza într-un proiect Supabase online |

Pe Windows, testele în motorul Safari cer o singură dată `npx.cmd playwright install chromium webkit`.

## Documente

- [Arhitectură și reguli de acces](docs/ARHITECTURA.md)
- [Configurare online](docs/CONFIGURARE.md)
- [Moderare, incidente, copii, publicare și revenire](docs/OPERARE.md)
- [Matricea Rover și concurența](docs/PIATA.md)
- [Pilot de 30 de zile și costuri](docs/PILOT.md)
- [Verificări juridice](docs/JURIDIC.md)
- [Raport de teste](docs/RAPORT-TESTE.md) și [capturi](docs/capturi)
- [Jurnal de decizii](docs/DECIZII.md)
