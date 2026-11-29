"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";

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
    href: "/coach/home",
    label: "Home",
    match: (p: string) => p.startsWith("/coach/home") || p.startsWith("/coach/settings"),
    icon: (
      <svg {...iconProps}>
        <path d="M4 10.5 12 4l8 6.5V20h-5v-5.5H9V20H4z" />
      </svg>
    ),
  },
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
 * Coach navigation: one bottom bar on every screen size, like Abdul's. Hidden on the
 * review screen, which has its own Skip / Send bar. The top loading bar (NavProgress)
 * and the tapped tab lighting up show that a screen is on its way.
 */
export function CoachNav() {
  const path = usePathname();
  if (path.startsWith("/coach/review/")) return null;

  return (
    <nav aria-label="Main" className="bg-iron border-line pb-safe fixed inset-x-0 bottom-0 z-40 border-t">
      <div className="mx-auto flex max-w-md items-center px-2 py-2 lg:max-w-2xl">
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
  );
}
