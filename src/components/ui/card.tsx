import type { HTMLAttributes } from "react";

function joinClasses(base: string, className?: string) {
  return className ? `${base} ${className}` : base;
}

export function Card({ className, ...props }: HTMLAttributes<HTMLElement>) {
  return <section className={joinClasses("rounded-2xl border border-[#e3eae2] bg-white shadow-[0_16px_40px_-32px_rgba(24,63,47,.32)]", className)} {...props} />;
}

export function CardHeader({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={joinClasses("border-b border-[#edf1ec] px-5 py-4", className)} {...props} />;
}

export function CardTitle({ className, ...props }: HTMLAttributes<HTMLHeadingElement>) {
  return <h2 className={joinClasses("text-base font-semibold tracking-tight text-[#1d4636]", className)} {...props} />;
}

export function CardDescription({ className, ...props }: HTMLAttributes<HTMLParagraphElement>) {
  return <p className={joinClasses("mt-1 text-sm leading-6 text-[#728178]", className)} {...props} />;
}

export function CardContent({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={joinClasses("px-5 py-4", className)} {...props} />;
}

export function CardFooter({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={joinClasses("flex items-center gap-3 border-t border-[#edf1ec] px-5 py-4", className)} {...props} />;
}
