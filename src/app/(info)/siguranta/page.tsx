import Link from '@/components/link';
export const metadata = { title: 'Siguranță' };
export default function Page() {
  return (
    <>
      <h1>Siguranță</h1>
      <p>
        Dacă un animal sau o persoană este în pericol acum, sună la 112 sau la cea mai apropiată clinică veterinară. Moderatorii nu răspund în timp
        real.
      </p>
      <h2>Înainte de rezervare</h2>
      <ul>
        <li>Vedeți-vă întâi într-un loc public sau prin apel video. În pagina rezervării găsești o listă cu ce merită discutat.</li>
        <li>Spune deschis dacă animalul a mușcat, fuge, se teme de zgomote sau are nevoie de tratament.</li>
        <li>Citește recenziile. Un profil nou nu are recenzii, dar poate fi foarte potrivit.</li>
        <li>Nu trimite bani în avans unei persoane pe care nu ai cunoscut-o.</li>
      </ul>
      <h2>Ce înseamnă semnele de pe profil</h2>
      <ul>
        <li>
          <strong>E-mail confirmat</strong>: persoana are acces la adresa folosită la înscriere.
        </li>
        <li>
          <strong>Profil aprobat de moderator</strong>: un moderator a citit profilul și anunțul.
        </li>
      </ul>
      <p>
        Niciunul nu înseamnă că am verificat actul de identitate, cazierul sau calificările. Nu oferim asigurare și nu garantăm rezultatul unei
        îngrijiri.
      </p>
      <h2>La predare</h2>
      <ul>
        <li>Completați împreună planul de urgență: clinica, cine decide și cine plătește dacă proprietarul nu răspunde.</li>
        <li>Lasă hrana, medicația cu indicațiile medicului și carnetul de sănătate.</li>
        <li>Transmite codurile de acces direct, nu prin aplicație.</li>
      </ul>
      <h2>Dacă ceva nu merge bine</h2>
      <ol>
        <li>Asigură întâi persoanele și animalul.</li>
        <li>Anunță cealaltă parte.</li>
        <li>Deschide rezervarea, apasă „Ai o problemă?” și înregistrează incidentul.</li>
      </ol>
      <p>
        Poți bloca oricând o persoană. O rezervare activă rămâne deschisă cât este nevoie ca animalul să ajungă înapoi în siguranță. Vezi și{' '}
        <Link href="/reguli">regulile comunității</Link>.
      </p>
    </>
  );
}
