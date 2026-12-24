export function LogoMark({ className = "h-6" }: { className?: string }) {
  return (
    <svg viewBox="6 2 20 28" className={`w-auto shrink-0 ${className}`} aria-hidden="true">
      <path
        d="M8 2v10a8 8 0 0 0 16 0V2M16 20v10"
        className="fill-none stroke-ink"
        strokeWidth="2.75"
      />
      <circle cx="16" cy="12" r="3.75" className="fill-mark" />
    </svg>
  );
}
