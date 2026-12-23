import { notFound } from 'next/navigation';
import { IS_DEMO } from '@/lib/config';
import { DemoLogin } from './login';
export const metadata = { title: 'Conturi demo', robots: { index: false } };
export default function Page() {
  if (!IS_DEMO) notFound();
  return (
    <div className="wrap-narrow pt-8">
      <h1 className="mb-3">Conturi demo</h1>
      <p className="mb-5">
        Persoanele, animalele și anunțurile sunt inventate. Scrie parola demo primită la instalare și alege un rol. Ca să vezi ambele părți deodată,
        deschide a doua persoană într-o fereastră privată.
      </p>
      <DemoLogin />
    </div>
  );
}
