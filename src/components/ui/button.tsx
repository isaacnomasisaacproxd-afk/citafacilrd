import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps } from "react";

type ButtonVariant = "primary" | "secondary" | "quiet" | "danger";

const variantClasses: Record<ButtonVariant, string> = {
  primary: "bg-[#F59E7B] text-[#0F3D47] shadow-[0_8px_18px_-13px_rgba(245,158,123,.9)] hover:bg-[#f7b094]",
  secondary: "border border-[#D5E3E6] bg-white text-[#0F3D47] hover:bg-[#F5F8FA]",
  quiet: "bg-transparent text-[#0F3D47] hover:bg-[#F5F8FA]",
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
