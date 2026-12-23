import Link from '@/components/link';
export const metadata = { title: 'Confidențialitate' };
export default function Page() {
  const rows = [
    ['Prenume, fotografie, prezentare, anunțuri, recenzii primite', 'Publice cât timp anunțul este activ', 'Până la ștergerea contului'],
    ['E-mail, nume, telefon', 'Doar tu', 'Până la ștergerea contului'],
    ['Fișa animalului pentru potrivire', 'Tu și îngrijitorii cu care ai o cerere activă', 'Până la eliminare sau ștergerea contului'],
    [
      'Îngrijire, alergii, veterinar, contact de urgență',
      'Îngrijitorul cu rezervare confirmată',
      'Acces închis la 48 de ore după final sau la anulare',
    ],
    ['Adrese, telefoane și plan de urgență din rezervare', 'Părțile rezervării confirmate', 'Se șterg la anulare sau la 30 de zile după final'],
    [
      'Mesaje și fotografii trimise',
      'Părțile. Un moderator, doar pentru un caz deschis și cu motiv înregistrat',
      'Până la ștergerea contului autorului',
    ],
    ['Jurnalul de îngrijire', 'Proprietarul. Îngrijitorul, 30 de zile după final', 'Până la ștergerea contului'],
    ['Căutări, fără cont asociat', 'Statistici interne: serviciu, zonă, număr de rezultate', 'Termen de stabilit de operator'],
  ];
  return (
    <>
      <h1>Confidențialitate</h1>
      <p>
        <strong>Versiune de pilot, decembrie 2026.</strong> Trebuie verificată de un specialist înainte de lansarea publică. Operator de date:{' '}
        <mark>de completat</mark>. Contact pentru date personale: <mark>de completat</mark>.
      </p>
      <h2>Ce păstrăm și cine vede</h2>
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Tabel cu date">
        <table className="w-full min-w-150 text-left text-[.95rem]">
          <thead>
            <tr>
              {['Date', 'Cine vede', 'Cât timp'].map((h) => (
                <th key={h} scope="col" className="py-2 pr-3">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r[0]} className="border-t border-line align-top">
                {r.map((c, i) => (
                  <td key={i} className="py-2 pr-3">
                    {c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h2>Ce nu colectăm</h2>
      <p>
        Nu cerem date de card sau cont bancar, acte de identitate, locația GPS sau coduri de acces. Din fotografii ștergem automat metadatele,
        inclusiv locul. Pe hartă apare zona localității sau a cartierului, nu adresa ta.
      </p>
      <h2>De ce folosim datele</h2>
      <p>
        Ca să funcționeze contul și rezervările pe care le ceri, pentru siguranță și moderare și ca să trimitem mesaje despre rezervări. Temeiul
        juridic exact al fiecărui scop: <mark>de confirmat juridic</mark>. Nu vindem date și nu afișăm reclame.
      </p>
      <h2>Furnizori</h2>
      <p>
        Baza de date, autentificarea și fișierele folosesc Supabase, cu regiunea aleasă în Uniunea Europeană. Găzduirea paginilor folosește Vercel.
        Furnizorul de e-mail: <mark>de completat</mark>.
      </p>
      <h2>Drepturile tale</h2>
      <p>
        Poți vedea, corecta, descărca și șterge datele din <Link href="/setari">Setări</Link>. Poți depune o plângere la Autoritatea Națională de
        Supraveghere a Prelucrării Datelor cu Caracter Personal. Istoricul deciziilor de moderare poate fi păstrat după ștergerea contului, fără nume,
        pentru siguranță.
      </p>
    </>
  );
}
