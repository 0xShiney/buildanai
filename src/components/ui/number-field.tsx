"use client";

import { useId, useState } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface NumberFieldProps {
  label: string;
  ariaLabel: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  prefix?: string;
  disabled?: boolean;
  onChange: (value: number) => void;
  className?: string;
}

/**
 * Number input that keeps a local draft while typing and commits on blur or
 * Enter. The draft is dropped as soon as the engine value changes.
 */
export function NumberField({
  label,
  ariaLabel,
  value,
  min,
  max,
  step = 1,
  prefix,
  disabled = false,
  onChange,
  className,
}: NumberFieldProps) {
  const id = useId();
  const [draft, setDraft] = useState<{ base: number; text: string } | null>(
    null,
  );
  const text = draft && draft.base === value ? draft.text : String(value);

  const commit = () => {
    if (!draft || draft.base !== value) {
      setDraft(null);
      return;
    }
    const parsed = Number(draft.text);
    if (Number.isFinite(parsed) && draft.text.trim() !== "") {
      onChange(Math.max(min, Math.min(max, parsed)));
    }
    setDraft(null);
  };

  return (
    <div className={cn("min-w-0", className)}>
      <label
        htmlFor={id}
        className="block text-[11px] font-medium leading-tight text-muted-foreground"
      >
        {label}
      </label>
      <div className="mt-1 flex items-center gap-1.5">
        {prefix && (
          <span className="shrink-0 font-mono text-xs text-muted-foreground">
            {prefix}
          </span>
        )}
        <Input
          id={id}
          type="number"
          inputMode="decimal"
          aria-label={ariaLabel}
          min={min}
          max={max}
          step={step}
          value={text}
          disabled={disabled}
          onChange={(event) =>
            setDraft({ base: value, text: event.target.value })
          }
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.currentTarget.blur();
            } else if (event.key === "Escape") {
              setDraft(null);
              event.currentTarget.blur();
            }
          }}
          className="h-8 bg-background px-2 font-mono text-xs tabular-nums"
        />
      </div>
    </div>
  );
}
