export function LogoMark({ className = "h-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={`w-auto shrink-0 ${className}`} aria-hidden="true">
      <circle cx="20" cy="20" r="20" fill="#f2876a" />
      <circle cx="19.7" cy="19" r="15.6" fill="#04222c" opacity=".2" />
      <circle cx="20" cy="18.2" r="15.6" fill="#218f96" />
      <circle cx="19.7" cy="17.6" r="10.8" fill="#04222c" opacity=".2" />
      <circle cx="20" cy="16.8" r="10.8" fill="#07404f" />
      <path
        d="M12.8 7.6v8.6a7.2 7.2 0 0 0 14.4 0V7.6M20 23.4V40"
        fill="none"
        stroke="#fff"
        strokeWidth="4.2"
      />
    </svg>
  );
}
