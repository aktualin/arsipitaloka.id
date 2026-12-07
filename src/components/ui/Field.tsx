import type { InputHTMLAttributes, ReactNode } from "react";
import { cx } from "./cx";

/** Kelas dasar untuk input/select/textarea — dipakai bersama `Field`. */
export const inputClass =
  "block w-full rounded-control border border-line bg-white px-4 py-2.5 text-sm text-ink " +
  "placeholder:text-ink-mute shadow-sm transition-[border-color,box-shadow] duration-150 " +
  "hover:border-maroon/40 focus:border-maroon focus:outline-none focus:ring-4 focus:ring-maroon/10 " +
  "disabled:cursor-not-allowed disabled:bg-surface disabled:text-ink-mute " +
  "aria-[invalid=true]:border-red-600 aria-[invalid=true]:ring-red-100";

/** Label + kontrol + bantuan/galat. Galat memakai `role="alert"` agar dibaca. */
export function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
  className,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx("space-y-1.5", className)}>
      <label htmlFor={htmlFor} className="block text-sm font-medium text-ink">
        {label}
      </label>
      {children}
      {error ? (
        <p role="alert" className="text-xs font-medium text-red-700">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-ink-mute">{hint}</p>
      ) : null}
    </div>
  );
}

export function Input({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...rest} className={cx(inputClass, className)} />;
}
