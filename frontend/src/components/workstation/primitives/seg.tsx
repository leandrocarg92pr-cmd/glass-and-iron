"use client";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { T, useT } from "../text";

interface SegProps<V extends string> {
  value: V;
  onChange: (v: V) => void;
  items: readonly (readonly [V, string])[];
  /** accessible name of the group (English; translated) */
  label: string;
  title?: string;
}

/** A segmented control (legacy .seg): exactly one option pressed, shown ink-filled. */
export function Seg<V extends string>({ value, onChange, items, label, title }: SegProps<V>) {
  const t = useT();
  return (
    <ToggleGroup
      value={[value]}
      onValueChange={(v) => { const next = v[0] as V | undefined; if (next != null && next !== value) onChange(next); }}
      spacing={0}
      aria-label={t(label)}
      title={title ? t(title) : undefined}
      className="max-w-full overflow-hidden rounded-lg border border-ink bg-panel"
    >
      {items.map(([v, l]) => (
        <ToggleGroupItem
          key={v}
          value={v}
          className="h-10 rounded-none border-0 px-3.5! text-sm font-medium text-ink not-first:border-l not-first:border-ink hover:bg-accent data-[pressed]:bg-ink data-[pressed]:text-bg"
        >
          <T>{l}</T>
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
