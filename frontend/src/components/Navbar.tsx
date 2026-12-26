"use client";

import {
  Activity,
  Bot,
  Home,
  Menu,
  MessageSquare,
  ShieldCheck,
  Target,
  Trophy,
  User as UserIcon,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { PitchPulseLogo } from "./PitchPulseLogo";

const NAV_ITEMS = [
  { href: "/", label: "Home", shortLabel: "Home", icon: Home },
  { href: "/matches", label: "Live Matches", shortLabel: "Matches", icon: Activity },
  { href: "/predictions", label: "Predictions", shortLabel: "Predict", icon: Target },
  { href: "/leaderboard", label: "Leaderboard", shortLabel: "Ranks", icon: Trophy },
  { href: "/fan-zone", label: "Fan Zone", shortLabel: "Chat", icon: MessageSquare },
  { href: "/ask-ai", label: "Ask AI", shortLabel: "Ask AI", icon: Bot },
  { href: "/profile", label: "Profile", shortLabel: "Profile", icon: UserIcon },
];

const MOBILE_DOCK_ITEMS = [
  NAV_ITEMS[0], // Home
  NAV_ITEMS[1], // Matches
  NAV_ITEMS[2], // Predict
  NAV_ITEMS[4], // Chat
  NAV_ITEMS[5], // Ask AI
];

export function Navbar() {
  const pathname = usePathname();
  const { user } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-sky-500/15 bg-[#040814]/90 backdrop-blur-xl">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-4">
          <Link href="/" className="group shrink-0 min-w-0" onClick={() => setMobileMenuOpen(false)}>
            <PitchPulseLogo />
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-1" aria-label="Main Navigation">
            {NAV_ITEMS.map((item) => {
              const active = isActive(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-all ${
                    active
                      ? "bg-sky-500/15 text-cyan-200 border border-cyan-400/40 shadow-[0_0_18px_rgba(14,165,233,0.18)]"
                      : "text-slate-300 hover:text-white hover:bg-white/5 border border-transparent"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right Action Cluster */}
          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/matches/demo"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-sky-500/10 hover:bg-sky-500/20 border border-cyan-400/30 px-3 py-2 text-xs font-semibold text-cyan-200 transition-colors"
            >
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              Live Match
            </Link>

            <Link
              href="/leaderboard"
              className="lg:hidden inline-flex items-center justify-center rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 h-10 w-10 text-amber-300 transition-colors"
              aria-label="Leaderboard"
            >
              <Trophy className="h-4 w-4" />
            </Link>

            <Link
              href={user ? "/profile" : "/login"}
              className="inline-flex items-center gap-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 px-2.5 sm:px-3.5 h-10 text-xs sm:text-sm font-medium text-white transition-colors"
            >
              {user ? (
                <>
                  {user.role === "admin" ? (
                    <ShieldCheck className="h-4 w-4 text-amber-400 shrink-0" />
                  ) : (
                    <UserIcon className="h-4 w-4 text-sky-400 shrink-0" />
                  )}
                  <span className="hidden sm:inline max-w-[110px] truncate">{user.name}</span>
                  <span className="hidden md:inline-flex rounded-md bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase text-cyan-200">
                    {user.role}
                  </span>
                </>
              ) : (
                <>
                  <UserIcon className="h-4 w-4 text-sky-400 shrink-0" />
                  <span className="hidden sm:inline">Sign In</span>
                </>
              )}
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="lg:hidden inline-flex items-center justify-center rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 h-10 w-10 text-slate-200 cursor-pointer"
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Tablet & Mobile Slide-Down Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-sky-500/15 bg-[#050b18]/98 backdrop-blur-xl px-3 sm:px-6 py-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {NAV_ITEMS.map((item) => {
                const active = isActive(item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-colors ${
                      active
                        ? "bg-sky-500/15 text-cyan-200 border border-cyan-400/35"
                        : "bg-white/[0.03] text-slate-200 hover:bg-white/[0.07] border border-white/5"
                    }`}
                  >
                    <Icon className="h-4 w-4 text-sky-400 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
            {!user && (
              <div className="grid grid-cols-2 gap-2 mt-3 pt-3 border-t border-white/10">
                <Link
                  href="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-center rounded-xl bg-white/5 border border-white/10 py-2.5 text-xs font-bold text-white"
                >
                  Sign In
                </Link>
                <Link
                  href="/signup"
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-center rounded-xl bg-gradient-to-r from-sky-400 to-blue-600 py-2.5 text-xs font-bold text-slate-950"
                >
                  Create Account
                </Link>
              </div>
            )}
          </div>
        )}
      </header>

      {/* Mobile Bottom 5-Item Dock (Touch Friendly, Zero Truncation at 320px) */}
      <nav
        aria-label="Mobile Quick Navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-sky-500/20 bg-[#040814]/95 backdrop-blur-xl px-2 py-1.5"
      >
        <div className="grid grid-cols-5 gap-1 max-w-lg mx-auto">
          {MOBILE_DOCK_ITEMS.map((item) => {
            const active = isActive(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center min-h-[46px] rounded-xl text-[11px] font-medium transition-colors ${
                  active
                    ? "text-cyan-300 bg-sky-500/15 border border-cyan-400/25"
                    : "text-slate-400 hover:text-slate-200 border border-transparent"
                }`}
              >
                <Icon className="h-4 w-4 mb-0.5 shrink-0" />
                <span className="leading-none">{item.shortLabel}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
