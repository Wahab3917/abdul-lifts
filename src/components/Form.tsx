import type { ButtonHTMLAttributes, InputHTMLAttributes } from "react";
import { PasswordInput } from "./PasswordInput";

type FieldProps = InputHTMLAttributes<HTMLInputElement> & { label: string };

const inputClass =
  "bg-surface border-line text-chalk placeholder:text-soft focus:border-muted block h-[52px] w-full rounded-xl border px-4 text-[17px] outline-none";

/** Label above a full-width input. */
export function Field({ label, id, className = "", ...input }: FieldProps) {
  const inputId = id ?? input.name;
  return (
    <div className={className}>
      <label htmlFor={inputId} className="text-muted block text-[15px]">
        {label}
      </label>
      {input.type === "password" ? (
        // Password fields get an eye button to show what's typed.
        <PasswordInput id={inputId} className={inputClass} {...input} />
      ) : (
        <input id={inputId} className={`${inputClass} mt-2`} {...input} />
      )}
    </div>
  );
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  /** "red" only for the one red action on a screen (Log in, Send to coach). */
  tone?: "chalk" | "red";
  /** Shows a spinner and disables the button while its action runs. */
  pending?: boolean;
};

export function Button({ tone = "chalk", pending = false, className = "", children, disabled, ...button }: ButtonProps) {
  const colours =
    tone === "red" ? "bg-red text-iron hover:brightness-110" : "bg-chalk text-iron hover:bg-soft";
  return (
    <button
      className={`${colours} flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-xl px-5 text-[18px] font-semibold active:scale-[0.98] disabled:opacity-60 disabled:active:scale-100 ${className}`}
      disabled={disabled || pending}
      aria-busy={pending || undefined}
      {...button}
    >
      {pending && <Spinner />}
      {children}
    </button>
  );
}

/** Small turning ring in the text colour, for buttons that are working. */
export function Spinner() {
  return (
    <span
      aria-hidden="true"
      className="size-4 shrink-0 animate-spin rounded-full border-2 border-current border-r-transparent"
    />
  );
}

/** Feedback under a form. Not red: red is reserved for the screen's main action. */
export function FormMessage({ children }: { children?: React.ReactNode }) {
  if (!children) return null;
  return (
    <p role="status" className="text-chalk mt-4 text-[15px]">
      {children}
    </p>
  );
}
