import { Search } from 'lucide-react';

/** The search box above a list of the panel (design `Admin`), with a magnifier inside. */
export function SearchField({
  value,
  onChange,
  label,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder: string;
}) {
  return (
    <label className="relative block min-w-0 flex-[1_1_260px]">
      <Search
        aria-hidden="true"
        className="absolute top-1/2 left-3 size-4.5 -translate-y-1/2 text-muted-foreground"
      />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={label}
        className="min-h-11 w-full rounded-[10px] border border-input bg-surface pr-3 pl-10 text-[15px] text-ink placeholder:text-muted-foreground"
      />
    </label>
  );
}
