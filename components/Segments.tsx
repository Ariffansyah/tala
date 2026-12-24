type Props<T> = {
  name: string;
  value: T;
  options: readonly (readonly [value: T, label: string])[];
  onChange: (value: T) => void;
  className?: string;
};

export function Segments<T extends string | number>(props: Props<T>) {
  const { name, value, options, onChange, className = "" } = props;
  return (
    <div className={`segments ${className}`}>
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
  );
}
