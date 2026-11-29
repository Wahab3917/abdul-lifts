"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { Wordmark } from "@/components/Wordmark";

const iconProps = {
  width: 28,
  height: 28,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.6,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

const TABS = [
  {
    href: "/coach",
    label: "Review",
    match: (p: string) => p === "/coach" || p.startsWith("/coach/review"),
    icon: (
      <svg {...iconProps}>
        <path d="M5 5h14v10H10l-4 4v-4H5z" />
      </svg>
    ),
  },
  {
    href: "/coach/program",
    label: "Program",
    match: (p: string) => p.startsWith("/coach/program"),
    icon: (
      <svg {...iconProps}>
        <rect x="4" y="5.5" width="16" height="14.5" rx="2" />
        <path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" />
      </svg>
    ),
  },
  {
    href: "/coach/peaks",
    label: "Peaks",
    match: (p: string) => p.startsWith("/coach/peaks"),
    icon: (
      <svg {...iconProps}>
        <path d="M3 18 9.5 8.5l3.5 5 2.5-3L21 18z" />
        <path d="m7.5 11.5 2 1.5 1.5-1.5" />
      </svg>
    ),
  },
];

/** Lights the tapped tab at once while its page loads. Must sit inside the Link. */
function Pending({ children }: { children: React.ReactNode }) {
  const { pending } = useLinkStatus();
  return <span className={`contents ${pending ? "[&>*]:text-chalk" : ""}`}>{children}</span>;
}

/**
 * Coach navigation: a bottom bar on phones (hidden on the review screen, which has its
 * own Skip / Send bar) and a top bar on desktop with the training maxes on the right.
 */
export function CoachNav({ maxes }: { maxes: string | null }) {
  const path = usePathname();
  const reviewing = path.startsWith("/coach/review/");

  return (
    <>
      <header className="border-line bg-iron sticky top-0 z-40 hidden border-b lg:block">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-10 px-10">
          <Link href="/coach" aria-label="Abdul Lifts, review queue">
            <Wordmark />
          </Link>
          <nav aria-label="Main" className="flex h-full gap-8">
            {TABS.map((t) => {
              const active = t.match(path);
              return (
                <Link
                  key={t.href}
                  href={t.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex h-full items-center border-b-2 text-[17px] font-semibold ${
                    active ? "border-chalk text-chalk" : "text-muted hover:text-soft border-transparent"
                  }`}
                >
                  <Pending>
                    <span>{t.label}</span>
                  </Pending>
                </Link>
              );
            })}
          </nav>
          {maxes && (
            <p className="text-muted ml-auto text-[15px]">
              Training maxes <span className="text-chalk">{maxes}</span>
            </p>
          )}
        </div>
      </header>

      {!reviewing && (
        <nav aria-label="Main" className="bg-iron border-line pb-safe fixed inset-x-0 bottom-0 z-40 border-t lg:hidden">
          <div className="mx-auto flex max-w-md items-center px-2 py-2">
            {TABS.map((t) => {
              const active = t.match(path);
              return (
                <Link
                  key={t.href}
                  href={t.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-14 flex-1 flex-col items-center justify-center gap-1 text-[15px] active:opacity-70 ${
                    active ? "text-chalk font-medium" : "text-muted hover:text-soft"
                  }`}
                >
                  <Pending>
                    {t.icon}
                    <span>{t.label}</span>
                  </Pending>
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </>
  );
}
