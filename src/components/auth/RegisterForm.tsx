
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";

import { Field, SubmitButton } from "./fields";
import Spinner from "@/components/Spinner";

export default function RegisterForm() {
  const router = useRouter();

  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  // Password visibility
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Checkbox states
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [newsletter, setNewsletter] = useState(true);

  async function handleSubmit(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (pending) return;

    setError(null);

    const form = new FormData(event.currentTarget);

    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    const confirmPassword = String(
      form.get("confirmPassword") ?? ""
    );

    if (!email) {
      setError("Email wajib diisi.");
      return;
    }

    if (password.length < 8) {
      setError("Password minimal 8 karakter.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Konfirmasi password tidak sama.");
      return;
    }

    if (!acceptedTerms || !newsletter) {
      setError("Kamu harus mencentang semua checkbox.");
      return;
    }

    setPending(true);

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email,
          password,
          newsletter,
        }),
      });

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        setError(
          data?.error ?? "Pendaftaran gagal. Silakan coba lagi."
        );
        return;
      }

      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });

      if (result?.error) {
        setError(
          "Akun berhasil dibuat, tetapi gagal masuk. Silakan login."
        );
        return;
      }

      router.push("/");
      router.refresh();
    } catch {
      setError(
        "Terjadi kesalahan koneksi. Silakan coba lagi."
      );
    } finally {
      setPending(false);
    }
  }

  const allChecked = acceptedTerms && newsletter;

  return (
    <form
      className="mt-[35px] w-full"
      onSubmit={handleSubmit}
      noValidate
    >
      {/* Email */}
      <Field
        type="email"
        name="email"
        placeholder="Email address"
        autoComplete="email"
        required
      />

      {/* Password */}
      <div className="mt-[25px]">
        <PasswordInput
          name="password"
          placeholder="Password"
          autoComplete="new-password"
          visible={showPassword}
          onToggle={() => setShowPassword((prev) => !prev)}
        />
      </div>

      {/* Confirm Password */}
      <div className="mt-[25px]">
        <PasswordInput
          name="confirmPassword"
          placeholder="Confirm Password"
          autoComplete="new-password"
          visible={showConfirmPassword}
          onToggle={() =>
            setShowConfirmPassword((prev) => !prev)
          }
        />
      </div>

      {/* Terms & Conditions */}
      <div className="mt-[32px]">
        <label
          htmlFor="register-terms"
          className="group flex cursor-pointer items-start gap-3"
        >
          <input
            id="register-terms"
            type="checkbox"
            name="terms"
            checked={acceptedTerms}
            onChange={(event) => {
              setAcceptedTerms(event.target.checked);
              setError(null);
            }}
            className="mt-[2px] h-[17px] w-[17px] shrink-0 cursor-pointer appearance-none rounded-[4px] border border-[#c9c9c9] bg-white transition-all checked:border-[#292929] checked:bg-[#292929] checked:after:block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#292929]/30"
          />

          <span className="pointer-events-none relative -ml-[29px] mt-[3px] h-3 w-3 shrink-0 text-white">
            {acceptedTerms && <CheckIcon />}
          </span>

          <span className="text-[13px] leading-[1.6] text-[#606060] transition-colors group-hover:text-[#252525]">
            I agree to all{" "}
            <LinkText href="/terms">
              Terms & Conditions
            </LinkText>{" "}
            and the{" "}
            <LinkText href="/privacy">
              Privacy Policy
            </LinkText>.
          </span>
        </label>
      </div>

      {/* Newsletter */}
      <div className="mt-[18px]">
        <label
          htmlFor="register-newsletter"
          className="group flex cursor-pointer items-start gap-3"
        >
          <input
            id="register-newsletter"
            type="checkbox"
            name="newsletter"
            checked={newsletter}
            onChange={(event) => {
              setNewsletter(event.target.checked);
              setError(null);
            }}
            className="mt-[2px] h-[17px] w-[17px] shrink-0 cursor-pointer appearance-none rounded-[4px] border border-[#c9c9c9] bg-white transition-all checked:border-[#292929] checked:bg-[#292929] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#292929]/30"
          />

          <span className="pointer-events-none relative -ml-[29px] mt-[3px] h-3 w-3 shrink-0 text-white">
            {newsletter && <CheckIcon />}
          </span>

          <span className="text-[13px] leading-[1.6] text-[#606060] transition-colors group-hover:text-[#252525]">
            Subscribe to Pitaloka newsletter for new books, news & updates.
          </span>
        </label>
      </div>

      {/* Error */}
      {error && (
        <div
          role="alert"
          className="mt-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3"
        >
          <p className="text-[13px] leading-5 text-red-600">
            {error}
          </p>
        </div>
      )}

      {/* Submit */}
      <div className="mt-[32px]">
        <SubmitButton disabled={pending || !allChecked}>
          {pending ? (
            <span className="flex items-center justify-center gap-2">
              <Spinner size={18} />
              Creating account...
            </span>
          ) : (
            "Create an account"
          )}
        </SubmitButton>
      </div>
    </form>
  );
}

/* Password Input with Show/Hide */
function PasswordInput({
  name,
  placeholder,
  autoComplete,
  visible,
  onToggle,
}: {
  name: string;
  placeholder: string;
  autoComplete: string;
  visible: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="relative w-full">
      <input
        type={visible ? "text" : "password"}
        name={name}
        placeholder={placeholder}
        autoComplete={autoComplete}
        required
        minLength={8}
        className="h-[52px] w-full rounded-md border border-[#d9d9d9] bg-white px-4 pr-12 text-[14px] text-[#252525] outline-none transition-all duration-200 placeholder:text-[#999999] hover:border-[#aaaaaa] focus:border-[#777777] focus:ring-2 focus:ring-black/5"
      />

      <button
        type="button"
        onClick={onToggle}
        aria-label={visible ? "Hide password" : "Show password"}
        aria-pressed={visible}
        className="absolute right-0 top-0 z-10 flex h-[52px] w-12 cursor-pointer items-center justify-center rounded-r-md text-[#777777] transition-colors hover:text-[#252525] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#777777]"
      >
        {visible ? <EyeOffIcon /> : <EyeIcon />}
      </button>
    </div>
  );
}

/* Eye Icon */
function EyeIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

/* Eye Off Icon */
function EyeOffIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m3 3 18 18" />
      <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
      <path d="M9.9 5.2A10.7 10.7 0 0 1 12 5c6.4 0 10 7 10 7a15.8 15.8 0 0 1-3.1 3.9" />
      <path d="M6.2 6.2C3.5 8 2 12 2 12s3.6 7 10 7c1.3 0 2.5-.3 3.6-.8" />
    </svg>
  );
}

/* Checkbox Icon */
function CheckIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      className="h-full w-full"
      aria-hidden="true"
    >
      <path
        d="M3 8L6.5 11.5L13 4.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/* Link */
function LinkText({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <a
      href={href}
      className="font-medium text-[#333333] underline decoration-[#bdbdbd] underline-offset-2 transition-colors hover:text-black"
    >
      {children}
    </a>
  );
}
