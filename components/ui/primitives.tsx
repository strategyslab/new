// Componentes propios estilo shadcn/ui (sin CLI): misma API visual.
import { forwardRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type HTMLAttributes } from "react";

export const Button = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "default" | "ghost" | "outline" }>(
  ({ variant = "default", className = "", ...props }, ref) => (
    <button ref={ref} className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold transition disabled:opacity-50 ${variant === "default" ? "bg-acc text-white" : variant === "outline" ? "border border-line bg-card text-ink" : "text-mut hover:text-ink"} ${className}`} {...props} />
  ),
);
Button.displayName = "Button";

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(({ className = "", ...props }, ref) => (
  <input ref={ref} className={`min-h-[44px] w-full rounded-xl border border-line bg-card px-3 text-sm text-ink outline-none placeholder:text-mut focus:border-acc ${className}`} {...props} />
));
Input.displayName = "Input";

export function Card({ className = "", ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={`rounded-2xl border border-line bg-card p-4 ${className}`} {...props} />;
}
export function Badge({ className = "", ...props }: HTMLAttributes<HTMLSpanElement>) {
  return <span className={`inline-flex items-center rounded-full border border-line px-2 py-0.5 text-[11px] font-semibold text-mut ${className}`} {...props} />;
}
