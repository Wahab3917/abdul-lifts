type Props = {
  children: React.ReactNode;
  /** Allow a wider two-column layout on desktop. */
  wide?: boolean;
  className?: string;
};

export function PageContainer({ children, wide = false, className = "" }: Props) {
  return (
    <div
      className={`px-safe pt-safe mx-auto w-full max-w-md ${
        wide ? "lg:max-w-5xl" : "lg:max-w-2xl"
      } ${className}`}
    >
      {children}
    </div>
  );
}
