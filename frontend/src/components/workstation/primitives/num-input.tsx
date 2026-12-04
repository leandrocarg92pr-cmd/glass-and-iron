"use client";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface NumInputProps {
  value: number | string | null | undefined;
  onValue: (v: number | "") => void;
  /** accessible name, already translated */
  label: string;
  disabled?: boolean;
  /** an empty box means "automatic" and reports "" */
  blank?: boolean;
  className?: string;
}

/**
 * A number box (legacy onField). While focused it keeps the text as typed and reports each value that parses;
 * text that does not parse is ignored, and a blank box keeps the old value unless `blank` is set.
 */
export function NumInput({ value, onValue, label, disabled, blank, className }: NumInputProps) {
  const shown = value === "" || value == null ? "" : String(value);
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <Input
      aria-label={label}
      title={disabled ? label : undefined}
      inputMode="decimal"
      autoComplete="off"
      disabled={disabled}
      className={cn("num h-10 bg-bg text-base", className)}
      value={draft ?? shown}
      onFocus={() => setDraft(shown)}
      onBlur={() => setDraft(null)}
      onChange={(e) => {
        const v = e.target.value;
        setDraft(v);
        if (v.trim() === "") {
          if (blank) onValue("");
          return;
        }
        const n = parseFloat(v);
        if (isFinite(n)) onValue(n);
      }}
    />
  );
}
