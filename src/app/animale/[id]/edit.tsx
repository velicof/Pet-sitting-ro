'use client';
import { useRouter } from 'next/navigation';
import { PetForm } from '@/components/pet-form';
import { Alert, useAction } from '@/components/ui';
import { sb } from '@/lib/supabase-browser';
import type { Pet } from '@/lib/types';
export function EditPet({ pet }: { pet?: Pet }) {
  const router = useRouter();
  const act = useAction();
  const done = () => {
    router.push('/animale');
    router.refresh();
  };
  return (
    <div className="wrap-narrow pt-6">
      <h1 className="mb-5">{pet ? pet.name : 'Animal nou'}</h1>
      <PetForm pet={pet} onSaved={done} />
      {pet && (
        <div className="mt-8 border-t border-line pt-5">
          <p className="hint mb-3">Animalul dispare din profil. Rezervările vechi rămân în istoric.</p>
          <button
            type="button"
            className="btn btn-danger"
            disabled={act.busy}
            onClick={() =>
              act.run(async () => {
                const { error } = await sb().from('pets').update({ archived_at: new Date().toISOString() }).eq('id', pet.id);
                if (error) throw new Error(error.message);
                done();
              })
            }
          >
            Elimină animalul
          </button>
          <Alert>{act.error}</Alert>
        </div>
      )}
    </div>
  );
}
