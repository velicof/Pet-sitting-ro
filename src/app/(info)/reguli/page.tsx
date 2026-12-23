import Link from '@/components/link';
export const metadata = { title: 'Reguli' };
export default function Page() {
  return (
    <>
      <h1>Regulile comunității</h1>
      <h2>Pentru toți</h2>
      <ul>
        <li>Folosește un cont real, propriu, doar dacă ai cel puțin 18 ani.</li>
        <li>Scrie informații adevărate și folosește fotografii la care ai dreptul.</li>
        <li>Nu cere date bancare, copii ale actelor sau coduri de acces în conversații.</li>
        <li>Tratează oamenii și animalele cu respect.</li>
      </ul>
      <h2>Pentru îngrijitori</h2>
      <ul>
        <li>Primește doar animalele de care poți avea grijă și respectă numărul din anunț.</li>
        <li>Nu lăsa animalul în grija altcuiva fără acordul proprietarului.</li>
        <li>Dacă ai spus că ajuți gratuit, totalul rămâne 0 lei.</li>
        <li>Dă medicamente numai după indicațiile primite de la proprietar și medicul lui.</li>
      </ul>
      <h2>Pentru proprietari</h2>
      <ul>
        <li>Spune tot ce contează pentru siguranță.</li>
        <li>Fii la timp la predare și la preluare.</li>
        <li>Dacă ați stabilit un tarif, plătește direct suma convenită.</li>
      </ul>
      <h2>Ce nu acceptăm</h2>
      <ul>
        <li>Violență sau neglijență față de animale, vânzare de animale, discriminare, hărțuire, înșelătorii.</li>
        <li>Adrese, telefoane sau alte date private în anunțuri și recenzii.</li>
      </ul>
      <h2>Moderare</h2>
      <p>
        Un moderator poate cere modificări, ascunde conținut sau suspenda un cont. Orice decizie are un motiv scris și poate fi{' '}
        <Link href="/contestatie">contestată</Link>. Suspendarea nu șterge rezervările active.
      </p>
    </>
  );
}
