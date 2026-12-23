export const metadata = { title: 'Cookies' };
export default function Page() {
  return (
    <>
      <h1>Cookies și stocare locală</h1>
      <p>
        Folosim doar ce este necesar ca aplicația să funcționeze, deci nu afișăm un banner de acord. Nu există cookies de publicitate sau de analiză.
      </p>
      <ul>
        <li>
          <strong>sb-…-auth-token</strong>: te menține conectat. Se șterge când ieși din cont.
        </li>
        <li>
          <strong>mesaj:…</strong>, în stocarea locală: păstrează mesajul început până îl trimiți sau ieși din cont.
        </li>
        <li>
          <strong>Fișiere pentru deschidere rapidă</strong>: icoane, fonturi și pagina afișată fără internet. Nu conțin date personale.
        </li>
      </ul>
      <p>Dacă autentificarea cu Google este activată de operator, Google poate folosi propriile cookies pe pagina sa.</p>
    </>
  );
}
