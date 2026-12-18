export default function Spinner({ className = 'h-4 w-4', label }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className={`animate-spin rounded-full border-2 border-current border-t-transparent ${className}`} aria-hidden="true" />
      {label && <span>{label}</span>}
    </span>
  );
}

export function PageLoader() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center text-sm text-zinc-400" role="status">
      <Spinner label="Loading…" />
    </div>
  );
}
