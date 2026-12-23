'use client';
export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="wrap-narrow py-12">
      <h1 className="mb-3">Pagina nu s-a încărcat</h1>
      <p className="mb-5">Datele tale nu s-au pierdut. Verifică internetul și încearcă din nou.</p>
      <button className="btn btn-main" onClick={reset}>
        Încearcă din nou
      </button>
    </div>
  );
}
