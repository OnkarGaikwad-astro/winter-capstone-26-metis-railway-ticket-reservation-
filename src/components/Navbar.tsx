"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { TrainFront, LogOut, ShieldCheck, Ticket, Search, User, Navigation, Settings } from "lucide-react";
import { useApp } from "./ThemeProvider";

export function Navbar() {
  const pathname = usePathname();
  const { user, logout, openAuthModal } = useApp();

  const navItems = [
    { href: "/", label: "Discover", icon: Search, show: true },
    { href: "/track", label: "Where Is My Train", icon: Navigation, show: true },
    { href: "/bookings", label: "My Bookings", icon: Ticket, show: true },
    { href: "/settings", label: "Settings", icon: Settings, show: true },
    { href: "/admin", label: "Admin", icon: ShieldCheck, show: user?.role === "ADMIN" },
  ].filter((item) => item.show);

  return (
    <header className="sticky top-4 z-40 mx-auto max-w-6xl px-4 sm:px-6">
      <nav className="liquid-glass rounded-full px-4 py-2.5 flex items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="w-9 h-9 rounded-full btn-primary flex items-center justify-center group-hover:scale-105 transition-transform">
            <TrainFront className="w-4.5 h-4.5" />
          </div>
          <div className="leading-tight">
            <span className="font-semibold text-[15px] heading-tight block">
              VeloRail
            </span>
            <span className="text-[10px] uppercase tracking-widest text-[var(--text-muted)] block">
              METIS · IITGN
            </span>
          </div>
        </Link>

        {user && (
          <div className="hidden sm:flex items-center gap-1 p-1 rounded-full liquid-glass-pill">
            {navItems.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="relative px-3.5 py-1.5 rounded-full text-xs font-medium flex items-center gap-1.5 transition-colors"
                >
                  {active && (
                    <motion.span
                      layoutId="nav-pill"
                      transition={{ type: "spring", stiffness: 340, damping: 28, mass: 0.85 }}
                      className="absolute inset-0 rounded-full btn-primary"
                    />
                  )}
                  <span
                    className={`relative z-10 flex items-center gap-1.5 transition-colors ${
                      active ? "text-white" : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </div>
        )}

        <div className="flex items-center gap-2">
          {user ? (
            <div className="flex items-center gap-1.5 pl-1.5 pr-1.5 py-1 rounded-full liquid-glass-pill">
              <div className="flex items-center gap-2">
                <img
                  src="/spidy_icon.jpg"
                  alt={user.name}
                  className="w-7 h-7 rounded-full object-cover ring-1 ring-white/80 shadow-sm"
                />
                <div className="hidden md:block text-left leading-none pr-1">
                  <div className="text-xs font-medium text-[var(--text-primary)]">
                    {user.name.split(" ")[0]}
                  </div>
                  <div className="text-[10px] text-[var(--text-muted)]">
                    {user.role === "ADMIN" ? "Admin" : "Passenger"}
                  </div>
                </div>
              </div>
              <motion.button
                whileTap={{ scale: 0.94 }}
                onClick={logout}
                title="Sign out"
                className="px-2.5 py-1.5 rounded-full bg-rose-500/10 hover:bg-rose-500/20 text-rose-700 text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sign Out</span>
              </motion.button>
            </div>
          ) : (
            <motion.button
              whileTap={{ scale: 0.96 }}
              onClick={openAuthModal}
              className="px-4 py-2 rounded-full btn-primary text-xs font-medium flex items-center gap-1.5 cursor-pointer"
            >
              <User className="w-3.5 h-3.5" />
              Sign In
            </motion.button>
          )}
        </div>
      </nav>

      {/* Mobile Bottom Navigation Dock (only when signed in) */}
      {user && (
        <div className="sm:hidden fixed bottom-3 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-1.25rem)] max-w-md">
          <div className="liquid-glass-elevated rounded-full p-1 flex items-center justify-around gap-0.5">
            {navItems.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              const Icon = item.icon;
              const shortLabel =
                item.href === "/track"
                  ? "Track"
                  : item.href === "/bookings"
                  ? "Bookings"
                  : item.label;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex-1 py-2 px-1.5 rounded-full text-[10px] font-medium flex flex-col items-center justify-center gap-0.5 transition-colors ${
                    active
                      ? "btn-primary text-white"
                      : "text-[var(--text-secondary)]"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="truncate">{shortLabel}</span>
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </header>
  );
}
