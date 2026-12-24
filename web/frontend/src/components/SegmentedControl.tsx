type Option<T extends string> = {
  id: T;
  label: string;
};

type Props<T extends string> = {
  label: string;
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
};

/** A row of buttons of which exactly one is chosen, like tabs inside a screen. */
export default function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
}: Props<T>) {
  return (
    <div
      role="group"
      aria-label={label}
      className="grid auto-cols-fr grid-flow-col gap-1 rounded-xl bg-stone-100 p-1 dark:bg-stone-800"
    >
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          onClick={() => onChange(option.id)}
          aria-pressed={value === option.id}
          className={`rounded-lg py-2 text-sm font-semibold ${
            value === option.id
              ? "bg-white shadow-sm dark:bg-stone-700"
              : "text-stone-500 dark:text-stone-400"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}