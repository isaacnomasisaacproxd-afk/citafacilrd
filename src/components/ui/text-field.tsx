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
      <label className="text-sm font-semibold text-[#345c4a]" htmlFor={fieldId}>{label}</label>
      <input
        id={fieldId}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        className={`min-h-11 w-full rounded-xl border bg-white px-3.5 text-sm text-[#173b31] outline-none transition placeholder:text-[#a0aaa3] focus:border-[#6c9b77] focus:ring-4 focus:ring-[#dcebdc]/70 ${error ? "border-[#cc7064]" : "border-[#dce5dc]"} ${className}`}
        {...props}
      />
      {hint && !error && <p id={hintId} className="text-xs leading-5 text-[#7e8c83]">{hint}</p>}
      {error && <p id={errorId} role="alert" className="text-xs leading-5 text-[#a64237]">{error}</p>}
    </div>
  );
}
