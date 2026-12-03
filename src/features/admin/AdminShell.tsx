"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/lib/format";
import { logoutAction } from "@/features/admin/actions";
import {
  adminCanvas,
  adminFocusRing,
  adminGhostBtn,
  adminMuted,
  adminRailActive,
  adminRailBase,
  adminRailIdle,
} from "@/features/admin/styles";

type NavItem = {
  href: string;
  label: string;
  icon: string;
  match: (pathname: string) => boolean;
  mobile?: boolean;
  section?: "masters";
  ownerOnly?: boolean;
};

const NAV: NavItem[] = [
  {
    href: "/admin",
    label: "Home",
    icon: "Home",
    match: (p) => p === "/admin",
    mobile: true,
  },
  {
    href: "/admin/skus",
    label: "Items",
    icon: "Items",
    match: (p) => p.startsWith("/admin/skus"),
    mobile: true,
    section: "masters",
  },
  {
    href: "/admin/people",
    label: "Customers",
    icon: "Customers",
    match: (p) => p.startsWith("/admin/people"),
    mobile: true,
    section: "masters",
  },
  {
    href: "/admin/receive",
    label: "Stock in",
    icon: "StockIn",
    match: (p) => p.startsWith("/admin/receive"),
  },
  {
    href: "/admin/stock",
    label: "Stock",
    icon: "Stock",
    match: (p) => p.startsWith("/admin/stock"),
  },
  {
    href: "/admin/jobs",
    label: "Jobs",
    icon: "Jobs",
    match: (p) => p.startsWith("/admin/jobs"),
    mobile: true,
  },
  {
    href: "/admin/invoices",
    label: "Invoices",
    icon: "Invoices",
    match: (p) => p.startsWith("/admin/invoices"),
    mobile: true,
  },
  {
    href: "/admin/templates",
    label: "Kits",
    icon: "Kits",
    match: (p) => p.startsWith("/admin/templates"),
  },
  {
    href: "/admin/reviews",
    label: "Reviews",
    icon: "Reviews",
    match: (p) => p.startsWith("/admin/reviews"),
    ownerOnly: true,
  },
  {
    href: "/admin/settings",
    label: "Settings",
    icon: "Settings",
    match: (p) => p.startsWith("/admin/settings"),
    ownerOnly: true,
  },
];

function NavIcon({ name }: { name: string }) {
  const common = "h-[18px] w-[18px] shrink-0";
  switch (name) {
    case "Home":
      return (
        <svg className={common} viewBox="0 0 24 24" fill="none" aria-hidden>
          <path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-9.5z" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
        </svg>
      );
    case "StockIn":
      return (
        <svg className={common} viewBox="0 0 24 24" fill="none" aria-hidden>
          <path d="M12 3v12m0 0-4-4m4 4 4-4" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M4 19h16" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      );
    case "Stock":
      return (
        <svg className={common} viewBox="0 0 24 24" fill="none" aria-hidden>
          <path d="M4 8h16v12H4zM4 8l2.5-4h11L20 8" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
          <path d="M9 12h6" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      );
    case "Jobs":
      return (
        <svg className={common} viewBox="0 0 24 24" fill="none" aria-hidden>
          <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" stroke="currentColor" strokeWidth="1.75" />
          <rect x="4" y="7" width="16" height="13" rx="2" stroke="currentColor" strokeWidth="1.75" />
        </svg>
      );
    case "Invoices":
      return (
        <svg className={common} viewBox="0 0 24 24" fill="none" aria-hidden>
          <path d="M7 3h10v18l-2.5-1.5L12 21l-2.5-1.5L7 21V3z" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
          <path d="M10 8h4M10 12h4M10 16h2" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      );
    case "Items":
      return (
        <svg className={common} viewBox="0 0 24 24" fill="none" aria-hidden>
          <path d="M4 7.5 12 3l8 4.5v9L12 21l-8-4.5v-9z" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
          <path d="M12 12v9M12 12 4 7.5M12 12l8-4.5" stroke="currentColor" strokeWidth="1.75" />
        </svg>
      );
    case "Kits":
      return (
        <svg className={common} viewBox="0 0 24 24" fill="none" aria-hidden>
          <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      );
    case "Customers":
      return (
        <svg className={common} viewBox="0 0 24 24" fill="none" aria-hidden>
          <circle cx="9" cy="8" r="3" stroke="currentColor" strokeWidth="1.75" />
          <path d="M3.5 19a5.5 5.5 0 0 1 11 0" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
          <circle cx="17" cy="9" r="2.5" stroke="currentColor" strokeWidth="1.75" />
          <path d="M15 19c.4-2.2 1.9-3.8 4-4.2" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      );
    case "Reviews":
      return (
        <svg className={common} viewBox="0 0 24 24" fill="none" aria-hidden>
          <path
            d="m12 3.5 2.6 5.3 5.9.9-4.25 4.15 1 5.85L12 16.9l-5.25 2.8 1-5.85L3.5 9.7l5.9-.9L12 3.5z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "Settings":
      return (
        <svg className={common} viewBox="0 0 24 24" fill="none" aria-hidden>
          <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.75" />
          <path
            d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M18.4 5.6l-1.6 1.6M7.2 16.8l-1.6 1.6"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </svg>
      );
    default:
      return null;
  }
}

function isActive(item: NavItem, pathname: string) {
  return item.match(pathname);
}

export function AdminShell({
  children,
  userName,
  userRole,
}: {
  children: ReactNode;
  userName?: string | null;
  userRole?: string | null;
}) {
  const pathname = usePathname() || "/admin";
  const isOwner = userRole === "OWNER";
  const visibleNav = NAV.filter((item) => !item.ownerOnly || isOwner);
  const mobileNav = visibleNav.filter((item) => item.mobile);
  const todayLabel = new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(new Date());

  return (
    <div className={cn(adminCanvas, "flex")}>
      <aside className="sticky top-0 hidden h-dvh w-[220px] shrink-0 flex-col border-r border-[#E8E8E8] bg-white px-3 py-5 md:flex">
        <div className="mb-8 flex items-center gap-2.5 px-2">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#0B1F3A] font-display text-sm font-semibold text-white">
            GS
          </span>
          <div>
            <p className="font-display text-sm font-semibold tracking-tight text-[#0A0A0A]">Grand Sure</p>
            <p className={cn(adminMuted, "text-xs")}>Admin</p>
          </div>
        </div>

        <nav className="flex flex-1 flex-col gap-1" aria-label="Admin">
          {visibleNav.map((item, index) => {
            const active = isActive(item, pathname);
            const prev = visibleNav[index - 1];
            const dividerBefore =
              (item.section === "masters" && prev?.section !== "masters") ||
              (item.label === "Stock in" && prev?.section === "masters") ||
              item.label === "Kits" ||
              item.label === "Settings";
            return (
              <div key={item.href}>
                {dividerBefore ? <div className="my-3 border-t border-[#E8E8E8]" /> : null}
                <Link
                  href={item.href}
                  className={cn(adminRailBase, adminFocusRing, active ? adminRailActive : adminRailIdle)}
                  aria-current={active ? "page" : undefined}
                >
                  <NavIcon name={item.icon} />
                  <span>{item.label}</span>
                </Link>
              </div>
            );
          })}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-[#E8E8E8] bg-white/95 px-4 backdrop-blur md:px-6">
          <div className="flex min-w-0 items-center gap-3 md:hidden">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-[#0B1F3A] font-display text-xs font-semibold text-white">
              GS
            </span>
            <p className="truncate font-display text-sm font-semibold">Grand Sure Admin</p>
          </div>

          <div className="hidden min-w-0 flex-1 items-center gap-3 md:flex">
            <p className={cn(adminMuted, "text-sm")}>
              Items → Customers → Stock → Jobs → Invoices
            </p>
          </div>

          <div className="flex items-center gap-1 sm:gap-2">
            <span className={cn(adminMuted, "hidden text-sm sm:inline")}>{todayLabel}</span>
            <span className="hidden h-4 w-px bg-[#E8E8E8] sm:block" aria-hidden />
            <span className="max-w-[9rem] truncate text-sm font-medium text-[#0A0A0A]">
              {userName || "Operator"}
            </span>
            {userRole ? (
              <span className={cn(adminMuted, "hidden text-sm capitalize lg:inline")}>{userRole.toLowerCase()}</span>
            ) : null}
            <form action={logoutAction}>
              <button type="submit" className={adminGhostBtn}>
                Logout
              </button>
            </form>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-24 pt-6 md:px-8 md:pb-10">{children}</main>
      </div>

      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t border-[#E8E8E8] bg-white/95 backdrop-blur md:hidden"
        aria-label="Mobile admin"
      >
        <ul className="grid grid-cols-5">
          {mobileNav.map((item) => {
            const active = isActive(item, pathname);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={cn(
                    "flex flex-col items-center gap-1 px-1 py-2.5 text-[11px] font-medium",
                    adminFocusRing,
                    active ? "text-[#0B1F3A]" : "text-[#737373]",
                  )}
                  aria-current={active ? "page" : undefined}
                >
                  <span
                    className={cn(
                      "grid h-8 w-8 place-items-center rounded-lg",
                      active ? "bg-[#0B1F3A] text-white" : "bg-transparent",
                    )}
                  >
                    <NavIcon name={item.icon} />
                  </span>
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
