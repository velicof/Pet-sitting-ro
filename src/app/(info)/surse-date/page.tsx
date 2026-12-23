export const metadata = { title: 'Surse hartă și date' };
export default function Page() {
  return (
    <>
      <h1>Surse pentru hartă și localități</h1>
      <ul>
        <li>Limite administrative: Agenția Națională de Cadastru și Publicitate Imobiliară (ANCPI), date deschise, prelucrate și simplificate.</li>
        <li>Nomenclatorul localităților și populația: Institutul Național de Statistică.</li>
        <li>
          Poziția unor localități și cartiere: © contribuitorii{' '}
          <a href="https://www.openstreetmap.org/copyright" rel="noreferrer">
            OpenStreetMap
          </a>
          , licență ODbL. Punctele cartierelor din București sunt aproximative.
        </li>
      </ul>
      <p>Harta este desenată în aplicație și nu trimite locația sau adresa ta unui furnizor extern.</p>
      <p>Fonturi: Bricolage Grotesque și Figtree, licență SIL Open Font. Imaginile demonstrative sunt desenate pentru acest proiect.</p>
    </>
  );
}
