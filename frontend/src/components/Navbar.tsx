"use client";

import {
  Activity,
  Bot,
  Flame,
  Home,
  MessageSquare,
  ShieldCheck,
  Target,
  Trophy,
  User as UserIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "../context/AuthContext";

const NAV_ITEMS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/matches", label: "Live Matches", icon: Activity },
  { href: "/predictions", label: "Predictions", icon: Target },
  { href: "/leaderboard", label: "Leaderboard", icon: Trophy },
  { href: "/fan-zone", label: "Fan Zone", icon: MessageSquare },
  { href: "/ask-ai", label: "Ask AI", icon: Bot },
  { href: "/profile", label: "Profile", icon: UserIcon },
];

export function Navbar() {
  const pathname = usePathname();
  const { user } = useAuth();

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-sky-500/15 bg-[#050914]/85 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 group shrink-0">
            <div className="relative h-9 w-9 rounded-xl bg-gradient-to-br from-sky-400 via-blue-500 to-indigo-600 flex items-center justify-center shadow-[0_0_20px_rgba(0,180,255,0.45)] group-hover:scale-105 transition-transform">
              <Flame className="h-5 w-5 text-white" />
            </div>
            <div className="flex flex-col leading-none">
              <div className="flex items-center gap-2">
                <span className="font-extrabold tracking-tight text-base sm:text-lg text-white">
                  KRIK<span className="text-sky-400">BUZZ</span>
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 border border-rose-500/40 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-rose-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-rose-500 animate-pulse" />
                  Live
                </span>
              </div>
              <span className="text-[10px] text-slate-400 tracking-widest uppercase mt-0.5">
                Match Centre
              </span>
            </div>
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
                      ? "bg-sky-500/15 text-sky-300 border border-sky-400/35 shadow-[0_0_18px_rgba(0,180,255,0.18)]"
                      : "text-slate-300 hover:text-white hover:bg-white/5 border border-transparent"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right Auth / Match Shortcut */}
          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              href="/matches/demo"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-sky-500/10 hover:bg-sky-500/20 border border-sky-400/30 px-3 py-1.5 text-xs font-semibold text-sky-300 transition-colors"
            >
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              Demo Match
            </Link>

            <Link
              href="/profile"
              className="inline-flex items-center gap-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 px-3 py-1.5 text-xs sm:text-sm font-medium text-white transition-colors"
            >
              {user ? (
                <>
                  {user.role === "admin" ? (
                    <ShieldCheck className="h-4 w-4 text-amber-400" />
                  ) : (
                    <UserIcon className="h-4 w-4 text-sky-400" />
                  )}
                  <span className="max-w-[100px] truncate">{user.name}</span>
                  <span className="hidden sm:inline-flex rounded-md bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase text-sky-300">
                    {user.role}
                  </span>
                </>
              ) : (
                <>
                  <UserIcon className="h-4 w-4 text-sky-400" />
                  <span>Sign In</span>
                </>
              )}
            </Link>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile Navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-sky-500/20 bg-[#050914]/95 backdrop-blur-xl px-1 py-1.5"
      >
        <div className="grid grid-cols-7 gap-0.5 max-w-xl mx-auto">
          {NAV_ITEMS.map((item) => {
            const active = isActive(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center py-1 rounded-lg text-[10px] font-medium transition-colors ${
                  active ? "text-sky-400 bg-sky-500/10" : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <Icon className="h-4 w-4 mb-0.5" />
                <span className="truncate max-w-full px-0.5">
                  {item.label === "Live Matches" ? "Matches" : item.label === "Leaderboard" ? "Ranks" : item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
