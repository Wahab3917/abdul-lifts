"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";

type Tab = {
  href: string;
  label: string;
  icon: React.ReactNode;
};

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

const tabs: { left: Tab[]; right: Tab[] } = {
  left: [
    {
      href: "/home",
      label: "Home",
      icon: (
        <svg {...iconProps}>
          <path d="M4 10.5 12 4l8 6.5V20h-5v-5.5H9V20H4z" />
        </svg>
      ),
    },
    {
      href: "/training",
      label: "Training",
      icon: (
        <svg {...iconProps}>
          <rect x="4" y="5.5" width="16" height="14.5" rx="2" />
          <path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" />
        </svg>
      ),
    },
  ],
  right: [
    {
      href: "/peaks",
      label: "Peaks",
      icon: (
        <svg {...iconProps}>
          <path d="M3 18 9.5 8.5l3.5 5 2.5-3L21 18z" />
          <path d="m7.5 11.5 2 1.5 1.5-1.5" />
        </svg>
      ),
    },
    {
      href: "/stats",
      label: "Stats",
      icon: (
        <svg {...iconProps}>
          <path d="M6 19v-7M12 19V5M18 19v-4" />
        </svg>
      ),
    },
  ],
};

function NavTab({ tab, active }: { tab: Tab; active: boolean }) {
  return (
    <Link
      href={tab.href}
      aria-current={active ? "page" : undefined}
      className={`group flex min-h-14 flex-1 flex-col items-center justify-center gap-1 text-[15px] active:opacity-70 ${
        active ? "text-chalk font-medium" : "text-muted hover:text-soft"
      }`}
    >
      <NavTabLabel tab={tab} />
    </Link>
  );
}

/** Lights the tapped tab at once while its page loads. Must sit inside the Link. */
function NavTabLabel({ tab }: { tab: Tab }) {
  const { pending } = useLinkStatus();
  return (
    <span className={`contents ${pending ? "[&>*]:text-chalk" : ""}`}>
      {tab.icon}
      <span>{tab.label}</span>
    </span>
  );
}

/** Presentational nav. `activeHref` is null when the path is unknown. */
export function BottomNavView({ activeHref }: { activeHref: string | null }) {
  const isActive = (href: string) =>
    activeHref !== null &&
    (activeHref === href || activeHref.startsWith(`${href}/`));

  return (
    <nav
      aria-label="Main"
      className="bg-iron border-line pb-safe fixed inset-x-0 bottom-0 z-40 border-t"
    >
      <div className="mx-auto flex max-w-md items-center px-2 pt-2 pb-2 lg:max-w-2xl">
        {tabs.left.map((tab) => (
          <NavTab key={tab.href} tab={tab} active={isActive(tab.href)} />
        ))}
        <div className="flex flex-1 justify-center">
          <Link
            href="/upload"
            aria-label="Upload a lift"
            aria-current={isActive("/upload") ? "page" : undefined}
            className="bg-chalk text-iron hover:bg-soft -mt-4 flex size-14 items-center justify-center rounded-full active:scale-95"
          >
            <svg {...iconProps} strokeWidth={2.2}>
              <path d="M12 5v14M5 12h14" />
            </svg>
          </Link>
        </div>
        {tabs.right.map((tab) => (
          <NavTab key={tab.href} tab={tab} active={isActive(tab.href)} />
        ))}
      </div>
    </nav>
  );
}

/** Full-screen views (Upload, Lift) have no nav. */
const NO_NAV = ["/upload", "/videos/"];

export function BottomNav() {
  const pathname = usePathname();
  if (NO_NAV.some((p) => pathname === p || pathname.startsWith(p.endsWith("/") ? p : `${p}/`))) return null;
  // A meet attempt (/peaks/1/squat/3) has its own Save bar.
  if (/^\/peaks\/\d+\/[a-z]+\/\d+/.test(pathname)) return null;
  return <BottomNavView activeHref={pathname} />;
}
