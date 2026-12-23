import { requireMe } from '@/lib/supabase-server';
import { NewPassword } from './form';
export const metadata = { title: 'Parolă nouă' };
export default async function Page() {
  await requireMe('/cont/parola-noua');
  return (
    <div className="mx-auto w-full max-w-md px-4 pt-8">
      <h1 className="mb-4">Alege o parolă nouă</h1>
      <NewPassword />
    </div>
  );
}
