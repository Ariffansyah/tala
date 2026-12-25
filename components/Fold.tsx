type Props = {
  title: string;
  note?: string;
  group?: string;
  open?: boolean;
  children: React.ReactNode;
};

export function Fold({ title, note, group, open, children }: Props) {
  return (
    <details name={group} open={open} className="fold">
      <summary>
        <span className="min-w-0 flex-1">
          <h2 className="title text-lg leading-tight">{title}</h2>
          {note && <span className="mt-0.5 block text-sm text-muted">{note}</span>}
        </span>
        <svg
          viewBox="0 0 12 12"
          aria-hidden="true"
          className="size-3.5 shrink-0 fill-none stroke-ink stroke-[2.25]"
        >
          <path d="M1 3.5 6 8.5 11 3.5" />
        </svg>
      </summary>
      <div className="grid gap-4 pt-1 pb-6">{children}</div>
    </details>
  );
}
