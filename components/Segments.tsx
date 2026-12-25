type Props<T> = {
  name: string;
  legend: string;
  hideLegend?: boolean;
  value: T | null;
  options: readonly (readonly [value: T, label: string])[];
  onChange: (value: T) => void;
};

export function Segments<T extends string | number>(props: Props<T>) {
  const { name, legend, hideLegend = false, value, options, onChange } = props;
  return (
    <fieldset className="min-w-0">
      <legend className={hideLegend ? "sr-only" : "mb-1.5 text-sm font-bold"}>{legend}</legend>
      <div className="segments w-full">
        {options.map(([option, label]) => (
          <label key={option}>
            <input
              type="radio"
              name={name}
              className="sr-only"
              checked={value === option}
              onChange={() => onChange(option)}
            />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
