import Link from '@/components/link';
export const metadata = { title: 'Ajutor' };
const Q = [
  [
    'Cât costă aplicația?',
    'Nimic. Înscrierea, anunțurile, cererile, mesajele și rezervările sunt gratuite pentru ambele părți, iar comisionul este 0 lei.',
  ],
  [
    'Cum se face plata?',
    'Direct între voi, cum stabiliți. Aplicația nu cere card, nu încasează și nu știe dacă plata a fost făcută. De aceea nu poate returna bani.',
  ],
  [
    'Când este valabilă o rezervare?',
    'După ce amândoi confirmați aceeași versiune a ofertei. O cerere, un mesaj sau o întâlnire nu ocupă calendarul.',
  ],
  [
    'Cum schimb o rezervare confirmată?',
    'Deschide rezervarea și alege „Propune o modificare”. Până când acceptă și cealaltă parte, rămâne valabilă înțelegerea inițială.',
  ],
  [
    'Ce se întâmplă la anulare?',
    'Se eliberează calendarul și se închid detaliile private. Politica de anulare apare înainte de confirmare și arată ce poate cere direct cealaltă parte.',
  ],
  [
    'Ce fac dacă celălalt nu confirmă finalul?',
    'La 48 de ore după ce s-a încheiat perioada și ai confirmat tu, poți încheia singur rezervarea, dacă nu există un incident deschis.',
  ],
  ['Când apar recenziile?', 'După ce ați răspuns amândoi sau la 14 zile de la final. Fiecare poate lăsa o singură recenzie pe rezervare.'],
  [
    'Cine îmi vede cererea publicată?',
    'Numai îngrijitorii conectați, cu un anunț aprobat pentru același serviciu și animale potrivite. Numele, telefonul și adresa nu apar.',
  ],
  [
    'Cine îmi vede adresa?',
    'Doar persoana cu care ai o rezervare confirmată și numai dacă o completezi tu. Accesul se închide la 48 de ore după final sau imediat la anulare.',
  ],
  [
    'Vin de pe altă platformă. Pot importa profilul?',
    'Nu importăm profiluri, recenzii sau contacte. Un anunț nou durează câteva minute: păstrează la îndemână fotografiile și descrierea ta și pornește din „Ofer îngrijire”.',
  ],
  [
    'Pot instala aplicația pe telefon?',
    'Da. Pe Android alege „Instalează aplicația” din meniul Chrome. Pe iPhone, în Safari, apasă butonul de distribuire și „Adaugă pe ecranul principal”.',
  ],
];
export default function Page() {
  return (
    <>
      <h1>Ajutor</h1>
      {Q.map(([q, a]) => (
        <details key={q} className="border-b border-line py-1">
          <summary className="py-3 font-semibold">{q}</summary>
          <p>{a}</p>
        </details>
      ))}
      <h2>Ai nevoie de un om?</h2>
      <p>
        Pentru o rezervare, folosește „Ai o problemă?” din pagina ei. Pentru o decizie de moderare, trimite o{' '}
        <Link href="/contestatie">contestație</Link>. Răspunsurile apar în <Link href="/sesizari">Sesizările mele</Link>. Nu oferim asistență
        permanentă. Adresa de contact a operatorului: <mark>de completat înainte de lansare</mark>.
      </p>
    </>
  );
}
