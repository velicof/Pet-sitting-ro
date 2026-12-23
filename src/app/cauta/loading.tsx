export default function Loading() {
  return (
    <div className="wrap max-w-7xl pt-4" role="status">
      <span className="sr-only">Se caută îngrijitori…</span>
      <div className="h-18 rounded-card bg-mist" />
      <div className="mt-16 space-y-3 lg:max-w-[calc(100%-27.500rem)]">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-44 animate-pulse rounded-card bg-mist" />
        ))}
      </div>
    </div>
  );
}
