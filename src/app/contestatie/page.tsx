import { requireMe } from '@/lib/supabase-server';
import { Appeal } from './form';
export const metadata = { title: 'Contestă o decizie' };
export default async function Page() {
  await requireMe('/contestatie');
  return (
    <div className="wrap-narrow pt-6">
      <h1 className="mb-3">Contestă o decizie</h1>
      <p className="mb-5">
        Explică de ce crezi că decizia nu este corectă. O citește o persoană, iar răspunsul apare în pagina Sesizări. Nu avem un termen garantat în
        perioada de test.
      </p>
      <Appeal />
    </div>
  );
}
