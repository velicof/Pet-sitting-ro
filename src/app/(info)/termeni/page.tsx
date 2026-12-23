import { APP_NAME } from '@/lib/config';
export const metadata = { title: 'Termeni' };
export default function Page() {
  return (
    <>
      <h1>Termeni de utilizare</h1>
      <p>
        <strong>Versiune de pilot, decembrie 2026.</strong> Textul trebuie verificat de un specialist înainte de lansarea publică. Câmpurile marcate
        se completează de operator.
      </p>
      <h2>1. Cine operează aplicația</h2>
      <p>
        {APP_NAME} este o denumire de lucru. Operator: <mark>denumire și formă juridică, de completat</mark>. Sediu și contact:{' '}
        <mark>de completat</mark>.
      </p>
      <h2>2. Ce face aplicația</h2>
      <p>
        Pune în legătură proprietari de animale cu persoane care oferă îngrijire. Păstrează anunțuri, cereri, oferte, programul și acordul părților.
        Serviciul de îngrijire este prestat de îngrijitor, nu de operatorul aplicației.
      </p>
      <h2>3. Bani</h2>
      <p>
        Folosirea aplicației este gratuită. Comisionul este 0 lei pentru ambele părți. Dacă îngrijitorul cere un tarif, plata se face direct între
        membri. Operatorul nu încasează, nu păstrează, nu garantează și nu rambursează aceste sume.
      </p>
      <h2>4. Cont</h2>
      <p>
        Trebuie să ai cel puțin 18 ani. Răspunzi pentru corectitudinea datelor și pentru păstrarea parolei. Poți descărca datele și șterge contul din
        Setări.
      </p>
      <h2>5. Rezervare și anulare</h2>
      <p>
        Înțelegerea este cea confirmată de ambele părți în aplicație, cu programul, animalele, tariful și politica de anulare afișate atunci. O
        modificare devine valabilă după acordul ambelor părți.
      </p>
      <h2>6. Particulari și profesioniști</h2>
      <p>
        Îngrijitorul declară dacă oferă serviciul ca persoană particulară sau în cadrul unei activități profesionale. Declarația apare pe anunț și nu
        este verificată. Drepturile legale ale consumatorilor pot fi diferite în cele două situații. Fiecare îngrijitor răspunde pentru obligațiile
        sale, inclusiv fiscale și sanitar-veterinare.
      </p>
      <h2>7. Conținut și moderare</h2>
      <p>
        Anunțurile sunt verificate înainte de publicare după regulile comunității. Decizia are un motiv și poate fi contestată. Oricine poate raporta
        conținut ilegal sau periculos din pagina respectivă.
      </p>
      <h2>8. Ordinea rezultatelor</h2>
      <p>
        Contează apropierea, disponibilitatea, recenziile, actualizarea calendarului și un avantaj temporar pentru profilurile noi. Poziția nu poate
        fi cumpărată.
      </p>
      <h2>9. Răspundere</h2>
      <p>
        Operatorul nu exclude răspunderea pe care legea nu permite să o excludă.{' '}
        <mark>Limitele răspunderii, legea aplicabilă și soluționarea litigiilor: de completat după verificarea juridică.</mark>
      </p>
    </>
  );
}
