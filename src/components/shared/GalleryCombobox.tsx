"use client";

import { useEffect, useRef, useState } from "react";
import {
  Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput,
  ComboboxItem, ComboboxList, ComboboxTrigger,
} from "@/components/beui/combobox";

type Option = { value: string; label: string; disabled?: boolean; detail?: string };
type Props = {
  id?: string;
  label: string;
  options: Option[];
  value: string;
  onChange: (value: string) => void;
  onOpenChange?: (open: boolean) => void;
  required?: boolean;
  className?: string;
  variant?: "filter" | "field" | "year";
};

function normalize(text: string) {
  return text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replaceAll("đ", "d");
}

function matchLabel(_: string, query: string, keywords: string[]) {
  return normalize(keywords.join(" ")).includes(normalize(query.trim()));
}

export function GalleryCombobox({
  id, label, options, value, onChange, onOpenChange, required, className = "", variant = "field",
}: Props) {
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const selected = options.find(option => option.value === value);
  const invalid = required && (!value || !selected || selected.disabled);

  useEffect(() => {
    input.current?.setCustomValidity(invalid ? `Vui lòng chọn ${label.toLowerCase()}` : "");
  }, [invalid, label]);

  return (
    <Combobox
      className={`gallery-combo min-w-0 ${className}`}
      // beUI reserves falsy values for an empty selection. Some forms use "" as an option.
      value={`:${value}`}
      onValueChange={next => onChange(next.slice(1))}
      onOpenChange={next => { setOpen(next); onOpenChange?.(next); }}
      filter={matchLabel}
    >
      <ComboboxTrigger className={`combo-trigger z-auto min-w-0 gap-1.5 px-3 font-medium ${variant === "field" ? "rounded-xl" : "rounded-full sm:h-9"}`}>
        <ComboboxInput
          ref={input}
          id={id}
          aria-label={label}
          aria-required={required}
          title={selected?.label}
          placeholder={open ? "Tìm…" : selected?.label ?? `Chọn ${label.toLowerCase()}`}
          wrapperClassName={variant === "year" ? "[&>svg]:hidden" : selected?.detail ? "[&>svg]:hidden sm:[&>svg]:block" : ""}
          className="w-full truncate text-[13px]"
        />
      </ComboboxTrigger>
      <ComboboxContent align={variant === "field" ? "start" : "end"}
        className={`gallery-combo-panel ${variant === "year" ? "w-40" : variant === "filter" ? "w-72" : "min-w-[min(15rem,calc(100vw-16px))]"}`}>
        <ComboboxList ariaLabel={label} className="max-h-[min(16rem,40dvh)] p-1.5">
          <ComboboxEmpty>Không tìm thấy kết quả</ComboboxEmpty>
          {options.map(option => (
            <ComboboxItem key={option.value} value={`:${option.value}`} textValue={option.label}
              keywords={option.detail ? [option.detail] : undefined}
              disabled={option.disabled} className="min-h-10 rounded-xl text-[13px] leading-5 wrap-anywhere">
              {option.label}
              {option.detail && <span className="block text-[11px] opacity-75">{option.detail}</span>}
            </ComboboxItem>
          ))}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}
