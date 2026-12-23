import Link from '@/components/link';
export const metadata = { title: 'Pagină negăsită' };
export default function NotFound() {
  return (
    <div className="wrap-narrow py-12">
      <h1 className="mb-3">Nu mai găsim pagina</h1>
      <p className="mb-5">
        Anunțul sau cererea a fost retrasă ori linkul este incomplet. Dacă ai cont, verifică și dacă ești conectat cu persoana potrivită.
      </p>
      <Link className="btn btn-main" href="/">
        Caută îngrijitori
      </Link>
    </div>
  );
}
