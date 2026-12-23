import { notFound } from 'next/navigation';
import { requireMe, serverClient } from '@/lib/supabase-server';
import type { Pet, PetPrivate } from '@/lib/types';
import { EditPet } from './edit';
export const metadata = { title: 'Fișa animalului' };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireMe(`/animale/${id}`);
  if (id === 'nou') return <EditPet />;
  const sb = await serverClient();
  const [{ data: p }, { data: v }] = await Promise.all([
    sb.from('pets').select('*').eq('id', id).eq('owner_id', me.id).maybeSingle(),
    sb.from('pet_private').select('*').eq('pet_id', id).maybeSingle(),
  ]);
  if (!p) notFound();
  return <EditPet pet={{ ...(p as Pet), private: v as PetPrivate }} />;
}
