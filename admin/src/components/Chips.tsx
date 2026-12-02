export interface ChipOption<V extends string> {
  value: V;
  label: string;
  count: number;
}

interface Props<V extends string> {
  options: ChipOption<V>[];
  value: V;
  onChange: (value: V) => void;
  label: string;
}

export function Chips<V extends string>({ options, value, onChange, label }: Props<V>) {
  return (
    <div className="chips" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          className={`chip${o.value === value ? ' is-active' : ''}`}
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
        >
          {o.label}
          <span className="chip-count">{o.count}</span>
        </button>
      ))}
    </div>
  );
}
