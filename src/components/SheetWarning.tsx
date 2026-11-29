/** A mistake spotted in the coach's sheet (e.g. 650 kg for 65). Same look on every screen. */
export function SheetWarning({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div role="alert" className={`border-red/40 bg-red/10 flex gap-3 rounded-xl border px-4 py-3.5 ${className}`}>
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
        className="text-red mt-0.5 shrink-0"
        aria-hidden="true"
      >
        <path d="M12 3 2 20h20L12 3z" />
        <path d="M12 10v4M12 17v.5" strokeLinecap="round" />
      </svg>
      <p className="text-chalk text-[16px] leading-snug">{children}</p>
    </div>
  );
}
