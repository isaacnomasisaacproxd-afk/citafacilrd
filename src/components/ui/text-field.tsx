import type { InputHTMLAttributes } from "react";

type TextFieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  hint?: string;
  error?: string;
};

export function TextField({ id, label, hint, error, className = "", ...props }: TextFieldProps) {
  const fieldId = id ?? props.name;
  const hintId = hint && fieldId ? `${fieldId}-hint` : undefined;
  const errorId = error && fieldId ? `${fieldId}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

  return (
    <div className="grid gap-1.5">
      <label className="text-sm font-semibold text-[#0F3D47]" htmlFor={fieldId}>{label}</label>
      <input
        id={fieldId}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        className={`min-h-11 w-full rounded-xl border bg-white px-3.5 text-sm text-[#0F3D47] outline-none transition placeholder:text-[#7F9EA5] focus:border-[#3D6770] focus:ring-4 focus:ring-[#D5E3E6]/70 ${error ? "border-[#cc7064]" : "border-[#D5E3E6]"} ${className}`}
        {...props}
      />
      {hint && !error && <p id={hintId} className="text-xs leading-5 text-[#3D6770]">{hint}</p>}
      {error && <p id={errorId} role="alert" className="text-xs leading-5 text-[#a64237]">{error}</p>}
    </div>
  );
}
