"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { TrainFront, Sun, Moon, LogOut, ShieldCheck, Ticket, Search, User } from "lucide-react";
import { useApp } from "./ThemeProvider";

export function Navbar() {
  const pathname = usePathname();
  const { theme, toggleTheme, user, logout, openAuthModal } = useApp();

  const navItems = [
    { href: "/", label: "Discover", icon: Search, show: true },
    { href: "/bookings", label: "My Bookings", icon: Ticket, show: true },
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
                    transition={{ type: "spring", stiffness: 320, damping: 28, mass: 0.9 }}
                    className="absolute inset-0 rounded-full bg-white/85 dark:bg-white/15 shadow-sm"
                  />
                )}
                <span
                  className={`relative z-10 flex items-center gap-1.5 ${
                    active ? "text-[var(--text-primary)]" : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <motion.button
            whileTap={{ scale: 0.94 }}
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="w-9 h-9 rounded-full liquid-glass-pill flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            {theme === "light" ? (
              <Moon className="w-4 h-4" />
            ) : (
              <Sun className="w-4 h-4" />
            )}
          </motion.button>

          {user ? (
            <div className="flex items-center gap-2 pl-2 pr-1 py-1 rounded-full liquid-glass-pill">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-full bg-[#0071E3]/15 text-[#0071E3] flex items-center justify-center text-xs font-semibold">
                  {user.name.charAt(0).toUpperCase()}
                </div>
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
                className="w-7 h-7 rounded-full hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center text-[var(--text-secondary)] cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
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

      {/* Mobile Bottom Navigation Dock */}
      <div className="sm:hidden fixed bottom-3 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2rem)] max-w-sm">
        <div className="liquid-glass-elevated rounded-full p-1.5 flex items-center justify-around">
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
                className={`flex-1 py-2 rounded-full text-[11px] font-medium flex items-center justify-center gap-1.5 ${
                  active
                    ? "bg-[#0071E3] text-white shadow-sm"
                    : "text-[var(--text-secondary)]"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </Link>
            );
          })}
        </div>
      </div>
    </header>
  );
}
