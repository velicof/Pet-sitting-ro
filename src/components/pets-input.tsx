'use client';
import { SIZES, SIZE_SHORT, SPECIES, type DogSize, type PetBrief, type Service, type Species } from '@/lib/domain';
import { Icon } from './ui';
/** Animalele pentru căutare; fișa completă nu este necesară. */
export function PetsInput({ value, onChange, service }: { value: PetBrief[]; onChange: (p: PetBrief[]) => void; service: Service }) {
  const full = value.length >= 6;
  const add = (p: PetBrief) => !full && onChange([...value, p]);
  const small = (Object.keys(SPECIES) as Species[]).filter((s) => s !== 'caine' && s !== 'pisica');
  return (
    <fieldset>
      <legend className="label">Animale</legend>
      {value.length > 0 && (
        <ul className="mb-2 flex flex-wrap gap-2">
          {value.map((p, i) => (
            <li key={i} className="chip" data-on="true">
              {p.species === 'caine' ? (
                <>
                  <span>Câine</span>
                  <select
                    aria-label={`Talia câinelui ${i + 1}`}
                    className="min-h-9 rounded bg-transparent font-semibold"
                    value={p.size ?? ''}
                    onChange={(e) => onChange(value.map((x, j) => (j === i ? { ...x, size: (e.target.value || null) as DogSize } : x)))}
                  >
                    {(Object.keys(SIZES) as DogSize[]).map((s) => (
                      <option key={s} value={s}>
                        {SIZE_SHORT[s]}
                      </option>
                    ))}
                  </select>
                </>
              ) : (
                SPECIES[p.species][0]
              )}
              <button
                type="button"
                aria-label={`Elimină ${SPECIES[p.species][0].toLowerCase()}`}
                className="-mr-2 grid size-9 place-items-center"
                onClick={() => onChange(value.filter((_, j) => j !== i))}
              >
                <Icon n="x" size={15} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="chip" disabled={full} onClick={() => add({ species: 'caine', size: 'mediu' })}>
          <Icon n="plus" size={16} />
          Câine
        </button>
        {service !== 'walking' && (
          <>
            <button type="button" className="chip" disabled={full} onClick={() => add({ species: 'pisica' })}>
              <Icon n="plus" size={16} />
              Pisică
            </button>
            <select
              aria-label="Adaugă alt animal mic"
              className="chip w-auto pr-2"
              disabled={full}
              value=""
              onChange={(e) => e.target.value && add({ species: e.target.value as Species })}
            >
              <option value="">Alt animal</option>
              {small.map((s) => (
                <option key={s} value={s}>
                  {SPECIES[s][0]}
                </option>
              ))}
            </select>
          </>
        )}
      </div>
    </fieldset>
  );
}
