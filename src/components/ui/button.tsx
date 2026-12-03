import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps } from "react";

type ButtonVariant = "primary" | "secondary" | "quiet" | "danger";

const variantClasses: Record<ButtonVariant, string> = {
  primary: "bg-[#155b46] text-white shadow-[0_8px_18px_-13px_rgba(21,91,70,.8)] hover:bg-[#104b3a]",
  secondary: "border border-[#d8e3d9] bg-white text-[#345c4a] hover:bg-[#f5f8f4]",
  quiet: "bg-transparent text-[#456354] hover:bg-[#edf4ed]",
  danger: "bg-[#a84237] text-white hover:bg-[#8f342b]",
};

const baseClasses = "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition disabled:pointer-events-none disabled:opacity-50";

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  return <button className={`${baseClasses} ${variantClasses[variant]} ${className}`} {...props} />;
}

export function ButtonLink({
  variant = "primary",
  className = "",
  ...props
}: ComponentProps<typeof Link> & { variant?: ButtonVariant }) {
  return <Link className={`${baseClasses} ${variantClasses[variant]} ${className}`} {...props} />;
}
