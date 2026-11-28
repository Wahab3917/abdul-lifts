import type { ButtonHTMLAttributes, InputHTMLAttributes } from "react";

type FieldProps = InputHTMLAttributes<HTMLInputElement> & { label: string };

/** Label above a full-width input. */
export function Field({ label, id, className = "", ...input }: FieldProps) {
  const inputId = id ?? input.name;
  return (
    <div className={className}>
      <label htmlFor={inputId} className="text-muted block text-[15px]">
        {label}
      </label>
      <input
        id={inputId}
        className="bg-surface border-line text-chalk placeholder:text-soft focus:border-muted mt-2 block h-[52px] w-full rounded-xl border px-4 text-[17px] outline-none"
        {...input}
      />
    </div>
  );
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  /** "red" only for the one red action on a screen (Log in, Send to coach). */
  tone?: "chalk" | "red";
};

export function Button({ tone = "chalk", className = "", ...button }: ButtonProps) {
  const colours = tone === "red" ? "bg-red text-iron" : "bg-chalk text-iron";
  return (
    <button
      className={`${colours} flex min-h-[52px] w-full items-center justify-center rounded-xl px-5 text-[18px] font-semibold disabled:opacity-60 ${className}`}
      {...button}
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
