import { useId } from "react";

type Props = {
  label: string;
  hideLabel?: boolean;
  value: string;
  options: readonly (readonly [value: string, name: string])[];
  onChange: (value: string) => void;
};

export function Choice({ label, hideLabel = false, value, options, onChange }: Props) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className={hideLabel ? "sr-only" : "mb-2 block font-medium"}>
        {label}
      </label>
      <div className="relative">
        <select
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="field appearance-none pr-10"
        >
          {options.map(([option, name]) => (
            <option key={option} value={option}>
              {name}
            </option>
          ))}
        </select>
        <svg
          viewBox="0 0 12 12"
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-4 size-3 -translate-y-1/2 fill-none stroke-ink stroke-[1.5]"
        >
          <path d="M1 3.5 6 8.5 11 3.5" />
        </svg>
      </div>
    </div>
  );
}
