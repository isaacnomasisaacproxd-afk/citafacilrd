import type { HTMLAttributes } from "react";

function joinClasses(base: string, className?: string) {
  return className ? `${base} ${className}` : base;
}

export function Card({ className, ...props }: HTMLAttributes<HTMLElement>) {
  return <section className={joinClasses("rounded-2xl border border-[#D5E3E6] bg-white shadow-[0_16px_40px_-32px_rgba(15,61,71,.32)]", className)} {...props} />;
}

export function CardHeader({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={joinClasses("border-b border-[#F5F8FA] px-5 py-4", className)} {...props} />;
}

export function CardTitle({ className, ...props }: HTMLAttributes<HTMLHeadingElement>) {
  return <h2 className={joinClasses("text-base font-semibold tracking-tight text-[#0F3D47]", className)} {...props} />;
}

export function CardDescription({ className, ...props }: HTMLAttributes<HTMLParagraphElement>) {
  return <p className={joinClasses("mt-1 text-sm leading-6 text-[#3D6770]", className)} {...props} />;
}

export function CardContent({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={joinClasses("px-5 py-4", className)} {...props} />;
}

export function CardFooter({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={joinClasses("flex items-center gap-3 border-t border-[#F5F8FA] px-5 py-4", className)} {...props} />;
}
