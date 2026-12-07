import Image from "next/image";
import type { ComponentProps, ReactNode } from "react";
import GoogleButton from "./GoogleButton";

export const AMBER = "#ffee33";

export function LogoMark({ ring = false }: { ring?: boolean }) {
  return (
    <Image
      src={ring ? "/images/logo-mark-ring.png" : "/images/logo-mark.png"}
      alt="Pitaloka"
      width={112}
      height={112}
      className="h-14 w-auto"
    />
  );
}

export function Heading({ children }: { children: ReactNode }) {
  return (
    <h1 className="font-heading break-words text-3xl font-extrabold leading-[1.08] tracking-tight text-ink sm:text-4xl">
      {children}
    </h1>
  );
}

export function SubText({ children }: { children: ReactNode }) {
  return <p className="text-[15px] text-ink-soft">{children}</p>;
}

export function Field({
  inputClassName,
  ...props
}: ComponentProps<"input"> & { inputClassName?: string }) {
  return (
    <input
      {...props}
      className={`h-12 w-full rounded-control border border-line bg-white px-4 text-[15px] text-ink shadow-sm outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-ink-mute hover:border-maroon/40 focus:border-maroon focus:ring-4 focus:ring-maroon/10 ${inputClassName ?? ""}`}
    />
  );
}

export function PasswordField({
  inputClassName,
  ...props
}: ComponentProps<"input"> & { inputClassName?: string }) {
  return (
    <div className="relative">
      <input
        {...props}
        type="password"
        className={`h-12 w-full rounded-control border border-line bg-white pl-4 pr-12 text-[15px] text-ink shadow-sm outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-ink-mute hover:border-maroon/40 focus:border-maroon focus:ring-4 focus:ring-maroon/10 ${inputClassName ?? ""}`}
      />
      <EyeOff className="absolute right-5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#4b4d52]" />
    </div>
  );
}

export function SubmitButton({
  children,
  ...props
}: ComponentProps<"button"> & { children: ReactNode }) {
  return (
    <button
      type="submit"
      {...props}
      className="h-12 w-full rounded-full bg-maroon-dark text-[15px] font-medium text-white shadow-card transition-[background-color,transform,box-shadow] duration-150 hover:bg-maroon hover:shadow-card-hover active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
    >
      {children}
    </button>
  );
}

export function SocialButtons({
  googleEnabled = true,
}: {
  googleEnabled?: boolean;
}) {
  return (
    <div className="flex flex-col gap-[8px]">
      <div className="flex gap-[30px]">
        <GoogleButton />
      </div>
      {!googleEnabled ? (
        <p className="text-[14px] text-ink-soft">
          Google login belum dikonfigurasi.
        </p>
      ) : null}
    </div>
  );
}

export function OrDivider() {
  return (
    <div className="flex items-center gap-4">
      <span className="h-px flex-1 bg-line" />
      <span className="text-[15px] text-ink-soft">or</span>
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}

export function CheckBox({
  label,
  ...props
}: ComponentProps<"input"> & { label: ReactNode }) {
  return (
    <label className="flex min-h-11 items-center gap-2.5 text-[15px] text-ink">
      <input
        type="checkbox"
        {...props}
        className="h-4 w-4 shrink-0 cursor-pointer rounded accent-[#561a1a]"
      />
      {label}
    </label>
  );
}

function FacebookIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" aria-hidden="true">
      <path
        fill="#1877F2"
        d="M15.12 5.32H17V2.14A26.1 26.1 0 0 0 14.26 2C11.54 2 9.68 3.66 9.68 6.7v2.62H6.61v3.56h3.07V22h3.68v-9.12h3.06l.46-3.56h-3.52V7.05c0-1.03.28-1.73 1.76-1.73z"
      />
    </svg>
  );
}

function EyeOff({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
      <path d="M6.61 6.61A13.5 13.5 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
      <path d="m2 2 20 20" />
      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4" />
      <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
    </svg>
  );
}
